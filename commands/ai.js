const https = require('https');

const SYSTEM_PROMPT =
  'You are Mobby, the energetic AI sidekick of the SIC Corporation Discord server. ' +
  'Keep answers short, friendly and helpful (under 80 words).';

const MAX_PROMPT = 1000;

function postJSON(url, headers, body, timeoutMs = 20000) {
  return new Promise((resolve, reject) => {
    const payload = JSON.stringify(body);

    const req = https.request(
      url,
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Content-Length': Buffer.byteLength(payload),
          ...headers,
        },
      },
      (res) => {
        let data = '';
        res.on('data', (chunk) => (data += chunk));
        res.on('end', () => {
          let parsed = null;
          try {
            parsed = JSON.parse(data);
          } catch {
            // non-JSON response body
          }

          if (res.statusCode < 200 || res.statusCode >= 300) {
            const raw =
              parsed?.error?.message ||
              parsed?.error ||
              data.slice(0, 200) ||
              `HTTP ${res.statusCode}`;
            return reject(new Error(typeof raw === 'string' ? raw : JSON.stringify(raw)));
          }

          resolve(parsed);
        });
      }
    );

    req.setTimeout(timeoutMs, () => req.destroy(new Error('AI request timed out')));
    req.on('error', reject);
    req.write(payload);
    req.end();
  });
}

async function askGemini(prompt) {
  const model = process.env.GEMINI_MODEL || 'gemini-2.5-flash';
  const url =
    `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=` +
    encodeURIComponent(process.env.GEMINI_API_KEY);

  const data = await postJSON(url, {}, {
    systemInstruction: { parts: [{ text: SYSTEM_PROMPT }] },
    contents: [{ role: 'user', parts: [{ text: prompt }] }],
    generationConfig: { temperature: 0.8, maxOutputTokens: 300 },
  });

  const text = data?.candidates?.[0]?.content?.parts
    ?.map((p) => p.text)
    .filter(Boolean)
    .join('\n');

  if (!text) throw new Error('Empty Gemini response');
  return text.trim();
}

async function askOpenAICompatible(url, apiKey, model, prompt) {
  const data = await postJSON(
    url,
    { Authorization: `Bearer ${apiKey}` },
    {
      model,
      messages: [
        { role: 'system', content: SYSTEM_PROMPT },
        { role: 'user', content: prompt },
      ],
      max_tokens: 300,
      temperature: 0.8,
    }
  );

  const text = data?.choices?.[0]?.message?.content;
  if (!text) throw new Error('Empty AI response');
  return text.trim();
}

async function askAI(prompt) {
  if (process.env.GEMINI_API_KEY) {
    return askGemini(prompt);
  }

  if (process.env.GROQ_API_KEY) {
    return askOpenAICompatible(
      'https://api.groq.com/openai/v1/chat/completions',
      process.env.GROQ_API_KEY,
      process.env.GROQ_MODEL || 'llama-3.3-70b-versatile',
      prompt
    );
  }

  if (process.env.OPENAI_API_KEY) {
    return askOpenAICompatible(
      'https://api.openai.com/v1/chat/completions',
      process.env.OPENAI_API_KEY,
      process.env.OPENAI_MODEL || 'gpt-4o-mini',
      prompt
    );
  }

  if (process.env.HF_API_KEY) {
    return askOpenAICompatible(
      'https://router.huggingface.co/v1/chat/completions',
      process.env.HF_API_KEY,
      process.env.HF_MODEL || 'meta-llama/Llama-3.1-8B-Instruct',
      prompt
    );
  }

  throw new Error('NO_AI_KEY');
}

const aiCmd = {
  name: 'chat',
  aliases: ['ask', 'ai'],
  async execute(message, args, client) {
    const prompt = args.join(' ').trim();

    if (!prompt) {
      return message.reply({
        embeds: [
          client
            .sicEmbed('#f4a261')
            .setDescription('❌ Usage: `m.chat <message>` or `m.ask <question>`'),
        ],
      });
    }

    if (prompt.length > MAX_PROMPT) {
      return message.reply({
        embeds: [
          client
            .sicEmbed('#f4a261')
            .setDescription(`❌ Message too long! Keep it under **${MAX_PROMPT}** characters.`),
        ],
      });
    }

    await message.channel.sendTyping().catch(() => {});

    try {
      let answer = await askAI(prompt);
      if (answer.length > 3800) answer = answer.slice(0, 3797) + '...';

      const embed = client
        .sicEmbed('#5865F2')
        .setTitle('🤖 Mobby AI')
        .setDescription(answer)
        .setTimestamp();

      return message.reply({ embeds: [embed] });
    } catch (err) {
      console.error('[AI]', err.message);

      const description =
        err.message === 'NO_AI_KEY'
          ? '❌ No AI key is configured on this bot. Set one of `GEMINI_API_KEY`, `GROQ_API_KEY`, `OPENAI_API_KEY` or `HF_API_KEY` in Render.'
          : `❌ AI request failed: ${String(err.message).slice(0, 300)}`;

      return message.reply({
        embeds: [client.sicEmbed('#e63946').setDescription(description)],
      });
    }
  },
};

module.exports = aiCmd;
