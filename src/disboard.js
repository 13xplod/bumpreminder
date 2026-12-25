export const DISBOARD_BOT_ID = "302050872383242240";
export const BUMP_COOLDOWN_MS = 2 * 60 * 60 * 1000;

export function getMessageText(message) {
  const parts = [message?.content];

  for (const embed of message?.embeds ?? []) {
    parts.push(
      embed.title,
      embed.description,
      embed.author?.name,
      embed.footer?.text,
      ...(embed.fields ?? []).flatMap((field) => [field.name, field.value]),
    );
  }

  return parts.filter(Boolean).join("\n");
}

export function parseDisboardResponse(text) {
  if (typeof text !== "string") {
    return null;
  }

  if (/\bBump done\b/i.test(text)) {
    return { type: "success" };
  }

  const cooldown = text.match(
    /Please wait(?: another)?\s+(.+?)\s+until the server can be bumped/i,
  );

  if (!cooldown) {
    return null;
  }

  let durationMs = 0;
  for (const [, amount, unit] of cooldown[1].matchAll(
    /(\d+)\s*(day|d|hour|h|minute|min|second|sec)s?\b/gi,
  )) {
    const normalizedUnit = unit.toLowerCase();
    const multiplier = {
      day: 24 * 60 * 60 * 1000,
      hour: 60 * 60 * 1000,
      minute: 60 * 1000,
      second: 1000,
    }[{
      d: "day",
      h: "hour",
      min: "minute",
      sec: "second",
    }[normalizedUnit] ?? normalizedUnit];
    durationMs += Number(amount) * multiplier;
  }

  return Number.isSafeInteger(durationMs) && durationMs > 0
    ? { type: "cooldown", durationMs }
    : null;
}
