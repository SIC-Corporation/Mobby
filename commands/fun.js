const https = require('https');

function fetchJSON(url) {
  return new Promise((resolve, reject) => {
    https.get(url, { headers: { 'User-Agent': 'Mobby-Bot/1.0' } }, res => {
      let data = '';
      res.on('data', d => data += d);
      res.on('end', () => { try { resolve(JSON.parse(data)); } catch { reject(new Error('Parse error')); } });
    }).on('error', reject);
  });
}

const EIGHT_BALL = [
  '✅ It is certain.', '✅ It is decidedly so.', '✅ Without a doubt.',
  '✅ Yes, definitely!', '✅ You may rely on it.', '✅ As I see it, yes.',
  '✅ Most likely.', '✅ Outlook good.', '✅ Yes!', '✅ Signs point to yes.',
  '⚠️ Reply hazy, try again.', '⚠️ Ask again later.', '⚠️ Better not tell you now.',
  '⚠️ Cannot predict now.', '⚠️ Concentrate and ask again.',
  '❌ Don\'t count on it.', '❌ My reply is no.', '❌ My sources say no.',
  '❌ Outlook not so good.', '❌ Very doubtful.',
];

const TRIVIA = [
  { q: 'What is the capital of France?', a: 'paris' },
  { q: 'How many sides does a hexagon have?', a: '6' },
  { q: 'What planet is closest to the sun?', a: 'mercury' },
  { q: 'What is 12 x 12?', a: '144' },
  { q: 'Who wrote Romeo and Juliet?', a: 'shakespeare' },
  { q: 'What is the largest ocean?', a: 'pacific' },
  { q: 'What gas do plants absorb?', a: 'carbon dioxide' },
  { q: 'How many continents are there?', a: '7' },
  { q: 'What is the fastest land animal?', a: 'cheetah' },
  { q: 'What color is the sky on a clear day?', a: 'blue' },
];

const SLOTS = ['🍒', '🍋', '🍊', '🍇', '⭐', '💎', '🎰'];

const eightBallCmd = {
  name: '8ball',
  async execute(message, args, client) {
    if (!args.length)
      return message.reply({ embeds: [client.sicEmbed('#f4a261').setDescription('❌ Ask a question! `m.8ball <question>`')] });

    const question = args.join(' ');
    const answer = EIGHT_BALL[Math.floor(Math.random() * EIGHT_BALL.length)];

    const embed = client.sicEmbed('#5865F2')
      .setTitle('🎱 Magic 8-Ball')
      .addFields(
        { name: '❓ Question', value: question },
        { name: '🎱 Answer', value: answer }
      )
      .setTimestamp();
    message.reply({ embeds: [embed] });
  }
};

const triviaCmd = {
  name: 'trivia',
  async execute(message, args, client) {
    const q = TRIVIA[Math.floor(Math.random() * TRIVIA.length)];

    const embed = client.sicEmbed('#00b4d8')
      .setTitle('🧠 Trivia Time!')
      .setDescription(`**${q.q}**\n\nYou have **15 seconds** to answer!`)
      .setTimestamp();
    await message.reply({ embeds: [embed] });

    const filter = m => m.author.id === message.author.id;
    try {
      const collected = await message.channel.awaitMessages({ filter, max: 1, time: 15000, errors: ['time'] });
      const answer = collected.first().content.trim().toLowerCase();

      if (answer.includes(q.a)) {
        const win = client.sicEmbed('#06d6a0')
          .setTitle('✅ Correct!')
          .setDescription(`Nice one **${message.author.username}**! The answer was **${q.a}**. You earned **+50 coins**!`);
        const { addCoins } = require('../utils/economy');
        addCoins(message.author.id, 50);
        message.channel.send({ embeds: [win] });
      } else {
        const lose = client.sicEmbed('#e63946')
          .setTitle('❌ Wrong!')
          .setDescription(`The correct answer was **${q.a}**. Better luck next time!`);
        message.channel.send({ embeds: [lose] });
      }
    } catch {
      const timeout = client.sicEmbed('#f4a261')
        .setTitle('⏱️ Time\'s up!')
        .setDescription(`The correct answer was **${q.a}**!`);
      message.channel.send({ embeds: [timeout] });
    }
  }
};

const memeCmd = {
  name: 'meme',
  async execute(message, args, client) {
    try {
      const data = await fetchJSON('https://meme-api.com/gimme');
      const embed = client.sicEmbed('#5865F2')
        .setTitle(`😂 ${data.title}`)
        .setImage(data.url)
        .addFields(
          { name: '👍 Upvotes', value: `${data.ups}`, inline: true },
          { name: '📌 Subreddit', value: `r/${data.subreddit}`, inline: true }
        )
        .setTimestamp();
      message.reply({ embeds: [embed] });
    } catch {
      message.reply({ embeds: [client.sicEmbed('#e63946').setDescription('❌ Couldn\'t fetch a meme right now, try again!')] });
    }
  }
};

const rpsCmd = {
  name: 'rps',
  async execute(message, args, client) {
    const choices = ['rock', 'paper', 'scissors'];
    const userChoice = args[0]?.toLowerCase();
    if (!choices.includes(userChoice))
      return message.reply({ embeds: [client.sicEmbed('#f4a261').setDescription('❌ Usage: `m.rps rock/paper/scissors`')] });

    const botChoice = choices[Math.floor(Math.random() * choices.length)];
    const emojis = { rock: '🪨', paper: '📄', scissors: '✂️' };

    let result, color;
    if (userChoice === botChoice) { result = "It's a tie! 🤝"; color = '#f4a261'; }
    else if (
      (userChoice === 'rock' && botChoice === 'scissors') ||
      (userChoice === 'paper' && botChoice === 'rock') ||
      (userChoice === 'scissors' && botChoice === 'paper')
    ) { result = 'You win! 🎉'; color = '#06d6a0'; const { addCoins } = require('../utils/economy'); addCoins(message.author.id, 25); }
    else { result = 'Mobby wins! 🤖'; color = '#e63946'; }

    const embed = client.sicEmbed(color)
      .setTitle('✂️ Rock Paper Scissors')
      .addFields(
        { name: 'Your Choice', value: `${emojis[userChoice]} ${userChoice}`, inline: true },
        { name: 'Mobby\'s Choice', value: `${emojis[botChoice]} ${botChoice}`, inline: true },
        { name: 'Result', value: result, inline: false }
      )
      .setTimestamp();
    message.reply({ embeds: [embed] });
  }
};

const slotsCmd = {
  name: 'slots',
  async execute(message, args, client) {
    const { getUser, removeCoins, addCoins } = require('../utils/economy');
    const user = getUser(message.author.id);
    const bet = 20;

    if (user.coins < bet)
      return message.reply({ embeds: [client.sicEmbed('#e63946').setDescription(`❌ You need at least **${bet} coins** to spin! You have **${user.coins}**.`)] });

    removeCoins(message.author.id, bet);

    const spin = () => SLOTS[Math.floor(Math.random() * SLOTS.length)];
    const s1 = spin(), s2 = spin(), s3 = spin();
    const result = `${s1} | ${s2} | ${s3}`;

    let outcome, color, winAmount = 0;
    if (s1 === s2 && s2 === s3) {
      winAmount = s1 === '💎' ? bet * 10 : bet * 5;
      addCoins(message.author.id, winAmount);
      outcome = `🎉 JACKPOT! You won **${winAmount} coins**!`;
      color = '#06d6a0';
    } else if (s1 === s2 || s2 === s3 || s1 === s3) {
      winAmount = bet * 2;
      addCoins(message.author.id, winAmount);
      outcome = `✅ Two of a kind! You won **${winAmount} coins**!`;
      color = '#00b4d8';
    } else {
      outcome = `❌ No match. You lost **${bet} coins**.`;
      color = '#e63946';
    }

    const newBal = getUser(message.author.id).coins;
    const embed = client.sicEmbed(color)
      .setTitle('🎰 Slot Machine')
      .setDescription(`**${result}**\n\n${outcome}`)
      .addFields({ name: '💰 Balance', value: `${newBal} coins`, inline: true })
      .setTimestamp();
    message.reply({ embeds: [embed] });
  }
};

const coinflipCmd = {
  name: 'coinflip',
  aliases: ['cf'],
  async execute(message, args, client) {
    const result = Math.random() < 0.5 ? '🪙 Heads!' : '🪙 Tails!';
    const embed = client
      .sicEmbed('#f4a261')
      .setTitle('🪙 Coin Flip')
      .setDescription(`**${result}**`)
      .setTimestamp();
    return message.reply({ embeds: [embed] });
  }
};

const rollCmd = {
  name: 'roll',
  aliases: ['dice'],
  async execute(message, args, client) {
    const input = (args[0] || '1d6').toLowerCase();
    const match = input.match(/^(\d{1,2})?d(\d{1,4})$/);
    if (!match) {
      return message.reply({ embeds: [client.sicEmbed('#f4a261').setDescription('❌ Usage: `m.roll` or `m.roll 2d6` (1-10 dice, up to 1000 sides)')] });
    }

    const count = match[1] ? parseInt(match[1], 10) : 1;
    const sides = parseInt(match[2], 10);
    if (count < 1 || count > 10 || sides < 2 || sides > 1000) {
      return message.reply({ embeds: [client.sicEmbed('#f4a261').setDescription('❌ Use 1-10 dice with 2-1000 sides.')] });
    }

    const rolls = Array.from({ length: count }, () => 1 + Math.floor(Math.random() * sides));
    const total = rolls.reduce((a, b) => a + b, 0);

    const embed = client.sicEmbed('#5865F2')
      .setTitle(`🎲 Rolling ${count}d${sides}`)
      .setDescription(rolls.map(r => `\`${r}\``).join(' + '))
      .addFields({ name: 'Total', value: `**${total}**`, inline: true })
      .setTimestamp();
    return message.reply({ embeds: [embed] });
  }
};

const chooseCmd = {
  name: 'choose',
  aliases: ['pick'],
  async execute(message, args, client) {
    const raw = args.join(' ').trim();
    if (!raw) {
      return message.reply({ embeds: [client.sicEmbed('#f4a261').setDescription('❌ Usage: `m.choose pizza | burger | sushi`')] });
    }

    const options = raw.split('|').map(o => o.trim()).filter(Boolean);
    if (options.length < 2) {
      return message.reply({ embeds: [client.sicEmbed('#f4a261').setDescription('❌ Give me at least 2 options separated with `|`.')] });
    }

    const choice = options[Math.floor(Math.random() * options.length)];
    const embed = client.sicEmbed('#06d6a0')
      .setTitle('🤔 Mobby chooses...')
      .setDescription(`**${choice}**`)
      .setTimestamp();
    return message.reply({ embeds: [embed] });
  }
};

const rateCmd = {
  name: 'rate',
  async execute(message, args, client) {
    const thing = args.join(' ').trim();
    if (!thing) {
      return message.reply({ embeds: [client.sicEmbed('#f4a261').setDescription('❌ Usage: `m.rate <something>`')] });
    }

    const score = Math.floor(Math.random() * 11);
    const bar = '█'.repeat(score) + '░'.repeat(10 - score);
    const embed = client.sicEmbed('#5865F2')
      .setTitle('📊 Mobby Rating')
      .setDescription(`I rate **${thing.slice(0, 200)}** a **${score}/10**\n\`${bar}\``)
      .setTimestamp();
    return message.reply({ embeds: [embed] });
  }
};

const JOKES = [
  'Why do programmers prefer dark mode? Because light attracts bugs! 🐛',
  'I told my computer I needed a break... it said "No problem, I\'ll go to sleep." 😴',
  'Why did the scarecrow win an award? He was outstanding in his field! 🌾',
  'What do you call a fake noodle? An impasta! 🍝',
  'Why don\'t skeletons fight each other? They don\'t have the guts! 💀',
  'I would tell you a UDP joke, but you might not get it. 📡',
  'Why was the math book sad? It had too many problems. 📚',
  'What do you call a bear with no teeth? A gummy bear! 🐻',
];

const jokeCmd = {
  name: 'joke',
  async execute(message, args, client) {
    const joke = JOKES[Math.floor(Math.random() * JOKES.length)];
    const embed = client.sicEmbed('#f4a261')
      .setTitle('😂 Random Joke')
      .setDescription(joke)
      .setTimestamp();
    return message.reply({ embeds: [embed] });
  }
};

module.exports = eightBallCmd;
module.exports.extra = [
  triviaCmd, memeCmd, rpsCmd, slotsCmd,
  coinflipCmd, rollCmd, chooseCmd, rateCmd, jokeCmd,
];
