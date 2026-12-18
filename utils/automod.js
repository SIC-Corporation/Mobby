const { EmbedBuilder, PermissionFlagsBits } = require('discord.js');

const spamMap = new Map(); // userId -> [timestamps]
const SPAM_LIMIT = 5;
const SPAM_WINDOW = 5000; // 5 seconds

const BAD_LINKS = [/discord\.gg\/\w+/i, /bit\.ly\/\w+/i];
const CAPS_THRESHOLD = 0.7; // 70% caps = flagged
const MAX_MENTIONS = 6;

function makeEmbed(color, description) {
  return new EmbedBuilder()
    .setColor(color)
    .setFooter({ text: 'SIC Corporation • Mobby Bot' })
    .setDescription(description);
}

async function warnAndCleanup(message, client, color, text) {
  await message.delete().catch(() => {});
  const warn = await message.channel.send({
    embeds: [makeEmbed(color, `<@${message.author.id}> ${text}`)],
  }).catch(() => null);
  if (warn) setTimeout(() => warn.delete().catch(() => {}), 5000);
}

async function handleAutoMod(message, client) {
  if (!message.guild) return;

  const member =
    message.member || message.guild.members.cache.get(message.author.id);
  if (!member) return;

  // Skip mods/admins
  if (member.permissions.has(PermissionFlagsBits.ManageMessages)) return;

  const content = message.content || '';
  const now = Date.now();

  // --- Spam detection ---
  const timestamps = spamMap.get(message.author.id) || [];
  const recent = timestamps.filter(t => now - t < SPAM_WINDOW);
  recent.push(now);
  spamMap.set(message.author.id, recent);

  // Prune stale entries so the map doesn't grow forever
  if (spamMap.size > 1000) {
    for (const [userId, stamps] of spamMap) {
      if (!stamps.length || now - stamps[stamps.length - 1] > SPAM_WINDOW * 2) {
        spamMap.delete(userId);
      }
    }
  }

  if (recent.length >= SPAM_LIMIT) {
    spamMap.set(message.author.id, []);
    return warnAndCleanup(message, client, '#e63946', 'Slow down! No spamming.');
  }

  // --- Mass mention detection ---
  if ((content.match(/<@!?\d{17,20}>/g) || []).length >= MAX_MENTIONS) {
    return warnAndCleanup(message, client, '#e63946', 'Please don\'t mass-mention people!');
  }

  // --- Link detection ---
  for (const pattern of BAD_LINKS) {
    if (pattern.test(content)) {
      return warnAndCleanup(message, client, '#e63946', 'Unauthorized links are not allowed!');
    }
  }

  // --- Caps detection (skip bot commands) ---
  const isCommand = content.startsWith(client.PREFIX);
  if (!isCommand && content.length > 10) {
    const letters = content.replace(/[^a-zA-Z]/g, '');
    if (letters.length > 0) {
      const capsRatio = (content.replace(/[^A-Z]/g, '').length) / letters.length;
      if (capsRatio >= CAPS_THRESHOLD) {
        return warnAndCleanup(message, client, '#f4a261', 'Please don\'t use excessive caps!');
      }
    }
  }
}

module.exports = { handleAutoMod };
