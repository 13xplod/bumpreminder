# Kai's Bump Reminder

A Discord bot that watches the configured channel for DISBOARD bump responses. It saves the next available bump time and mentions the configured moderator role when that time arrives. It does not run `/bump`; Discord does not provide bots a supported way to invoke another bot's slash command.

## Setup

1. Install Node.js 20 or newer.
2. In the Discord Developer Portal, create an application named **Kai's Bump Reminder**, add its bot, and invite it to your server.
3. Enable the bot's **Message Content Intent**.
4. Copy `.env.example` to `.env` and set `DISCORD_TOKEN` to the bot token. Keep the token private.
5. Make sure the bot can view the configured channel, read message history, send messages, and mention the moderator role. The role must be mentionable, or the bot must have permission to mention roles.
6. Install and start:

   ```sh
   npm install
   npm start
   ```

The configured channel and moderator role IDs are already filled in in `.env.example`. The bot must be running to send a reminder; its saved due time is restored after a restart. If DISBOARD reports a cooldown, the bot parses the remaining days, hours, minutes, or seconds and schedules from that response. A successful bump schedules the next reminder two hours later.

Run the parser tests with `npm test`.
