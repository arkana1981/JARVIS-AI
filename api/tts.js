// api/tts.js — Vercel Serverless Fish Audio (Fish AI) TTS Proxy
const FISH_API_URL = 'https://api.fish.audio/v1/tts';
const DEFAULT_REFERENCE_ID = '7c1a7dc37829497593ab4db29eed387c';
const DEFAULT_MODEL = 's1';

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
  const apiKey = process.env.FISH_AUDIO_API_KEY;
  if (!apiKey) {
    return res.status(501).json({ error: 'FISH_AUDIO_API_KEY belum diset di Vercel.' });
  }

  const { text, pin, referenceId } = req.body || {};
  if (expectedPin && String(pin || '') !== String(expectedPin)) {
    return res.status(401).json({ error: 'PIN tidak valid.' });
  }

  const cleanText = cleanForSpeech(text);
  if (!cleanText) {
    return res.status(400).json({ error: 'Teks kosong setelah dibersihkan.' });
  }

  const chosenRef = (
    referenceId ||
    process.env.FISH_AUDIO_REFERENCE_ID ||
    DEFAULT_REFERENCE_ID
  ).trim();
  const chosenModel = (process.env.FISH_AUDIO_MODEL || DEFAULT_MODEL).trim();

  try {
    const r = await fetch(FISH_API_URL, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${apiKey}`,
        'Content-Type': 'application/json',
        model: chosenModel,
      },
      body: JSON.stringify({
        text: cleanText,
        reference_id: chosenRef,
        format: 'mp3',
        latency: 'balanced',
      }),
    });

    if (!r.ok) {
      const errText = await r.text().catch(() => '');
      return res.status(r.status).json({ error: errText.slice(0, 200) || 'Fish Audio error' });
    }

    const audioBuf = Buffer.from(await r.arrayBuffer());
    res.setHeader('Content-Type', 'audio/mpeg');
    res.setHeader('Cache-Control', 'no-store');
    return res.status(200).send(audioBuf);
  } catch (err) {
    return res.status(502).json({ error: err?.message || 'Gagal menghubungi Fish Audio' });
  }
}
