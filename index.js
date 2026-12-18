const { Client, GatewayIntentBits, Collection, EmbedBuilder } = require('discord.js');
const fs = require('fs');
require('dotenv').config();
const express = require("express");
const app = express();

app.use(express.json());

const client = new Client({
  intents: [
    GatewayIntentBits.Guilds,
    GatewayIntentBits.GuildMessages,
    GatewayIntentBits.MessageContent,
    GatewayIntentBits.GuildMembers,
    GatewayIntentBits.DirectMessages,
  ],
});

client.commands = new Collection();
client.PREFIX = process.env.PREFIX || 'm.';
client.OWNER_ID = process.env.OWNER_ID || '1101862076839886971';

// Maintenance state
client.maintenance = {
  active: false,
  timed: false,
  endsAt: null,
  duration: null,
  timer: null,
  locked: false,
};

// Set by the Bootloader via POST /control (command: stopservices)
client.servicesStopped = false;

// Load all command files
const path = require('path');
const commandsDir = path.join(__dirname, 'commands');
const commandFiles = fs.readdirSync(commandsDir).filter(f => f.endsWith('.js'));
for (const file of commandFiles) {
  const cmd = require(`./commands/${file}`);
  if (!cmd || !cmd.name || typeof cmd.execute !== 'function') {
    console.warn(`⚠️ Skipping ${file}: not a command (missing name/execute)`);
    continue;
  }
  client.commands.set(cmd.name, cmd);
  if (cmd.aliases) cmd.aliases.forEach(a => client.commands.set(a, cmd));
  if (cmd.extra) cmd.extra.forEach(e => {
    client.commands.set(e.name, e);
    if (e.aliases) e.aliases.forEach(a => client.commands.set(a, e));
  });
}

// SIC Corp embed footer helper
client.sicEmbed = (color = '#5865F2') =>
  new EmbedBuilder()
    .setColor(color)
    .setFooter({ text: 'SIC Corporation • Mobby Bot', iconURL: 'https://i.imgur.com/4M34hi2.png' });

// Maintenance check helper
client.isMaintenanceActive = () => {
  if (!client.maintenance.active) return false;
  if (client.maintenance.timed && client.maintenance.endsAt) {
    if (Date.now() >= client.maintenance.endsAt) {
      client.maintenance.active = false;
      client.maintenance.timed = false;
      client.maintenance.endsAt = null;
      client.maintenance.duration = null;
      client.maintenance.locked = false;
      return false;
    }
  }
  return true;
};

// Keep bot status in sync with maintenance / stopped services
client.syncPresence = async () => {
  const mt = client.isMaintenanceActive();
  const stopped = !!client.servicesStopped;
  const status = stopped ? 'dnd' : mt ? 'idle' : 'online';
  const name = stopped
    ? '⛔ Services Disabled'
    : mt
      ? '🚧 Maintenance Mode'
      : 'm.help | SIC Corp';
  const type = stopped || mt ? 0 : 3; // 0 = Playing, 3 = Watching
  await client.user?.setPresence({ status, activities: [{ name, type }] });
};

// Bootloader control API (same contract as SkyCord)
app.use('/control', require('./routes/control')(client));

client.on('ready', () => {
  console.log(`✅ Mobby is online as ${client.user.tag}`);
  client.syncPresence();
});

// Auto-mod
const { handleAutoMod } = require('./utils/automod');

client.on('messageCreate', async (message) => {
  if (message.author.bot) return;

  // Services stopped by the Bootloader — stay silent unless owner
  if (client.servicesStopped && message.author.id !== client.OWNER_ID) return;

  const prefixed = message.content.startsWith(client.PREFIX);
  const args = prefixed ? message.content.slice(client.PREFIX.length).trim().split(/ +/) : [];
  const commandName = prefixed ? args.shift().toLowerCase() : '';

  // Maintenance check — only "m.mt off" is seen; all other commands are blocked
  if (client.isMaintenanceActive()) {
    const mt = client.maintenance;
    const isOwner = message.author.id === client.OWNER_ID;
    const isMtOff = prefixed && commandName === 'mt' && args[0]?.toLowerCase() === 'off';

    if (!(isOwner && isMtOff)) {
      if (!prefixed) return;
      const endLine = mt.timed && mt.endsAt
        ? `\n⏱️ Maintenance ends <t:${Math.floor(mt.endsAt / 1000)}:f> (<t:${Math.floor(mt.endsAt / 1000)}:R>)`
        : '';
      return message.reply(`Message not Delivered - Maintenance Mode On${endLine}`);
    }
  } else {
    // Auto-mod (runs only when maintenance is off)
    await handleAutoMod(message, client);
  }

  if (!prefixed) return;

  const command = client.commands.get(commandName);
  if (!command) return;

  try {
    await command.execute(message, args, client);
  } catch (err) {
    console.error(err);
    const embed = client.sicEmbed('#e63946')
      .setTitle('❌ Error')
      .setDescription('Something went wrong running that command.');
    message.reply({ embeds: [embed] });
  }
});

// Single web server on Render's PORT (Render only routes traffic here)
client.login(process.env.DISCORD_TOKEN);

app.get("/", (req, res) => {
    res.send("Mobby is alive");
});

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => {
    console.log("Web server running on " + PORT);
});

// Report status to the Mobby-Bootloader control plane (optional)
const BOOTLOADER_URL = (process.env.BOOTLOADER_URL || '').replace(/\/+$/, '');
if (BOOTLOADER_URL) {
  const reportHeartbeat = async () => {
    if (!client.isReady()) return;
    try {
      await fetch(`${BOOTLOADER_URL}/heartbeat`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${process.env.BOOTLOADER_KEY || ''}`,
        },
        body: JSON.stringify({
          id: 'mobby',
          name: 'Mobby',
          status: client.servicesStopped ? 'dnd' : client.isMaintenanceActive() ? 'maintenance' : 'online',
          maintenance: client.isMaintenanceActive(),
          maintenanceEndsAt: client.maintenance.endsAt,
          maintenanceLocked: !!client.maintenance.locked,
          servicesStopped: !!client.servicesStopped,
          prefix: client.PREFIX,
          ping: client.ws.ping,
          uptime: Math.floor(process.uptime()),
          guilds: client.guilds.cache.size,
        }),
      });
    } catch (err) {
      console.error('[heartbeat]', err.message);
    }
  };

  client.once('ready', () => reportHeartbeat());
  setInterval(reportHeartbeat, 30000);
}
