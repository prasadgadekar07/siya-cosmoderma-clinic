const express = require('express');
const rateLimit = require('express-rate-limit');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const app = express();
const PORT = process.env.PORT || 3000;
const { ADMIN_PIN, DOCTOR_TOKEN_SECRET, DATABASE_URL, TRUST_PROXY } = process.env;
if (!ADMIN_PIN || !DOCTOR_TOKEN_SECRET) {
  throw new Error('Set ADMIN_PIN and DOCTOR_TOKEN_SECRET in your environment or .env file');
}

// Set TRUST_PROXY=1 when hosted behind a proxy (Render, Railway, etc.)
if (TRUST_PROXY) app.set('trust proxy', Number(TRUST_PROXY));
app.use(express.json({ limit: '50kb' }));
app.use(express.static(path.join(__dirname, 'public'))); // only public files

// ---------- Database (SQLite locally, PostgreSQL if DATABASE_URL is set) ----------
let query; // query(sql with ? placeholders, params) -> Promise<rows>

async function initDatabase() {
  if (DATABASE_URL) {
    const { Pool } = require('pg');
    const pool = new Pool({ connectionString: DATABASE_URL, ssl: { rejectUnauthorized: false } });
    query = async (sql, params = []) => {
      let i = 0;
      const { rows } = await pool.query(sql.replace(/\?/g, () => `$${++i}`), params);
      return rows;
    };
  } else {
    const sqlite3 = require('sqlite3');
    const db = new sqlite3.Database(path.join(__dirname, 'clinic.db'));
    query = (sql, params = []) => new Promise((resolve, reject) => {
      db.all(sql, params, (err, rows) => (err ? reject(err) : resolve(rows)));
    });
  }

  const id = DATABASE_URL ? 'SERIAL PRIMARY KEY' : 'INTEGER PRIMARY KEY AUTOINCREMENT';
  await query(`CREATE TABLE IF NOT EXISTS appointments (
    id ${id}, passId TEXT UNIQUE NOT NULL, name TEXT NOT NULL, phone TEXT NOT NULL,
    protocol TEXT NOT NULL, date TEXT NOT NULL, slot TEXT NOT NULL, notes TEXT,
    fee INTEGER DEFAULT 800, status TEXT DEFAULT 'Pending',
    createdAt TIMESTAMP DEFAULT CURRENT_TIMESTAMP)`);
  await query(`CREATE TABLE IF NOT EXISTS prescriptions (
    id ${id}, rxId TEXT UNIQUE NOT NULL, date TEXT NOT NULL, patientName TEXT NOT NULL,
    ageGender TEXT, phone TEXT, diagnosis TEXT, medicationsJson TEXT, advice TEXT,
    followUpDate TEXT, createdAt TIMESTAMP DEFAULT CURRENT_TIMESTAMP)`);
}

// ---------- Helpers ----------
const text = (v, max = 200) => String(v ?? '').trim().slice(0, max);
const today = () => new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Kolkata' });
const hmac = (v) => crypto.createHmac('sha256', DOCTOR_TOKEN_SECRET).update(v).digest('base64url');
const safeEqual = (a, b) => {
  const x = Buffer.from(a);
  const y = Buffer.from(b);
  return x.length === y.length && crypto.timingSafeEqual(x, y);
};
const handle = (fn) => (req, res) => fn(req, res).catch((err) => {
  console.error(err);
  res.status(500).json({ error: 'Server error' });
});

function requireDoctorAuth(req, res, next) {
  const [payload, sig] = (req.headers.authorization || '').replace(/^Bearer /, '').split('.');
  if (payload && sig && safeEqual(sig, hmac(payload))) {
    const { iat } = JSON.parse(Buffer.from(payload, 'base64url'));
    if (Date.now() - iat < 12 * 60 * 60 * 1000) return next();
  }
  res.status(401).json({ error: 'Unauthorized' });
}

const limiter = (limit) => rateLimit({ windowMs: 15 * 60 * 1000, limit });

// ---------- Doctor login ----------
app.post('/api/doctor/login', limiter(5), (req, res) => {
  if (!safeEqual(text(req.body?.passcode), ADMIN_PIN)) {
    return res.status(401).json({ error: 'Invalid passcode' });
  }
  const payload = Buffer.from(JSON.stringify({ role: 'doctor', iat: Date.now() })).toString('base64url');
  res.json({ success: true, token: `${payload}.${hmac(payload)}` });
});

// ---------- Public booking ----------
app.post('/api/appointments', limiter(10), handle(async (req, res) => {
  const b = req.body || {};
  const name = text(b.name, 80);
  const phone = text(b.phone, 20);
  const protocol = text(b.protocol, 100);
  if (!name || phone.replace(/\D/g, '').length < 10 || !protocol) {
    return res.status(400).json({ error: 'Name, 10-digit phone and concern are required' });
  }
  const passId = 'SCH-' + crypto.randomBytes(4).toString('hex').toUpperCase();
  await query(
    `INSERT INTO appointments (passId, name, phone, protocol, date, slot, notes, fee, status)
     VALUES (?, ?, ?, ?, ?, ?, ?, 800, 'Pending')`,
    [passId, name, phone, protocol, text(b.date, 10) || today(), text(b.slot, 60) || 'Morning', text(b.notes, 500)]
  );
  res.status(201).json({ success: true, passId });
}));

// ---------- Doctor: appointments ----------
app.get('/api/doctor/appointments', requireDoctorAuth, handle(async (req, res) => {
  const date = text(req.query.date, 10);
  const all = !date || date === 'all';
  res.json(await query(
    `SELECT id, passId AS "pass_code", name, phone, protocol AS "concern", date, slot, status,
     notes AS "doctor_notes" FROM appointments ${all ? '' : 'WHERE date = ?'} ORDER BY id DESC`,
    all ? [] : [date]
  ));
}));

app.patch('/api/doctor/appointments/:id', requireDoctorAuth, handle(async (req, res) => {
  const { status, doctor_notes } = req.body || {};
  if (status != null && !['Pending', 'Confirmed', 'Completed', 'Cancelled'].includes(status)) {
    return res.status(400).json({ error: 'Invalid status' });
  }
  await query(
    'UPDATE appointments SET status = COALESCE(?, status), notes = COALESCE(?, notes) WHERE id = ?',
    [status ?? null, doctor_notes == null ? null : text(doctor_notes, 1000), Number(req.params.id) || 0]
  );
  res.json({ success: true });
}));

// ---------- Doctor: prescriptions ----------
app.get('/api/prescriptions', requireDoctorAuth, handle(async (req, res) => {
  const rows = await query(
    `SELECT rxId AS "rxId", date, patientName AS "patientName", ageGender AS "ageGender", phone,
     diagnosis, medicationsJson AS "medicationsJson", advice, followUpDate AS "followUpDate"
     FROM prescriptions ORDER BY id DESC`
  );
  res.json(rows.map(({ medicationsJson, ...r }) => ({ ...r, medications: JSON.parse(medicationsJson || '[]') })));
}));

app.post('/api/prescriptions', requireDoctorAuth, handle(async (req, res) => {
  const b = req.body || {};
  const patientName = text(b.patientName, 80);
  if (!patientName) return res.status(400).json({ error: 'Missing patient name' });

  // Only IDs made by this server can update a record; anything else gets a new ID
  const rxId = /^RX-[0-9A-F]{12}$/.test(b.rxId)
    ? b.rxId
    : 'RX-' + crypto.randomBytes(6).toString('hex').toUpperCase();

  await query(
    `INSERT INTO prescriptions (rxId, date, patientName, ageGender, phone, diagnosis, medicationsJson, advice, followUpDate)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
     ON CONFLICT (rxId) DO UPDATE SET
       date = excluded.date, patientName = excluded.patientName, ageGender = excluded.ageGender,
       phone = excluded.phone, diagnosis = excluded.diagnosis, medicationsJson = excluded.medicationsJson,
       advice = excluded.advice, followUpDate = excluded.followUpDate`,
    [rxId, text(b.date, 10) || today(), patientName, text(b.ageGender, 20), text(b.phone, 20),
      text(b.diagnosis, 300), JSON.stringify(Array.isArray(b.medications) ? b.medications : []),
      text(b.advice, 1000), text(b.followUpDate, 10)]
  );
  res.status(201).json({ success: true, rxId });
}));

// ---------- Medicine search ----------
let medicines = [];
try {
  medicines = JSON.parse(fs.readFileSync(path.join(__dirname, 'medicines-in.json'), 'utf8'))
    .filter((m) => m?.name);
} catch (err) {
  console.warn('medicines-in.json not loaded:', err.message);
}

app.get('/api/medicines', (req, res) => {
  const q = text(req.query.q).toLowerCase();
  res.json(medicines.filter((m) => String(m.name).toLowerCase().includes(q)).slice(0, 20));
});

initDatabase()
  .then(() => app.listen(PORT, () => console.log(`Server running on http://localhost:${PORT}`)))
  .catch((err) => {
    console.error('Database setup failed:', err);
    process.exit(1);
  });