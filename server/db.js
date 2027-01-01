const { DatabaseSync } = require('node:sqlite');
const path = require('path');

const dbPath = path.join(__dirname, 'vahanam.db');
const db = new DatabaseSync(dbPath);

// Enable WAL mode for better concurrency
db.exec('PRAGMA journal_mode = WAL;');

// Create tables
db.exec(`
  CREATE TABLE IF NOT EXISTS vehicles (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    reg TEXT NOT NULL UNIQUE,
    model TEXT NOT NULL,
    type TEXT NOT NULL,
    driver_name TEXT NOT NULL,
    status TEXT NOT NULL DEFAULT 'ஓடுகிறது',
    speed INTEGER NOT NULL DEFAULT 0,
    fuel INTEGER NOT NULL DEFAULT 75,
    odometer INTEGER NOT NULL DEFAULT 45000,
    location TEXT NOT NULL,
    lat REAL NOT NULL DEFAULT 12.6921,
    lng REAL NOT NULL DEFAULT 79.9756,
    trip TEXT NOT NULL,
    today_revenue INTEGER NOT NULL DEFAULT 0
  );

  CREATE TABLE IF NOT EXISTS drivers (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL,
    phone TEXT NOT NULL,
    pin TEXT NOT NULL,
    vehicle_id INTEGER,
    status TEXT NOT NULL DEFAULT 'பணியில்',
    shift_started_at TEXT,
    trips_today INTEGER NOT NULL DEFAULT 0,
    batta_today INTEGER NOT NULL DEFAULT 850,
    batta_paid INTEGER NOT NULL DEFAULT 0,
    monthly_salary INTEGER NOT NULL DEFAULT 22000,
    safety_score INTEGER NOT NULL DEFAULT 96
  );

  CREATE TABLE IF NOT EXISTS expenses (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    vehicle_id INTEGER NOT NULL,
    driver_name TEXT NOT NULL,
    type TEXT NOT NULL,
    amount INTEGER NOT NULL,
    note TEXT,
    receipt_data TEXT,
    created_at TEXT NOT NULL DEFAULT (datetime('now', 'localtime'))
  );

  CREATE TABLE IF NOT EXISTS trips (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    vehicle_id INTEGER NOT NULL,
    vehicle_reg TEXT NOT NULL,
    driver_name TEXT NOT NULL,
    route TEXT NOT NULL,
    fare INTEGER NOT NULL DEFAULT 0,
    distance_km INTEGER NOT NULL DEFAULT 0,
    status TEXT NOT NULL DEFAULT 'நடைபெறுகிறது',
    created_at TEXT NOT NULL DEFAULT (datetime('now', 'localtime'))
  );

  CREATE TABLE IF NOT EXISTS alerts (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    vehicle_reg TEXT NOT NULL,
    title TEXT NOT NULL,
    due_text TEXT NOT NULL,
    level TEXT NOT NULL DEFAULT 'warning',
    reminded INTEGER NOT NULL DEFAULT 0,
    resolved INTEGER NOT NULL DEFAULT 0
  );

  CREATE TABLE IF NOT EXISTS sos_events (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    driver_name TEXT NOT NULL,
    vehicle_reg TEXT NOT NULL,
    reason TEXT NOT NULL,
    location TEXT NOT NULL,
    active INTEGER NOT NULL DEFAULT 1,
    created_at TEXT NOT NULL DEFAULT (datetime('now', 'localtime'))
  );

  CREATE TABLE IF NOT EXISTS activities (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    message TEXT NOT NULL,
    level TEXT NOT NULL DEFAULT 'info',
    created_at TEXT NOT NULL DEFAULT (datetime('now', 'localtime'))
  );
`);

// Safe migration for existing DBs without receipt_data column
try {
  db.exec('ALTER TABLE expenses ADD COLUMN receipt_data TEXT;');
} catch {
  // Column already exists
}

// Seed initial data if empty
const vehicleCount = db.prepare('SELECT COUNT(*) AS cnt FROM vehicles').get().cnt;
if (vehicleCount === 0) {
  const insertVehicle = db.prepare(`
    INSERT INTO vehicles (reg, model, type, driver_name, status, speed, fuel, odometer, location, lat, lng, trip, today_revenue)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);
  insertVehicle.run('TN 01 AB 4521', 'இன்னோவா கிரிஸ்டா', 'கார் / டாக்ஸி', 'முருகன்', 'ஓடுகிறது', 64, 72, 48210, 'செங்கல்பட்டு NH-45', 12.6921, 79.9756, 'சென்னை → திருச்சி', 6800);
  insertVehicle.run('TN 09 CD 8832', 'டாடா ஏஸ் (சரக்கு)', 'சரக்கு வாகனம்', 'கார்த்திக்', 'ஓடுகிறது', 48, 45, 71430, 'ஸ்ரீபெரும்புதூர்', 12.9675, 79.9419, 'அம்பத்தூர் → ஓசூர்', 4200);
  insertVehicle.run('TN 37 EF 1094', 'அசோக் லேலண்ட்', 'லாரி / பேருந்து', 'செல்வம்', 'நிறுத்தம்', 0, 28, 125600, 'கோவை யார்டு', 11.0168, 76.9558, 'சர்வீஸ் முடிந்தது', 0);

  const insertDriver = db.prepare(`
    INSERT INTO drivers (name, phone, pin, vehicle_id, status, shift_started_at, trips_today, batta_today, batta_paid, monthly_salary, safety_score)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);
  insertDriver.run('முருகன்', '9876543210', '1111', 1, 'பணியில்', new Date(Date.now() - 4 * 3600 * 1000).toISOString(), 2, 850, 0, 22000, 96);
  insertDriver.run('கார்த்திக்', '9876501234', '2222', 2, 'பணியில்', new Date(Date.now() - 5 * 3600 * 1000).toISOString(), 3, 950, 0, 20000, 92);
  insertDriver.run('செல்வம்', '9876598765', '3333', 3, 'ஓய்வு', null, 0, 600, 1, 24000, 98);

  const insertExpense = db.prepare(`
    INSERT INTO expenses (vehicle_id, driver_name, type, amount, note)
    VALUES (?, ?, ?, ?, ?)
  `);
  insertExpense.run(1, 'முருகன்', 'எரிபொருள்', 2500, 'HP பங்க் - 26.5L டீசல்');
  insertExpense.run(1, 'முருகன்', 'டோல்', 240, 'பரனூர் டோல் பிளாசா');
  insertExpense.run(2, 'கார்த்திக்', 'எரிபொருள்', 1800, 'IOCL பங்க் - டீசல்');

  const insertAlert = db.prepare(`
    INSERT INTO alerts (vehicle_reg, title, due_text, level)
    VALUES (?, ?, ?, ?)
  `);
  insertAlert.run('TN 01 AB 4521', 'ஆயில் சர்வீஸ் (Engine Oil)', 'இன்னும் 420 கி.மீ', 'warning');
  insertAlert.run('TN 37 EF 1094', 'இன்சூரன்ஸ் புதுப்பிப்பு', '5 நாட்களில் முடிவடைகிறது', 'error');
  insertAlert.run('TN 09 CD 8832', 'FC சான்றிதழ்', '28 நாட்கள் உள்ளது', 'success');

  const insertActivity = db.prepare(`
    INSERT INTO activities (message, level)
    VALUES (?, ?)
  `);
  insertActivity.run('முருகன் காலைப் பணியைத் தொடங்கினார் (TN 01 AB 4521)', 'success');
  insertActivity.run('முருகன் ₹2,500 எரிபொருள் செலவு பதிவு செய்தார்', 'info');
  insertActivity.run('முருகன் ₹240 டோல் செலவு பதிவு செய்தார்', 'info');
}

const tripCount = db.prepare('SELECT COUNT(*) AS cnt FROM trips').get().cnt;
if (tripCount === 0) {
  const insertTrip = db.prepare(`
    INSERT INTO trips (vehicle_id, vehicle_reg, driver_name, route, fare, distance_km, status)
    VALUES (?, ?, ?, ?, ?, ?, ?)
  `);
  insertTrip.run(1, 'TN 01 AB 4521', 'முருகன்', 'சென்னை → திருச்சி', 6800, 330, 'நடைபெறுகிறது');
  insertTrip.run(1, 'TN 01 AB 4521', 'முருகன்', 'சென்னை → புதுச்சேரி', 3200, 155, 'முடிந்தது');
  insertTrip.run(2, 'TN 09 CD 8832', 'கார்த்திக்', 'அம்பத்தூர் → ஓசூர்', 4200, 295, 'நடைபெறுகிறது');
}

module.exports = db;
