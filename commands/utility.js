const { version: djsVersion } = require('discord.js');

function formatDuration(seconds) {
  const d = Math.floor(seconds / 86400);
  const h = Math.floor((seconds % 86400) / 3600);
  const m = Math.floor((seconds % 3600) / 60);
  const s = Math.floor(seconds % 60);
  const parts = [];
  if (d) parts.push(`${d}d`);
  if (h) parts.push(`${h}h`);
  if (m) parts.push(`${m}m`);
  parts.push(`${s}s`);
  return parts.join(' ');
}

const pingCmd = {
  name: 'ping',
  aliases: ['pong'],
  async execute(message, args, client) {
    const sent = await message.reply('🏓 Pinging...');
    const roundtrip = sent.createdTimestamp - message.createdTimestamp;
    const embed = client
      .sicEmbed('#5865F2')
      .setTitle('🏓 Pong!')
      .addFields(
        { name: 'Gateway', value: `${client.ws.ping}ms`, inline: true },
        { name: 'Roundtrip', value: `${roundtrip}ms`, inline: true },
        { name: 'Uptime', value: formatDuration(process.uptime()), inline: true }
      );
    return sent.edit({ content: null, embeds: [embed] });
  },
};

const avatarCmd = {
  name: 'avatar',
  aliases: ['av'],
  async execute(message, args, client) {
    const target = message.mentions.users.first() || message.author;
    const embed = client
      .sicEmbed('#5865F2')
      .setTitle(`🖼️ ${target.username}'s Avatar`)
      .setImage(target.displayAvatarURL({ size: 1024 }))
      .setTimestamp();
    return message.reply({ embeds: [embed] });
  },
};

const userinfoCmd = {
  name: 'userinfo',
  aliases: ['whois', 'ui'],
  async execute(message, args, client) {
    if (!message.guild) {
      return message.reply({
        embeds: [client.sicEmbed('#e63946').setDescription('❌ This command can only be used in a server.')],
      });
    }

    const target = message.mentions.users.first() || message.author;
    const member = await message.guild.members.fetch(target.id).catch(() => null);

    const roles = member
      ? member.roles.cache
          .filter((r) => r.id !== message.guild.id)
          .sort((a, b) => b.position - a.position)
          .map((r) => `<@&${r.id}>`)
          .slice(0, 15)
          .join(', ') || 'None'
      : 'Unknown';

    const embed = client
      .sicEmbed('#5865F2')
      .setTitle(`👤 ${target.username}`)
      .setThumbnail(target.displayAvatarURL({ size: 256 }))
      .addFields(
        { name: 'ID', value: target.id, inline: true },
        { name: 'Bot?', value: target.bot ? 'Yes' : 'No', inline: true },
        { name: 'Created', value: `<t:${Math.floor(target.createdTimestamp / 1000)}:D>`, inline: true },
        {
          name: 'Joined Server',
          value: member?.joinedTimestamp ? `<t:${Math.floor(member.joinedTimestamp / 1000)}:D>` : 'Unknown',
          inline: true,
        },
        { name: 'Roles', value: roles, inline: false }
      )
      .setTimestamp();

    return message.reply({ embeds: [embed] });
  },
};

const serverinfoCmd = {
  name: 'serverinfo',
  aliases: ['si', 'server'],
  async execute(message, args, client) {
    if (!message.guild) {
      return message.reply({
        embeds: [client.sicEmbed('#e63946').setDescription('❌ This command can only be used in a server.')],
      });
    }

    const g = message.guild;
    const owner = await g.fetchOwner().catch(() => null);

    const embed = client
      .sicEmbed('#5865F2')
      .setTitle(`🏠 ${g.name}`)
      .setThumbnail(g.iconURL({ size: 256 }) || null)
      .addFields(
        { name: 'ID', value: g.id, inline: true },
        { name: 'Owner', value: owner ? owner.user.tag : 'Unknown', inline: true },
        { name: 'Members', value: `${g.memberCount}`, inline: true },
        { name: 'Channels', value: `${g.channels.cache.size}`, inline: true },
        { name: 'Roles', value: `${g.roles.cache.size}`, inline: true },
        { name: 'Boost Tier', value: `${g.premiumTier}`, inline: true },
        { name: 'Created', value: `<t:${Math.floor(g.createdTimestamp / 1000)}:D>`, inline: true }
      )
      .setTimestamp();

    return message.reply({ embeds: [embed] });
  },
};

const pollCmd = {
  name: 'poll',
  aliases: ['vote'],
  async execute(message, args, client) {
    const raw = args.join(' ').trim();
    if (!raw) {
      return message.reply({
        embeds: [
          client
            .sicEmbed('#f4a261')
            .setDescription('❌ Usage: `m.poll <question>` or `m.poll Option A | Option B | Option C`'),
        ],
      });
    }

    const parts = raw.includes('|') ? raw.split('|').map((p) => p.trim()).filter(Boolean) : null;
    const numberEmojis = ['1️⃣', '2️⃣', '3️⃣', '4️⃣', '5️⃣', '6️⃣', '7️⃣', '8️⃣', '9️⃣', '🔟'];

    if (parts && parts.length >= 2) {
      if (parts.length > 10) {
        return message.reply({
          embeds: [client.sicEmbed('#f4a261').setDescription('❌ A poll can have at most **10** options.')],
        });
      }

      const embed = client
        .sicEmbed('#5865F2')
        .setTitle('📊 Poll')
        .setDescription(parts.map((p, i) => `${numberEmojis[i]} ${p}`).join('\n'))
        .setFooter({ text: `Poll by ${message.author.tag} • SIC Corporation • Mobby Bot` })
        .setTimestamp();

      const poll = await message.channel.send({ embeds: [embed] });
      for (let i = 0; i < parts.length; i++) {
        await poll.react(numberEmojis[i]).catch(() => {});
      }
      return;
    }

    const embed = client
      .sicEmbed('#5865F2')
      .setTitle('📊 Poll')
      .setDescription(raw)
      .setFooter({ text: `Poll by ${message.author.tag} • SIC Corporation • Mobby Bot` })
      .setTimestamp();

    const poll = await message.channel.send({ embeds: [embed] });
    await poll.react('✅').catch(() => {});
    await poll.react('❌').catch(() => {});
  },
};

const uptimeCmd = {
  name: 'uptime',
  async execute(message, args, client) {
    const embed = client
      .sicEmbed('#06d6a0')
      .setDescription(`⏱️ Mobby has been online for **${formatDuration(process.uptime())}**.`)
      .setTimestamp();
    return message.reply({ embeds: [embed] });
  },
};

const botinfoCmd = {
  name: 'botinfo',
  aliases: ['about', 'info'],
  async execute(message, args, client) {
    const embed = client
      .sicEmbed('#5865F2')
      .setTitle('🤖 Mobby Bot')
      .setDescription('Powered by **SIC Corporation** — controlled by the Mobby Bootloader.')
      .addFields(
        { name: 'Servers', value: `${client.guilds.cache.size}`, inline: true },
        { name: 'discord.js', value: `v${djsVersion}`, inline: true },
        { name: 'Node.js', value: process.version, inline: true },
        { name: 'Prefix', value: `\`${client.PREFIX}\``, inline: true },
        { name: 'Uptime', value: formatDuration(process.uptime()), inline: true }
      )
      .setTimestamp();
    return message.reply({ embeds: [embed] });
  },
};

module.exports = pingCmd;
module.exports.extra = [avatarCmd, userinfoCmd, serverinfoCmd, pollCmd, uptimeCmd, botinfoCmd];
