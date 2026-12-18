const { PermissionFlagsBits } = require('discord.js');
const fs = require('fs');
const path = require('path');

const WARN_FILE = path.join(__dirname, '../data/warnings.json');
const MAX_TIMEOUT_MS = 28 * 24 * 60 * 60 * 1000; // Discord's max timeout

function loadWarnings() {
  if (!fs.existsSync(WARN_FILE)) fs.writeFileSync(WARN_FILE, JSON.stringify({}));
  try {
    return JSON.parse(fs.readFileSync(WARN_FILE, 'utf8'));
  } catch {
    return {};
  }
}

function saveWarnings(data) {
  fs.writeFileSync(WARN_FILE, JSON.stringify(data, null, 2));
}

function parseTime(str) {
  const match = String(str || '').match(/^(\d+)(s|m|h|d)$/);
  if (!match) return null;
  const v = parseInt(match[1]);
  const u = match[2];
  const ms =
    u === 's' ? v * 1000 :
    u === 'm' ? v * 60000 :
    u === 'h' ? v * 3600000 :
    v * 86400000;
  const label =
    u === 's' ? `${v}s` :
    u === 'm' ? `${v}m` :
    u === 'h' ? `${v}h` :
    `${v}d`;
  return { ms, label };
}

function reply(client, color, text) {
  return { embeds: [client.sicEmbed(color).setDescription(text)] };
}

// Validates guild, permission, mentioned target, and role hierarchy.
// Returns { target } on success or { error } with a ready reply payload.
function resolveTarget(message, client, permission, permName) {
  if (!message.guild) {
    return { error: reply(client, '#e63946', '❌ This command can only be used in a server.') };
  }
  if (!message.member?.permissions.has(permission)) {
    return { error: reply(client, '#e63946', `❌ You need **${permName}** permission.`) };
  }

  const target = message.mentions.members.first();
  if (!target) {
    return { error: reply(client, '#f4a261', '❌ Mention a member to use this on!') };
  }
  if (target.id === message.author.id) {
    return { error: reply(client, '#e63946', '❌ You can\'t moderate yourself!') };
  }
  if (target.id === message.guild.ownerId) {
    return { error: reply(client, '#e63946', '❌ You can\'t moderate the server owner!') };
  }
  if (target.id === client.user.id) {
    return { error: reply(client, '#e63946', '❌ I can\'t moderate myself!') };
  }

  const isOwner = message.author.id === message.guild.ownerId;
  if (!isOwner && message.member.roles.highest.position <= target.roles.highest.position) {
    return {
      error: reply(client, '#e63946', '❌ That member has an equal or higher role than you.'),
    };
  }

  return { target };
}

function modFooter(embed) {
  return embed.setTimestamp();
}

/* =========================
   KICK
   ========================= */

const kickCmd = {
  name: 'kick',
  async execute(message, args, client) {
    const { target, error } = resolveTarget(
      message,
      client,
      PermissionFlagsBits.KickMembers,
      'Kick Members'
    );
    if (error) return message.reply(error);

    if (!target.kickable) {
      return message.reply(reply(client, '#e63946', '❌ I can\'t kick that member — check my role position.'));
    }

    const reason = args.slice(1).join(' ') || 'No reason provided';

    try {
      await target.kick(reason);
      const embed = modFooter(
        client
          .sicEmbed('#e63946')
          .setTitle('👢 Member Kicked')
          .addFields(
            { name: 'User', value: `${target.user.tag}`, inline: true },
            { name: 'Reason', value: reason, inline: true },
            { name: 'Moderator', value: message.author.tag, inline: true }
          )
      );
      return message.reply({ embeds: [embed] });
    } catch {
      return message.reply(reply(client, '#e63946', '❌ Failed to kick. Do I have permission?'));
    }
  },
};

/* =========================
   BAN
   ========================= */

const banCmd = {
  name: 'ban',
  async execute(message, args, client) {
    const { target, error } = resolveTarget(
      message,
      client,
      PermissionFlagsBits.BanMembers,
      'Ban Members'
    );
    if (error) return message.reply(error);

    if (!target.bannable) {
      return message.reply(reply(client, '#e63946', '❌ I can\'t ban that member — check my role position.'));
    }

    const reason = args.slice(1).join(' ') || 'No reason provided';

    try {
      await target.ban({ reason });
      const embed = modFooter(
        client
          .sicEmbed('#e63946')
          .setTitle('🔨 Member Banned')
          .addFields(
            { name: 'User', value: `${target.user.tag}`, inline: true },
            { name: 'Reason', value: reason, inline: true },
            { name: 'Moderator', value: message.author.tag, inline: true }
          )
      );
      return message.reply({ embeds: [embed] });
    } catch {
      return message.reply(reply(client, '#e63946', '❌ Failed to ban. Do I have permission?'));
    }
  },
};

/* =========================
   TIMEOUT / MUTE
   ========================= */

const muteCmd = {
  name: 'mute',
  aliases: ['timeout'],
  async execute(message, args, client) {
    const { target, error } = resolveTarget(
      message,
      client,
      PermissionFlagsBits.ModerateMembers,
      'Timeout Members'
    );
    if (error) return message.reply(error);

    const parsed = parseTime(args[1]);
    if (!parsed) {
      return message.reply(reply(client, '#f4a261', '❌ Usage: `m.mute @user 10m` (s/m/h/d)'));
    }
    if (parsed.ms > MAX_TIMEOUT_MS) {
      return message.reply(reply(client, '#f4a261', '❌ Discord only allows timeouts up to **28 days**.'));
    }
    if (!target.moderatable) {
      return message.reply(reply(client, '#e63946', '❌ I can\'t time out that member — check my role position.'));
    }

    const reason = args.slice(2).join(' ') || 'No reason provided';

    try {
      await target.timeout(parsed.ms, reason);
      const embed = modFooter(
        client
          .sicEmbed('#f4a261')
          .setTitle('🔇 Member Muted')
          .addFields(
            { name: 'User', value: `${target.user.tag}`, inline: true },
            { name: 'Duration', value: parsed.label, inline: true },
            { name: 'Reason', value: reason, inline: true },
            { name: 'Moderator', value: message.author.tag, inline: true }
          )
      );
      return message.reply({ embeds: [embed] });
    } catch {
      return message.reply(reply(client, '#e63946', '❌ Failed to mute. Do I have permission?'));
    }
  },
};

const unmuteCmd = {
  name: 'unmute',
  aliases: ['untimeout'],
  async execute(message, args, client) {
    const { target, error } = resolveTarget(
      message,
      client,
      PermissionFlagsBits.ModerateMembers,
      'Timeout Members'
    );
    if (error) return message.reply(error);

    if (!target.moderatable) {
      return message.reply(reply(client, '#e63946', '❌ I can\'t unmute that member — check my role position.'));
    }

    try {
      await target.timeout(null, `By ${message.author.tag}`);
      const embed = modFooter(
        client
          .sicEmbed('#06d6a0')
          .setTitle('🔊 Member Unmuted')
          .addFields(
            { name: 'User', value: `${target.user.tag}`, inline: true },
            { name: 'Moderator', value: message.author.tag, inline: true }
          )
      );
      return message.reply({ embeds: [embed] });
    } catch {
      return message.reply(reply(client, '#e63946', '❌ Failed to unmute. Do I have permission?'));
    }
  },
};

/* =========================
   WARNINGS
   ========================= */

const warnCmd = {
  name: 'warn',
  async execute(message, args, client) {
    if (!message.guild) {
      return message.reply(reply(client, '#e63946', '❌ This command can only be used in a server.'));
    }
    if (!message.member?.permissions.has(PermissionFlagsBits.ManageMessages)) {
      return message.reply(reply(client, '#e63946', '❌ You need **Manage Messages** permission.'));
    }

    const target = message.mentions.users.first();
    if (!target) {
      return message.reply(reply(client, '#f4a261', '❌ Mention someone to warn!'));
    }
    if (target.id === message.author.id) {
      return message.reply(reply(client, '#e63946', '❌ You can\'t warn yourself!'));
    }

    const reason = args.slice(1).join(' ') || 'No reason provided';
    const data = loadWarnings();
    if (!data[target.id]) data[target.id] = [];
    data[target.id].push({ reason, mod: message.author.tag, date: new Date().toISOString() });
    saveWarnings(data);

    const embed = modFooter(
      client
        .sicEmbed('#f4a261')
        .setTitle('⚠️ Member Warned')
        .addFields(
          { name: 'User', value: `${target.tag}`, inline: true },
          { name: 'Reason', value: reason, inline: true },
          { name: 'Total Warnings', value: `${data[target.id].length}`, inline: true },
          { name: 'Moderator', value: message.author.tag, inline: true }
        )
    );
    return message.reply({ embeds: [embed] });
  },
};

const warningsCmd = {
  name: 'warnings',
  aliases: ['warns'],
  async execute(message, args, client) {
    if (!message.guild) {
      return message.reply(reply(client, '#e63946', '❌ This command can only be used in a server.'));
    }

    const target = message.mentions.users.first() || message.author;
    const data = loadWarnings();
    const warns = data[target.id] || [];

    if (warns.length === 0) {
      return message.reply(
        reply(client, '#06d6a0', `✅ **${target.username}** has no warnings!`)
      );
    }

    const list = warns
      .map((w, i) => `\`${i + 1}.\` ${w.reason} — by ${w.mod}`)
      .join('\n')
      .slice(0, 4000);

    const embed = modFooter(
      client
        .sicEmbed('#f4a261')
        .setTitle(`⚠️ Warnings for ${target.username} (${warns.length})`)
        .setDescription(list)
    );
    return message.reply({ embeds: [embed] });
  },
};

const clearwarnsCmd = {
  name: 'clearwarns',
  aliases: ['clearwarnings'],
  async execute(message, args, client) {
    if (!message.guild) {
      return message.reply(reply(client, '#e63946', '❌ This command can only be used in a server.'));
    }
    if (!message.member?.permissions.has(PermissionFlagsBits.ManageMessages)) {
      return message.reply(reply(client, '#e63946', '❌ You need **Manage Messages** permission.'));
    }

    const target = message.mentions.users.first();
    if (!target) {
      return message.reply(reply(client, '#f4a261', '❌ Mention someone to clear warnings!'));
    }

    const data = loadWarnings();
    const had = (data[target.id] || []).length;
    data[target.id] = [];
    saveWarnings(data);

    return message.reply(
      reply(client, '#06d6a0', `✅ Cleared **${had}** warning(s) for **${target.username}**!`)
    );
  },
};

/* =========================
   PURGE / CLEAR
   ========================= */

const purgeCmd = {
  name: 'purge',
  aliases: ['clear'],
  async execute(message, args, client) {
    if (!message.guild) {
      return message.reply(reply(client, '#e63946', '❌ This command can only be used in a server.'));
    }
    if (!message.member?.permissions.has(PermissionFlagsBits.ManageMessages)) {
      return message.reply(reply(client, '#e63946', '❌ You need **Manage Messages** permission.'));
    }
    if (!message.channel.bulkDelete) {
      return message.reply(reply(client, '#e63946', '❌ I can\'t purge in this channel type.'));
    }

    const amount = parseInt(args[0], 10);
    if (!Number.isInteger(amount) || amount < 1 || amount > 100) {
      return message.reply(reply(client, '#f4a261', '❌ Usage: `m.purge <1-100> [@user]`'));
    }

    const mention = message.mentions.users.first();

    try {
      const fetched = await message.channel.messages.fetch({
        limit: mention ? 100 : Math.min(amount + 1, 100),
      });

      let targets = [...fetched.values()];
      if (mention) targets = targets.filter((m) => m.author.id === mention.id);
      targets = targets.slice(0, amount);

      if (targets.length === 0) {
        return message.channel.send({
          embeds: [client.sicEmbed('#f4a261').setDescription('❌ No matching messages to delete.')],
        });
      }

      let deletedCount = 0;
      if (targets.length === 1) {
        await targets[0].delete();
        deletedCount = 1;
      } else {
        const deleted = await message.channel.bulkDelete(targets, true);
        deletedCount = deleted.size;
      }

      const note = mention ? ` from **${mention.username}**` : '';
      const embed = client
        .sicEmbed('#06d6a0')
        .setDescription(`🧹 Deleted **${deletedCount}** message(s)${note}.`)
        .setTimestamp();

      return message.channel.send({ embeds: [embed] });
    } catch (err) {
      console.error('[purge]', err.message);
      return message.reply(
        reply(client, '#e63946', '❌ Failed to purge. Messages older than 14 days can\'t be bulk deleted.')
      );
    }
  },
};

/* =========================
   SLOWMODE
   ========================= */

const slowmodeCmd = {
  name: 'slowmode',
  aliases: ['slow'],
  async execute(message, args, client) {
    if (!message.guild) {
      return message.reply(reply(client, '#e63946', '❌ This command can only be used in a server.'));
    }
    if (!message.member?.permissions.has(PermissionFlagsBits.ManageChannels)) {
      return message.reply(reply(client, '#e63946', '❌ You need **Manage Channels** permission.'));
    }

    const parsed = args[0]?.toLowerCase() === 'off' ? { ms: 0, label: 'off' } : parseTime(args[0]);
    if (!parsed || parsed.ms > 6 * 60 * 60 * 1000) {
      return message.reply(
        reply(client, '#f4a261', '❌ Usage: `m.slowmode <time>` (e.g. `5s`, `10s`, `1m`) or `m.slowmode off`')
      );
    }

    try {
      const seconds = Math.floor(parsed.ms / 1000);
      await message.channel.setRateLimitPerUser(seconds, `By ${message.author.tag}`);

      const embed = client
        .sicEmbed('#00b4d8')
        .setDescription(
          seconds === 0
            ? '✅ Slowmode is now **off**.'
            : `🐌 Slowmode set to **${parsed.label}** (${seconds}s per message).`
        )
        .setTimestamp();
      return message.reply({ embeds: [embed] });
    } catch {
      return message.reply(reply(client, '#e63946', '❌ Failed to set slowmode. Do I have permission?'));
    }
  },
};

/* =========================
   UNBAN
   ========================= */

const unbanCmd = {
  name: 'unban',
  async execute(message, args, client) {
    if (!message.guild) {
      return message.reply(reply(client, '#e63946', '❌ This command can only be used in a server.'));
    }
    if (!message.member?.permissions.has(PermissionFlagsBits.BanMembers)) {
      return message.reply(reply(client, '#e63946', '❌ You need **Ban Members** permission.'));
    }

    const userId = args[0];
    if (!/^\d{17,20}$/.test(userId || '')) {
      return message.reply(reply(client, '#f4a261', '❌ Usage: `m.unban <user ID> [reason]`'));
    }

    const reason = args.slice(1).join(' ') || 'No reason provided';

    try {
      const bans = await message.guild.bans.fetch();
      const ban = bans.get(userId);
      if (!ban) {
        return message.reply(reply(client, '#f4a261', '❌ That user is not banned.'));
      }

      await message.guild.members.unban(userId, reason);

      const embed = client
        .sicEmbed('#06d6a0')
        .setTitle('🔓 Member Unbanned')
        .addFields(
          { name: 'User', value: `${ban.user.tag}`, inline: true },
          { name: 'Reason', value: reason, inline: true },
          { name: 'Moderator', value: message.author.tag, inline: true }
        )
        .setTimestamp();
      return message.reply({ embeds: [embed] });
    } catch (err) {
      console.error('[unban]', err.message);
      return message.reply(reply(client, '#e63946', '❌ Failed to unban. Do I have permission?'));
    }
  },
};

module.exports = kickCmd;
module.exports.extra = [
  banCmd,
  muteCmd,
  unmuteCmd,
  warnCmd,
  warningsCmd,
  clearwarnsCmd,
  purgeCmd,
  slowmodeCmd,
  unbanCmd,
];
