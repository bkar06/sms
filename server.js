require('dotenv').config();
const express = require('express');
const crypto = require('crypto');
const path = require('path');

const env = process.env;
const PORT = env.PORT || 3000;
const CC = env.DEFAULT_COUNTRY_CODE || '+91';
const MAX = Number(env.MAX_RECIPIENTS) || 200;
const DELAY = Number(env.SEND_DELAY_MS) || 1100;
const SENDER = env.TWILIO_MESSAGING_SERVICE_SID
  ? { messagingServiceSid: env.TWILIO_MESSAGING_SERVICE_SID }
  : { from: env.TWILIO_FROM };
const hasCreds = env.TWILIO_ACCOUNT_SID && env.TWILIO_AUTH_TOKEN &&
  (env.TWILIO_FROM || env.TWILIO_MESSAGING_SERVICE_SID);
const DRY_RUN = env.DRY_RUN === 'true' || !hasCreds;

// Password optional hai: khali chhodo to login nahi maanga jayega (sirf apne computer par chalta hai).
const NEEDS_PASSWORD = Boolean(env.ADMIN_PASSWORD);
const client = DRY_RUN ? null : require('twilio')(env.TWILIO_ACCOUNT_SID, env.TWILIO_AUTH_TOKEN);

const app = express();
app.use(express.json({ limit: '1mb' }));
app.use(express.static(path.join(__dirname, 'public')));

// ---- helpers ----
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const safeEq = (a, b) => {
  const x = Buffer.from(String(a)), y = Buffer.from(String(b));
  return x.length === y.length && crypto.timingSafeEqual(x, y);
};
const auth = (req, res, next) =>
  !NEEDS_PASSWORD || safeEq(req.get('x-admin-password') || '', env.ADMIN_PASSWORD)
    ? next()
    : res.status(401).json({ error: 'Wrong password' });

// 10-digit / 0-prefixed / country-code numbers -> E.164 (+919876543210)
function normalize(raw) {
  let n = String(raw).replace(/[\s\-().]/g, '');
  const cc = CC.replace('+', '');
  if (/^\d{10}$/.test(n)) n = CC + n;
  else if (/^0\d{10}$/.test(n)) n = CC + n.slice(1);
  else if (/^\d+$/.test(n) && n.startsWith(cc) && n.length === cc.length + 10) n = '+' + n;
  return /^\+[1-9]\d{7,14}$/.test(n) ? n : null;
}

// Each line: "9876543210" or "Rahul,9876543210" or "num1, num2"
function parseRecipients(text) {
  const seen = new Set(), valid = [], invalid = [];
  for (const line of String(text).split(/\r?\n/)) {
    if (!line.trim()) continue;
    const parts = line.split(/[,;\t]/).map((s) => s.trim()).filter(Boolean);
    const numbers = parts.map(normalize).filter(Boolean);
    const name = parts.find((p) => !normalize(p)) || '';
    if (!numbers.length) { invalid.push(line.trim()); continue; }
    for (const number of numbers) {
      if (seen.has(number)) continue;
      seen.add(number);
      valid.push({ number, name: numbers.length === 1 ? name : '' });
    }
  }
  return { valid, invalid };
}

// ---- sending ----
const jobs = new Map();

async function runJob(job, list, template) {
  for (const r of list) {
    const body = template.replace(/\{name\}/gi, r.name || '').replace(/ +([,.!])/g, '$1').trim();
    try {
      if (DRY_RUN) await sleep(120);
      else await client.messages.create({ to: r.number, body, ...SENDER });
      job.sent++;
      job.results.push({ number: r.number, status: 'sent' });
    } catch (e) {
      job.failed++;
      job.results.push({ number: r.number, status: 'failed', error: e.message });
    }
    await sleep(DRY_RUN ? 0 : DELAY);
  }
  job.done = true;
  setTimeout(() => jobs.delete(job.id), 60 * 60 * 1000);
}

// ---- routes ----
app.get('/api/config', auth, (req, res) =>
  res.json({ dryRun: DRY_RUN, from: env.TWILIO_FROM || 'Messaging Service', max: MAX }));

app.post('/api/send', auth, (req, res) => {
  const { message, recipients, consent } = req.body || {};
  const text = String(message || '').trim();
  if (!text) return res.status(400).json({ error: 'Message is empty.' });
  if (text.length > 1000) return res.status(400).json({ error: 'Message is too long (max 1000 characters).' });
  if (consent !== true) return res.status(400).json({ error: 'Confirm that recipients agreed to receive this message.' });

  const { valid, invalid } = parseRecipients(recipients);
  if (!valid.length) return res.status(400).json({ error: 'No valid phone numbers found.' });
  if (valid.length > MAX) return res.status(400).json({ error: `Max ${MAX} numbers per batch. You added ${valid.length}.` });

  const job = { id: crypto.randomUUID(), total: valid.length, sent: 0, failed: 0, results: [], done: false };
  jobs.set(job.id, job);
  res.json({ jobId: job.id, total: job.total, invalid });
  runJob(job, valid, text);
});

app.get('/api/jobs/:id', auth, (req, res) => {
  const job = jobs.get(req.params.id);
  return job ? res.json(job) : res.status(404).json({ error: 'Job not found' });
});

const HOST = NEEDS_PASSWORD ? '0.0.0.0' : '127.0.0.1';
app.listen(PORT, HOST, () => {
  console.log(`Bulk SMS Sender chal raha hai: http://localhost:${PORT}`);
  console.log(DRY_RUN ? 'MODE: TEST (asli SMS nahi jayenge)' : `MODE: LIVE (sender: ${env.TWILIO_FROM || 'Messaging Service'})`);
});
