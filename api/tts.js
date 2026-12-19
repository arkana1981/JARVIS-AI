const API = 'https://api.elevenlabs.io/v1';
const DEFAULT_MODEL = 'eleven_flash_v2_5';
const DEFAULT_VOICE = 'x8syuETaTA9JYwAbE2JM';

const UNSPEAKABLE_RE = /[\u{1F000}-\u{1FAFF}\u2600-\u27BF\u2190-\u21FF\u2B00-\u2BFF\uFE00-\uFE0F\u200D\u2122\u2139\u2049\u203C]+/gu;

function cleanForSpeech(text) {
  return String(text || '')
    .replace(UNSPEAKABLE_RE, ' ')
    .replace(/[ \t]{2,}/g, ' ')
    .trim();
}

export default async function handler(req, res) {
  if (req.method === 'OPTIONS') {
    res.setHeader('Access-Control-Allow-Methods', 'POST, OPTIONS');
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
    return res.status(204).end();
  }
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  const expectedPin = process.env.JARVIS_PIN;
  const apiKey = process.env.ELEVENLABS_API_KEY;
  if (!apiKey) {
    return res.status(501).json({ error: 'ELEVENLABS_API_KEY belum diset di Vercel.' });
  }

  const { text, pin, voiceId, model } = req.body || {};
  if (expectedPin && String(pin || '') !== String(expectedPin)) {
    return res.status(401).json({ error: 'PIN tidak valid.' });
  }

  const cleanText = cleanForSpeech(text);
  if (!cleanText) {
    return res.status(400).json({ error: 'Teks kosong setelah dibersihkan.' });
  }

  const chosenVoice = (voiceId || process.env.ELEVENLABS_VOICE_ID || DEFAULT_VOICE).trim();
  const chosenModel = (model || process.env.ELEVENLABS_MODEL || DEFAULT_MODEL).trim();

  try {
    const r = await fetch(
      `${API}/text-to-speech/${encodeURIComponent(chosenVoice)}/stream?output_format=mp3_44100_128`,
      {
        method: 'POST',
        headers: {
          'xi-api-key': apiKey,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          text: cleanText,
          model_id: chosenModel,
          voice_settings: { stability: 0.5, similarity_boost: 0.75 },
        }),
      }
    );

    if (!r.ok) {
      const errText = await r.text().catch(() => '');
      return res.status(r.status).json({ error: errText.slice(0, 200) || 'ElevenLabs error' });
    }

    const audioBuf = Buffer.from(await r.arrayBuffer());
    res.setHeader('Content-Type', 'audio/mpeg');
    res.setHeader('Cache-Control', 'no-store');
    return res.status(200).send(audioBuf);
  } catch (err) {
    return res.status(502).json({ error: err?.message || 'Gagal menghubungi ElevenLabs' });
  }
}
