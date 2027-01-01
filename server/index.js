const express = require('express');
const cors = require('cors');
const path = require('path');
const fs = require('fs');
const db = require('./db');

const app = express();
const PORT = process.env.PORT || 3001;

app.use(cors());
app.use(express.json({ limit: '5mb' }));

// SSE Clients for real-time Driver <-> Owner sync
const sseClients = new Set();

function getFullState() {
  const vehicles = db.prepare('SELECT * FROM vehicles ORDER BY id ASC').all();
  const drivers = db.prepare('SELECT * FROM drivers ORDER BY id ASC').all();
  const expenses = db.prepare(`
    SELECT e.*, v.reg AS vehicle_reg
    FROM expenses e
    LEFT JOIN vehicles v ON e.vehicle_id = v.id
    ORDER BY e.id DESC
    LIMIT 50
  `).all();
  const trips = db.prepare('SELECT * FROM trips ORDER BY id DESC LIMIT 40').all();
  const alerts = db.prepare('SELECT * FROM alerts WHERE resolved = 0 ORDER BY id ASC').all();
  const activeSos = db.prepare('SELECT * FROM sos_events WHERE active = 1 ORDER BY id DESC').all();
  const activities = db.prepare('SELECT * FROM activities ORDER BY id DESC LIMIT 25').all();

  return { vehicles, drivers, expenses, trips, alerts, activeSos, activities };
}

function logActivity(message, level = 'info') {
  db.prepare('INSERT INTO activities (message, level) VALUES (?, ?)').run(message, level);
}

function broadcastState() {
  const payload = `data: ${JSON.stringify(getFullState())}\n\n`;
  for (const res of sseClients) {
    try {
      res.write(payload);
    } catch {
      sseClients.delete(res);
    }
  }
}

// SSE stream
app.get('/api/stream', (req, res) => {
  res.setHeader('Content-Type', 'text/event-stream');
  res.setHeader('Cache-Control', 'no-cache');
  res.setHeader('Connection', 'keep-alive');
  res.flushHeaders();

  sseClients.add(res);
  res.write(`data: ${JSON.stringify(getFullState())}\n\n`);

  req.on('close', () => {
    sseClients.delete(res);
  });
});

// Get full state
app.get('/api/state', (req, res) => {
  res.json(getFullState());
});

// Phone + PIN / OTP Login (Driver PIN: 1111/2222/3333, Owner PIN: 9999)
app.post('/api/login', (req, res) => {
  const { role, phone, pin } = req.body || {};
  if (role === 'owner') {
    if (pin === '9999' || !pin) {
      return res.json({ ok: true, role: 'owner', name: 'ராஜேஷ் (உரிமையாளர்)' });
    }
    return res.status(401).json({ ok: false, error: 'தவறான PIN எண் (உரிமையாளர் PIN: 9999)' });
  }

  let driver = null;
  if (phone && pin) {
    driver = db.prepare('SELECT * FROM drivers WHERE phone = ? AND pin = ?').get(phone.trim(), pin.trim());
  } else if (phone) {
    driver = db.prepare('SELECT * FROM drivers WHERE phone = ?').get(phone.trim());
  } else {
    driver = db.prepare('SELECT * FROM drivers WHERE pin = ?').get((pin || '1111').trim());
  }

  if (!driver) {
    return res.status(401).json({ ok: false, error: 'தவறான மொபைல் எண் அல்லது PIN (எ.கா: 1111)' });
  }
  return res.json({ ok: true, role: 'driver', driver });
});

// Toggle Driver Shift
app.post('/api/shift/toggle', (req, res) => {
  const { driverId = 1, odometer } = req.body || {};
  const driver = db.prepare('SELECT * FROM drivers WHERE id = ?').get(driverId);
  if (!driver) return res.status(404).json({ error: 'Driver not found' });

  const isStarting = driver.status !== 'பணியில்';
  const newStatus = isStarting ? 'பணியில்' : 'ஓய்வு';
  const shiftStartedAt = isStarting ? new Date().toISOString() : null;

  db.prepare('UPDATE drivers SET status = ?, shift_started_at = ? WHERE id = ?')
    .run(newStatus, shiftStartedAt, driverId);

  if (driver.vehicle_id) {
    const vStatus = isStarting ? 'ஓடுகிறது' : 'நிறுத்தம்';
    const vSpeed = isStarting ? 55 : 0;
    if (odometer && Number(odometer) > 0) {
      db.prepare('UPDATE vehicles SET status = ?, speed = ?, odometer = ? WHERE id = ?')
        .run(vStatus, vSpeed, Number(odometer), driver.vehicle_id);
    } else {
      db.prepare('UPDATE vehicles SET status = ?, speed = ? WHERE id = ?')
        .run(vStatus, vSpeed, driver.vehicle_id);
    }
  }

  logActivity(
    isStarting ? `${driver.name} பணியைத் தொடங்கினார்` : `${driver.name} பணியை முடித்தார்`,
    'success'
  );
  broadcastState();
  res.json({ ok: true, status: newStatus });
});

// Add Expense (with optional receipt image)
app.post('/api/expenses', (req, res) => {
  const { vehicleId = 1, driverName = 'முருகன்', type, amount, note = '', receiptData = null } = req.body || {};
  const numAmount = Number(amount);
  if (!type || !numAmount || numAmount <= 0) {
    return res.status(400).json({ error: 'சரியான செலவு வகை மற்றும் தொகையை உள்ளிடவும்' });
  }

  db.prepare('INSERT INTO expenses (vehicle_id, driver_name, type, amount, note, receipt_data) VALUES (?, ?, ?, ?, ?, ?)')
    .run(vehicleId, driverName, type, numAmount, note, receiptData);

  if (type === 'எரிபொருள்') {
    db.prepare('UPDATE vehicles SET fuel = MIN(100, fuel + 25) WHERE id = ?').run(vehicleId);
  }

  logActivity(`${driverName} ₹${numAmount.toLocaleString('en-IN')} ${type} செலவு பதிவு செய்தார்`, 'info');
  broadcastState();
  res.json({ ok: true });
});

// Add New Vehicle (Owner)
app.post('/api/vehicles', (req, res) => {
  const { reg, model, type = 'கார் / டாக்ஸி', driver_name = 'முருகன்', location = 'சென்னை' } = req.body || {};
  if (!reg || !model) {
    return res.status(400).json({ error: 'வாகன எண் மற்றும் மாடல் அவசியம்' });
  }
  try {
    db.prepare(`
      INSERT INTO vehicles (reg, model, type, driver_name, status, speed, fuel, odometer, location, lat, lng, trip, today_revenue)
      VALUES (?, ?, ?, ?, 'நிறுத்தம்', 0, 80, 10000, ?, 13.0827, 80.2707, 'தயார் நிலையில்', 0)
    `).run(reg.toUpperCase(), model, type, driver_name, location);
    logActivity(`புதிய வாகனம் ${reg.toUpperCase()} (${model}) சேர்க்கப்பட்டது`, 'success');
    broadcastState();
    res.json({ ok: true });
  } catch {
    res.status(400).json({ error: 'இந்த வாகன எண் ஏற்கனவே உள்ளது' });
  }
});

// Add New Driver (Owner)
app.post('/api/drivers', (req, res) => {
  const { name, phone, pin = '4444', vehicle_id = 1, monthly_salary = 20000 } = req.body || {};
  if (!name || !phone) {
    return res.status(400).json({ error: 'ஓட்டுனர் பெயர் மற்றும் மொபைல் எண் அவசியம்' });
  }
  db.prepare(`
    INSERT INTO drivers (name, phone, pin, vehicle_id, status, trips_today, batta_today, batta_paid, monthly_salary, safety_score)
    VALUES (?, ?, ?, ?, 'ஓய்வு', 0, 750, 0, ?, 95)
  `).run(name.trim(), phone.trim(), pin.trim(), Number(vehicle_id), Number(monthly_salary));

  logActivity(`புதிய ஓட்டுனர் ${name.trim()} (PIN: ${pin.trim()}) சேர்க்கப்பட்டார்`, 'success');
  broadcastState();
  res.json({ ok: true });
});

// Create / Assign Trip
app.post('/api/trips', (req, res) => {
  const { vehicle_id = 1, route, fare = 0, distance_km = 0 } = req.body || {};
  if (!route) return res.status(400).json({ error: 'பயண வழித்தடம் (Route) அவசியம்' });

  const v = db.prepare('SELECT * FROM vehicles WHERE id = ?').get(Number(vehicle_id));
  if (!v) return res.status(404).json({ error: 'வாகனம் கிடைக்கவில்லை' });

  db.prepare(`
    INSERT INTO trips (vehicle_id, vehicle_reg, driver_name, route, fare, distance_km, status)
    VALUES (?, ?, ?, ?, ?, ?, 'நடைபெறுகிறது')
  `).run(v.id, v.reg, v.driver_name, route.trim(), Number(fare), Number(distance_km));

  db.prepare('UPDATE vehicles SET trip = ?, status = ?, speed = 58, today_revenue = today_revenue + ? WHERE id = ?')
    .run(route.trim(), 'ஓடுகிறது', Number(fare), v.id);

  logActivity(`புதிய டிரிப்: ${v.reg} (${route.trim()}) - ₹${Number(fare).toLocaleString('en-IN')}`, 'info');
  broadcastState();
  res.json({ ok: true });
});

// Complete Trip
app.post('/api/trips/:id/complete', (req, res) => {
  const { id } = req.params;
  const trip = db.prepare('SELECT * FROM trips WHERE id = ?').get(id);
  if (!trip) return res.status(404).json({ error: 'Trip not found' });

  db.prepare("UPDATE trips SET status = 'முடிந்தது' WHERE id = ?").run(id);
  db.prepare('UPDATE drivers SET trips_today = trips_today + 1 WHERE name = ?').run(trip.driver_name);
  db.prepare("UPDATE vehicles SET status = 'நிறுத்தம்', speed = 0, trip = 'டிரிப் முடிந்தது' WHERE id = ?").run(trip.vehicle_id);

  logActivity(`டிரிப் முடிந்தது: ${trip.route} (${trip.driver_name})`, 'success');
  broadcastState();
  res.json({ ok: true });
});

// Simulate GPS / Telemetry step
app.post('/api/vehicles/:id/telemetry', (req, res) => {
  const { id } = req.params;
  const v = db.prepare('SELECT * FROM vehicles WHERE id = ?').get(id);
  if (!v) return res.status(404).json({ error: 'Vehicle not found' });

  const newSpeed = v.status === 'ஓடுகிறது' ? Math.max(35, Math.min(82, v.speed + Math.floor(Math.random() * 11) - 5)) : 0;
  const newFuel = v.status === 'ஓடுகிறது' ? Math.max(10, v.fuel - 1) : v.fuel;
  const newOdo = v.status === 'ஓடுகிறது' ? v.odometer + 2 : v.odometer;
  const newLat = v.status === 'ஓடுகிறது' ? Number((v.lat + (Math.random() - 0.5) * 0.02).toFixed(4)) : v.lat;
  const newLng = v.status === 'ஓடுகிறது' ? Number((v.lng + (Math.random() - 0.5) * 0.02).toFixed(4)) : v.lng;

  db.prepare('UPDATE vehicles SET speed = ?, fuel = ?, odometer = ?, lat = ?, lng = ? WHERE id = ?')
    .run(newSpeed, newFuel, newOdo, newLat, newLng, id);
  broadcastState();
  res.json({ ok: true, speed: newSpeed, fuel: newFuel, odometer: newOdo, lat: newLat, lng: newLng });
});

// Add Maintenance Alert
app.post('/api/alerts', (req, res) => {
  const { vehicle_reg, title, due_text, level = 'warning' } = req.body || {};
  if (!vehicle_reg || !title || !due_text) {
    return res.status(400).json({ error: 'அனைத்து விவரங்களையும் உள்ளிடவும்' });
  }
  db.prepare('INSERT INTO alerts (vehicle_reg, title, due_text, level) VALUES (?, ?, ?, ?)')
    .run(vehicle_reg, title.trim(), due_text.trim(), level);
  logActivity(`புதிய பராமரிப்பு எச்சரிக்கை: ${title.trim()} (${vehicle_reg})`, 'info');
  broadcastState();
  res.json({ ok: true });
});

// Remind or Resolve Alert
app.post('/api/alerts/:id/remind', (req, res) => {
  const { id } = req.params;
  const alert = db.prepare('SELECT * FROM alerts WHERE id = ?').get(id);
  if (!alert) return res.status(404).json({ error: 'Alert not found' });

  db.prepare('UPDATE alerts SET reminded = 1 WHERE id = ?').run(id);
  logActivity(`உரிமையாளர் "${alert.title}" (${alert.vehicle_reg}) நினைவூட்டலை அனுப்பினார்`, 'info');
  broadcastState();
  res.json({ ok: true });
});

app.post('/api/alerts/:id/resolve', (req, res) => {
  const { id } = req.params;
  const alert = db.prepare('SELECT * FROM alerts WHERE id = ?').get(id);
  if (!alert) return res.status(404).json({ error: 'Alert not found' });

  db.prepare('UPDATE alerts SET resolved = 1 WHERE id = ?').run(id);
  logActivity(`"${alert.title}" (${alert.vehicle_reg}) பணி முடிந்தது`, 'success');
  broadcastState();
  res.json({ ok: true });
});

// Pay Driver Batta
app.post('/api/drivers/:id/pay', (req, res) => {
  const { id } = req.params;
  const driver = db.prepare('SELECT * FROM drivers WHERE id = ?').get(id);
  if (!driver) return res.status(404).json({ error: 'Driver not found' });

  db.prepare('UPDATE drivers SET batta_paid = 1 WHERE id = ?').run(id);
  logActivity(`${driver.name} ஓட்டுனருக்கு ₹${driver.batta_today} பேட்டா வழங்கப்பட்டது`, 'success');
  broadcastState();
  res.json({ ok: true });
});

// Trigger SOS
app.post('/api/sos', (req, res) => {
  const { driverName = 'முருகன்', vehicleReg = 'TN 01 AB 4521', reason = 'அவசர SOS உதவி', location = 'செங்கல்பட்டு NH-45' } = req.body || {};
  db.prepare('INSERT INTO sos_events (driver_name, vehicle_reg, reason, location, active) VALUES (?, ?, ?, ?, 1)')
    .run(driverName, vehicleReg, reason, location);

  logActivity(`🚨 அவசர SOS (${reason}) — ${driverName} (${vehicleReg})`, 'error');
  broadcastState();
  res.json({ ok: true });
});

// Resolve SOS
app.post('/api/sos/:id/resolve', (req, res) => {
  const { id } = req.params;
  db.prepare('UPDATE sos_events SET active = 0 WHERE id = ?').run(id);
  logActivity('அவசர SOS நிலை உரிமையாளரால் சரிசெய்யப்பட்டது', 'success');
  broadcastState();
  res.json({ ok: true });
});

// Tamil AI Voice Command Parser
app.post('/api/voice-command', (req, res) => {
  const { command = '', driverName = 'முருகன்', vehicleId = 1 } = req.body || {};
  const cmd = command.trim();
  if (!cmd) return res.status(400).json({ error: 'கட்டளை காலியாக உள்ளது' });

  const numMatch = cmd.match(/\d+/);
  const amount = numMatch ? parseInt(numMatch[0], 10) : 0;

  if ((cmd.includes('டீசல்') || cmd.includes('பெட்ரோல்') || cmd.includes('எரிபொருள்') || cmd.toLowerCase().includes('fuel')) && amount > 0) {
    db.prepare('INSERT INTO expenses (vehicle_id, driver_name, type, amount, note) VALUES (?, ?, ?, ?, ?)')
      .run(vehicleId, driverName, 'எரிபொருள்', amount, 'AI குரல் மூலம் பதிவு');
    db.prepare('UPDATE vehicles SET fuel = MIN(100, fuel + 25) WHERE id = ?').run(vehicleId);
    logActivity(`${driverName} (AI குரல்): ₹${amount.toLocaleString('en-IN')} எரிபொருள் பதிவு`, 'info');
    broadcastState();
    return res.json({
      ok: true,
      action: 'expense_added',
      reply: `சரி! ₹${amount.toLocaleString('en-IN')} எரிபொருள் செலவு உங்கள் கணக்கிலும் உரிமையாளர் கணக்கிலும் பதிவு செய்யப்பட்டுவிட்டது.`
    });
  }

  if ((cmd.includes('டோல்') || cmd.toLowerCase().includes('toll')) && amount > 0) {
    db.prepare('INSERT INTO expenses (vehicle_id, driver_name, type, amount, note) VALUES (?, ?, ?, ?, ?)')
      .run(vehicleId, driverName, 'டோல்', amount, 'AI குரல் மூலம் பதிவு');
    logActivity(`${driverName} (AI குரல்): ₹${amount.toLocaleString('en-IN')} டோல் பதிவு`, 'info');
    broadcastState();
    return res.json({
      ok: true,
      action: 'expense_added',
      reply: `சரி! ₹${amount.toLocaleString('en-IN')} டோல் செலவு பதிவு செய்யப்பட்டது.`
    });
  }

  if (cmd.includes('பங்க்') || cmd.includes('எங்கே') || cmd.toLowerCase().includes('petrol') || cmd.toLowerCase().includes('pump')) {
    return res.json({
      ok: true,
      action: 'navigation_hint',
      reply: 'இன்னும் 4.2 கி.மீ தூரத்தில் HP பெட்ரோல் பங்க் (NH-45 வலது பக்கம்) உள்ளது. 6 நிமிடத்தில் சென்றடையலாம்.'
    });
  }

  if (cmd.includes('வேலை') || cmd.includes('பணி') || cmd.toLowerCase().includes('shift')) {
    const driver = db.prepare('SELECT * FROM drivers WHERE name = ?').get(driverName) || db.prepare('SELECT * FROM drivers WHERE id = 1').get();
    return res.json({
      ok: true,
      action: 'status_info',
      reply: `நீங்கள் தற்போது "${driver.status}" நிலையில் உள்ளீர்கள். இன்றைய டிரிப்: ${driver.trips_today}, பேட்டா: ₹${driver.batta_today}.`
    });
  }

  const v = db.prepare('SELECT * FROM vehicles WHERE id = ?').get(vehicleId);
  return res.json({
    ok: true,
    action: 'general_info',
    reply: `புரிந்தது! உங்கள் வாகனம் ${v.reg} தற்போது ${v.location} அருகே ${v.speed} km/h வேகத்தில் உள்ளது. எரிபொருள் ${v.fuel}%.`
  });
});

// Serve built React frontend if dist exists
const clientDist = path.join(__dirname, '..', 'client', 'dist');
if (fs.existsSync(clientDist)) {
  app.use(express.static(clientDist));
  app.get('/{*splat}', (req, res) => {
    res.sendFile(path.join(clientDist, 'index.html'));
  });
}

app.listen(PORT, '0.0.0.0', () => {
  console.log(`Vahanam AI Server running on http://localhost:${PORT}`);
});
