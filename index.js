const express = require('express');
const cors = require('cors');
const path = require('path');
const fs = require('fs');
const XLSX = require('xlsx');
const nodemailer = require('nodemailer');
const initSqlJs = require('sql.js');

const app = express();
app.use(cors());
app.use(express.json());
app.use(express.static('public'));

const DB_PATH = path.join(__dirname, 'sandelys.db');
let db;

async function initDB() {
  const SQL = await initSqlJs();
  if (fs.existsSync(DB_PATH)) {
    db = new SQL.Database(fs.readFileSync(DB_PATH));
  } else {
    db = new SQL.Database();
  }

  db.run(`CREATE TABLE IF NOT EXISTS skenavimas (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    kodas TEXT NOT NULL,
    vieta TEXT,
    data TEXT,
    laikas TEXT
  );`);
  db.run(`CREATE TABLE IF NOT EXISTS vietos (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    pavadinimas TEXT NOT NULL UNIQUE
  );`);
  db.run(`CREATE TABLE IF NOT EXISTS emails (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    adresas TEXT NOT NULL UNIQUE
  );`);

  const res = db.exec('SELECT COUNT(*) as count FROM vietos');
  if ((res[0]?.values[0][0] || 0) === 0) {
    db.run("INSERT INTO vietos (pavadinimas) VALUES ('Kambarys')");
    db.run("INSERT INTO vietos (pavadinimas) VALUES ('Sandėlis')");
  }
  saveDB();
}

function saveDB() {
  fs.writeFileSync(DB_PATH, Buffer.from(db.export()));
}

function queryAll(sql, params = []) {
  const res = db.exec(sql, params);
  if (!res[0]) return [];
  return res[0].values.map(row => {
    const obj = {};
    res[0].columns.forEach((col, i) => obj[col] = row[i]);
    return obj;
  });
}

function runQuery(sql, params = []) {
  db.run(sql, params);
  saveDB();
}

// ==================== VIETOS ====================

app.get('/api/vietos', (req, res) => res.json(queryAll('SELECT * FROM vietos ORDER BY pavadinimas')));

app.post('/api/vietos', (req, res) => {
  try {
    runQuery('INSERT INTO vietos (pavadinimas) VALUES (?)', [req.body.pavadinimas]);
    res.json(queryAll('SELECT * FROM vietos WHERE pavadinimas = ?', [req.body.pavadinimas])[0]);
  } catch { res.status(400).json({ klaida: 'Tokia vieta jau egzistuoja!' }); }
});

app.delete('/api/vietos/:id', (req, res) => {
  runQuery('DELETE FROM vietos WHERE id = ?', [req.params.id]);
  res.json({ ok: true });
});

// ==================== EMAILS ====================

app.get('/api/emails', (req, res) => res.json(queryAll('SELECT * FROM emails ORDER BY adresas')));

app.post('/api/emails', (req, res) => {
  try {
    runQuery('INSERT INTO emails (adresas) VALUES (?)', [req.body.adresas]);
    res.json({ ok: true });
  } catch { res.status(400).json({ klaida: 'Toks el. paštas jau egzistuoja!' }); }
});

app.delete('/api/emails/:id', (req, res) => {
  runQuery('DELETE FROM emails WHERE id = ?', [req.params.id]);
  res.json({ ok: true });
});

// ==================== SKENAVIMAS ====================

app.get('/api/skenavimas', (req, res) => res.json(queryAll('SELECT * FROM skenavimas ORDER BY id DESC')));

app.post('/api/skenavimas', (req, res) => {
  const { kodas, vieta, data, laikas } = req.body;
  runQuery('INSERT INTO skenavimas (kodas, vieta, data, laikas) VALUES (?, ?, ?, ?)', [kodas, vieta, data, laikas]);
  res.json(queryAll('SELECT * FROM skenavimas ORDER BY id DESC LIMIT 1')[0]);
});

app.delete('/api/skenavimas', (req, res) => { runQuery('DELETE FROM skenavimas'); res.json({ ok: true }); });
app.delete('/api/skenavimas/:id', (req, res) => { runQuery('DELETE FROM skenavimas WHERE id = ?', [req.params.id]); res.json({ ok: true }); });

// ==================== EXCEL ====================

app.get('/api/export', (req, res) => {
  const rows = queryAll('SELECT kodas, vieta, data, laikas FROM skenavimas ORDER BY id DESC');
  const renamed = rows.map(r => ({
    'Barkodas': r.kodas,
    'Vieta': r.vieta,
    'Data': r.data,
    'Laikas': r.laikas
  }));
  const ws = XLSX.utils.json_to_sheet(renamed);
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, 'Skenavimas');
  const buffer = XLSX.write(wb, { type: 'buffer', bookType: 'xlsx' });
  res.setHeader('Content-Disposition', 'attachment; filename=sandelys.xlsx');
  res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
  res.send(buffer);
});

// ==================== EMAIL SIUNTIMAS ====================

app.post('/api/siusti', async (req, res) => {
  const { email } = req.body;
  const rows = queryAll('SELECT kodas, vieta, data, laikas FROM skenavimas ORDER BY id DESC');
  const renamed = rows.map(r => ({
    'Barkodas': r.kodas,
    'Vieta': r.vieta,
    'Data': r.data,
    'Laikas': r.laikas
  }));
  const ws = XLSX.utils.json_to_sheet(renamed);
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, 'Skenavimas');
  const buffer = XLSX.write(wb, { type: 'buffer', bookType: 'xlsx' });

  const transporter = nodemailer.createTransport({
    service: 'gmail',
    auth: { user: process.env.GMAIL_USER, pass: process.env.GMAIL_PASS }
  });

  await transporter.sendMail({
    from: process.env.GMAIL_USER,
    to: email,
    subject: 'Sandėlio duomenys',
    text: 'Prisegtame faile rasite sandėlio skenavimo duomenis.',
    attachments: [{ filename: 'sandelys.xlsx', content: buffer }]
  });

  res.json({ ok: true });
});

const PORT = process.env.PORT || 3000;
initDB().then(() => {
  app.listen(PORT, '0.0.0.0', () => console.log(`Serveris veikia port: ${PORT}`));
});