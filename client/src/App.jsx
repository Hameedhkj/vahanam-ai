import React, { useEffect, useState } from 'react';
import {
  Car,
  Navigation,
  Mic,
  AlertTriangle,
  Wallet,
  Bell,
  Users,
  Home,
  Fuel,
  ShieldAlert,
  Sparkles,
  CheckCircle2,
  Plus,
  LogOut,
  RefreshCw,
  Clock
} from 'lucide-react';
import { loadLocalState, saveLocalState, apiRequest } from './api';

export default function App() {
  const [data, setData] = useState(() => loadLocalState());

  // Auth / Role state ('login' | 'driver' | 'owner')
  const [sessionRole, setSessionRole] = useState('driver');
  const [showLogin, setShowLogin] = useState(true);
  const [loginRole, setLoginRole] = useState('driver');
  const [loginPin, setLoginPin] = useState('');
  const [loginError, setLoginError] = useState('');

  // Tabs
  const [driverTab, setDriverTab] = useState('home');
  const [ownerTab, setOwnerTab] = useState('fleet');

  // Forms & Modals
  const [expType, setExpType] = useState('எரிபொருள்');
  const [expAmount, setExpAmount] = useState('');
  const [expNote, setExpNote] = useState('');
  const [odometerInput, setOdometerInput] = useState('');

  const [voiceOpen, setVoiceOpen] = useState(false);
  const [voiceInput, setVoiceInput] = useState('');
  const [voiceReply, setVoiceReply] = useState('');
  const [listening, setListening] = useState(false);

  const [sosOpen, setSosOpen] = useState(false);
  const [addVehicleOpen, setAddVehicleOpen] = useState(false);
  const [newReg, setNewReg] = useState('');
  const [newModel, setNewModel] = useState('');
  const [newType, setNewType] = useState('கார் / டாக்ஸி');
  const [newDriver, setNewDriver] = useState('முருகன்');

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

  // Initial state fetch + Real-time SSE connection (falls back to localStorage offline)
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
          // ignore malformed event
        }
      };
    } catch {
      // ignore offline
    }
    return () => es && es.close();
  }, []);

  const currentDriver = data.drivers[0] || {
    id: 1,
    name: 'முருகன்',
    status: 'பணியில்',
    trips_today: 2,
    batta_today: 850,
    batta_paid: 0,
    monthly_salary: 22000,
    safety_score: 96
  };
  const currentVehicle = data.vehicles[0] || {
    id: 1,
    reg: 'TN 01 AB 4521',
    model: 'இன்னோவா கிரிஸ்டா',
    status: 'ஓடுகிறது',
    speed: 64,
    fuel: 72,
    odometer: 48210,
    location: 'செங்கல்பட்டு NH-45',
    trip: 'சென்னை → திருச்சி'
  };

  const myExpenses = data.expenses.filter((e) => e.driver_name === currentDriver.name);
  const myExpenseTotal = myExpenses.reduce((s, e) => s + e.amount, 0);
  const totalRevenue = data.vehicles.reduce((s, v) => s + (v.today_revenue || 0), 0);
  const totalExpenses = data.expenses.reduce((s, e) => s + e.amount, 0);
  const netProfit = totalRevenue - totalExpenses;

  async function handleLogin(e) {
    e.preventDefault();
    setLoginError('');
    const json = await apiRequest(
      '/api/login',
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ role: loginRole, pin: loginPin })
      },
      () => {
        if (loginRole === 'owner') {
          return loginPin === '9999' || !loginPin
            ? { ok: true }
            : { ok: false, error: 'தவறான PIN எண் (உரிமையாளர் PIN: 9999)' };
        }
        return ['1111', '2222', '3333', ''].includes(loginPin)
          ? { ok: true }
          : { ok: false, error: 'தவறான ஓட்டுனர் PIN (எ.கா: 1111)' };
      }
    );
    if (!json || !json.ok) {
      setLoginError((json && json.error) || 'உள்நுழைவு தோல்வி');
      return;
    }
    setSessionRole(loginRole);
    setShowLogin(false);
    setLoginPin('');
    showToast(loginRole === 'driver' ? 'ஓட்டுனர் கணக்கில் உள்நுழைந்தீர்கள்' : 'உரிமையாளர் கணக்கில் உள்நுழைந்தீர்கள்');
  }

  async function handleToggleShift() {
    await apiRequest(
      '/api/shift/toggle',
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ driverId: currentDriver.id, odometer: odometerInput })
      },
      () => {
        updateLocalData((prev) => {
          const isStarting = prev.drivers[0].status !== 'பணியில்';
          const drivers = prev.drivers.map((d, i) =>
            i === 0 ? { ...d, status: isStarting ? 'பணியில்' : 'ஓய்வு' } : d
          );
          const vehicles = prev.vehicles.map((v, i) =>
            i === 0
              ? {
                  ...v,
                  status: isStarting ? 'ஓடுகிறது' : 'நிறுத்தம்',
                  speed: isStarting ? 55 : 0,
                  odometer: odometerInput ? Number(odometerInput) : v.odometer
                }
              : v
          );
          const activities = [
            {
              id: Date.now(),
              message: isStarting ? `${currentDriver.name} பணியைத் தொடங்கினார்` : `${currentDriver.name} பணியை முடித்தார்`,
              level: 'success',
              created_at: 'இப்போது'
            },
            ...prev.activities
          ];
          return { ...prev, drivers, vehicles, activities };
        });
        return { ok: true };
      }
    );
    setOdometerInput('');
    showToast(currentDriver.status === 'பணியில்' ? 'பணி முடிக்கப்பட்டது' : 'பணி தொடங்கப்பட்டது');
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
          note: expNote
        })
      },
      () => {
        updateLocalData((prev) => {
          const expenses = [
            {
              id: Date.now(),
              vehicle_id: currentVehicle.id,
              vehicle_reg: currentVehicle.reg,
              driver_name: currentDriver.name,
              type: expType,
              amount: amt,
              note: expNote || `${expType} பதிவு`,
              created_at: 'இப்போது'
            },
            ...prev.expenses
          ];
          const vehicles =
            expType === 'எரிபொருள்'
              ? prev.vehicles.map((v) => (v.id === currentVehicle.id ? { ...v, fuel: Math.min(100, v.fuel + 25) } : v))
              : prev.vehicles;
          const activities = [
            {
              id: Date.now() + 1,
              message: `${currentDriver.name} ₹${amt.toLocaleString('en-IN')} ${expType} செலவு பதிவு செய்தார்`,
              level: 'info',
              created_at: 'இப்போது'
            },
            ...prev.activities
          ];
          return { ...prev, expenses, vehicles, activities };
        });
        return { ok: true };
      }
    );
    setExpAmount('');
    setExpNote('');
    showToast('செலவு உரிமையாளருக்கு அனுப்பப்பட்டது ✓');
  }

  async function handleTelemetryStep(vehicleId) {
    await apiRequest(`/api/vehicles/${vehicleId}/telemetry`, { method: 'POST' }, () => {
      updateLocalData((prev) => ({
        ...prev,
        vehicles: prev.vehicles.map((v) =>
          v.id === vehicleId && v.status === 'ஓடுகிறது'
            ? { ...v, speed: Math.max(40, Math.min(80, v.speed + 4)), odometer: v.odometer + 2 }
            : v
        )
      }));
      return { ok: true };
    });
    showToast('GPS தகவல் புதுப்பிக்கப்பட்டது');
  }

  async function handleVoiceSubmit(cmdText) {
    const cmd = (cmdText || voiceInput).trim();
    if (!cmd) return;
    const json = await apiRequest(
      '/api/voice-command',
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          command: cmd,
          driverName: currentDriver.name,
          vehicleId: currentVehicle.id
        })
      },
      () => {
        const numMatch = cmd.match(/\d+/);
        const amount = numMatch ? parseInt(numMatch[0], 10) : 0;
        if ((cmd.includes('டீசல்') || cmd.includes('பெட்ரோல்') || cmd.includes('எரிபொருள்')) && amount > 0) {
          updateLocalData((prev) => ({
            ...prev,
            expenses: [
              { id: Date.now(), vehicle_id: currentVehicle.id, vehicle_reg: currentVehicle.reg, driver_name: currentDriver.name, type: 'எரிபொருள்', amount, note: 'AI குரல் பதிவு', created_at: 'இப்போது' },
              ...prev.expenses
            ],
            activities: [
              { id: Date.now() + 1, message: `${currentDriver.name} (AI குரல்): ₹${amount.toLocaleString('en-IN')} எரிபொருள் பதிவு`, level: 'info', created_at: 'இப்போது' },
              ...prev.activities
            ]
          }));
          return { ok: true, reply: `சரி! ₹${amount.toLocaleString('en-IN')} எரிபொருள் செலவு பதிவு செய்யப்பட்டுவிட்டது.` };
        }
        if (cmd.includes('டோல்') && amount > 0) {
          updateLocalData((prev) => ({
            ...prev,
            expenses: [
              { id: Date.now(), vehicle_id: currentVehicle.id, vehicle_reg: currentVehicle.reg, driver_name: currentDriver.name, type: 'டோல்', amount, note: 'AI குரல் பதிவு', created_at: 'இப்போது' },
              ...prev.expenses
            ]
          }));
          return { ok: true, reply: `சரி! ₹${amount.toLocaleString('en-IN')} டோல் செலவு பதிவு செய்யப்பட்டது.` };
        }
        if (cmd.includes('பங்க்') || cmd.includes('எங்கே')) {
          return { ok: true, reply: 'இன்னும் 4.2 கி.மீ தூரத்தில் HP பெட்ரோல் பங்க் (NH-45 வலது பக்கம்) உள்ளது.' };
        }
        return { ok: true, reply: `புரிந்தது! உங்கள் வாகனம் ${currentVehicle.reg} தற்போது ${currentVehicle.location} அருகே ${currentVehicle.speed} km/h வேகத்தில் உள்ளது.` };
      }
    );
    setVoiceReply((json && json.reply) || '');
    setVoiceInput('');

    // Speak reply in Tamil if supported
    if (typeof window !== 'undefined' && 'speechSynthesis' in window && json && json.reply) {
      const utter = new SpeechSynthesisUtterance(json.reply);
      utter.lang = 'ta-IN';
      window.speechSynthesis.speak(utter);
    }
  }

  function startSpeechRecognition() {
    const SpeechRec = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SpeechRec) {
      setVoiceReply('உங்கள் சாதனத்தில் நேரடி மைக் இல்லை. கீழே உள்ள கட்டளைகளைத் தட்டவும் அல்லது டைப் செய்யவும்.');
      return;
    }
    const rec = new SpeechRec();
    rec.lang = 'ta-IN';
    rec.interimResults = false;
    setListening(true);
    rec.onresult = (event) => {
      const transcript = event.results[0][0].transcript;
      setListening(false);
      handleVoiceSubmit(transcript);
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
        body: JSON.stringify({
          driverName: currentDriver.name,
          vehicleReg: currentVehicle.reg,
          reason,
          location: currentVehicle.location
        })
      },
      () => {
        updateLocalData((prev) => ({
          ...prev,
          activeSos: [{ id: Date.now(), driver_name: currentDriver.name, vehicle_reg: currentVehicle.reg, reason, location: currentVehicle.location }],
          activities: [{ id: Date.now() + 1, message: `🚨 அவசர SOS (${reason}) — ${currentDriver.name}`, level: 'error', created_at: 'இப்போது' }, ...prev.activities]
        }));
        return { ok: true };
      }
    );
    setSosOpen(false);
    showToast('🚨 அவசர SOS எச்சரிக்கை அனுப்பப்பட்டது!');
  }

  async function handleResolveSos(id) {
    await apiRequest(`/api/sos/${id}/resolve`, { method: 'POST' }, () => {
      updateLocalData((prev) => ({ ...prev, activeSos: [] }));
      return { ok: true };
    });
    showToast('SOS நிலை சரிசெய்யப்பட்டது');
  }

  async function handleRemindAlert(id) {
    await apiRequest(`/api/alerts/${id}/remind`, { method: 'POST' }, () => {
      updateLocalData((prev) => ({
        ...prev,
        alerts: prev.alerts.map((a) => (a.id === id ? { ...a, reminded: 1 } : a))
      }));
      return { ok: true };
    });
    showToast('நினைவூட்டல் அனுப்பப்பட்டது ✓');
  }

  async function handleResolveAlert(id) {
    await apiRequest(`/api/alerts/${id}/resolve`, { method: 'POST' }, () => {
      updateLocalData((prev) => ({
        ...prev,
        alerts: prev.alerts.filter((a) => a.id !== id)
      }));
      return { ok: true };
    });
    showToast('பராமரிப்பு பணி முடிந்தது ✓');
  }

  async function handlePayDriver(id) {
    await apiRequest(`/api/drivers/${id}/pay`, { method: 'POST' }, () => {
      updateLocalData((prev) => ({
        ...prev,
        drivers: prev.drivers.map((d) => (d.id === id ? { ...d, batta_paid: 1 } : d))
      }));
      return { ok: true };
    });
    showToast('பேட்டா வழங்கப்பட்டது ✓');
  }

  async function handleAddVehicle(e) {
    e.preventDefault();
    const json = await apiRequest(
      '/api/vehicles',
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ reg: newReg, model: newModel, type: newType, driver_name: newDriver })
      },
      () => {
        updateLocalData((prev) => ({
          ...prev,
          vehicles: [
            ...prev.vehicles,
            {
              id: Date.now(),
              reg: newReg.toUpperCase(),
              model: newModel,
              type: newType,
              driver_name: newDriver,
              status: 'நிறுத்தம்',
              speed: 0,
              fuel: 80,
              odometer: 10000,
              location: 'சென்னை',
              trip: 'தயார் நிலையில்',
              today_revenue: 0
            }
          ]
        }));
        return { ok: true };
      }
    );
    if (json && json.ok) {
      setNewReg('');
      setNewModel('');
      setAddVehicleOpen(false);
      showToast('புதிய வாகனம் சேர்க்கப்பட்டது ✓');
    } else {
      showToast((json && json.error) || 'பிழை');
    }
  }

  if (showLogin) {
    return (
      <div className="min-h-screen bg-slate-950 text-slate-100 flex items-center justify-center p-4">
        <div className="w-full max-w-sm bg-slate-900 border border-slate-800 rounded-3xl p-6 space-y-5 shadow-2xl">
          <div className="text-center space-y-1.5">
            <div className="w-14 h-14 rounded-2xl bg-blue-600 text-white font-bold text-2xl flex items-center justify-center mx-auto shadow-lg">வா</div>
            <h1 className="text-xl font-bold">வாகனம் AI உள்நுழைவு</h1>
            <p className="text-xs text-slate-400">ஓட்டுனர் மற்றும் உரிமையாளருக்கான ஸ்மார்ட் செயலி</p>
          </div>

          <div className="grid grid-cols-2 gap-2 p-1 bg-slate-950 rounded-xl border border-slate-800">
            <button
              type="button"
              onClick={() => { setLoginRole('driver'); setLoginError(''); }}
              className={`py-2.5 rounded-lg text-xs font-semibold transition ${loginRole === 'driver' ? 'bg-blue-600 text-white shadow' : 'text-slate-400 hover:text-white'}`}
            >
              🚗 ஓட்டுனர் (Driver)
            </button>
            <button
              type="button"
              onClick={() => { setLoginRole('owner'); setLoginError(''); }}
              className={`py-2.5 rounded-lg text-xs font-semibold transition ${loginRole === 'owner' ? 'bg-blue-600 text-white shadow' : 'text-slate-400 hover:text-white'}`}
            >
              🏢 உரிமையாளர் (Owner)
            </button>
          </div>

          <form onSubmit={handleLogin} className="space-y-3">
            <div>
              <label className="text-xs text-slate-400 block mb-1.5">
                {loginRole === 'driver' ? 'ஓட்டுனர் 4 இலக்க PIN (எ.கா: 1111)' : 'உரிமையாளர் 4 இலக்க PIN (எ.கா: 9999)'}
              </label>
              <input
                type="password"
                inputMode="numeric"
                value={loginPin}
                onChange={(e) => setLoginPin(e.target.value)}
                placeholder="••••"
                className="w-full px-4 py-3 rounded-xl bg-slate-950 border border-slate-800 text-base text-center tracking-[0.5em] focus:outline-none focus:border-blue-500"
              />
            </div>
            {loginError && <p className="text-xs text-rose-400 text-center">{loginError}</p>}
            <button type="submit" className="w-full py-3 rounded-xl bg-blue-600 hover:bg-blue-500 font-bold text-sm shadow-lg transition">
              உள்நுழைக (Login)
            </button>
          </form>

          <div className="pt-2 border-t border-slate-800 space-y-2">
            <div className="text-xs text-center text-slate-400">அல்லது உடனே சோதித்துப் பார்க்க (Quick Demo):</div>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => { setSessionRole('driver'); setShowLogin(false); showToast('ஓட்டுனர் கணக்கில் உள்நுழைந்தீர்கள்'); }}
                className="py-2 px-2 rounded-xl bg-slate-950 border border-slate-800 hover:border-blue-500 text-xs font-semibold text-blue-300"
              >
                ஓட்டுனர் (1111)
              </button>
              <button
                type="button"
                onClick={() => { setSessionRole('owner'); setShowLogin(false); showToast('உரிமையாளர் கணக்கில் உள்நுழைந்தீர்கள்'); }}
                className="py-2 px-2 rounded-xl bg-slate-950 border border-slate-800 hover:border-emerald-500 text-xs font-semibold text-emerald-300"
              >
                உரிமையாளர் (9999)
              </button>
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100">
      {/* Toast Notification */}
      {toast && (
        <div className="fixed top-4 left-1/2 -translate-x-1/2 z-50 px-4 py-2 rounded-full bg-emerald-600 text-white text-xs font-semibold shadow-lg">
          {toast}
        </div>
      )}

      <div className="max-w-5xl mx-auto px-3 py-4 sm:px-6 sm:py-6">
        {/* Top Header */}
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 mb-5 pb-4 border-b border-slate-800">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2.5">
              <div className="w-9 h-9 rounded-xl bg-blue-600 text-white font-bold flex items-center justify-center">வா</div>
              <div>
                <h1 className="text-base sm:text-lg font-bold">வாகனம் AI (Vahanam AI)</h1>
                <p className="text-xs text-slate-400">SQLite + Real-time Live Sync PWA</p>
              </div>
            </div>
            <button
              onClick={() => setShowLogin(true)}
              className="sm:hidden p-2 rounded-xl bg-slate-900 border border-slate-800 text-slate-300"
              title="PIN உள்நுழைவு"
            >
              <LogOut className="w-4 h-4" />
            </button>
          </div>

          <div className="flex items-center gap-2">
            <div className="inline-flex p-1 rounded-xl bg-slate-900 border border-slate-800">
              <button
                onClick={() => setSessionRole('driver')}
                className={`px-3.5 py-2 rounded-lg text-xs font-semibold transition ${sessionRole === 'driver' ? 'bg-blue-600 text-white' : 'text-slate-400 hover:text-white'}`}
              >
                ஓட்டுனர் (Driver)
              </button>
              <button
                onClick={() => setSessionRole('owner')}
                className={`px-3.5 py-2 rounded-lg text-xs font-semibold transition ${sessionRole === 'owner' ? 'bg-blue-600 text-white' : 'text-slate-400 hover:text-white'}`}
              >
                உரிமையாளர் (Owner)
              </button>
            </div>
            <button
              onClick={() => setShowLogin(true)}
              className="hidden sm:inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-slate-900 border border-slate-800 text-xs text-slate-300 hover:border-slate-700"
            >
              <LogOut className="w-3.5 h-3.5" /> PIN
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Mobile Phone App Shell */}
          <div className="lg:col-span-7 flex justify-center">
            <div className="w-full max-w-[420px] rounded-[30px] bg-slate-900 border-2 border-slate-800 shadow-2xl overflow-hidden flex flex-col">
              {/* App Header */}
              <div className="px-4 py-3.5 bg-slate-950/70 border-b border-slate-800 flex items-center justify-between">
                <div>
                  <div className="text-xs text-slate-400">
                    {sessionRole === 'driver' ? `வணக்கம், ${currentDriver.name} (ஓட்டுனர்)` : 'வணக்கம், ராஜேஷ் (உரிமையாளர்)'}
                  </div>
                  <div className="text-sm font-bold flex items-center gap-2 mt-0.5">
                    {sessionRole === 'driver' ? (
                      <>
                        <span>{currentVehicle.reg}</span>
                        <span className="text-xs font-normal px-2 py-0.5 rounded-md bg-slate-800 text-slate-300">{currentVehicle.model}</span>
                      </>
                    ) : (
                      <>
                        <span>{data.vehicles.length} வாகனங்கள்</span>
                        <span className="text-xs font-normal px-2 py-0.5 rounded-md bg-emerald-500/15 text-emerald-400">
                          {data.vehicles.filter((v) => v.status === 'ஓடுகிறது').length} ஓடுகின்றன
                        </span>
                      </>
                    )}
                  </div>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    onClick={() => {
                      setVoiceReply('');
                      setVoiceOpen(true);
                    }}
                    className="w-10 h-10 rounded-full bg-blue-600 hover:bg-blue-500 text-white flex items-center justify-center shadow-lg"
                    title="தமிழ் AI குரல் உதவி"
                  >
                    <Mic className="w-5 h-5" />
                  </button>
                  {sessionRole === 'driver' && (
                    <button
                      onClick={() => setSosOpen(true)}
                      className="px-3 py-2 rounded-xl bg-rose-600 hover:bg-rose-500 text-white text-xs font-bold shadow"
                    >
                      SOS
                    </button>
                  )}
                </div>
              </div>

              {/* Active SOS Banner */}
              {data.activeSos.length > 0 && (
                <div className="mx-4 mt-3 p-3 rounded-2xl bg-rose-600 text-white text-xs space-y-1.5">
                  <div className="font-bold flex items-center gap-1.5">
                    <ShieldAlert className="w-4 h-4 shrink-0" />
                    🚨 அவசர SOS: {data.activeSos[0].driver_name} ({data.activeSos[0].vehicle_reg})
                  </div>
                  <div className="text-rose-100">
                    காரணம்: {data.activeSos[0].reason} • இடம்: {data.activeSos[0].location}
                  </div>
                  {sessionRole === 'owner' && (
                    <button
                      onClick={() => handleResolveSos(data.activeSos[0].id)}
                      className="mt-1 px-3 py-1 rounded-lg bg-white text-rose-700 font-bold text-xs"
                    >
                      உதவி அனுப்பப்பட்டது (சரி செய்)
                    </button>
                  )}
                </div>
              )}

              {/* Screen Body */}
              <div className="p-4 space-y-4 min-h-[530px]">
                {sessionRole === 'driver' ? (
                  <>
                    {driverTab === 'home' && (
                      <>
                        {/* Shift Card */}
                        <div className="p-4 rounded-2xl bg-slate-950/70 border border-slate-800 space-y-3">
                          <div className="flex items-center justify-between">
                            <div>
                              <div className="text-xs text-slate-400">இன்றைய பணி நிலை</div>
                              <div className="text-base font-bold mt-0.5 flex items-center gap-2">
                                <span className={`w-2.5 h-2.5 rounded-full ${currentDriver.status === 'பணியில்' ? 'bg-emerald-400' : 'bg-slate-500'}`} />
                                {currentDriver.status === 'பணியில்' ? 'பணியில் உள்ளீர்கள்' : 'ஓய்வு நிலையில்'}
                              </div>
                            </div>
                            <div className="text-right">
                              <div className="text-xs text-slate-400">ஓடோமீட்டர்</div>
                              <div className="text-sm font-bold">{currentVehicle.odometer?.toLocaleString('en-IN')} கி.மீ</div>
                            </div>
                          </div>

                          <div className="flex gap-2">
                            <input
                              type="number"
                              value={odometerInput}
                              onChange={(e) => setOdometerInput(e.target.value)}
                              placeholder="புதிய கி.மீ (விருப்பம்)"
                              className="w-36 px-3 py-2 rounded-xl bg-slate-900 border border-slate-800 text-xs"
                            />
                            <button
                              onClick={handleToggleShift}
                              className={`flex-1 py-2.5 rounded-xl font-bold text-xs transition ${currentDriver.status === 'பணியில்' ? 'bg-amber-500 text-slate-950' : 'bg-emerald-600 text-white'}`}
                            >
                              {currentDriver.status === 'பணியில்' ? '⏸️ பணியை முடி' : '▶️ பணியைத் தொடங்கு'}
                            </button>
                          </div>
                        </div>

                        {/* Current Trip + AI Tip */}
                        <div className="p-4 rounded-2xl bg-slate-950/70 border border-slate-800 space-y-2.5">
                          <div className="flex items-center justify-between text-xs">
                            <span className="text-blue-400 font-semibold">தற்போதைய பயணம்</span>
                            <span className="text-slate-400">வேகம்: {currentVehicle.speed} km/h</span>
                          </div>
                          <div className="text-sm font-bold">{currentVehicle.trip}</div>
                          <div className="p-2.5 rounded-xl bg-blue-600/15 border border-blue-500/30 text-xs text-blue-200 flex items-start gap-2">
                            <Sparkles className="w-4 h-4 text-blue-400 shrink-0 mt-0.5" />
                            <span>AI வழிகாட்டி: 60–70 கி.மீ வேகத்தில் சென்றால் இந்தப் பயணத்தில் 2.4 லிட்டர் டீசல் மிச்சமாகும்.</span>
                          </div>
                        </div>

                        {/* Big Quick Action Buttons */}
                        <div className="grid grid-cols-2 gap-3">
                          <button
                            onClick={() => setDriverTab('expense')}
                            className="p-4 rounded-2xl bg-slate-950/70 border border-slate-800 hover:border-blue-500 text-left space-y-1.5"
                          >
                            <Fuel className="w-5 h-5 text-amber-400" />
                            <div className="text-sm font-bold">செலவு பதிவு</div>
                            <div className="text-xs text-slate-400">டீசல் / டோல் / பழுது</div>
                          </button>
                          <button
                            onClick={() => {
                              setVoiceReply('');
                              setVoiceOpen(true);
                            }}
                            className="p-4 rounded-2xl bg-slate-950/70 border border-slate-800 hover:border-blue-500 text-left space-y-1.5"
                          >
                            <Mic className="w-5 h-5 text-blue-400" />
                            <div className="text-sm font-bold">தமிழில் பேசு</div>
                            <div className="text-xs text-slate-400">AI குரல் உதவி</div>
                          </button>
                        </div>

                        {/* Summary Strip */}
                        <div className="p-3.5 rounded-2xl bg-slate-950/70 border border-slate-800 flex items-center justify-between text-xs">
                          <div>
                            <div className="text-slate-400">இன்றைய செலவு</div>
                            <div className="text-sm font-bold mt-0.5">₹{myExpenseTotal.toLocaleString('en-IN')}</div>
                          </div>
                          <div>
                            <div className="text-slate-400">டிரிப்</div>
                            <div className="text-sm font-bold mt-0.5">{currentDriver.trips_today}</div>
                          </div>
                          <div>
                            <div className="text-slate-400">எரிபொருள்</div>
                            <div className="text-sm font-bold mt-0.5 text-emerald-400">{currentVehicle.fuel}%</div>
                          </div>
                        </div>
                      </>
                    )}

                    {driverTab === 'gps' && (
                      <div className="space-y-3">
                        <div className="p-4 rounded-2xl bg-slate-950/70 border border-slate-800 space-y-3">
                          <div className="flex items-center justify-between">
                            <span className="text-sm font-bold">நேரடி GPS &amp; AI ரூட்</span>
                            <button
                              onClick={() => handleTelemetryStep(currentVehicle.id)}
                              className="inline-flex items-center gap-1 text-xs px-2.5 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200"
                            >
                              <RefreshCw className="w-3.5 h-3.5" /> புதுப்பி
                            </button>
                          </div>

                          <div className="rounded-xl bg-slate-900 border border-slate-800 p-3">
                            <svg viewBox="0 0 320 150" className="w-full h-auto">
                              <path d="M 30 115 Q 150 135 285 35" fill="none" stroke="#475569" strokeWidth="4" strokeDasharray="4 4" />
                              <path d="M 30 115 Q 130 35 285 35" fill="none" stroke="#3b82f6" strokeWidth="5" strokeLinecap="round" className="route-flow" />
                              <circle cx="30" cy="115" r="7" fill="#10b981" />
                              <text x="16" y="138" fill="#e2e8f0" fontSize="12" fontWeight="600">சென்னை</text>
                              <circle cx="155" cy="52" r="9" fill="#3b82f6" />
                              <circle cx="155" cy="52" r="4" fill="#ffffff" />
                              <text x="112" y="32" fill="#93c5fd" fontSize="12" fontWeight="700">நீங்கள் ({currentVehicle.speed} km/h)</text>
                              <circle cx="285" cy="35" r="7" fill="#f43f5e" />
                              <text x="255" y="58" fill="#e2e8f0" fontSize="12" fontWeight="600">திருச்சி</text>
                            </svg>
                          </div>

                          <div className="grid grid-cols-3 gap-2 text-center text-xs">
                            <div className="p-2 rounded-xl bg-slate-900 border border-slate-800">
                              <div className="text-slate-400">இருப்பிடம்</div>
                              <div className="font-bold mt-0.5 truncate">{currentVehicle.location}</div>
                            </div>
                            <div className="p-2 rounded-xl bg-slate-900 border border-slate-800">
                              <div className="text-slate-400">வேகம்</div>
                              <div className="font-bold mt-0.5">{currentVehicle.speed} km/h</div>
                            </div>
                            <div className="p-2 rounded-xl bg-slate-900 border border-slate-800">
                              <div className="text-slate-400">எரிபொருள்</div>
                              <div className="font-bold mt-0.5 text-emerald-400">{currentVehicle.fuel}%</div>
                            </div>
                          </div>
                        </div>
                      </div>
                    )}

                    {driverTab === 'expense' && (
                      <div className="space-y-3">
                        <form onSubmit={handleAddExpense} className="p-4 rounded-2xl bg-slate-950/70 border border-slate-800 space-y-3">
                          <div className="text-sm font-bold">புதிய செலவு பதிவு செய்</div>
                          <div className="grid grid-cols-2 gap-2">
                            <div>
                              <label className="text-xs text-slate-400 block mb-1">வகை</label>
                              <select
                                value={expType}
                                onChange={(e) => setExpType(e.target.value)}
                                className="w-full px-3 py-2 rounded-xl bg-slate-900 border border-slate-800 text-xs"
                              >
                                <option value="எரிபொருள்">⛽ எரிபொருள்</option>
                                <option value="டோல்">🛣️ டோல் (Toll)</option>
                                <option value="பழுது">🔧 பழுது / சர்வீஸ்</option>
                                <option value="உணவு">🍽️ உணவு / பேட்டா</option>
                              </select>
                            </div>
                            <div>
                              <label className="text-xs text-slate-400 block mb-1">தொகை (₹)</label>
                              <input
                                type="number"
                                min="1"
                                required
                                value={expAmount}
                                onChange={(e) => setExpAmount(e.target.value)}
                                placeholder="1500"
                                className="w-full px-3 py-2 rounded-xl bg-slate-900 border border-slate-800 text-xs"
                              />
                            </div>
                          </div>
                          <div>
                            <label className="text-xs text-slate-400 block mb-1">குறிப்பு</label>
                            <input
                              type="text"
                              value={expNote}
                              onChange={(e) => setExpNote(e.target.value)}
                              placeholder="எ.கா. HP பங்க், 15L டீசல்"
                              className="w-full px-3 py-2 rounded-xl bg-slate-900 border border-slate-800 text-xs"
                            />
                          </div>
                          <button type="submit" className="w-full py-2.5 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-xs font-bold">
                            ✓ செலவைப் பதிவு செய்
                          </button>
                        </form>

                        <div className="space-y-2">
                          <div className="text-xs font-bold text-slate-400">இன்றைய பதிவுகள்</div>
                          {myExpenses.map((ex) => (
                            <div key={ex.id} className="p-3 rounded-xl bg-slate-950/70 border border-slate-800 flex items-center justify-between text-xs">
                              <div>
                                <div className="font-bold">{ex.type}</div>
                                <div className="text-slate-400">{ex.note || 'பதிவு'}</div>
                              </div>
                              <div className="text-sm font-bold">₹{ex.amount.toLocaleString('en-IN')}</div>
                            </div>
                          ))}
                        </div>
                      </div>
                    )}

                    {driverTab === 'salary' && (
                      <div className="space-y-3">
                        <div className="p-4 rounded-2xl bg-slate-950/70 border border-slate-800 space-y-3">
                          <div className="text-sm font-bold">ஓட்டுனர் கணக்கு &amp; சம்பளம்</div>
                          <div className="grid grid-cols-2 gap-3 text-xs">
                            <div className="p-3 rounded-xl bg-slate-900 border border-slate-800">
                              <div className="text-slate-400">மாதாந்திர சம்பளம்</div>
                              <div className="text-base font-bold mt-1">₹{currentDriver.monthly_salary?.toLocaleString('en-IN')}</div>
                            </div>
                            <div className="p-3 rounded-xl bg-slate-900 border border-slate-800">
                              <div className="text-slate-400">இன்றைய பேட்டா</div>
                              <div className="text-base font-bold mt-1 text-emerald-400">₹{currentDriver.batta_today}</div>
                            </div>
                          </div>
                          <div className="p-3 rounded-xl bg-slate-900 border border-slate-800 flex items-center justify-between text-xs">
                            <span>இன்றைய பேட்டா நிலை</span>
                            <span className={`px-2.5 py-0.5 rounded-full font-semibold ${currentDriver.batta_paid ? 'bg-emerald-500/15 text-emerald-400' : 'bg-amber-500/20 text-amber-300'}`}>
                              {currentDriver.batta_paid ? 'வழங்கப்பட்டது ✓' : 'நிலுவையில்'}
                            </span>
                          </div>
                        </div>
                        <div className="p-4 rounded-2xl bg-slate-950/70 border border-slate-800 space-y-2 text-xs">
                          <div className="font-bold">AI பாதுகாப்பு மதிப்பெண்</div>
                          <div className="text-2xl font-bold text-emerald-400">{currentDriver.safety_score} / 100 ⭐</div>
                          <p className="text-slate-400">சீரான வேகம் மற்றும் சரியான நேர வருகைக்காக!</p>
                        </div>
                      </div>
                    )}
                  </>
                ) : (
                  <>
                    {/* OWNER MODE */}
                    {ownerTab === 'fleet' && (
                      <div className="space-y-3">
                        <div className="grid grid-cols-3 gap-2 text-center text-xs">
                          <div className="p-2.5 rounded-xl bg-slate-950/70 border border-slate-800">
                            <div className="text-slate-400">இன்றைய வரவு</div>
                            <div className="text-sm font-bold text-emerald-400 mt-0.5">₹{totalRevenue.toLocaleString('en-IN')}</div>
                          </div>
                          <div className="p-2.5 rounded-xl bg-slate-950/70 border border-slate-800">
                            <div className="text-slate-400">செலவு</div>
                            <div className="text-sm font-bold text-amber-400 mt-0.5">₹{totalExpenses.toLocaleString('en-IN')}</div>
                          </div>
                          <div className="p-2.5 rounded-xl bg-slate-950/70 border border-slate-800">
                            <div className="text-slate-400">நிகர லாபம்</div>
                            <div className="text-sm font-bold text-blue-400 mt-0.5">₹{netProfit.toLocaleString('en-IN')}</div>
                          </div>
                        </div>

                        <div className="flex items-center justify-between">
                          <span className="text-xs font-bold text-slate-400">வாகனங்களின் நேரடி நிலை</span>
                          <button
                            onClick={() => setAddVehicleOpen(true)}
                            className="inline-flex items-center gap-1 text-xs px-2.5 py-1 rounded-lg bg-blue-600 text-white font-semibold"
                          >
                            <Plus className="w-3.5 h-3.5" /> புதிய வாகனம்
                          </button>
                        </div>

                        <div className="space-y-2.5">
                          {data.vehicles.map((v) => (
                            <div key={v.id} className="p-3.5 rounded-2xl bg-slate-950/70 border border-slate-800 space-y-2">
                              <div className="flex items-center justify-between">
                                <div>
                                  <div className="text-sm font-bold">
                                    {v.reg} <span className="text-xs font-normal text-slate-400">({v.model})</span>
                                  </div>
                                  <div className="text-xs text-slate-400">ஓட்டுனர்: {v.driver_name} • {v.trip}</div>
                                </div>
                                <span className={`text-xs px-2 py-0.5 rounded-full font-semibold ${v.status === 'ஓடுகிறது' ? 'bg-emerald-500/15 text-emerald-400' : 'bg-slate-800 text-slate-300'}`}>
                                  {v.status}
                                </span>
                              </div>
                              <div className="flex items-center justify-between text-xs pt-2 border-t border-slate-800/80 text-slate-300">
                                <span>📍 {v.location}</span>
                                <span>{v.speed} km/h • ⛽ {v.fuel}%</span>
                              </div>
                            </div>
                          ))}
                        </div>
                      </div>
                    )}

                    {ownerTab === 'finance' && (
                      <div className="space-y-3">
                        <div className="p-4 rounded-2xl bg-slate-950/70 border border-slate-800 space-y-2">
                          <div className="text-xs text-slate-400">இன்றைய நிகர லாபம்</div>
                          <div className="text-2xl font-bold text-emerald-400">₹{netProfit.toLocaleString('en-IN')}</div>
                          <div className="flex justify-between text-xs text-slate-400 pt-1">
                            <span>மொத்த வரவு: ₹{totalRevenue.toLocaleString('en-IN')}</span>
                            <span>மொத்த செலவு: ₹{totalExpenses.toLocaleString('en-IN')}</span>
                          </div>
                        </div>

                        <div className="text-xs font-bold text-slate-400">அனைத்து செலவுப் பதிவுகள் (நேரடி)</div>
                        <div className="space-y-2">
                          {data.expenses.map((ex) => (
                            <div key={ex.id} className="p-3 rounded-xl bg-slate-950/70 border border-slate-800 flex items-center justify-between text-xs">
                              <div>
                                <div className="font-bold">{ex.type} • {ex.driver_name}</div>
                                <div className="text-slate-400">{ex.vehicle_reg} • {ex.note}</div>
                              </div>
                              <div className="text-sm font-bold">₹{ex.amount.toLocaleString('en-IN')}</div>
                            </div>
                          ))}
                        </div>
                      </div>
                    )}

                    {ownerTab === 'alerts' && (
                      <div className="space-y-2.5">
                        <div className="text-sm font-bold">AI பராமரிப்பு &amp; ஆவண எச்சரிக்கைகள்</div>
                        {data.alerts.length === 0 ? (
                          <div className="p-6 text-center text-xs text-slate-400 bg-slate-950/70 rounded-2xl border border-slate-800">
                            எல்லாப் பராமரிப்புப் பணிகளும் முடிந்துவிட்டன! ✓
                          </div>
                        ) : (
                          data.alerts.map((a) => (
                            <div key={a.id} className="p-3.5 rounded-2xl bg-slate-950/70 border border-slate-800 space-y-2 text-xs">
                              <div className="flex items-center justify-between">
                                <span className="font-bold">{a.title}</span>
                                <span className={`px-2 py-0.5 rounded-full font-semibold ${a.level === 'error' ? 'bg-rose-500/20 text-rose-400' : a.level === 'warning' ? 'bg-amber-500/20 text-amber-300' : 'bg-emerald-500/20 text-emerald-400'}`}>
                                  {a.due_text}
                                </span>
                              </div>
                              <div className="text-slate-400">வாகனம்: {a.vehicle_reg}</div>
                              <div className="flex gap-2 pt-1">
                                <button
                                  onClick={() => handleRemindAlert(a.id)}
                                  className="flex-1 py-1.5 rounded-lg bg-blue-600/20 text-blue-300 font-semibold"
                                >
                                  {a.reminded ? 'நினைவூட்டப்பட்டது ✓' : 'ஓட்டுனருக்கு நினைவூட்டு'}
                                </button>
                                <button
                                  onClick={() => handleResolveAlert(a.id)}
                                  className="px-3 py-1.5 rounded-lg bg-emerald-600 text-white font-semibold"
                                >
                                  முடிந்தது
                                </button>
                              </div>
                            </div>
                          ))
                        )}
                      </div>
                    )}

                    {ownerTab === 'drivers' && (
                      <div className="space-y-2.5">
                        <div className="text-sm font-bold">ஓட்டுனர் வருகை &amp; பேட்டா</div>
                        {data.drivers.map((d) => (
                          <div key={d.id} className="p-3.5 rounded-2xl bg-slate-950/70 border border-slate-800 space-y-2 text-xs">
                            <div className="flex items-center justify-between">
                              <div>
                                <div className="text-sm font-bold">{d.name}</div>
                                <div className="text-slate-400">டிரிப்: {d.trips_today} • பாதுகாப்பு: {d.safety_score}/100</div>
                              </div>
                              <span className={`px-2 py-0.5 rounded-full font-semibold ${d.status === 'பணியில்' ? 'bg-emerald-500/15 text-emerald-400' : 'bg-slate-800 text-slate-300'}`}>
                                {d.status}
                              </span>
                            </div>
                            <div className="flex items-center justify-between pt-2 border-t border-slate-800/80">
                              <span>இன்றைய பேட்டா: <strong>₹{d.batta_today}</strong></span>
                              <button
                                onClick={() => handlePayDriver(d.id)}
                                disabled={d.batta_paid === 1}
                                className={`px-3 py-1.5 rounded-lg font-semibold ${d.batta_paid ? 'bg-emerald-500/15 text-emerald-400' : 'bg-blue-600 text-white'}`}
                              >
                                {d.batta_paid ? 'வழங்கப்பட்டது ✓' : 'இப்போதே அனுப்பு'}
                              </button>
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </>
                )}
              </div>

              {/* Bottom Navigation */}
              <div className="grid grid-cols-4 bg-slate-950 border-t border-slate-800 px-1 py-2">
                {sessionRole === 'driver' ? (
                  <>
                    <button onClick={() => setDriverTab('home')} className={`flex flex-col items-center py-1 rounded-xl text-xs ${driverTab === 'home' ? 'text-blue-400 font-bold' : 'text-slate-400'}`}>
                      <Home className="w-5 h-5 mb-0.5" /> முகப்பு
                    </button>
                    <button onClick={() => setDriverTab('gps')} className={`flex flex-col items-center py-1 rounded-xl text-xs ${driverTab === 'gps' ? 'text-blue-400 font-bold' : 'text-slate-400'}`}>
                      <Navigation className="w-5 h-5 mb-0.5" /> GPS ரூட்
                    </button>
                    <button onClick={() => setDriverTab('expense')} className={`flex flex-col items-center py-1 rounded-xl text-xs ${driverTab === 'expense' ? 'text-blue-400 font-bold' : 'text-slate-400'}`}>
                      <Wallet className="w-5 h-5 mb-0.5" /> செலவு
                    </button>
                    <button onClick={() => setDriverTab('salary')} className={`flex flex-col items-center py-1 rounded-xl text-xs ${driverTab === 'salary' ? 'text-blue-400 font-bold' : 'text-slate-400'}`}>
                      <Users className="w-5 h-5 mb-0.5" /> சம்பளம்
                    </button>
                  </>
                ) : (
                  <>
                    <button onClick={() => setOwnerTab('fleet')} className={`flex flex-col items-center py-1 rounded-xl text-xs ${ownerTab === 'fleet' ? 'text-blue-400 font-bold' : 'text-slate-400'}`}>
                      <Car className="w-5 h-5 mb-0.5" /> வாகனங்கள்
                    </button>
                    <button onClick={() => setOwnerTab('finance')} className={`flex flex-col items-center py-1 rounded-xl text-xs ${ownerTab === 'finance' ? 'text-blue-400 font-bold' : 'text-slate-400'}`}>
                      <Wallet className="w-5 h-5 mb-0.5" /> கணக்கு
                    </button>
                    <button onClick={() => setOwnerTab('alerts')} className={`flex flex-col items-center py-1 rounded-xl text-xs ${ownerTab === 'alerts' ? 'text-blue-400 font-bold' : 'text-slate-400'}`}>
                      <Bell className="w-5 h-5 mb-0.5" /> எச்சரிக்கை
                    </button>
                    <button onClick={() => setOwnerTab('drivers')} className={`flex flex-col items-center py-1 rounded-xl text-xs ${ownerTab === 'drivers' ? 'text-blue-400 font-bold' : 'text-slate-400'}`}>
                      <Users className="w-5 h-5 mb-0.5" /> ஓட்டுனர்
                    </button>
                  </>
                )}
              </div>
            </div>
          </div>

          {/* Right Panel: Live Activity Feed from SQLite */}
          <div className="lg:col-span-5 space-y-4">
            <div className="p-4 rounded-2xl bg-slate-900 border border-slate-800 space-y-3">
              <div className="flex items-center justify-between">
                <h2 className="text-sm font-bold flex items-center gap-2">
                  <span className="w-2.5 h-2.5 rounded-full bg-emerald-400" />
                  நேரடி தரவுத்தள ஒத்திசைவு (SQLite Live Sync)
                </h2>
                <span className="text-xs text-slate-400">SSE Real-time</span>
              </div>
              <div className="space-y-2 max-h-80 overflow-y-auto pr-1">
                {data.activities.map((a) => (
                  <div key={a.id} className="p-2.5 rounded-xl bg-slate-950/70 border border-slate-800 flex items-start gap-2.5 text-xs">
                    <span className={`w-2 h-2 rounded-full mt-1.5 shrink-0 ${a.level === 'error' ? 'bg-rose-500' : a.level === 'success' ? 'bg-emerald-400' : 'bg-blue-400'}`} />
                    <div className="flex-1">
                      <div className="text-slate-200">{a.message}</div>
                      <div className="text-slate-500 mt-0.5 flex items-center gap-1">
                        <Clock className="w-3 h-3" /> {a.created_at}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            <div className="p-4 rounded-2xl bg-slate-900 border border-slate-800 space-y-2 text-xs text-slate-300">
              <div className="font-bold text-sm text-white flex items-center gap-1.5">
                <CheckCircle2 className="w-4 h-4 text-emerald-400" />
                முழுமையான தொழில்நுட்ப அமைப்பு
              </div>
              <p className="text-slate-400">• <strong>Frontend:</strong> React + Vite + Tailwind CSS Mobile PWA</p>
              <p className="text-slate-400">• <strong>Backend:</strong> Node.js + Express + Server-Sent Events (SSE)</p>
              <p className="text-slate-400">• <strong>Database:</strong> SQLite (நிரந்தர தரவு சேமிப்பு)</p>
              <p className="text-slate-400">• <strong>Voice AI:</strong> தமிழ் Web Speech API + Backend NLP Parser</p>
            </div>
          </div>
        </div>
      </div>

      {/* Tamil Voice Assistant Modal */}
      {voiceOpen && (
        <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="w-full max-w-sm rounded-2xl bg-slate-900 border border-slate-800 p-5 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-bold flex items-center gap-2">
                <Mic className="w-4 h-4 text-blue-400" /> தமிழ் AI குரல் உதவி
              </h3>
              <button onClick={() => setVoiceOpen(false)} className="text-xs px-2.5 py-1 rounded-lg bg-slate-800 text-slate-300">
                மூடு
              </button>
            </div>

            <div className="flex flex-col items-center py-2">
              <button
                onClick={startSpeechRecognition}
                className={`w-16 h-16 rounded-full flex items-center justify-center shadow-lg transition ${listening ? 'bg-rose-600 animate-pulse' : 'bg-blue-600 hover:bg-blue-500'}`}
              >
                <Mic className="w-7 h-7 text-white" />
              </button>
              <p className="text-xs text-slate-400 mt-2.5">
                {listening ? '🎙️ கேட்டுக்கொண்டிருக்கிறேன்...' : 'மைக் அழுத்திப் பேசவும் அல்லது கீழே தட்டவும்'}
              </p>
            </div>

            <div className="flex flex-wrap gap-1.5">
              <button onClick={() => handleVoiceSubmit('டீசல் ₹1500 பதிவு செய்')} className="text-xs px-2.5 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700">
                ⛽ "டீசல் ₹1500 பதிவு செய்"
              </button>
              <button onClick={() => handleVoiceSubmit('அருகிலுள்ள பெட்ரோல் பங்க் எங்கே?')} className="text-xs px-2.5 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700">
                📍 "அருகிலுள்ள பங்க்?"
              </button>
              <button onClick={() => handleVoiceSubmit('டோல் ₹180 பதிவு செய்')} className="text-xs px-2.5 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700">
                🛣️ "டோல் ₹180 பதிவு செய்"
              </button>
            </div>

            <div className="flex gap-2">
              <input
                type="text"
                value={voiceInput}
                onChange={(e) => setVoiceInput(e.target.value)}
                onKeyDown={(e) => e.key === 'Enter' && handleVoiceSubmit()}
                placeholder="தமிழில் எழுதவும்..."
                className="flex-1 px-3 py-2 rounded-xl bg-slate-950 border border-slate-800 text-xs"
              />
              <button onClick={() => handleVoiceSubmit()} className="px-3 py-2 rounded-xl bg-blue-600 text-white text-xs font-semibold">
                அனுப்பு
              </button>
            </div>

            {voiceReply && (
              <div className="p-3 rounded-xl bg-slate-950 border border-slate-800 text-xs text-emerald-300 leading-relaxed">
                {voiceReply}
              </div>
            )}
          </div>
        </div>
      )}

      {/* SOS Modal */}
      {sosOpen && (
        <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="w-full max-w-sm rounded-2xl bg-slate-900 border-2 border-rose-600 p-5 space-y-4">
            <div className="flex items-center gap-2 text-rose-400">
              <AlertTriangle className="w-6 h-6" />
              <h3 className="text-base font-bold">SOS அவசர உதவி</h3>
            </div>
            <p className="text-xs text-slate-300">
              உரிமையாளர் <strong>ராஜேஷ்</strong> மற்றும் உதவி மையத்திற்கு உங்கள் நேரடி GPS இருப்பிடம் அனுப்பப்படும்.
            </p>
            <div className="grid grid-cols-2 gap-2">
              <button onClick={() => handleSosTrigger('வண்டி பழுது / பிரேக்டவுன்')} className="p-2.5 rounded-xl bg-slate-950 border border-slate-800 hover:border-rose-500 text-xs font-semibold">
                🔧 வண்டி பழுது
              </button>
              <button onClick={() => handleSosTrigger('மருத்துவ / விபத்து உதவி')} className="p-2.5 rounded-xl bg-slate-950 border border-slate-800 hover:border-rose-500 text-xs font-semibold">
                🚑 மருத்துவ உதவி
              </button>
            </div>
            <div className="flex gap-2">
              <button onClick={() => setSosOpen(false)} className="flex-1 py-2.5 rounded-xl bg-slate-800 text-xs font-semibold">
                ரத்து செய்
              </button>
              <button onClick={() => handleSosTrigger('அவசர SOS எச்சரிக்கை')} className="flex-1 py-2.5 rounded-xl bg-rose-600 text-white text-xs font-bold">
                உடனே அனுப்பு
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Add Vehicle Modal (Owner) */}
      {addVehicleOpen && (
        <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-center justify-center p-4">
          <form onSubmit={handleAddVehicle} className="w-full max-w-sm rounded-2xl bg-slate-900 border border-slate-800 p-5 space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-bold">புதிய வாகனம் சேர்க்க</h3>
              <button type="button" onClick={() => setAddVehicleOpen(false)} className="text-xs text-slate-400">மூடு</button>
            </div>
            <input
              type="text"
              required
              value={newReg}
              onChange={(e) => setNewReg(e.target.value)}
              placeholder="வாகன எண் (எ.கா. TN 10 XY 1234)"
              className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-800 text-xs"
            />
            <input
              type="text"
              required
              value={newModel}
              onChange={(e) => setNewModel(e.target.value)}
              placeholder="மாடல் (எ.கா. பொலேரோ பிக்கப்)"
              className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-800 text-xs"
            />
            <select value={newType} onChange={(e) => setNewType(e.target.value)} className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-800 text-xs">
              <option value="கார் / டாக்ஸி">கார் / டாக்ஸி</option>
              <option value="சரக்கு வாகனம்">சரக்கு வாகனம்</option>
              <option value="லாரி / பேருந்து">லாரி / பேருந்து</option>
            </select>
            <input
              type="text"
              value={newDriver}
              onChange={(e) => setNewDriver(e.target.value)}
              placeholder="ஓட்டுனர் பெயர்"
              className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-800 text-xs"
            />
            <button type="submit" className="w-full py-2.5 rounded-xl bg-blue-600 text-white text-xs font-bold">
              சேமிக்கவும்
            </button>
          </form>
        </div>
      )}
    </div>
  );
}
