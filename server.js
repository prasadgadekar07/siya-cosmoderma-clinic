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

const SESSION_CAPACITY = 10;
const SESSIONS = [
  { slot: 'Morning (10:30 AM - 1:30 PM)', endMinutes: 13 * 60 + 30 },
  { slot: 'Evening (5:30 PM - 8:30 PM)', endMinutes: 20 * 60 + 30 }
];

// Set TRUST_PROXY=1 when hosted behind a proxy (Render, Railway, etc.)
if (TRUST_PROXY) app.set('trust proxy', Number(TRUST_PROXY));
app.use(express.json({ limit: '50kb' }));
app.use(express.static(path.join(__dirname, 'public'))); // only public files

// ---------- Database (SQLite locally, PostgreSQL if DATABASE_URL is set) ----------
let query; // query(sql with ? placeholders, params) -> Promise<rows>
let pgPool = null;
let sqliteDb = null;
let sqliteLock = Promise.resolve();

function withSqliteLock(fn) {
  const next = sqliteLock.then(fn, fn);
  sqliteLock = next.catch(() => {});
  return next;
}

async function initDatabase() {
  if (DATABASE_URL) {
    const { Pool } = require('pg');
    pgPool = new Pool({ connectionString: DATABASE_URL, ssl: { rejectUnauthorized: false } });
    query = async (sql, params = []) => {
      let i = 0;
      const { rows } = await pgPool.query(sql.replace(/\?/g, () => `$${++i}`), params);
      return rows;
    };
  } else {
    const sqlite3 = require('sqlite3');
    sqliteDb = new sqlite3.Database(path.join(__dirname, 'clinic.db'));
    query = (sql, params = []) => new Promise((resolve, reject) => {
      sqliteDb.all(sql, params, (err, rows) => (err ? reject(err) : resolve(rows)));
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

async function runBookingTx(fn) {
  if (pgPool) {
    const client = await pgPool.connect();
    const txQuery = async (sql, params = []) => {
      let i = 0;
      const { rows } = await client.query(sql.replace(/\?/g, () => `$${++i}`), params);
      return rows;
    };
    try {
      await client.query('BEGIN');
      const result = await fn(txQuery);
      await client.query('COMMIT');
      return result;
    } catch (err) {
      await client.query('ROLLBACK').catch(() => {});
      throw err;
    } finally {
      client.release();
    }
  }

  return withSqliteLock(async () => {
    const run = (sql, params = []) => new Promise((resolve, reject) => {
      sqliteDb.run(sql, params, function onRun(err) {
        if (err) reject(err);
        else resolve(this);
      });
    });
    const all = (sql, params = []) => new Promise((resolve, reject) => {
      sqliteDb.all(sql, params, (err, rows) => (err ? reject(err) : resolve(rows)));
    });
    await run('BEGIN IMMEDIATE');
    try {
      const result = await fn(all);
      await run('COMMIT');
      return result;
    } catch (err) {
      await run('ROLLBACK').catch(() => {});
      throw err;
    }
  });
}

// ---------- Helpers ----------
const text = (v, max = 200) => String(v ?? '').trim().slice(0, max);
const digitsOnly = (v) => String(v ?? '').replace(/\D/g, '');
const today = () => new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Kolkata' });

function kolkataMinutesNow() {
  const parts = new Intl.DateTimeFormat('en-GB', {
    timeZone: 'Asia/Kolkata',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false
  }).formatToParts(new Date());
  const h = Number(parts.find((p) => p.type === 'hour')?.value || 0);
  const m = Number(parts.find((p) => p.type === 'minute')?.value || 0);
  return h * 60 + m;
}

function isValidIsoDate(d) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(d)) return false;
  const dt = new Date(`${d}T00:00:00Z`);
  return !Number.isNaN(dt.getTime()) && dt.toISOString().slice(0, 10) === d;
}

function isSundayIso(d) {
  return new Date(`${d}T00:00:00Z`).getUTCDay() === 0;
}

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

async function getSlotsForDate(dateStr, execQuery = query) {
  const todayStr = today();
  const nowMins = kolkataMinutesNow();
  const isPast = dateStr < todayStr;
  const isToday = dateStr === todayStr;
  const isSunday = isSundayIso(dateStr);

  const rows = await execQuery(
    `SELECT slot, COUNT(*) AS cnt FROM appointments
     WHERE date = ? AND status <> 'Cancelled'
     GROUP BY slot`,
    [dateStr]
  );
  const counts = Object.fromEntries(rows.map((r) => [r.slot, Number(r.cnt || 0)]));

  const slots = SESSIONS.map((s) => {
    const booked = counts[s.slot] || 0;
    const endedToday = isToday && nowMins >= s.endMinutes;
    const closed = isPast || isSunday || endedToday;
    const remaining = closed ? 0 : Math.max(0, SESSION_CAPACITY - booked);
    return {
      slot: s.slot,
      capacity: SESSION_CAPACITY,
      remaining,
      full: !closed && remaining === 0,
      closed
    };
  });

  return {
    date: dateStr,
    blocked: isPast || isSunday,
    reason: isPast ? 'Past date' : isSunday ? 'Closed on Sundays' : null,
    slots
  };
}

// ---------- Public: slots ----------
app.get('/api/slots', handle(async (req, res) => {
  const dateStr = text(req.query.date, 10) || today();
  if (!isValidIsoDate(dateStr)) {
    return res.status(400).json({ error: 'Invalid date format (use YYYY-MM-DD)' });
  }
  res.json(await getSlotsForDate(dateStr));
}));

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
  const dateStr = text(b.date, 10) || today();
  const slot = text(b.slot, 60);

  if (!name || digitsOnly(phone).length < 10 || !protocol) {
    return res.status(400).json({ error: 'Name, 10-digit phone and concern are required' });
  }
  if (!isValidIsoDate(dateStr)) {
    return res.status(400).json({ error: 'Invalid appointment date' });
  }
  if (dateStr < today()) {
    return res.status(400).json({ error: 'Past dates are not available' });
  }
  if (isSundayIso(dateStr)) {
    return res.status(400).json({ error: 'Clinic is closed on Sundays' });
  }

  const sessionMeta = SESSIONS.find((s) => s.slot === slot);
  if (!sessionMeta) {
    return res.status(400).json({ error: 'Invalid session slot' });
  }
  if (dateStr === today() && kolkataMinutesNow() >= sessionMeta.endMinutes) {
    return res.status(409).json({ error: 'Selected session has already ended for today' });
  }

  const passId = 'SCH-' + crypto.randomBytes(4).toString('hex').toUpperCase();
  const notes = text(b.notes, 500);

  const txResult = await runBookingTx(async (txQuery) => {
    const rows = await txQuery(
      `SELECT COUNT(*) AS cnt FROM appointments
       WHERE date = ? AND slot = ? AND status <> 'Cancelled'`,
      [dateStr, slot]
    );
    const booked = Number(rows[0]?.cnt || 0);
    if (booked >= SESSION_CAPACITY) {
      return { full: true };
    }
    await txQuery(
      `INSERT INTO appointments (passId, name, phone, protocol, date, slot, notes, fee, status)
       VALUES (?, ?, ?, ?, ?, ?, ?, 800, 'Pending')`,
      [passId, name, phone, protocol, dateStr, slot, notes]
    );
    return { full: false, passId };
  });

  if (txResult.full) {
    return res.status(409).json({ error: 'Selected session is full for this date' });
  }
  res.status(201).json({ success: true, passId: txResult.passId });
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

// ---------- Doctor: patient history ----------
app.get('/api/doctor/patient-history', requireDoctorAuth, handle(async (req, res) => {
  const targetDigits = digitsOnly(req.query.phone);
  if (targetDigits.length < 6) {
    return res.status(400).json({ error: 'Enter a valid phone number' });
  }

  const allAppts = await query(
    `SELECT id, passId AS "pass_code", name, phone, protocol AS "concern", date, slot, status,
     notes AS "doctor_notes", createdAt AS "createdAt"
     FROM appointments ORDER BY id DESC`
  );
  const allRx = await query(
    `SELECT id, rxId AS "rxId", date, patientName AS "patientName", ageGender AS "ageGender", phone,
     diagnosis, medicationsJson AS "medicationsJson", advice, followUpDate AS "followUpDate",
     createdAt AS "createdAt"
     FROM prescriptions ORDER BY id DESC`
  );

  const appointments = allAppts.filter((r) => digitsOnly(r.phone) === targetDigits);
  const prescriptions = allRx
    .filter((r) => digitsOnly(r.phone) === targetDigits)
    .map(({ medicationsJson, ...r }) => ({ ...r, medications: JSON.parse(medicationsJson || '[]') }));

  const names = Array.from(new Set([
    ...appointments.map((r) => r.name).filter(Boolean),
    ...prescriptions.map((r) => r.patientName).filter(Boolean)
  ]));

  res.json({ phone: targetDigits, names, appointments, prescriptions });
}));

// ---------- Doctor: backup ----------
app.get('/api/doctor/backup', requireDoctorAuth, handle(async (req, res) => {
  const appointments = await query(
    `SELECT id, passId AS "pass_code", name, phone, protocol AS "concern", date, slot, fee, status,
     notes AS "doctor_notes", createdAt AS "createdAt"
     FROM appointments ORDER BY id DESC`
  );
  const rxRows = await query(
    `SELECT id, rxId AS "rxId", date, patientName AS "patientName", ageGender AS "ageGender", phone,
     diagnosis, medicationsJson AS "medicationsJson", advice, followUpDate AS "followUpDate",
     createdAt AS "createdAt"
     FROM prescriptions ORDER BY id DESC`
  );
  const prescriptions = rxRows.map(({ medicationsJson, ...r }) => ({
    ...r,
    medications: JSON.parse(medicationsJson || '[]')
  }));

  res.json({
    exportedAt: new Date().toISOString(),
    appointments,
    prescriptions
  });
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