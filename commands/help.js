module.exports = {
  name: 'help',
  aliases: ['commands'],
  async execute(message, args, client) {
    const p = client.PREFIX;

    const embed = client.sicEmbed('#5865F2')
      .setTitle('📖 Mobby — Command List')
      .setDescription(`Prefix: \`${p}\` — Built by **SIC Corporation** • Controlled by the Mobby Bootloader`)
      .setThumbnail(client.user.displayAvatarURL())
      .addFields(
        {
          name: '🤖 AI Chat',
          value: [
            `\`${p}chat <message>\` — Chat with Mobby AI`,
            `\`${p}ask <question>\` — Ask Mobby anything`,
            `\`${p}ai <message>\` — Alias for chat`,
          ].join('\n'),
        },
        {
          name: '🛡️ Moderation',
          value: [
            `\`${p}kick @user [reason]\` — Kick a member`,
            `\`${p}ban @user [reason]\` — Ban a member`,
            `\`${p}mute @user <time> [reason]\` — Timeout a member (s/m/h/d)`,
            `\`${p}unmute @user\` — Remove a timeout`,
            `\`${p}warn @user [reason]\` — Warn a member`,
            `\`${p}warnings [@user]\` — View warnings`,
            `\`${p}clearwarns @user\` — Clear warnings`,
            `\`${p}purge <1-100> [@user]\` — Delete messages`,
            `\`${p}slowmode <time|off>\` — Set channel slowmode`,
            `\`${p}unban <user ID> [reason]\` — Unban a user`,
          ].join('\n'),
        },
        {
          name: '🎉 Fun',
          value: [
            `\`${p}8ball <question>\` — Ask the magic 8-ball`,
            `\`${p}trivia\` — Answer a trivia question (+50 coins)`,
            `\`${p}meme\` — Get a random meme`,
            `\`${p}rps <rock/paper/scissors>\` — Play RPS (+25 coins)`,
            `\`${p}slots\` — Spin the slot machine`,
            `\`${p}coinflip\` — Flip a coin`,
            `\`${p}roll [2d6]\` — Roll dice`,
            `\`${p}choose A | B | C\` — Let Mobby pick`,
            `\`${p}rate <thing>\` — Rate something out of 10`,
            `\`${p}joke\` — Random joke`,
          ].join('\n'),
        },
        {
          name: '💰 Economy',
          value: [
            `\`${p}balance [@user]\` — Check coins`,
            `\`${p}daily\` — Claim daily coins`,
            `\`${p}pay @user <amount>\` — Send coins`,
            `\`${p}shop\` — View the shop`,
            `\`${p}buy <item>\` — Buy an item`,
            `\`${p}inventory [@user]\` — View your items`,
            `\`${p}leaderboard\` — Top 10 richest`,
          ].join('\n'),
        },
        {
          name: '🧰 Utility',
          value: [
            `\`${p}ping\` — Bot latency`,
            `\`${p}avatar [@user]\` — Show an avatar`,
            `\`${p}userinfo [@user]\` — User details`,
            `\`${p}serverinfo\` — Server details`,
            `\`${p}poll <question | A | B>\` — Make a poll`,
            `\`${p}uptime\` — How long Mobby has been online`,
            `\`${p}botinfo\` — Bot information`,
          ].join('\n'),
        },
        {
          name: '🔧 Maintenance (Owner Only)',
          value: [
            `\`${p}mt on/off\` — Toggle maintenance mode`,
            `\`${p}tm <time> on/off\` — Timed maintenance (e.g. \`${p}tm 5m on\`)`,
          ].join('\n'),
        }
      )
      .setTimestamp();

    return message.reply({ embeds: [embed] });
  },
};
