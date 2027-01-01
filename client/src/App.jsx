import React, { useEffect, useState } from 'react';
import {
  Car,
  Navigation,
  Mic,
  AlertTriangle,
  Wallet,
  Users,
  Home,
  Fuel,
  ShieldAlert,
  Plus,
  LogOut,
  RefreshCw,
  Sun,
  Moon,
  Camera,
  Download,
  Printer,
  Bell,
  Search
} from 'lucide-react';
import { loadLocalState, saveLocalState, apiRequest } from './api';
import { lookupVehicle, lookupLicense } from './rtoLookup';
import LiveMap from './LiveMap';

export default function App() {
  const [data, setData] = useState(() => loadLocalState());

  // Theme & Language
  const [theme, setTheme] = useState('light'); // Light default for maximum readability outdoors!
  const [lang, setLang] = useState('ta');

  // Auth / Role state
  const [sessionRole, setSessionRole] = useState('driver');
  const [loggedDriverId, setLoggedDriverId] = useState(1);
  const [showLogin, setShowLogin] = useState(true);
  const [loginRole, setLoginRole] = useState('driver');
  const [loginPhone, setLoginPhone] = useState('9876543210');
  const [loginPin, setLoginPin] = useState('');
  const [loginError, setLoginError] = useState('');

  // Simple 3-tab navigation
  const [driverTab, setDriverTab] = useState('home'); // 'home' | 'expense' | 'map'
  const [ownerTab, setOwnerTab] = useState('fleet'); // 'fleet' | 'finance' | 'drivers'

  // Forms & Modals
  const [expType, setExpType] = useState('எரிபொருள்');
  const [expAmount, setExpAmount] = useState('');
  const [expNote, setExpNote] = useState('');
  const [expReceipt, setExpReceipt] = useState(null);
  const [receiptPreview, setReceiptPreview] = useState(null);

  const [voiceOpen, setVoiceOpen] = useState(false);
  const [voiceInput, setVoiceInput] = useState('');
  const [voiceReply, setVoiceReply] = useState('');
  const [listening, setListening] = useState(false);

  const [sosOpen, setSosOpen] = useState(false);
  const [addVehicleOpen, setAddVehicleOpen] = useState(false);
  const [newReg, setNewReg] = useState('');
  const [newModel, setNewModel] = useState('');
  const [newDriver, setNewDriver] = useState('முருகன்');

  const [addDriverOpen, setAddDriverOpen] = useState(false);
  const [drvName, setDrvName] = useState('');
  const [drvPhone, setDrvPhone] = useState('');
  const [drvPin, setDrvPin] = useState('4444');

  const [addTripOpen, setAddTripOpen] = useState(false);
  const [tripVehicleId, setTripVehicleId] = useState(1);
  const [tripRoute, setTripRoute] = useState('');
  const [tripFare, setTripFare] = useState('');

  const [selectedDriverDetail, setSelectedDriverDetail] = useState(null);
  const [showVehicleOwnerModal, setShowVehicleOwnerModal] = useState(false);

  const [lookupOpen, setLookupOpen] = useState(false);
  const [lookupType, setLookupType] = useState('vehicle');
  const [lookupQuery, setLookupQuery] = useState('');
  const [lookupResult, setLookupResult] = useState(null);

  const [toast, setToast] = useState('');

  function showToast(msg) {
    setToast(msg);
    setTimeout(() => setToast(''), 3000);
  }

  function updateLocalData(updater) {
    setData((prev) => {
      const next = updater(prev);
      saveLocalState(next);
      return next;
    });
  }

  useEffect(() => {
    fetch('/api/state')
      .then((res) => {
        if (!res.ok) throw new Error('offline');
        return res.json();
      })
      .then((parsed) => {
        setData(parsed);
        saveLocalState(parsed);
      })
      .catch(() => {});

    let es;
    try {
      es = new EventSource('/api/stream');
      es.onmessage = (ev) => {
        try {
          const parsed = JSON.parse(ev.data);
          setData(parsed);
          saveLocalState(parsed);
        } catch {
          // ignore
        }
      };
    } catch {
      // ignore offline
    }
    return () => es && es.close();
  }, []);

  const currentDriver = data.drivers.find((d) => d.id === loggedDriverId) || data.drivers[0] || {
    id: 1,
    name: 'முருகன்',
    vehicle_id: 1,
    status: 'பணியில்',
    trips_today: 2,
    batta_today: 850,
    batta_paid: 0,
    monthly_salary: 22000
  };

  const currentVehicle = data.vehicles.find((v) => v.id === currentDriver.vehicle_id) || data.vehicles[0] || {
    id: 1,
    reg: 'TN 01 AB 4521',
    model: 'இன்னோவா',
    status: 'ஓடுகிறது',
    speed: 64,
    fuel: 72,
    location: 'செங்கல்பட்டு NH-45',
    lat: 12.6921,
    lng: 79.9756,
    trip: 'சென்னை → திருச்சி'
  };

  const myExpenses = data.expenses.filter((e) => e.driver_name === currentDriver.name);
  const myExpenseTotal = myExpenses.reduce((s, e) => s + e.amount, 0);
  const myTrips = (data.trips || []).filter((tr) => tr.driver_name === currentDriver.name);
  const activeMyTrip = myTrips.find((tr) => tr.status === 'நடைபெறுகிறது');

  const totalRevenue = data.vehicles.reduce((s, v) => s + (v.today_revenue || 0), 0);
  const totalExpenses = data.expenses.reduce((s, e) => s + e.amount, 0);
  const netProfit = totalRevenue - totalExpenses;

  const isDark = theme === 'dark';
  const bgPage = isDark ? 'bg-slate-950 text-slate-100' : 'bg-slate-100 text-slate-900';
  const bgCard = isDark ? 'bg-slate-900 border-slate-800' : 'bg-white border-slate-200';
  const bgSub = isDark ? 'bg-slate-800/70 border-slate-700' : 'bg-slate-50 border-slate-200';
  const bgInput = isDark ? 'bg-slate-950 border-slate-700 text-white' : 'bg-white border-slate-300 text-slate-900';
  const textMuted = isDark ? 'text-slate-400' : 'text-slate-500';

  async function handleLogin(e) {
    e.preventDefault();
    setLoginError('');
    const json = await apiRequest(
      '/api/login',
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ role: loginRole, phone: loginPhone, pin: loginPin })
      },
      () => {
        if (loginRole === 'owner') {
          return loginPin === '9999' || !loginPin
            ? { ok: true }
            : { ok: false, error: 'தவறான PIN (உரிமையாளர்: 9999)' };
        }
        const matched = data.drivers.find((d) => (!loginPhone || d.phone === loginPhone.trim()) && (!loginPin || d.pin === loginPin.trim()));
        return matched ? { ok: true, driver: matched } : { ok: false, error: 'தவறான மொபைல் எண் அல்லது PIN (9876543210 / 1111)' };
      }
    );

    if (!json || !json.ok) {
      setLoginError((json && json.error) || 'PIN தவறு');
      return;
    }
    if (json.driver && json.driver.id) setLoggedDriverId(json.driver.id);
    setSessionRole(loginRole);
    setShowLogin(false);
    setLoginPin('');
    showToast(loginRole === 'driver' ? 'வணக்கம்! பணிக்குத் தயார் ✓' : 'உரிமையாளர் கணக்கு ✓');
  }

  async function handleToggleShift() {
    await apiRequest(
      '/api/shift/toggle',
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ driverId: currentDriver.id })
      },
      () => {
        updateLocalData((prev) => {
          const isStarting = prev.drivers.find((d) => d.id === currentDriver.id)?.status !== 'பணியில்';
          return {
            ...prev,
            drivers: prev.drivers.map((d) => (d.id === currentDriver.id ? { ...d, status: isStarting ? 'பணியில்' : 'ஓய்வு' } : d)),
            vehicles: prev.vehicles.map((v) => (v.id === currentVehicle.id ? { ...v, status: isStarting ? 'ஓடுகிறது' : 'நிறுத்தம்', speed: isStarting ? 55 : 0 } : v))
          };
        });
        return { ok: true };
      }
    );
    showToast(currentDriver.status === 'பணியில்' ? 'வேலை முடிந்தது ✓' : 'வேலை தொடங்கியது ✓');
  }

  function handleReceiptUpload(e) {
    const file = e.target.files && e.target.files[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => setExpReceipt(reader.result);
    reader.readAsDataURL(file);
  }

  async function handleAddExpense(e) {
    e.preventDefault();
    if (!expAmount || Number(expAmount) <= 0) return;
    const amt = Number(expAmount);
    await apiRequest(
      '/api/expenses',
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          vehicleId: currentVehicle.id,
          driverName: currentDriver.name,
          type: expType,
          amount: amt,
          note: expNote,
          receiptData: expReceipt
        })
      },
      () => {
        updateLocalData((prev) => ({
          ...prev,
          expenses: [
            {
              id: Date.now(),
              vehicle_id: currentVehicle.id,
              vehicle_reg: currentVehicle.reg,
              driver_name: currentDriver.name,
              type: expType,
              amount: amt,
              note: expNote || expType,
              receipt_data: expReceipt,
              created_at: 'இப்போது'
            },
            ...prev.expenses
          ]
        }));
        return { ok: true };
      }
    );
    setExpAmount('');
    setExpNote('');
    setExpReceipt(null);
    showToast(`₹${amt} செலவு பதிவானது ✓`);
  }

  async function handleTelemetryStep(vehicleId) {
    await apiRequest(`/api/vehicles/${vehicleId}/telemetry`, { method: 'POST' }, () => {
      updateLocalData((prev) => ({
        ...prev,
        vehicles: prev.vehicles.map((v) =>
          v.id === vehicleId && v.status === 'ஓடுகிறது'
            ? { ...v, speed: Math.max(40, Math.min(80, v.speed + 3)), lat: Number(((v.lat || 12.69) + 0.01).toFixed(4)), lng: Number(((v.lng || 79.97) + 0.01).toFixed(4)) }
            : v
        )
      }));
      return { ok: true };
    });
    showToast('வழி & வேகம் புதுப்பிக்கப்பட்டது ✓');
  }

  async function handleCompleteTrip(tripId) {
    await apiRequest(`/api/trips/${tripId}/complete`, { method: 'POST' }, () => {
      updateLocalData((prev) => ({
        ...prev,
        trips: prev.trips.map((tr) => (tr.id === tripId ? { ...tr, status: 'முடிந்தது' } : tr)),
        drivers: prev.drivers.map((d) => (d.id === currentDriver.id ? { ...d, trips_today: d.trips_today + 1 } : d))
      }));
      return { ok: true };
    });
    showToast('பயணம் முடிந்தது ✓');
  }

  async function handleVoiceSubmit(cmdText) {
    const cmd = (cmdText || voiceInput).trim();
    if (!cmd) return;
    const json = await apiRequest(
      '/api/voice-command',
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ command: cmd, driverName: currentDriver.name, vehicleId: currentVehicle.id })
      },
      () => {
        const numMatch = cmd.match(/\d+/);
        const amount = numMatch ? parseInt(numMatch[0], 10) : 0;
        if ((cmd.includes('டீசல்') || cmd.includes('பெட்ரோல்')) && amount > 0) {
          updateLocalData((prev) => ({
            ...prev,
            expenses: [{ id: Date.now(), vehicle_id: currentVehicle.id, vehicle_reg: currentVehicle.reg, driver_name: currentDriver.name, type: 'எரிபொருள்', amount, note: 'குரல் பதிவு', created_at: 'இப்போது' }, ...prev.expenses]
          }));
          return { ok: true, reply: `சரி! ₹${amount} டீசல் செலவு பதிவானது.` };
        }
        if (cmd.includes('டோல்') && amount > 0) {
          updateLocalData((prev) => ({
            ...prev,
            expenses: [{ id: Date.now(), vehicle_id: currentVehicle.id, vehicle_reg: currentVehicle.reg, driver_name: currentDriver.name, type: 'டோல்', amount, note: 'குரல் பதிவு', created_at: 'இப்போது' }, ...prev.expenses]
          }));
          return { ok: true, reply: `சரி! ₹${amount} டோல் செலவு பதிவானது.` };
        }
        return { ok: true, reply: `இன்னும் 4 கி.மீ தூரத்தில் HP பெட்ரோல் பங்க் உள்ளது. உங்கள் வண்டி ${currentVehicle.reg} சீராக உள்ளது.` };
      }
    );
    setVoiceReply((json && json.reply) || '');
    setVoiceInput('');
    if (typeof window !== 'undefined' && 'speechSynthesis' in window && json && json.reply) {
      const utter = new SpeechSynthesisUtterance(json.reply);
      utter.lang = 'ta-IN';
      window.speechSynthesis.speak(utter);
    }
  }

  function startSpeechRecognition() {
    const SpeechRec = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SpeechRec) {
      setVoiceReply('கீழே உள்ள பட்டன்களைத் தட்டவும் அல்லது டைப் செய்யவும்.');
      return;
    }
    const rec = new SpeechRec();
    rec.lang = 'ta-IN';
    setListening(true);
    rec.onresult = (event) => {
      setListening(false);
      handleVoiceSubmit(event.results[0][0].transcript);
    };
    rec.onerror = () => setListening(false);
    rec.onend = () => setListening(false);
    rec.start();
  }

  async function handleSosTrigger(reason) {
    await apiRequest(
      '/api/sos',
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ driverName: currentDriver.name, vehicleReg: currentVehicle.reg, reason, location: currentVehicle.location })
      },
      () => {
        updateLocalData((prev) => ({
          ...prev,
          activeSos: [{ id: Date.now(), driver_name: currentDriver.name, vehicle_reg: currentVehicle.reg, reason, location: currentVehicle.location }]
        }));
        return { ok: true };
      }
    );
    setSosOpen(false);
    showToast('🚨 அவசர தகவல் உரிமையாளருக்குச் சென்றது!');
  }

  async function handleResolveSos(id) {
    await apiRequest(`/api/sos/${id}/resolve`, { method: 'POST' }, () => {
      updateLocalData((prev) => ({ ...prev, activeSos: [] }));
      return { ok: true };
    });
    showToast('சரி செய்யப்பட்டது ✓');
  }

  async function handlePayDriver(id) {
    await apiRequest(`/api/drivers/${id}/pay`, { method: 'POST' }, () => {
      updateLocalData((prev) => ({
        ...prev,
        drivers: prev.drivers.map((d) => (d.id === id ? { ...d, batta_paid: 1 } : d))
      }));
      return { ok: true };
    });
    showToast('பேட்டா அனுப்பப்பட்டது ✓');
  }

  async function handleResolveAlert(id) {
    await apiRequest(`/api/alerts/${id}/resolve`, { method: 'POST' }, () => {
      updateLocalData((prev) => ({ ...prev, alerts: prev.alerts.filter((a) => a.id !== id) }));
      return { ok: true };
    });
    showToast('முடிந்தது ✓');
  }

  async function handleAddVehicle(e) {
    e.preventDefault();
    const json = await apiRequest(
      '/api/vehicles',
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ reg: newReg, model: newModel, driver_name: newDriver })
      },
      () => {
        updateLocalData((prev) => ({
          ...prev,
          vehicles: [...prev.vehicles, { id: Date.now(), reg: newReg.toUpperCase(), model: newModel, driver_name: newDriver, status: 'நிறுத்தம்', speed: 0, fuel: 80, location: 'சென்னை', lat: 13.0827, lng: 80.2707, trip: 'தயார்', today_revenue: 0 }]
        }));
        return { ok: true };
      }
    );
    if (json && json.ok) {
      setNewReg('');
      setNewModel('');
      setAddVehicleOpen(false);
      showToast('புதிய வண்டி சேர்க்கப்பட்டது ✓');
    }
  }

  async function handleAddDriver(e) {
    e.preventDefault();
    await apiRequest(
      '/api/drivers',
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name: drvName, phone: drvPhone, pin: drvPin })
      },
      () => {
        updateLocalData((prev) => ({
          ...prev,
          drivers: [...prev.drivers, { id: Date.now(), name: drvName, phone: drvPhone, pin: drvPin, vehicle_id: 1, status: 'ஓய்வு', trips_today: 0, batta_today: 750, batta_paid: 0 }]
        }));
        return { ok: true };
      }
    );
    setDrvName('');
    setDrvPhone('');
    setAddDriverOpen(false);
    showToast('புதிய ஓட்டுனர் சேர்க்கப்பட்டார் ✓');
  }

  async function handleAddTrip(e) {
    e.preventDefault();
    await apiRequest(
      '/api/trips',
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ vehicle_id: Number(tripVehicleId), route: tripRoute, fare: Number(tripFare) })
      },
      () => {
        const v = data.vehicles.find((x) => x.id === Number(tripVehicleId)) || data.vehicles[0];
        updateLocalData((prev) => ({
          ...prev,
          trips: [{ id: Date.now(), vehicle_id: v.id, vehicle_reg: v.reg, driver_name: v.driver_name, route: tripRoute, fare: Number(tripFare), status: 'நடைபெறுகிறது' }, ...(prev.trips || [])],
          vehicles: prev.vehicles.map((x) => (x.id === v.id ? { ...x, trip: tripRoute, status: 'ஓடுகிறது', speed: 58, today_revenue: (x.today_revenue || 0) + Number(tripFare) } : x))
        }));
        return { ok: true };
      }
    );
    setTripRoute('');
    setTripFare('');
    setAddTripOpen(false);
    showToast('புதிய பயணம் தொடங்கப்பட்டது ✓');
  }

  function exportCsvReport() {
    const rows = [
      ['Date', 'Driver', 'Vehicle', 'Type', 'Amount', 'Note'],
      ...data.expenses.map((ex) => [ex.created_at || '', ex.driver_name || '', ex.vehicle_reg || '', ex.type || '', ex.amount || 0, (ex.note || '').replace(/,/g, ' ')])
    ];
    const blob = new Blob(['\uFEFF' + rows.map((r) => r.join(',')).join('\n')], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'vahanam-report.csv';
    a.click();
    URL.revokeObjectURL(url);
    showToast('கணக்கு CSV பதிவிறக்கம் ஆனது ✓');
  }

  // ==========================================
  // 1. ULTRA-SIMPLE LOGIN SCREEN
  // ==========================================
  if (showLogin) {
    return (
      <div className={`min-h-screen ${bgPage} flex items-center justify-center p-4`}>
        <div className={`w-full max-w-sm border rounded-3xl p-6 space-y-5 shadow-xl ${bgCard}`}>
          <div className="text-center space-y-2">
            <div className="w-16 h-16 rounded-2xl bg-blue-600 text-white font-bold text-3xl flex items-center justify-center mx-auto shadow-md">வா</div>
            <h1 className="text-2xl font-bold">{lang === 'ta' ? 'வாகனம் AI' : 'Vahanam AI'}</h1>
            <p className={`text-sm ${textMuted}`}>{lang === 'ta' ? 'எளிய வாகன மேலாண்மை செயலி' : 'Simple Vehicle App'}</p>
          </div>

          {/* 2 Big Role Buttons */}
          <div className="grid grid-cols-2 gap-3">
            <button
              type="button"
              onClick={() => { setLoginRole('driver'); setLoginPhone('9876543210'); setLoginError(''); }}
              className={`py-4 px-3 rounded-2xl border-2 text-center font-bold text-sm transition ${loginRole === 'driver' ? 'border-blue-600 bg-blue-600 text-white shadow-md' : `${bgSub} ${textMuted}`}`}
            >
              <div className="text-2xl mb-1">🚗</div>
              {lang === 'ta' ? 'நான் ஓட்டுனர்' : 'Driver'}
            </button>
            <button
              type="button"
              onClick={() => { setLoginRole('owner'); setLoginPhone('9999999999'); setLoginError(''); }}
              className={`py-4 px-3 rounded-2xl border-2 text-center font-bold text-sm transition ${loginRole === 'owner' ? 'border-blue-600 bg-blue-600 text-white shadow-md' : `${bgSub} ${textMuted}`}`}
            >
              <div className="text-2xl mb-1">🏢</div>
              {lang === 'ta' ? 'நான் உரிமையாளர்' : 'Owner'}
            </button>
          </div>

          <form onSubmit={handleLogin} className="space-y-3">
            <div>
              <label className={`text-xs font-semibold block mb-1 ${textMuted}`}>
                {lang === 'ta' ? '📞 மொபைல் எண்' : 'Mobile Number'}
              </label>
              <input
                type="tel"
                inputMode="numeric"
                value={loginPhone}
                onChange={(e) => setLoginPhone(e.target.value)}
                placeholder="9876543210"
                className={`w-full px-4 py-3 rounded-2xl border text-base text-center font-semibold focus:outline-none focus:border-blue-500 ${bgInput}`}
              />
            </div>

            <div>
              <label className={`text-xs font-semibold block mb-1 text-center ${textMuted}`}>
                {loginRole === 'driver' ? '🔒 4 இலக்க PIN (எ.கா: 1111)' : '🔒 4 இலக்க PIN (எ.கா: 9999)'}
              </label>
              <input
                type="password"
                inputMode="numeric"
                value={loginPin}
                onChange={(e) => setLoginPin(e.target.value)}
                placeholder="••••"
                className={`w-full px-4 py-3 rounded-2xl border text-xl text-center tracking-[0.6em] focus:outline-none focus:border-blue-500 ${bgInput}`}
              />
            </div>

            {loginError && <p className="text-xs text-rose-500 text-center font-semibold">{loginError}</p>}

            <button type="submit" className="w-full py-3.5 rounded-2xl bg-blue-600 hover:bg-blue-700 text-white font-bold text-base shadow-md">
              {lang === 'ta' ? 'உள்ளே செல்' : 'Login'}
            </button>
          </form>

          <div className="pt-3 border-t border-slate-200 dark:border-slate-800 flex items-center justify-between gap-2">
            <button
              type="button"
              onClick={() => {
                setSessionRole(loginRole);
                setShowLogin(false);
                showToast(loginRole === 'driver' ? 'ஓட்டுனர் கணக்கு ✓' : 'உரிமையாளர் கணக்கு ✓');
              }}
              className="flex-1 py-2.5 rounded-xl bg-emerald-600/10 text-emerald-600 font-bold text-xs"
            >
              ⚡ உடனே திற (Demo)
            </button>
            <button onClick={() => setLang(lang === 'ta' ? 'en' : 'ta')} className={`px-3 py-2.5 rounded-xl border text-xs font-bold ${bgSub}`}>
              {lang === 'ta' ? 'EN' : 'தமிழ்'}
            </button>
            <button onClick={() => setTheme(isDark ? 'light' : 'dark')} className={`p-2.5 rounded-xl border ${bgSub}`}>
              {isDark ? <Sun className="w-4 h-4 text-amber-400" /> : <Moon className="w-4 h-4" />}
            </button>
          </div>
        </div>
      </div>
    );
  }

  // ==========================================
  // 2. CLEAN SINGLE-COLUMN MOBILE APP LAYOUT
  // ==========================================
  return (
    <div className={`min-h-screen ${bgPage} flex justify-center sm:py-6 sm:px-4`}>
      {toast && (
        <div className="fixed top-4 left-1/2 -translate-x-1/2 z-50 px-5 py-2.5 rounded-full bg-emerald-600 text-white text-sm font-bold shadow-lg">
          {toast}
        </div>
      )}

      {/* Centered Mobile App Shell */}
      <div className={`w-full max-w-[430px] sm:rounded-[32px] sm:border-2 shadow-2xl overflow-hidden flex flex-col min-h-screen sm:min-h-[760px] ${bgCard}`}>
        {/* Simple Top Bar */}
        <div className="px-4 py-3.5 bg-blue-600 text-white flex items-center justify-between">
          <div>
            <div className="text-xs text-blue-100">
              {sessionRole === 'driver' ? `ஓட்டுனர்: ${currentDriver.name}` : 'உரிமையாளர்: ராஜேஷ்'}
            </div>
            <div className="text-base font-bold">
              {sessionRole === 'driver' ? currentVehicle.reg : `${data.vehicles.length} வண்டிகள்`}
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={() => { setLookupResult(null); setLookupOpen(true); }}
              className="p-2 rounded-xl bg-white/20 hover:bg-white/30"
              title="வண்டி / லைசென்ஸ் தேடல்"
            >
              <Search className="w-4 h-4" />
            </button>
            <button
              onClick={() => setSessionRole(sessionRole === 'driver' ? 'owner' : 'driver')}
              className="px-2.5 py-1.5 rounded-xl bg-white/20 hover:bg-white/30 text-xs font-bold"
            >
              {sessionRole === 'driver' ? 'உரிமையாளர்' : 'ஓட்டுனர்'}
            </button>
            <button
              onClick={() => setTheme(isDark ? 'light' : 'dark')}
              className="p-2 rounded-xl bg-white/20 hover:bg-white/30"
              title="Theme"
            >
              {isDark ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
            </button>
            <button
              onClick={() => setShowLogin(true)}
              className="p-2 rounded-xl bg-white/20 hover:bg-white/30"
              title="வெளியேறு"
            >
              <LogOut className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Active SOS Banner */}
        {data.activeSos.length > 0 && (
          <div className="m-3 p-3.5 rounded-2xl bg-rose-600 text-white text-sm space-y-2 shadow">
            <div className="font-bold flex items-center gap-2">
              <ShieldAlert className="w-5 h-5 shrink-0" />
              🚨 அவசர உதவி: {data.activeSos[0].driver_name} ({data.activeSos[0].vehicle_reg})
            </div>
            <div className="text-xs text-rose-100">{data.activeSos[0].reason} • {data.activeSos[0].location}</div>
            {sessionRole === 'owner' && (
              <button onClick={() => handleResolveSos(data.activeSos[0].id)} className="px-3 py-1.5 rounded-xl bg-white text-rose-700 font-bold text-xs">
                உதவி அனுப்பப்பட்டது ✓
              </button>
            )}
          </div>
        )}

        {/* Main Screen Body */}
        <div className="flex-1 p-4 space-y-4 overflow-y-auto">
          {sessionRole === 'driver' ? (
            <>
              {/* DRIVER HOME TAB */}
              {driverTab === 'home' && (
                <>
                  {/* 1. Big Start/End Work Button */}
                  <div className={`p-4 rounded-2xl border space-y-3 ${bgSub}`}>
                    <div className="flex items-center justify-between">
                      <span className="text-base font-bold flex items-center gap-2">
                        <span className={`w-3 h-3 rounded-full ${currentDriver.status === 'பணியில்' ? 'bg-emerald-500' : 'bg-slate-400'}`} />
                        {currentDriver.status === 'பணியில்' ? 'வேலையில் உள்ளீர்கள்' : 'ஓய்வில் உள்ளீர்கள்'}
                      </span>
                      <span className={`text-xs font-semibold ${textMuted}`}>⛽ {currentVehicle.fuel}%</span>
                    </div>
                    <button
                      onClick={handleToggleShift}
                      className={`w-full py-4 rounded-2xl font-bold text-base shadow transition ${currentDriver.status === 'பணியில்' ? 'bg-amber-400 text-slate-950' : 'bg-emerald-600 text-white'}`}
                    >
                      {currentDriver.status === 'பணியில்' ? '⏸️ வேலை முடிந்தது' : '▶️ வேலையைத் தொடங்கு'}
                    </button>
                  </div>

                  {/* Current Trip Card */}
                  <div className={`p-4 rounded-2xl border flex items-center justify-between ${bgSub}`}>
                    <div>
                      <div className={`text-xs ${textMuted}`}>இன்றைய பயணம்</div>
                      <div className="text-base font-bold mt-0.5">{currentVehicle.trip}</div>
                    </div>
                    {activeMyTrip && (
                      <button onClick={() => handleCompleteTrip(activeMyTrip.id)} className="px-3 py-2 rounded-xl bg-emerald-600 text-white text-xs font-bold">
                        முடிந்தது ✓
                      </button>
                    )}
                  </div>

                  {/* Vehicle & Owner Info Bar for Driver */}
                  <div
                    onClick={() => setShowVehicleOwnerModal(true)}
                    className={`p-3.5 rounded-2xl border border-blue-500/40 cursor-pointer flex items-center justify-between ${bgSub}`}
                  >
                    <div>
                      <div className="text-sm font-bold">🚗 {currentVehicle.reg} ({currentVehicle.model})</div>
                      <div className={`text-xs ${textMuted}`}>🏢 உரிமையாளர்: {(data.owner && data.owner.name) || 'ராஜேஷ்'} • 📞 {(data.owner && data.owner.phone) || '9999999999'}</div>
                    </div>
                    <span className="px-2.5 py-1 rounded-xl bg-blue-600/15 text-blue-600 text-xs font-bold">விவரம்</span>
                  </div>

                  {/* 2. Big 2x2 Action Grid */}
                  <div className="grid grid-cols-2 gap-3">
                    <button onClick={() => setDriverTab('expense')} className={`p-5 rounded-2xl border text-center space-y-2 hover:border-blue-500 transition ${bgSub}`}>
                      <div className="text-3xl">⛽</div>
                      <div className="text-base font-bold">டீசல் / செலவு</div>
                      <div className={`text-xs ${textMuted}`}>இன்று: ₹{myExpenseTotal.toLocaleString('en-IN')}</div>
                    </button>

                    <button onClick={() => setDriverTab('map')} className={`p-5 rounded-2xl border text-center space-y-2 hover:border-blue-500 transition ${bgSub}`}>
                      <div className="text-3xl">🗺️</div>
                      <div className="text-base font-bold">வழி / வரைபடம்</div>
                      <div className={`text-xs ${textMuted}`}>{currentVehicle.speed} km/h</div>
                    </button>

                    <button onClick={() => { setVoiceReply(''); setVoiceOpen(true); }} className={`p-5 rounded-2xl border text-center space-y-2 hover:border-blue-500 transition ${bgSub}`}>
                      <div className="text-3xl">🎙️</div>
                      <div className="text-base font-bold">தமிழில் பேசு</div>
                      <div className={`text-xs ${textMuted}`}>குரல் உதவி</div>
                    </button>

                    <button onClick={() => setSosOpen(true)} className="p-5 rounded-2xl bg-rose-600 text-white text-center space-y-2 shadow-md hover:bg-rose-700 transition">
                      <div className="text-3xl">🚨</div>
                      <div className="text-base font-bold">அவசர உதவி</div>
                      <div className="text-xs text-rose-100">SOS (1-Tap)</div>
                    </button>
                  </div>

                  {/* Simple Salary / Batta Bar */}
                  <div className={`p-4 rounded-2xl border flex items-center justify-between ${bgSub}`}>
                    <div>
                      <div className={`text-xs ${textMuted}`}>இன்றைய பேட்டா</div>
                      <div className="text-lg font-bold text-emerald-600">₹{currentDriver.batta_today}</div>
                    </div>
                    <span className={`px-3 py-1 rounded-full text-xs font-bold ${currentDriver.batta_paid ? 'bg-emerald-500/15 text-emerald-600' : 'bg-amber-500/20 text-amber-600'}`}>
                      {currentDriver.batta_paid ? 'வழங்கப்பட்டது ✓' : 'நிலுவையில்'}
                    </span>
                  </div>
                </>
              )}

              {/* DRIVER EXPENSE TAB */}
              {driverTab === 'expense' && (
                <div className="space-y-4">
                  <form onSubmit={handleAddExpense} className={`p-4 rounded-2xl border space-y-3 ${bgSub}`}>
                    <div className="text-base font-bold">செலவு பதிவு செய்</div>

                    {/* Quick Type Pills */}
                    <div className="grid grid-cols-3 gap-2">
                      {['எரிபொருள்', 'டோல்', 'பழுது'].map((tp) => (
                        <button
                          key={tp}
                          type="button"
                          onClick={() => setExpType(tp)}
                          className={`py-2.5 rounded-xl text-xs font-bold border ${expType === tp ? 'bg-blue-600 text-white border-blue-600' : bgInput}`}
                        >
                          {tp === 'எரிபொருள்' ? '⛽ டீசல்' : tp === 'டோல்' ? '🛣️ டோல்' : '🔧 பழுது'}
                        </button>
                      ))}
                    </div>

                    {/* Quick Amount Chips */}
                    <div className="flex gap-2">
                      {[500, 1000, 2000, 3000].map((amt) => (
                        <button
                          key={amt}
                          type="button"
                          onClick={() => setExpAmount(String(amt))}
                          className={`flex-1 py-2 rounded-xl border text-xs font-bold ${bgInput}`}
                        >
                          ₹{amt}
                        </button>
                      ))}
                    </div>

                    <input
                      type="number"
                      min="1"
                      required
                      value={expAmount}
                      onChange={(e) => setExpAmount(e.target.value)}
                      placeholder="தொகை (₹)"
                      className={`w-full px-4 py-3 rounded-xl border text-base font-bold ${bgInput}`}
                    />

                    <label className={`flex items-center justify-center gap-2 py-2.5 px-3 rounded-xl border border-dashed cursor-pointer text-xs font-semibold ${bgInput}`}>
                      <Camera className="w-4 h-4 text-blue-500" />
                      <span>{expReceipt ? 'ரசீது போட்டோ இணைக்கப்பட்டது ✓' : 'ரசீது போட்டோ எடு (விருப்பம்)'}</span>
                      <input type="file" accept="image/*" capture="environment" onChange={handleReceiptUpload} className="hidden" />
                    </label>

                    <button type="submit" className="w-full py-3.5 rounded-xl bg-blue-600 text-white text-sm font-bold shadow">
                      ✓ சேமிக்கவும்
                    </button>
                  </form>

                  <div className="space-y-2">
                    <div className={`text-xs font-bold ${textMuted}`}>இன்றைய செலவுகள்</div>
                    {myExpenses.map((ex) => (
                      <div key={ex.id} className={`p-3.5 rounded-2xl border flex items-center justify-between ${bgSub}`}>
                        <div className="flex items-center gap-2.5">
                          {ex.receipt_data && (
                            <img src={ex.receipt_data} alt="Receipt" onClick={() => setReceiptPreview(ex.receipt_data)} className="w-10 h-10 rounded-lg object-cover cursor-pointer" />
                          )}
                          <div>
                            <div className="text-sm font-bold">{ex.type}</div>
                            <div className={`text-xs ${textMuted}`}>{ex.note}</div>
                          </div>
                        </div>
                        <div className="text-base font-bold">₹{ex.amount.toLocaleString('en-IN')}</div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* DRIVER MAP TAB */}
              {driverTab === 'map' && (
                <div className="space-y-4">
                  <div className="flex items-center justify-between">
                    <span className="text-base font-bold">நேரடி வரைபடம்</span>
                    <button onClick={() => handleTelemetryStep(currentVehicle.id)} className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-blue-600 text-white text-xs font-bold">
                      <RefreshCw className="w-3.5 h-3.5" /> புதுப்பி
                    </button>
                  </div>
                  <LiveMap vehicles={[currentVehicle]} selectedVehicleId={currentVehicle.id} />

                  <div className="space-y-2">
                    <div className={`text-xs font-bold ${textMuted}`}>பயண வரலாறு</div>
                    {myTrips.map((tr) => (
                      <div key={tr.id} className={`p-3.5 rounded-2xl border flex items-center justify-between ${bgSub}`}>
                        <div>
                          <div className="text-sm font-bold">{tr.route}</div>
                          <div className={`text-xs ${textMuted}`}>₹{tr.fare?.toLocaleString('en-IN')}</div>
                        </div>
                        <span className={`px-2.5 py-1 rounded-full text-xs font-bold ${tr.status === 'முடிந்தது' ? 'bg-emerald-500/15 text-emerald-600' : 'bg-blue-500/15 text-blue-600'}`}>
                          {tr.status}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </>
          ) : (
            <>
              {/* OWNER FLEET TAB */}
              {ownerTab === 'fleet' && (
                <div className="space-y-4">
                  {/* Simple 3 Money Boxes */}
                  <div className="grid grid-cols-3 gap-2 text-center">
                    <div className={`p-3 rounded-2xl border ${bgSub}`}>
                      <div className={`text-xs ${textMuted}`}>வரவு</div>
                      <div className="text-base font-bold text-emerald-600 mt-0.5">₹{totalRevenue.toLocaleString('en-IN')}</div>
                    </div>
                    <div className={`p-3 rounded-2xl border ${bgSub}`}>
                      <div className={`text-xs ${textMuted}`}>செலவு</div>
                      <div className="text-base font-bold text-amber-600 mt-0.5">₹{totalExpenses.toLocaleString('en-IN')}</div>
                    </div>
                    <div className={`p-3 rounded-2xl border ${bgSub}`}>
                      <div className={`text-xs ${textMuted}`}>லாபம்</div>
                      <div className="text-base font-bold text-blue-600 mt-0.5">₹{netProfit.toLocaleString('en-IN')}</div>
                    </div>
                  </div>

                  <LiveMap vehicles={data.vehicles} selectedVehicleId={data.vehicles[0]?.id} />

                  <div className="grid grid-cols-2 gap-2">
                    <button onClick={() => setAddTripOpen(true)} className="py-2.5 rounded-xl bg-emerald-600 text-white text-xs font-bold">
                      + புதிய பயணம்
                    </button>
                    <button onClick={() => setAddVehicleOpen(true)} className="py-2.5 rounded-xl bg-blue-600 text-white text-xs font-bold">
                      + புதிய வண்டி
                    </button>
                  </div>

                  <div className="space-y-2.5">
                    {data.vehicles.map((v) => (
                      <div key={v.id} className={`p-4 rounded-2xl border space-y-1.5 ${bgSub}`}>
                        <div className="flex items-center justify-between">
                          <div className="text-base font-bold">{v.reg}</div>
                          <span className={`text-xs px-2.5 py-0.5 rounded-full font-bold ${v.status === 'ஓடுகிறது' ? 'bg-emerald-500/15 text-emerald-600' : 'bg-slate-500/15 text-slate-500'}`}>
                            {v.status}
                          </span>
                        </div>
                        <div className={`text-xs ${textMuted}`}>{v.model} • ஓட்டுனர்: {v.driver_name}</div>
                        <div className="text-xs font-semibold pt-1">📍 {v.location} • {v.speed} km/h • ⛽ {v.fuel}%</div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* OWNER FINANCE & ALERTS TAB */}
              {ownerTab === 'finance' && (
                <div className="space-y-4">
                  <div className={`p-4 rounded-2xl border flex items-center justify-between ${bgSub}`}>
                    <div>
                      <div className={`text-xs ${textMuted}`}>இன்றைய லாபம்</div>
                      <div className="text-2xl font-bold text-emerald-600">₹{netProfit.toLocaleString('en-IN')}</div>
                    </div>
                    <div className="flex gap-2">
                      <button onClick={exportCsvReport} className="inline-flex items-center gap-1 px-3 py-2 rounded-xl bg-blue-600 text-white text-xs font-bold">
                        <Download className="w-3.5 h-3.5" /> CSV
                      </button>
                      <button onClick={() => window.print()} className={`inline-flex items-center gap-1 px-3 py-2 rounded-xl border text-xs font-bold ${bgInput}`}>
                        <Printer className="w-3.5 h-3.5" /> PDF
                      </button>
                    </div>
                  </div>

                  {/* Maintenance Alerts */}
                  {data.alerts.length > 0 && (
                    <div className="space-y-2">
                      <div className="text-xs font-bold flex items-center gap-1.5 text-amber-600">
                        <Bell className="w-4 h-4" /> பராமரிப்பு நினைவூட்டல்
                      </div>
                      {data.alerts.map((a) => (
                        <div key={a.id} className={`p-3 rounded-2xl border flex items-center justify-between text-xs ${bgSub}`}>
                          <div>
                            <div className="font-bold">{a.title} ({a.vehicle_reg})</div>
                            <div className={textMuted}>{a.due_text}</div>
                          </div>
                          <button onClick={() => handleResolveAlert(a.id)} className="px-3 py-1.5 rounded-xl bg-emerald-600 text-white font-bold">
                            முடிந்தது
                          </button>
                        </div>
                      ))}
                    </div>
                  )}

                  <div className="space-y-2">
                    <div className={`text-xs font-bold ${textMuted}`}>செலவுப் பட்டியல்</div>
                    {data.expenses.map((ex) => (
                      <div key={ex.id} className={`p-3.5 rounded-2xl border flex items-center justify-between ${bgSub}`}>
                        <div className="flex items-center gap-2.5">
                          {ex.receipt_data && (
                            <img src={ex.receipt_data} alt="Receipt" onClick={() => setReceiptPreview(ex.receipt_data)} className="w-10 h-10 rounded-lg object-cover cursor-pointer" />
                          )}
                          <div>
                            <div className="text-sm font-bold">{ex.type} • {ex.driver_name}</div>
                            <div className={`text-xs ${textMuted}`}>{ex.vehicle_reg}</div>
                          </div>
                        </div>
                        <div className="text-base font-bold">₹{ex.amount.toLocaleString('en-IN')}</div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* OWNER DRIVERS TAB */}
              {ownerTab === 'drivers' && (
                <div className="space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="text-base font-bold">ஓட்டுனர்கள்</span>
                    <button onClick={() => setAddDriverOpen(true)} className="px-3 py-1.5 rounded-xl bg-blue-600 text-white text-xs font-bold">
                      + புதிய ஓட்டுனர்
                    </button>
                  </div>
                  {data.drivers.map((d) => (
                    <div key={d.id} className={`p-4 rounded-2xl border space-y-2 ${bgSub}`}>
                      <div className="flex items-center justify-between">
                        <div>
                          <div className="text-base font-bold">{d.name}</div>
                          <div className={`text-xs ${textMuted}`}>{d.phone} • PIN: {d.pin}</div>
                        </div>
                        <span className={`px-2.5 py-1 rounded-full text-xs font-bold ${d.status === 'பணியில்' ? 'bg-emerald-500/15 text-emerald-600' : 'bg-slate-500/15 text-slate-500'}`}>
                          {d.status}
                        </span>
                      </div>
                      <div className="flex items-center justify-between pt-2 border-t border-slate-500/20 text-sm">
                        <span>பேட்டா: <strong>₹{d.batta_today}</strong></span>
                        <div className="flex items-center gap-2">
                          <button
                            onClick={() => setSelectedDriverDetail(d)}
                            className={`px-3 py-1.5 rounded-xl border text-xs font-bold ${bgInput}`}
                          >
                            👁️ முழு விவரம்
                          </button>
                          <button
                            onClick={() => handlePayDriver(d.id)}
                            disabled={d.batta_paid === 1}
                            className={`px-3.5 py-1.5 rounded-xl text-xs font-bold ${d.batta_paid ? 'bg-emerald-500/15 text-emerald-600' : 'bg-blue-600 text-white'}`}
                          >
                            {d.batta_paid ? 'வழங்கப்பட்டது ✓' : 'அனுப்பு'}
                          </button>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </>
          )}
        </div>

        {/* Simple 3-Tab Bottom Navigation */}
        <div className={`grid grid-cols-3 border-t py-2 ${bgSub}`}>
          {sessionRole === 'driver' ? (
            <>
              <button onClick={() => setDriverTab('home')} className={`flex flex-col items-center py-1.5 text-xs font-bold ${driverTab === 'home' ? 'text-blue-600' : textMuted}`}>
                <Home className="w-5 h-5 mb-0.5" /> முகப்பு
              </button>
              <button onClick={() => setDriverTab('expense')} className={`flex flex-col items-center py-1.5 text-xs font-bold ${driverTab === 'expense' ? 'text-blue-600' : textMuted}`}>
                <Fuel className="w-5 h-5 mb-0.5" /> செலவு
              </button>
              <button onClick={() => setDriverTab('map')} className={`flex flex-col items-center py-1.5 text-xs font-bold ${driverTab === 'map' ? 'text-blue-600' : textMuted}`}>
                <Navigation className="w-5 h-5 mb-0.5" /> வரைபடம்
              </button>
            </>
          ) : (
            <>
              <button onClick={() => setOwnerTab('fleet')} className={`flex flex-col items-center py-1.5 text-xs font-bold ${ownerTab === 'fleet' ? 'text-blue-600' : textMuted}`}>
                <Car className="w-5 h-5 mb-0.5" /> வண்டிகள்
              </button>
              <button onClick={() => setOwnerTab('finance')} className={`flex flex-col items-center py-1.5 text-xs font-bold ${ownerTab === 'finance' ? 'text-blue-600' : textMuted}`}>
                <Wallet className="w-5 h-5 mb-0.5" /> கணக்கு
              </button>
              <button onClick={() => setOwnerTab('drivers')} className={`flex flex-col items-center py-1.5 text-xs font-bold ${ownerTab === 'drivers' ? 'text-blue-600' : textMuted}`}>
                <Users className="w-5 h-5 mb-0.5" /> ஓட்டுனர்
              </button>
            </>
          )}
        </div>
      </div>

      {/* Receipt Image Preview Modal */}
      {receiptPreview && (
        <div onClick={() => setReceiptPreview(null)} className="fixed inset-0 z-50 bg-black/80 flex items-center justify-center p-4">
          <img src={receiptPreview} alt="Receipt" className="max-w-sm w-full rounded-2xl" />
        </div>
      )}

      {/* Voice Modal */}
      {voiceOpen && (
        <div className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-4">
          <div className={`w-full max-w-sm rounded-3xl border p-5 space-y-4 ${bgCard}`}>
            <div className="flex items-center justify-between">
              <h3 className="text-base font-bold">🎙️ தமிழில் பேசுங்கள்</h3>
              <button onClick={() => setVoiceOpen(false)} className={`text-xs px-3 py-1 rounded-xl border ${bgSub}`}>மூடு</button>
            </div>
            <div className="flex flex-col items-center py-2">
              <button onClick={startSpeechRecognition} className={`w-16 h-16 rounded-full flex items-center justify-center shadow-lg ${listening ? 'bg-rose-600 animate-pulse' : 'bg-blue-600'}`}>
                <Mic className="w-8 h-8 text-white" />
              </button>
            </div>
            <div className="flex flex-wrap gap-2">
              <button onClick={() => handleVoiceSubmit('டீசல் ₹1500 பதிவு செய்')} className={`text-xs px-3 py-2 rounded-xl border font-semibold ${bgSub}`}>⛽ டீசல் ₹1500</button>
              <button onClick={() => handleVoiceSubmit('டோல் ₹180 பதிவு செய்')} className={`text-xs px-3 py-2 rounded-xl border font-semibold ${bgSub}`}>🛣️ டோல் ₹180</button>
              <button onClick={() => handleVoiceSubmit('அருகிலுள்ள பங்க் எங்கே?')} className={`text-xs px-3 py-2 rounded-xl border font-semibold ${bgSub}`}>📍 பங்க் எங்கே?</button>
            </div>
            <div className="flex gap-2">
              <input type="text" value={voiceInput} onChange={(e) => setVoiceInput(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && handleVoiceSubmit()} placeholder="எழுதவும்..." className={`flex-1 px-3 py-2.5 rounded-xl border text-sm ${bgInput}`} />
              <button onClick={() => handleVoiceSubmit()} className="px-4 py-2.5 rounded-xl bg-blue-600 text-white text-xs font-bold">அனுப்பு</button>
            </div>
            {voiceReply && <div className={`p-3 rounded-xl border text-sm text-emerald-600 font-semibold ${bgSub}`}>{voiceReply}</div>}
          </div>
        </div>
      )}

      {/* SOS Modal */}
      {sosOpen && (
        <div className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-4">
          <div className={`w-full max-w-sm rounded-3xl border-2 border-rose-600 p-5 space-y-4 ${bgCard}`}>
            <div className="flex items-center gap-2 text-rose-600">
              <AlertTriangle className="w-6 h-6" />
              <h3 className="text-lg font-bold">அவசர உதவி (SOS)</h3>
            </div>
            <div className="grid grid-cols-2 gap-2">
              <button onClick={() => handleSosTrigger('வண்டி பழுது')} className={`p-3 rounded-2xl border text-sm font-bold ${bgSub}`}>🔧 வண்டி பழுது</button>
              <button onClick={() => handleSosTrigger('மருத்துவ உதவி')} className={`p-3 rounded-2xl border text-sm font-bold ${bgSub}`}>🚑 மருத்துவ உதவி</button>
            </div>
            <div className="flex gap-2">
              <button onClick={() => setSosOpen(false)} className={`flex-1 py-3 rounded-2xl border text-sm font-bold ${bgSub}`}>ரத்து</button>
              <button onClick={() => handleSosTrigger('அவசர SOS')} className="flex-1 py-3 rounded-2xl bg-rose-600 text-white text-sm font-bold">உடனே அனுப்பு</button>
            </div>
          </div>
        </div>
      )}

      {/* Add Vehicle Modal */}
      {addVehicleOpen && (
        <div className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-4">
          <form onSubmit={handleAddVehicle} className={`w-full max-w-sm rounded-3xl border p-5 space-y-3 ${bgCard}`}>
            <div className="flex justify-between items-center"><h3 className="font-bold">புதிய வண்டி சேர்</h3><button type="button" onClick={() => setAddVehicleOpen(false)} className="text-xs">மூடு</button></div>
            <input type="text" required value={newReg} onChange={(e) => setNewReg(e.target.value)} placeholder="வண்டி எண் (TN 10 XY 1234)" className={`w-full px-3 py-2.5 rounded-xl border text-sm ${bgInput}`} />
            <input type="text" required value={newModel} onChange={(e) => setNewModel(e.target.value)} placeholder="மாடல் (இன்னோவா / டாடா ஏஸ்)" className={`w-full px-3 py-2.5 rounded-xl border text-sm ${bgInput}`} />
            <input type="text" value={newDriver} onChange={(e) => setNewDriver(e.target.value)} placeholder="ஓட்டுனர் பெயர்" className={`w-full px-3 py-2.5 rounded-xl border text-sm ${bgInput}`} />
            <button type="submit" className="w-full py-3 rounded-xl bg-blue-600 text-white font-bold text-sm">சேமி</button>
          </form>
        </div>
      )}

      {/* Add Driver Modal */}
      {addDriverOpen && (
        <div className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-4">
          <form onSubmit={handleAddDriver} className={`w-full max-w-sm rounded-3xl border p-5 space-y-3 ${bgCard}`}>
            <div className="flex justify-between items-center"><h3 className="font-bold">புதிய ஓட்டுனர் சேர்</h3><button type="button" onClick={() => setAddDriverOpen(false)} className="text-xs">மூடு</button></div>
            <input type="text" required value={drvName} onChange={(e) => setDrvName(e.target.value)} placeholder="பெயர்" className={`w-full px-3 py-2.5 rounded-xl border text-sm ${bgInput}`} />
            <input type="tel" required value={drvPhone} onChange={(e) => setDrvPhone(e.target.value)} placeholder="மொபைல் எண்" className={`w-full px-3 py-2.5 rounded-xl border text-sm ${bgInput}`} />
            <input type="text" required value={drvPin} onChange={(e) => setDrvPin(e.target.value)} placeholder="PIN (4444)" className={`w-full px-3 py-2.5 rounded-xl border text-sm ${bgInput}`} />
            <button type="submit" className="w-full py-3 rounded-xl bg-blue-600 text-white font-bold text-sm">சேமி</button>
          </form>
        </div>
      )}

      {/* Add Trip Modal */}
      {addTripOpen && (
        <div className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-4">
          <form onSubmit={handleAddTrip} className={`w-full max-w-sm rounded-3xl border p-5 space-y-3 ${bgCard}`}>
            <div className="flex justify-between items-center"><h3 className="font-bold">புதிய பயணம்</h3><button type="button" onClick={() => setAddTripOpen(false)} className="text-xs">மூடு</button></div>
            <select value={tripVehicleId} onChange={(e) => setTripVehicleId(e.target.value)} className={`w-full px-3 py-2.5 rounded-xl border text-sm ${bgInput}`}>
              {data.vehicles.map((v) => <option key={v.id} value={v.id}>{v.reg} ({v.driver_name})</option>)}
            </select>
            <input type="text" required value={tripRoute} onChange={(e) => setTripRoute(e.target.value)} placeholder="எங்கிருந்து → எங்கே" className={`w-full px-3 py-2.5 rounded-xl border text-sm ${bgInput}`} />
            <input type="number" required value={tripFare} onChange={(e) => setTripFare(e.target.value)} placeholder="வாடகை (₹)" className={`w-full px-3 py-2.5 rounded-xl border text-sm ${bgInput}`} />
            <button type="submit" className="w-full py-3 rounded-xl bg-emerald-600 text-white font-bold text-sm">தொடங்கு</button>
          </form>
        </div>
      )}

      {/* Owner View: Driver Full Details Modal */}
      {selectedDriverDetail && (
        <div className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-4">
          <div className={`w-full max-w-sm rounded-3xl border p-5 space-y-3 ${bgCard}`}>
            <div className="flex justify-between items-center">
              <h3 className="text-base font-bold">👤 ஓட்டுநர் முழு விவரம்</h3>
              <button onClick={() => setSelectedDriverDetail(null)} className={`text-xs px-2.5 py-1 rounded-lg border ${bgSub}`}>மூடு</button>
            </div>
            <div className={`p-3.5 rounded-2xl border flex items-center justify-between ${bgSub}`}>
              <div>
                <div className="text-base font-bold">{selectedDriverDetail.name}</div>
                <div className={`text-xs ${textMuted}`}>📞 {selectedDriverDetail.phone} • PIN: {selectedDriverDetail.pin}</div>
              </div>
              <a href={`tel:${selectedDriverDetail.phone}`} className="px-3 py-2 rounded-xl bg-emerald-600 text-white text-xs font-bold">📞 அழை</a>
            </div>
            <div className={`p-3.5 rounded-2xl border space-y-1.5 text-xs ${bgSub}`}>
              <div>🪪 <strong>உரிம எண் (License):</strong> {selectedDriverDetail.license || 'TN01 20180045123'}</div>
              <div>📅 <strong>உரிமம் காலாவதி:</strong> {selectedDriverDetail.license_exp || '12-Jun-2032'}</div>
              <div>🏠 <strong>முகவரி:</strong> {selectedDriverDetail.address || 'சென்னை, தமிழ்நாடு'}</div>
              <div>🆘 <strong>அவசரத் தொடர்பு:</strong> {selectedDriverDetail.emergency || '-'}</div>
            </div>
            <div className={`p-3.5 rounded-2xl border space-y-1.5 text-xs ${bgSub}`}>
              <div>🚗 <strong>வண்டி:</strong> {(data.vehicles.find((v) => v.id === selectedDriverDetail.vehicle_id) || currentVehicle).reg}</div>
              <div>💰 <strong>மாத சம்பளம்:</strong> ₹{(selectedDriverDetail.monthly_salary || 20000).toLocaleString('en-IN')} • பேட்டா: ₹{selectedDriverDetail.batta_today}</div>
              <div>⭐ <strong>பாதுகாப்பு மதிப்பெண்:</strong> {selectedDriverDetail.safety_score || 95} / 100</div>
            </div>
          </div>
        </div>
      )}

      {/* Driver View: Vehicle & Owner Info Modal */}
      {showVehicleOwnerModal && (
        <div className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-4">
          <div className={`w-full max-w-sm rounded-3xl border p-5 space-y-3 ${bgCard}`}>
            <div className="flex justify-between items-center">
              <h3 className="text-base font-bold">🚗 வண்டி &amp; 🏢 உரிமையாளர்</h3>
              <button onClick={() => setShowVehicleOwnerModal(false)} className={`text-xs px-2.5 py-1 rounded-lg border ${bgSub}`}>மூடு</button>
            </div>
            <div className={`p-3.5 rounded-2xl border space-y-1.5 text-xs ${bgSub}`}>
              <div className="font-bold text-blue-600 text-sm">🚗 வாகன விவரம்</div>
              <div><strong>வண்டி எண்:</strong> {currentVehicle.reg} ({currentVehicle.model})</div>
              <div><strong>வகை:</strong> {currentVehicle.type || 'வாகனம்'} • ⛽ எரிபொருள்: {currentVehicle.fuel}%</div>
              <div><strong>ஓடோமீட்டர்:</strong> {(currentVehicle.odometer || 48210).toLocaleString('en-IN')} கி.மீ</div>
              <div><strong>இன்சூரன்ஸ்:</strong> {currentVehicle.insurance || '15-Aug-2027'} | <strong>FC:</strong> {currentVehicle.fc || '10-Dec-2027'}</div>
            </div>
            <div className={`p-3.5 rounded-2xl border space-y-2 text-xs ${bgSub}`}>
              <div className="font-bold text-blue-600 text-sm">🏢 உரிமையாளர் தகவல்</div>
              <div><strong>பெயர்:</strong> {(data.owner && data.owner.name) || 'ராஜேஷ்'}</div>
              <div><strong>நிறுவனம்:</strong> {(data.owner && data.owner.company) || 'ஸ்ரீ முருகன் டிராவல்ஸ்'}</div>
              <div><strong>ஊர்:</strong> {(data.owner && data.owner.city) || 'சென்னை, தமிழ்நாடு'}</div>
              <div className="flex items-center justify-between pt-1">
                <span>📞 <strong>{(data.owner && data.owner.phone) || '9999999999'}</strong></span>
                <a href={`tel:${(data.owner && data.owner.phone) || '9999999999'}`} className="px-3 py-2 rounded-xl bg-emerald-600 text-white font-bold">📞 உரிமையாளரை அழை</a>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Vehicle & Driving License Lookup Modal */}
      {lookupOpen && (
        <div className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-4">
          <div className={`w-full max-w-sm rounded-3xl border p-5 space-y-3 ${bgCard}`}>
            <div className="flex justify-between items-center">
              <h3 className="text-base font-bold">🔍 வண்டி &amp; லைசென்ஸ் தேடல்</h3>
              <button onClick={() => setLookupOpen(false)} className={`text-xs px-2.5 py-1 rounded-lg border ${bgSub}`}>மூடு</button>
            </div>
            <div className="grid grid-cols-2 gap-2">
              <button
                onClick={() => { setLookupType('vehicle'); setLookupResult(null); setLookupQuery(''); }}
                className={`py-2 rounded-xl text-xs font-bold border ${lookupType === 'vehicle' ? 'bg-blue-600 text-white border-blue-600' : bgSub}`}
              >
                🚗 வாகன எண்
              </button>
              <button
                onClick={() => { setLookupType('license'); setLookupResult(null); setLookupQuery(''); }}
                className={`py-2 rounded-xl text-xs font-bold border ${lookupType === 'license' ? 'bg-blue-600 text-white border-blue-600' : bgSub}`}
              >
                🪪 லைசென்ஸ் எண்
              </button>
            </div>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                setLookupResult(
                  lookupType === 'vehicle'
                    ? lookupVehicle(lookupQuery, data.vehicles)
                    : lookupLicense(lookupQuery, data.drivers)
                );
              }}
              className="flex gap-2"
            >
              <input
                type="text"
                value={lookupQuery}
                onChange={(e) => setLookupQuery(e.target.value)}
                placeholder={lookupType === 'vehicle' ? 'TN 01 AB 4521' : 'TN01 20180045123'}
                className={`flex-1 px-3 py-2.5 rounded-xl border text-xs font-bold uppercase ${bgInput}`}
              />
              <button type="submit" className="px-4 py-2.5 rounded-xl bg-blue-600 text-white text-xs font-bold">தேடு</button>
            </form>

            {lookupResult && lookupType === 'vehicle' && (
              <div className={`p-3.5 rounded-2xl border border-blue-500/40 space-y-1.5 text-xs ${bgSub}`}>
                <div className="flex justify-between items-center">
                  <span className="text-sm font-bold text-blue-600">🚗 {lookupResult.reg}</span>
                  <span className="px-2 py-0.5 rounded-full bg-emerald-500/15 text-emerald-600 font-bold">{lookupResult.rcStatus}</span>
                </div>
                <div><strong>மாடல்:</strong> {lookupResult.model} ({lookupResult.type})</div>
                <div><strong>எரிபொருள்:</strong> {lookupResult.fuelType}</div>
                <div><strong>RTO:</strong> {lookupResult.rto}</div>
                <div><strong>ஓட்டுநர்:</strong> {lookupResult.driver} • {lookupResult.loc}</div>
                <div><strong>இன்சூரன்ஸ்:</strong> {lookupResult.insurance} | <strong>FC:</strong> {lookupResult.fc}</div>
              </div>
            )}

            {lookupResult && lookupType === 'license' && (
              <div className={`p-3.5 rounded-2xl border border-blue-500/40 space-y-1.5 text-xs ${bgSub}`}>
                <div className="flex justify-between items-center">
                  <span className="text-sm font-bold text-blue-600">🪪 {lookupResult.name}</span>
                  <span className="px-2 py-0.5 rounded-full bg-emerald-500/15 text-emerald-600 font-bold">{lookupResult.status}</span>
                </div>
                <div><strong>லைசென்ஸ்:</strong> {lookupResult.license}</div>
                <div><strong>வகுப்பு:</strong> {lookupResult.vehClass}</div>
                <div><strong>RTO:</strong> {lookupResult.rto}</div>
                <div><strong>காலாவதி:</strong> {lookupResult.licenseExp} • 🩸 {lookupResult.blood}</div>
                <div><strong>மொபைல்:</strong> {lookupResult.phone}</div>
                <div><strong>முகவரி:</strong> {lookupResult.address}</div>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
