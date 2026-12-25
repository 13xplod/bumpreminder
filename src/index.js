import "dotenv/config";
import { Client, Events, GatewayIntentBits } from "discord.js";
import { DISBOARD_BOT_ID, BUMP_COOLDOWN_MS, getMessageText, parseDisboardResponse } from "./disboard.js";
import { clearDueAt, readDueAt, writeDueAt } from "./state.js";

const { DISCORD_TOKEN, DISCORD_CHANNEL_ID, MODERATOR_ROLE_ID } = process.env;

for (const [name, value] of Object.entries({
  DISCORD_TOKEN,
  DISCORD_CHANNEL_ID,
  MODERATOR_ROLE_ID,
})) {
  if (!value) {
    throw new Error(`Missing required environment variable: ${name}`);
  }
}

const client = new Client({
  intents: [
    GatewayIntentBits.Guilds,
    GatewayIntentBits.GuildMessages,
    GatewayIntentBits.MessageContent,
  ],
});

const MAX_TIMEOUT_MS = 2_147_000_000;
const RETRY_DELAY_MS = 60_000;
let reminderTimer;
let dueAt;

function scheduleReminder(timestamp, retryDelayMs = 0) {
  clearTimeout(reminderTimer);
  const delay = Math.max(timestamp - Date.now(), retryDelayMs);

  if (delay > MAX_TIMEOUT_MS) {
    reminderTimer = setTimeout(() => scheduleReminder(timestamp), MAX_TIMEOUT_MS);
    return;
  }

  reminderTimer = setTimeout(() => {
    void sendReminder(timestamp).catch((error) => {
      console.error("Failed to send the bump reminder; retrying in one minute:", error);
      scheduleReminder(timestamp, RETRY_DELAY_MS);
    });
  }, delay);
}

async function sendReminder(timestamp) {
  if (dueAt !== timestamp) {
    return;
  }

  const channel = await client.channels.fetch(DISCORD_CHANNEL_ID);
  if (!channel?.isTextBased() || !("send" in channel)) {
    throw new Error(`Configured channel ${DISCORD_CHANNEL_ID} is not a sendable text channel.`);
  }
  if (dueAt !== timestamp) {
    return;
  }

  await channel.send({
    content: `<@&${MODERATOR_ROLE_ID}> DISBOARD is ready for the next bump!`,
    allowedMentions: { roles: [MODERATOR_ROLE_ID] },
  });

  await clearDueAt(timestamp);
  if (dueAt === timestamp) {
    dueAt = undefined;
  }
  console.log("Sent the DISBOARD bump reminder.");
}

async function setReminder(timestamp, reason) {
  await writeDueAt(timestamp);
  dueAt = timestamp;
  scheduleReminder(timestamp);
  console.log(`${reason} Next bump reminder scheduled for ${new Date(timestamp).toISOString()}.`);
}

client.on(Events.MessageCreate, (message) => {
  if (
    message.channelId !== DISCORD_CHANNEL_ID ||
    message.author.id !== DISBOARD_BOT_ID
  ) {
    return;
  }

  const response = parseDisboardResponse(getMessageText(message));
  if (!response) {
    return;
  }

  const timestamp = Date.now() +
    (response.type === "success" ? BUMP_COOLDOWN_MS : response.durationMs);
  const reason = response.type === "success"
    ? "Successful DISBOARD bump detected."
    : "DISBOARD cooldown detected.";

  void setReminder(timestamp, reason).catch((error) => {
    console.error("Could not save the DISBOARD bump reminder:", error);
  });
});

client.once(Events.ClientReady, (readyClient) => {
  void (async () => {
    dueAt = await readDueAt();
    if (dueAt !== null) {
      scheduleReminder(dueAt);
      console.log(`Restored bump reminder for ${new Date(dueAt).toISOString()}.`);
    }
    console.log(`Logged in as ${readyClient.user.tag}.`);
  })().catch((error) => {
    console.error("Could not restore the saved bump reminder:", error);
    client.destroy();
    process.exitCode = 1;
  });
});

client.login(DISCORD_TOKEN).catch((error) => {
  console.error("Could not log in to Discord:", error);
  process.exitCode = 1;
});
