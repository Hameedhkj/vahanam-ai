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
  Clock,
  Sun,
  Moon,
  Camera,
  Download,
  Printer,
  MapPin,
  Route,
  Languages
} from 'lucide-react';
import { loadLocalState, saveLocalState, apiRequest } from './api';
import { TRANSLATIONS } from './i18n';
import LiveMap from './LiveMap';

export default function App() {
  const [data, setData] = useState(() => loadLocalState());

  // Theme & Language
  const [theme, setTheme] = useState('dark'); // 'dark' | 'light'
  const [lang, setLang] = useState('ta'); // 'ta' | 'en'
  const t = TRANSLATIONS[lang];

  // Auth / Role state
  const [sessionRole, setSessionRole] = useState('driver');
  const [loggedDriverId, setLoggedDriverId] = useState(1);
  const [showLogin, setShowLogin] = useState(true);
  const [loginRole, setLoginRole] = useState('driver');
  const [loginPhone, setLoginPhone] = useState('9876543210');
  const [loginPin, setLoginPin] = useState('');
  const [otpMode, setOtpMode] = useState(false);
  const [otpSent, setOtpSent] = useState(false);
  const [otpInput, setOtpInput] = useState('');
  const [loginError, setLoginError] = useState('');

  // Tabs
  const [driverTab, setDriverTab] = useState('home');
  const [ownerTab, setOwnerTab] = useState('fleet');

  // Forms & Modals
  const [expType, setExpType] = useState('எரிபொருள்');
  const [expAmount, setExpAmount] = useState('');
  const [expNote, setExpNote] = useState('');
  const [expReceipt, setExpReceipt] = useState(null);
  const [receiptPreview, setReceiptPreview] = useState(null);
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

  const [addDriverOpen, setAddDriverOpen] = useState(false);
  const [drvName, setDrvName] = useState('');
  const [drvPhone, setDrvPhone] = useState('');
  const [drvPin, setDrvPin] = useState('4444');
  const [drvSalary, setDrvSalary] = useState('20000');

  const [addTripOpen, setAddTripOpen] = useState(false);
  const [tripVehicleId, setTripVehicleId] = useState(1);
  const [tripRoute, setTripRoute] = useState('');
  const [tripFare, setTripFare] = useState('');
  const [tripDist, setTripDist] = useState('');

  const [addAlertOpen, setAddAlertOpen] = useState(false);
  const [alVehicle, setAlVehicle] = useState('TN 01 AB 4521');
  const [alTitle, setAlTitle] = useState('');
  const [alDue, setAlDue] = useState('');
  const [alLevel, setAlLevel] = useState('warning');

  const [toast, setToast] = useState('');

  function showToast(msg) {
    setToast(msg);
    setTimeout(() => setToast(''), 3200);
  }

  function updateLocalData(updater) {
    setData((prev) => {
      const next = updater(prev);
      saveLocalState(next);
      return next;
    });
  }

  // Initial fetch + SSE live sync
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
    phone: '9876543210',
    vehicle_id: 1,
    status: 'பணியில்',
    trips_today: 2,
    batta_today: 850,
    batta_paid: 0,
    monthly_salary: 22000,
    safety_score: 96
  };

  const currentVehicle = data.vehicles.find((v) => v.id === currentDriver.vehicle_id) || data.vehicles[0] || {
    id: 1,
    reg: 'TN 01 AB 4521',
    model: 'இன்னோவா கிரிஸ்டா',
    status: 'ஓடுகிறது',
    speed: 64,
    fuel: 72,
    odometer: 48210,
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

  // Theme classes
  const isDark = theme === 'dark';
  const bgPage = isDark ? 'bg-slate-950 text-slate-100' : 'bg-slate-100 text-slate-900';
  const bgCard = isDark ? 'bg-slate-900 border-slate-800' : 'bg-white border-slate-200 shadow-sm';
  const bgSub = isDark ? 'bg-slate-950/70 border-slate-800' : 'bg-slate-50 border-slate-200';
  const bgInput = isDark ? 'bg-slate-950 border-slate-800 text-slate-100' : 'bg-white border-slate-300 text-slate-900';
  const textMuted = isDark ? 'text-slate-400' : 'text-slate-500';

  async function handleLogin(e) {
    e.preventDefault();
    setLoginError('');

    if (otpMode) {
      if (!otpSent) {
        setOtpSent(true);
        showToast('OTP: 1234 உங்கள் மொபைலுக்கு அனுப்பப்பட்டது (Demo)');
        return;
      }
      if (otpInput.trim() !== '1234') {
        setLoginError('தவறான OTP (Demo OTP: 1234)');
        return;
      }
      setSessionRole(loginRole);
      setShowLogin(false);
      setOtpInput('');
      setOtpSent(false);
      showToast(loginRole === 'driver' ? 'OTP மூலம் உள்நுழைந்தீர்கள் ✓' : 'உரிமையாளர் OTP உள்நுழைவு ✓');
      return;
    }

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
            : { ok: false, error: 'தவறான PIN எண் (உரிமையாளர் PIN: 9999)' };
        }
        const matched = data.drivers.find((d) => (d.pin === loginPin || !loginPin) && (!loginPhone || d.phone === loginPhone));
        return matched
          ? { ok: true, driver: matched }
          : { ok: false, error: 'தவறான மொபைல் எண் அல்லது PIN (எ.கா: 1111)' };
      }
    );

    if (!json || !json.ok) {
      setLoginError((json && json.error) || 'உள்நுழைவு தோல்வி');
      return;
    }
    if (json.driver && json.driver.id) {
      setLoggedDriverId(json.driver.id);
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
          const isStarting = prev.drivers.find((d) => d.id === currentDriver.id)?.status !== 'பணியில்';
          const drivers = prev.drivers.map((d) =>
            d.id === currentDriver.id ? { ...d, status: isStarting ? 'பணியில்' : 'ஓய்வு' } : d
          );
          const vehicles = prev.vehicles.map((v) =>
            v.id === currentVehicle.id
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

  function handleReceiptUpload(e) {
    const file = e.target.files && e.target.files[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      setExpReceipt(reader.result);
    };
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
              receipt_data: expReceipt,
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
    setExpReceipt(null);
    showToast('செலவு & ரசீது பதிவு செய்யப்பட்டது ✓');
  }

  async function handleTelemetryStep(vehicleId) {
    await apiRequest(`/api/vehicles/${vehicleId}/telemetry`, { method: 'POST' }, () => {
      updateLocalData((prev) => ({
        ...prev,
        vehicles: prev.vehicles.map((v) =>
          v.id === vehicleId && v.status === 'ஓடுகிறது'
            ? {
                ...v,
                speed: Math.max(40, Math.min(80, v.speed + 4)),
                odometer: v.odometer + 2,
                lat: Number(((v.lat || 12.69) + 0.01).toFixed(4)),
                lng: Number(((v.lng || 79.97) + 0.01).toFixed(4))
              }
            : v
        )
      }));
      return { ok: true };
    });
    showToast('GPS தகவல் புதுப்பிக்கப்பட்டது ✓');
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
    showToast('டிரிப் வெற்றிகரமாக முடிந்தது ✓');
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

    if (typeof window !== 'undefined' && 'speechSynthesis' in window && json && json.reply) {
      const utter = new SpeechSynthesisUtterance(json.reply);
      utter.lang = lang === 'ta' ? 'ta-IN' : 'en-IN';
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
    rec.lang = lang === 'ta' ? 'ta-IN' : 'en-IN';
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
              lat: 13.0827,
              lng: 80.2707,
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

  async function handleAddDriver(e) {
    e.preventDefault();
    const json = await apiRequest(
      '/api/drivers',
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name: drvName, phone: drvPhone, pin: drvPin, monthly_salary: Number(drvSalary) })
      },
      () => {
        updateLocalData((prev) => ({
          ...prev,
          drivers: [
            ...prev.drivers,
            {
              id: Date.now(),
              name: drvName,
              phone: drvPhone,
              pin: drvPin,
              vehicle_id: 1,
              status: 'ஓய்வு',
              trips_today: 0,
              batta_today: 750,
              batta_paid: 0,
              monthly_salary: Number(drvSalary),
              safety_score: 95
            }
          ]
        }));
        return { ok: true };
      }
    );
    if (json && json.ok) {
      setDrvName('');
      setDrvPhone('');
      setAddDriverOpen(false);
      showToast('புதிய ஓட்டுனர் சேர்க்கப்பட்டார் ✓');
    }
  }

  async function handleAddTrip(e) {
    e.preventDefault();
    const json = await apiRequest(
      '/api/trips',
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ vehicle_id: Number(tripVehicleId), route: tripRoute, fare: Number(tripFare), distance_km: Number(tripDist) })
      },
      () => {
        const v = data.vehicles.find((x) => x.id === Number(tripVehicleId)) || data.vehicles[0];
        updateLocalData((prev) => ({
          ...prev,
          trips: [
            { id: Date.now(), vehicle_id: v.id, vehicle_reg: v.reg, driver_name: v.driver_name, route: tripRoute, fare: Number(tripFare), distance_km: Number(tripDist), status: 'நடைபெறுகிறது', created_at: 'இப்போது' },
            ...(prev.trips || [])
          ],
          vehicles: prev.vehicles.map((x) =>
            x.id === v.id ? { ...x, trip: tripRoute, status: 'ஓடுகிறது', speed: 58, today_revenue: (x.today_revenue || 0) + Number(tripFare) } : x
          )
        }));
        return { ok: true };
      }
    );
    if (json && json.ok) {
      setTripRoute('');
      setTripFare('');
      setTripDist('');
      setAddTripOpen(false);
      showToast('புதிய டிரிப் ஒதுக்கப்பட்டது ✓');
    }
  }

  async function handleAddAlert(e) {
    e.preventDefault();
    const json = await apiRequest(
      '/api/alerts',
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ vehicle_reg: alVehicle, title: alTitle, due_text: alDue, level: alLevel })
      },
      () => {
        updateLocalData((prev) => ({
          ...prev,
          alerts: [
            ...prev.alerts,
            { id: Date.now(), vehicle_reg: alVehicle, title: alTitle, due_text: alDue, level: alLevel, reminded: 0, resolved: 0 }
          ]
        }));
        return { ok: true };
      }
    );
    if (json && json.ok) {
      setAlTitle('');
      setAlDue('');
      setAddAlertOpen(false);
      showToast('பராமரிப்பு எச்சரிக்கை சேர்க்கப்பட்டது ✓');
    }
  }

  function exportCsvReport() {
    const rows = [
      ['Date/Time', 'Driver', 'Vehicle', 'Category', 'Amount (INR)', 'Note'],
      ...data.expenses.map((ex) => [
        ex.created_at || '',
        ex.driver_name || '',
        ex.vehicle_reg || '',
        ex.type || '',
        ex.amount || 0,
        (ex.note || '').replace(/,/g, ' ')
      ])
    ];
    const csvContent = '\uFEFF' + rows.map((r) => r.join(',')).join('\n');
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'vahanam-ai-report.csv';
    a.click();
    URL.revokeObjectURL(url);
    showToast('CSV அறிக்கை பதிவிறக்கம் செய்யப்பட்டது ✓');
  }

  // LOGIN SCREEN
  if (showLogin) {
    return (
      <div className={`min-h-screen ${bgPage} flex items-center justify-center p-4`}>
        <div className={`w-full max-w-sm border rounded-3xl p-6 space-y-5 shadow-2xl ${bgCard}`}>
          <div className="flex justify-end gap-2">
            <button
              onClick={() => setLang(lang === 'ta' ? 'en' : 'ta')}
              className={`px-2.5 py-1 rounded-lg border text-xs font-semibold ${bgInput}`}
            >
              {lang === 'ta' ? 'English' : 'தமிழ்'}
            </button>
            <button
              onClick={() => setTheme(isDark ? 'light' : 'dark')}
              className={`p-1.5 rounded-lg border ${bgInput}`}
            >
              {isDark ? <Sun className="w-4 h-4 text-amber-400" /> : <Moon className="w-4 h-4 text-slate-700" />}
            </button>
          </div>

          <div className="text-center space-y-1.5">
            <div className="w-14 h-14 rounded-2xl bg-blue-600 text-white font-bold text-2xl flex items-center justify-center mx-auto shadow-lg">வா</div>
            <h1 className="text-xl font-bold">{t.loginTitle}</h1>
            <p className={`text-xs ${textMuted}`}>{t.appSubtitle}</p>
          </div>

          <div className={`grid grid-cols-2 gap-2 p-1 rounded-xl border ${bgSub}`}>
            <button
              type="button"
              onClick={() => { setLoginRole('driver'); setLoginPhone('9876543210'); setLoginError(''); }}
              className={`py-2.5 rounded-lg text-xs font-semibold transition ${loginRole === 'driver' ? 'bg-blue-600 text-white shadow' : textMuted}`}
            >
              🚗 {t.driver}
            </button>
            <button
              type="button"
              onClick={() => { setLoginRole('owner'); setLoginPhone('9999999999'); setLoginError(''); }}
              className={`py-2.5 rounded-lg text-xs font-semibold transition ${loginRole === 'owner' ? 'bg-blue-600 text-white shadow' : textMuted}`}
            >
              🏢 {t.owner}
            </button>
          </div>

          <form onSubmit={handleLogin} className="space-y-3">
            <div>
              <label className={`text-xs block mb-1 ${textMuted}`}>{t.phoneLabel}</label>
              <input
                type="tel"
                value={loginPhone}
                onChange={(e) => setLoginPhone(e.target.value)}
                placeholder="9876543210"
                className={`w-full px-3.5 py-2.5 rounded-xl border text-sm focus:outline-none focus:border-blue-500 ${bgInput}`}
              />
            </div>

            {!otpMode ? (
              <div>
                <label className={`text-xs block mb-1 ${textMuted}`}>
                  {t.pinLabel} ({loginRole === 'driver' ? '1111 / 2222' : '9999'})
                </label>
                <input
                  type="password"
                  inputMode="numeric"
                  value={loginPin}
                  onChange={(e) => setLoginPin(e.target.value)}
                  placeholder="••••"
                  className={`w-full px-4 py-2.5 rounded-xl border text-base text-center tracking-[0.5em] focus:outline-none focus:border-blue-500 ${bgInput}`}
                />
              </div>
            ) : (
              otpSent && (
                <div>
                  <label className={`text-xs block mb-1 ${textMuted}`}>OTP உள்ளிடவும் (Demo: 1234)</label>
                  <input
                    type="text"
                    inputMode="numeric"
                    value={otpInput}
                    onChange={(e) => setOtpInput(e.target.value)}
                    placeholder="1234"
                    className={`w-full px-4 py-2.5 rounded-xl border text-base text-center tracking-[0.4em] focus:outline-none focus:border-blue-500 ${bgInput}`}
                  />
                </div>
              )
            )}

            {loginError && <p className="text-xs text-rose-500 text-center">{loginError}</p>}

            <button type="submit" className="w-full py-3 rounded-xl bg-blue-600 hover:bg-blue-500 text-white font-bold text-sm shadow-lg transition">
              {otpMode ? (otpSent ? t.verifyOtp : t.sendOtp) : t.loginBtn}
            </button>

            <button
              type="button"
              onClick={() => { setOtpMode(!otpMode); setOtpSent(false); setLoginError(''); }}
              className="w-full text-xs text-blue-500 hover:underline"
            >
              {otpMode ? 'PIN மூலம் உள்நுழைய' : t.sendOtp}
            </button>
          </form>

          <div className="pt-2 border-t border-slate-700/30 space-y-2">
            <div className={`text-xs text-center ${textMuted}`}>{t.quickDemo}</div>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => { setLoggedDriverId(1); setSessionRole('driver'); setShowLogin(false); showToast('ஓட்டுனர் கணக்கில் உள்நுழைந்தீர்கள்'); }}
                className={`py-2 px-2 rounded-xl border text-xs font-semibold text-blue-500 ${bgSub}`}
              >
                {t.driver} (1111)
              </button>
              <button
                type="button"
                onClick={() => { setSessionRole('owner'); setShowLogin(false); showToast('உரிமையாளர் கணக்கில் உள்நுழைந்தீர்கள்'); }}
                className={`py-2 px-2 rounded-xl border text-xs font-semibold text-emerald-500 ${bgSub}`}
              >
                {t.owner} (9999)
              </button>
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className={`min-h-screen ${bgPage}`}>
      {toast && (
        <div className="fixed top-4 left-1/2 -translate-x-1/2 z-50 px-4 py-2 rounded-full bg-emerald-600 text-white text-xs font-semibold shadow-lg">
          {toast}
        </div>
      )}

      <div className="max-w-5xl mx-auto px-3 py-4 sm:px-6 sm:py-6">
        {/* Top Header */}
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 mb-5 pb-4 border-b border-slate-700/30">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2.5">
              <div className="w-9 h-9 rounded-xl bg-blue-600 text-white font-bold flex items-center justify-center">வா</div>
              <div>
                <h1 className="text-base sm:text-lg font-bold">{t.appName}</h1>
                <p className={`text-xs ${textMuted}`}>{t.appSubtitle}</p>
              </div>
            </div>
            <div className="flex sm:hidden items-center gap-1.5">
              <button onClick={() => setLang(lang === 'ta' ? 'en' : 'ta')} className={`px-2 py-1.5 rounded-lg border text-xs font-semibold ${bgCard}`}>
                {lang === 'ta' ? 'En' : 'த'}
              </button>
              <button onClick={() => setTheme(isDark ? 'light' : 'dark')} className={`p-1.5 rounded-lg border ${bgCard}`}>
                {isDark ? <Sun className="w-4 h-4 text-amber-400" /> : <Moon className="w-4 h-4" />}
              </button>
              <button onClick={() => setShowLogin(true)} className={`p-1.5 rounded-lg border ${bgCard}`}>
                <LogOut className="w-4 h-4" />
              </button>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <div className={`inline-flex p-1 rounded-xl border ${bgCard}`}>
              <button
                onClick={() => setSessionRole('driver')}
                className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold transition ${sessionRole === 'driver' ? 'bg-blue-600 text-white' : textMuted}`}
              >
                {t.driver}
              </button>
              <button
                onClick={() => setSessionRole('owner')}
                className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold transition ${sessionRole === 'owner' ? 'bg-blue-600 text-white' : textMuted}`}
              >
                {t.owner}
              </button>
            </div>
            <button onClick={() => setLang(lang === 'ta' ? 'en' : 'ta')} className={`hidden sm:inline-flex items-center gap-1 px-2.5 py-2 rounded-xl border text-xs font-semibold ${bgCard}`}>
              <Languages className="w-3.5 h-3.5" /> {lang === 'ta' ? 'En' : 'தமிழ்'}
            </button>
            <button onClick={() => setTheme(isDark ? 'light' : 'dark')} className={`hidden sm:inline-flex p-2 rounded-xl border ${bgCard}`}>
              {isDark ? <Sun className="w-4 h-4 text-amber-400" /> : <Moon className="w-4 h-4" />}
            </button>
            <button onClick={() => setShowLogin(true)} className={`hidden sm:inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border text-xs ${bgCard}`}>
              <LogOut className="w-3.5 h-3.5" /> PIN
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Mobile Phone App Shell */}
          <div className="lg:col-span-7 flex justify-center">
            <div className={`w-full max-w-[420px] rounded-[30px] border-2 shadow-2xl overflow-hidden flex flex-col ${bgCard}`}>
              {/* App Header */}
              <div className={`px-4 py-3.5 border-b flex items-center justify-between ${bgSub}`}>
                <div>
                  <div className={`text-xs ${textMuted}`}>
                    {sessionRole === 'driver' ? `${currentDriver.name} (${t.driver})` : `ராஜேஷ் (${t.owner})`}
                  </div>
                  <div className="text-sm font-bold flex items-center gap-2 mt-0.5">
                    {sessionRole === 'driver' ? (
                      <>
                        <span>{currentVehicle.reg}</span>
                        <span className="text-xs font-normal px-2 py-0.5 rounded-md bg-blue-600/15 text-blue-500">{currentVehicle.model}</span>
                      </>
                    ) : (
                      <>
                        <span>{data.vehicles.length} {t.vehicles}</span>
                        <span className="text-xs font-normal px-2 py-0.5 rounded-md bg-emerald-500/15 text-emerald-500">
                          {data.vehicles.filter((v) => v.status === 'ஓடுகிறது').length} Active
                        </span>
                      </>
                    )}
                  </div>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    onClick={() => { setVoiceReply(''); setVoiceOpen(true); }}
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
                    {data.activeSos[0].reason} • {data.activeSos[0].location}
                  </div>
                  {sessionRole === 'owner' && (
                    <button onClick={() => handleResolveSos(data.activeSos[0].id)} className="mt-1 px-3 py-1 rounded-lg bg-white text-rose-700 font-bold text-xs">
                      உதவி அனுப்பப்பட்டது (சரி செய்)
                    </button>
                  )}
                </div>
              )}

              {/* Screen Body */}
              <div className="p-4 space-y-4 min-h-[540px]">
                {sessionRole === 'driver' ? (
                  <>
                    {driverTab === 'home' && (
                      <>
                        {/* Shift Card */}
                        <div className={`p-4 rounded-2xl border space-y-3 ${bgSub}`}>
                          <div className="flex items-center justify-between">
                            <div>
                              <div className={`text-xs ${textMuted}`}>{t.shiftStatus}</div>
                              <div className="text-base font-bold mt-0.5 flex items-center gap-2">
                                <span className={`w-2.5 h-2.5 rounded-full ${currentDriver.status === 'பணியில்' ? 'bg-emerald-500' : 'bg-slate-400'}`} />
                                {currentDriver.status === 'பணியில்' ? t.onDuty : t.offDuty}
                              </div>
                            </div>
                            <div className="text-right">
                              <div className={`text-xs ${textMuted}`}>Odometer</div>
                              <div className="text-sm font-bold">{currentVehicle.odometer?.toLocaleString('en-IN')} km</div>
                            </div>
                          </div>

                          <div className="flex gap-2">
                            <input
                              type="number"
                              value={odometerInput}
                              onChange={(e) => setOdometerInput(e.target.value)}
                              placeholder="கி.மீ (விருப்பம்)"
                              className={`w-32 px-3 py-2 rounded-xl border text-xs ${bgInput}`}
                            />
                            <button
                              onClick={handleToggleShift}
                              className={`flex-1 py-2.5 rounded-xl font-bold text-xs transition ${currentDriver.status === 'பணியில்' ? 'bg-amber-500 text-slate-950' : 'bg-emerald-600 text-white'}`}
                            >
                              {currentDriver.status === 'பணியில்' ? t.endShift : t.startShift}
                            </button>
                          </div>
                        </div>

                        {/* Current Trip + Complete Button */}
                        <div className={`p-4 rounded-2xl border space-y-2.5 ${bgSub}`}>
                          <div className="flex items-center justify-between text-xs">
                            <span className="text-blue-500 font-semibold">{t.currentTrip}</span>
                            <span className={textMuted}>{currentVehicle.speed} km/h</span>
                          </div>
                          <div className="text-sm font-bold flex items-center justify-between">
                            <span>{currentVehicle.trip}</span>
                            {activeMyTrip && (
                              <button
                                onClick={() => handleCompleteTrip(activeMyTrip.id)}
                                className="px-2.5 py-1 rounded-lg bg-emerald-600 text-white text-xs font-semibold"
                              >
                                டிரிப் முடிந்தது ✓
                              </button>
                            )}
                          </div>
                          <div className="p-2.5 rounded-xl bg-blue-600/10 border border-blue-500/20 text-xs flex items-start gap-2">
                            <Sparkles className="w-4 h-4 text-blue-500 shrink-0 mt-0.5" />
                            <span>AI வழிகாட்டி: 60–70 கி.மீ வேகத்தில் சென்றால் 2.4L டீசல் மிச்சமாகும்.</span>
                          </div>
                        </div>

                        {/* Quick Actions */}
                        <div className="grid grid-cols-2 gap-3">
                          <button onClick={() => setDriverTab('expense')} className={`p-4 rounded-2xl border hover:border-blue-500 text-left space-y-1.5 ${bgSub}`}>
                            <Fuel className="w-5 h-5 text-amber-500" />
                            <div className="text-sm font-bold">{t.expense}</div>
                            <div className={`text-xs ${textMuted}`}>டீசல் / டோல் / ரசீது</div>
                          </button>
                          <button onClick={() => { setVoiceReply(''); setVoiceOpen(true); }} className={`p-4 rounded-2xl border hover:border-blue-500 text-left space-y-1.5 ${bgSub}`}>
                            <Mic className="w-5 h-5 text-blue-500" />
                            <div className="text-sm font-bold">தமிழில் பேசு</div>
                            <div className={`text-xs ${textMuted}`}>AI குரல் உதவி</div>
                          </button>
                        </div>

                        {/* Summary */}
                        <div className={`p-3.5 rounded-2xl border flex items-center justify-between text-xs ${bgSub}`}>
                          <div>
                            <div className={textMuted}>{t.expense}</div>
                            <div className="text-sm font-bold mt-0.5">₹{myExpenseTotal.toLocaleString('en-IN')}</div>
                          </div>
                          <div>
                            <div className={textMuted}>டிரிப்</div>
                            <div className="text-sm font-bold mt-0.5">{currentDriver.trips_today}</div>
                          </div>
                          <div>
                            <div className={textMuted}>Fuel</div>
                            <div className="text-sm font-bold mt-0.5 text-emerald-500">{currentVehicle.fuel}%</div>
                          </div>
                        </div>
                      </>
                    )}

                    {driverTab === 'gps' && (
                      <div className="space-y-3">
                        <div className={`p-3.5 rounded-2xl border space-y-3 ${bgSub}`}>
                          <div className="flex items-center justify-between">
                            <span className="text-sm font-bold flex items-center gap-1.5">
                              <MapPin className="w-4 h-4 text-blue-500" /> நேரடி வரைபடம் (Live Map)
                            </span>
                            <button
                              onClick={() => handleTelemetryStep(currentVehicle.id)}
                              className="inline-flex items-center gap-1 text-xs px-2.5 py-1 rounded-lg bg-blue-600 text-white"
                            >
                              <RefreshCw className="w-3.5 h-3.5" /> புதுப்பி
                            </button>
                          </div>
                          <LiveMap vehicles={[currentVehicle]} selectedVehicleId={currentVehicle.id} />
                        </div>

                        <div className="space-y-2">
                          <div className={`text-xs font-bold ${textMuted}`}>{t.tripHistory}</div>
                          {myTrips.map((tr) => (
                            <div key={tr.id} className={`p-3 rounded-xl border flex items-center justify-between text-xs ${bgSub}`}>
                              <div>
                                <div className="font-bold">{tr.route}</div>
                                <div className={textMuted}>{tr.distance_km} km • ₹{tr.fare?.toLocaleString('en-IN')}</div>
                              </div>
                              <span className={`px-2 py-0.5 rounded-full font-semibold ${tr.status === 'முடிந்தது' ? 'bg-emerald-500/15 text-emerald-500' : 'bg-blue-500/15 text-blue-500'}`}>
                                {tr.status}
                              </span>
                            </div>
                          ))}
                        </div>
                      </div>
                    )}

                    {driverTab === 'expense' && (
                      <div className="space-y-3">
                        <form onSubmit={handleAddExpense} className={`p-4 rounded-2xl border space-y-3 ${bgSub}`}>
                          <div className="text-sm font-bold">{t.addExpense}</div>
                          <div className="grid grid-cols-2 gap-2">
                            <div>
                              <label className={`text-xs block mb-1 ${textMuted}`}>வகை</label>
                              <select value={expType} onChange={(e) => setExpType(e.target.value)} className={`w-full px-3 py-2 rounded-xl border text-xs ${bgInput}`}>
                                <option value="எரிபொருள்">⛽ எரிபொருள்</option>
                                <option value="டோல்">🛣️ டோல் (Toll)</option>
                                <option value="பழுது">🔧 பழுது / சர்வீஸ்</option>
                                <option value="உணவு">🍽️ உணவு / பேட்டா</option>
                              </select>
                            </div>
                            <div>
                              <label className={`text-xs block mb-1 ${textMuted}`}>தொகை (₹)</label>
                              <input
                                type="number"
                                min="1"
                                required
                                value={expAmount}
                                onChange={(e) => setExpAmount(e.target.value)}
                                placeholder="1500"
                                className={`w-full px-3 py-2 rounded-xl border text-xs ${bgInput}`}
                              />
                            </div>
                          </div>
                          <input
                            type="text"
                            value={expNote}
                            onChange={(e) => setExpNote(e.target.value)}
                            placeholder="குறிப்பு (எ.கா. HP பங்க்)"
                            className={`w-full px-3 py-2 rounded-xl border text-xs ${bgInput}`}
                          />
                          <label className={`flex items-center justify-center gap-2 py-2 px-3 rounded-xl border border-dashed cursor-pointer text-xs ${bgInput}`}>
                            <Camera className="w-4 h-4 text-blue-500" />
                            <span>{expReceipt ? 'ரசீது இணைக்கப்பட்டது ✓' : t.uploadReceipt}</span>
                            <input type="file" accept="image/*" capture="environment" onChange={handleReceiptUpload} className="hidden" />
                          </label>
                          <button type="submit" className="w-full py-2.5 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-xs font-bold">
                            {t.saveExpense}
                          </button>
                        </form>

                        <div className="space-y-2">
                          <div className={`text-xs font-bold ${textMuted}`}>இன்றைய பதிவுகள்</div>
                          {myExpenses.map((ex) => (
                            <div key={ex.id} className={`p-3 rounded-xl border flex items-center justify-between text-xs ${bgSub}`}>
                              <div className="flex items-center gap-2.5">
                                {ex.receipt_data && (
                                  <img
                                    src={ex.receipt_data}
                                    alt="Receipt"
                                    onClick={() => setReceiptPreview(ex.receipt_data)}
                                    className="w-9 h-9 rounded-lg object-cover border border-slate-600 cursor-pointer"
                                  />
                                )}
                                <div>
                                  <div className="font-bold">{ex.type}</div>
                                  <div className={textMuted}>{ex.note || 'பதிவு'}</div>
                                </div>
                              </div>
                              <div className="text-sm font-bold">₹{ex.amount.toLocaleString('en-IN')}</div>
                            </div>
                          ))}
                        </div>
                      </div>
                    )}

                    {driverTab === 'salary' && (
                      <div className="space-y-3">
                        <div className={`p-4 rounded-2xl border space-y-3 ${bgSub}`}>
                          <div className="text-sm font-bold">ஓட்டுனர் கணக்கு &amp; சம்பளம்</div>
                          <div className="grid grid-cols-2 gap-3 text-xs">
                            <div className={`p-3 rounded-xl border ${bgInput}`}>
                              <div className={textMuted}>மாதாந்திர சம்பளம்</div>
                              <div className="text-base font-bold mt-1">₹{currentDriver.monthly_salary?.toLocaleString('en-IN')}</div>
                            </div>
                            <div className={`p-3 rounded-xl border ${bgInput}`}>
                              <div className={textMuted}>இன்றைய பேட்டா</div>
                              <div className="text-base font-bold mt-1 text-emerald-500">₹{currentDriver.batta_today}</div>
                            </div>
                          </div>
                          <div className={`p-3 rounded-xl border flex items-center justify-between text-xs ${bgInput}`}>
                            <span>இன்றைய பேட்டா நிலை</span>
                            <span className={`px-2.5 py-0.5 rounded-full font-semibold ${currentDriver.batta_paid ? 'bg-emerald-500/15 text-emerald-500' : 'bg-amber-500/20 text-amber-500'}`}>
                              {currentDriver.batta_paid ? 'வழங்கப்பட்டது ✓' : 'நிலுவையில்'}
                            </span>
                          </div>
                        </div>
                        <div className={`p-4 rounded-2xl border space-y-2 text-xs ${bgSub}`}>
                          <div className="font-bold">AI பாதுகாப்பு மதிப்பெண்</div>
                          <div className="text-2xl font-bold text-emerald-500">{currentDriver.safety_score} / 100 ⭐</div>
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
                          <div className={`p-2.5 rounded-xl border ${bgSub}`}>
                            <div className={textMuted}>{t.todayRevenue}</div>
                            <div className="text-sm font-bold text-emerald-500 mt-0.5">₹{totalRevenue.toLocaleString('en-IN')}</div>
                          </div>
                          <div className={`p-2.5 rounded-xl border ${bgSub}`}>
                            <div className={textMuted}>{t.totalExpense}</div>
                            <div className="text-sm font-bold text-amber-500 mt-0.5">₹{totalExpenses.toLocaleString('en-IN')}</div>
                          </div>
                          <div className={`p-2.5 rounded-xl border ${bgSub}`}>
                            <div className={textMuted}>{t.netProfit}</div>
                            <div className="text-sm font-bold text-blue-500 mt-0.5">₹{netProfit.toLocaleString('en-IN')}</div>
                          </div>
                        </div>

                        <LiveMap vehicles={data.vehicles} selectedVehicleId={data.vehicles[0]?.id} />

                        <div className="flex items-center justify-between gap-2">
                          <button onClick={() => setAddTripOpen(true)} className="flex-1 inline-flex items-center justify-center gap-1 text-xs py-2 rounded-xl bg-emerald-600 text-white font-semibold">
                            <Route className="w-3.5 h-3.5" /> + {t.addTrip}
                          </button>
                          <button onClick={() => setAddVehicleOpen(true)} className="flex-1 inline-flex items-center justify-center gap-1 text-xs py-2 rounded-xl bg-blue-600 text-white font-semibold">
                            <Plus className="w-3.5 h-3.5" /> {t.addVehicle}
                          </button>
                        </div>

                        <div className="space-y-2.5">
                          {data.vehicles.map((v) => (
                            <div key={v.id} className={`p-3.5 rounded-2xl border space-y-2 ${bgSub}`}>
                              <div className="flex items-center justify-between">
                                <div>
                                  <div className="text-sm font-bold">
                                    {v.reg} <span className={`text-xs font-normal ${textMuted}`}>({v.model})</span>
                                  </div>
                                  <div className={`text-xs ${textMuted}`}>{v.driver_name} • {v.trip}</div>
                                </div>
                                <span className={`text-xs px-2 py-0.5 rounded-full font-semibold ${v.status === 'ஓடுகிறது' ? 'bg-emerald-500/15 text-emerald-500' : 'bg-slate-500/15 text-slate-400'}`}>
                                  {v.status}
                                </span>
                              </div>
                              <div className={`flex items-center justify-between text-xs pt-2 border-t border-slate-700/30 ${textMuted}`}>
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
                        <div className={`p-4 rounded-2xl border space-y-3 ${bgSub}`}>
                          <div className="flex items-center justify-between">
                            <div>
                              <div className={`text-xs ${textMuted}`}>{t.netProfit}</div>
                              <div className="text-2xl font-bold text-emerald-500">₹{netProfit.toLocaleString('en-IN')}</div>
                            </div>
                            <div className="flex gap-1.5">
                              <button onClick={exportCsvReport} className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-blue-600 text-white text-xs font-semibold">
                                <Download className="w-3.5 h-3.5" /> CSV
                              </button>
                              <button onClick={() => window.print()} className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border text-xs font-semibold ${bgInput}`}>
                                <Printer className="w-3.5 h-3.5" /> PDF
                              </button>
                            </div>
                          </div>
                          <div className={`flex justify-between text-xs ${textMuted}`}>
                            <span>{t.todayRevenue}: ₹{totalRevenue.toLocaleString('en-IN')}</span>
                            <span>{t.totalExpense}: ₹{totalExpenses.toLocaleString('en-IN')}</span>
                          </div>
                        </div>

                        <div className={`text-xs font-bold ${textMuted}`}>அனைத்து செலவுப் பதிவுகள்</div>
                        <div className="space-y-2">
                          {data.expenses.map((ex) => (
                            <div key={ex.id} className={`p-3 rounded-xl border flex items-center justify-between text-xs ${bgSub}`}>
                              <div className="flex items-center gap-2.5">
                                {ex.receipt_data && (
                                  <img
                                    src={ex.receipt_data}
                                    alt="Receipt"
                                    onClick={() => setReceiptPreview(ex.receipt_data)}
                                    className="w-9 h-9 rounded-lg object-cover border border-slate-600 cursor-pointer"
                                  />
                                )}
                                <div>
                                  <div className="font-bold">{ex.type} • {ex.driver_name}</div>
                                  <div className={textMuted}>{ex.vehicle_reg} • {ex.note}</div>
                                </div>
                              </div>
                              <div className="text-sm font-bold">₹{ex.amount.toLocaleString('en-IN')}</div>
                            </div>
                          ))}
                        </div>
                      </div>
                    )}

                    {ownerTab === 'alerts' && (
                      <div className="space-y-2.5">
                        <div className="flex items-center justify-between">
                          <span className="text-sm font-bold">AI பராமரிப்பு எச்சரிக்கைகள்</span>
                          <button onClick={() => setAddAlertOpen(true)} className="text-xs px-2.5 py-1 rounded-lg bg-blue-600 text-white font-semibold">
                            + {t.addAlert}
                          </button>
                        </div>
                        {data.alerts.length === 0 ? (
                          <div className={`p-6 text-center text-xs rounded-2xl border ${bgSub} ${textMuted}`}>
                            எல்லாப் பராமரிப்புப் பணிகளும் முடிந்துவிட்டன! ✓
                          </div>
                        ) : (
                          data.alerts.map((a) => (
                            <div key={a.id} className={`p-3.5 rounded-2xl border space-y-2 text-xs ${bgSub}`}>
                              <div className="flex items-center justify-between">
                                <span className="font-bold">{a.title}</span>
                                <span className={`px-2 py-0.5 rounded-full font-semibold ${a.level === 'error' ? 'bg-rose-500/20 text-rose-500' : a.level === 'warning' ? 'bg-amber-500/20 text-amber-500' : 'bg-emerald-500/20 text-emerald-500'}`}>
                                  {a.due_text}
                                </span>
                              </div>
                              <div className={textMuted}>வாகனம்: {a.vehicle_reg}</div>
                              <div className="flex gap-2 pt-1">
                                <button onClick={() => handleRemindAlert(a.id)} className="flex-1 py-1.5 rounded-lg bg-blue-600/20 text-blue-500 font-semibold">
                                  {a.reminded ? 'நினைவூட்டப்பட்டது ✓' : 'நினைவூட்டு'}
                                </button>
                                <button onClick={() => handleResolveAlert(a.id)} className="px-3 py-1.5 rounded-lg bg-emerald-600 text-white font-semibold">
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
                        <div className="flex items-center justify-between">
                          <span className="text-sm font-bold">ஓட்டுனர் வருகை &amp; பேட்டா</span>
                          <button onClick={() => setAddDriverOpen(true)} className="text-xs px-2.5 py-1 rounded-lg bg-blue-600 text-white font-semibold">
                            + {t.addDriver}
                          </button>
                        </div>
                        {data.drivers.map((d) => (
                          <div key={d.id} className={`p-3.5 rounded-2xl border space-y-2 text-xs ${bgSub}`}>
                            <div className="flex items-center justify-between">
                              <div>
                                <div className="text-sm font-bold">{d.name} <span className={`text-xs font-normal ${textMuted}`}>({d.phone})</span></div>
                                <div className={textMuted}>டிரிப்: {d.trips_today} • PIN: {d.pin} • ⭐ {d.safety_score}/100</div>
                              </div>
                              <span className={`px-2 py-0.5 rounded-full font-semibold ${d.status === 'பணியில்' ? 'bg-emerald-500/15 text-emerald-500' : 'bg-slate-500/15 text-slate-400'}`}>
                                {d.status}
                              </span>
                            </div>
                            <div className="flex items-center justify-between pt-2 border-t border-slate-700/30">
                              <span>பேட்டா: <strong>₹{d.batta_today}</strong></span>
                              <button
                                onClick={() => handlePayDriver(d.id)}
                                disabled={d.batta_paid === 1}
                                className={`px-3 py-1.5 rounded-lg font-semibold ${d.batta_paid ? 'bg-emerald-500/15 text-emerald-500' : 'bg-blue-600 text-white'}`}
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
              <div className={`grid grid-cols-4 border-t px-1 py-2 ${bgSub}`}>
                {sessionRole === 'driver' ? (
                  <>
                    <button onClick={() => setDriverTab('home')} className={`flex flex-col items-center py-1 rounded-xl text-xs ${driverTab === 'home' ? 'text-blue-500 font-bold' : textMuted}`}>
                      <Home className="w-5 h-5 mb-0.5" /> {t.home}
                    </button>
                    <button onClick={() => setDriverTab('gps')} className={`flex flex-col items-center py-1 rounded-xl text-xs ${driverTab === 'gps' ? 'text-blue-500 font-bold' : textMuted}`}>
                      <Navigation className="w-5 h-5 mb-0.5" /> {t.gps}
                    </button>
                    <button onClick={() => setDriverTab('expense')} className={`flex flex-col items-center py-1 rounded-xl text-xs ${driverTab === 'expense' ? 'text-blue-500 font-bold' : textMuted}`}>
                      <Wallet className="w-5 h-5 mb-0.5" /> {t.expense}
                    </button>
                    <button onClick={() => setDriverTab('salary')} className={`flex flex-col items-center py-1 rounded-xl text-xs ${driverTab === 'salary' ? 'text-blue-500 font-bold' : textMuted}`}>
                      <Users className="w-5 h-5 mb-0.5" /> {t.salary}
                    </button>
                  </>
                ) : (
                  <>
                    <button onClick={() => setOwnerTab('fleet')} className={`flex flex-col items-center py-1 rounded-xl text-xs ${ownerTab === 'fleet' ? 'text-blue-500 font-bold' : textMuted}`}>
                      <Car className="w-5 h-5 mb-0.5" /> {t.vehicles}
                    </button>
                    <button onClick={() => setOwnerTab('finance')} className={`flex flex-col items-center py-1 rounded-xl text-xs ${ownerTab === 'finance' ? 'text-blue-500 font-bold' : textMuted}`}>
                      <Wallet className="w-5 h-5 mb-0.5" /> {t.finance}
                    </button>
                    <button onClick={() => setOwnerTab('alerts')} className={`flex flex-col items-center py-1 rounded-xl text-xs ${ownerTab === 'alerts' ? 'text-blue-500 font-bold' : textMuted}`}>
                      <Bell className="w-5 h-5 mb-0.5" /> {t.alerts}
                    </button>
                    <button onClick={() => setOwnerTab('drivers')} className={`flex flex-col items-center py-1 rounded-xl text-xs ${ownerTab === 'drivers' ? 'text-blue-500 font-bold' : textMuted}`}>
                      <Users className="w-5 h-5 mb-0.5" /> {t.drivers}
                    </button>
                  </>
                )}
              </div>
            </div>
          </div>

          {/* Right Panel: Live Activity Feed */}
          <div className="lg:col-span-5 space-y-4">
            <div className={`p-4 rounded-2xl border space-y-3 ${bgCard}`}>
              <div className="flex items-center justify-between">
                <h2 className="text-sm font-bold flex items-center gap-2">
                  <span className="w-2.5 h-2.5 rounded-full bg-emerald-500" />
                  {t.liveSync}
                </h2>
                <span className={`text-xs ${textMuted}`}>SSE Real-time</span>
              </div>
              <div className="space-y-2 max-h-80 overflow-y-auto pr-1">
                {data.activities.map((a) => (
                  <div key={a.id} className={`p-2.5 rounded-xl border flex items-start gap-2.5 text-xs ${bgSub}`}>
                    <span className={`w-2 h-2 rounded-full mt-1.5 shrink-0 ${a.level === 'error' ? 'bg-rose-500' : a.level === 'success' ? 'bg-emerald-500' : 'bg-blue-500'}`} />
                    <div className="flex-1">
                      <div>{a.message}</div>
                      <div className={`mt-0.5 flex items-center gap-1 ${textMuted}`}>
                        <Clock className="w-3 h-3" /> {a.created_at}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            <div className={`p-4 rounded-2xl border space-y-2 text-xs ${bgCard}`}>
              <div className="font-bold text-sm flex items-center gap-1.5">
                <CheckCircle2 className="w-4 h-4 text-emerald-500" />
                புதிய மேம்பாடுகள் (v2.0)
              </div>
              <p className={textMuted}>• Interactive OpenStreetMap (Leaflet) நேரடி GPS வரைபடம்</p>
              <p className={textMuted}>• ஓட்டுனர், வாகனம், டிரிப் &amp; எச்சரிக்கை புதிதாகச் சேர்க்கும் வசதி</p>
              <p className={textMuted}>• ரசீது போட்டோ (Camera Upload) + CSV / PDF அறிக்கை ஏற்றுமதி</p>
              <p className={textMuted}>• Phone + PIN / OTP Login, Dark/Light தீம் &amp; தமிழ்/English மாற்றம்</p>
            </div>
          </div>
        </div>
      </div>

      {/* Receipt Image Preview Modal */}
      {receiptPreview && (
        <div onClick={() => setReceiptPreview(null)} className="fixed inset-0 z-50 bg-black/80 flex items-center justify-center p-4">
          <div className="max-w-sm w-full space-y-2 text-center">
            <img src={receiptPreview} alt="Receipt Full" className="w-full rounded-2xl border border-slate-700" />
            <button className="px-4 py-2 rounded-xl bg-white text-slate-900 text-xs font-bold">மூடு</button>
          </div>
        </div>
      )}

      {/* Tamil Voice Assistant Modal */}
      {voiceOpen && (
        <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-center justify-center p-4">
          <div className={`w-full max-w-sm rounded-2xl border p-5 space-y-4 ${bgCard}`}>
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-bold flex items-center gap-2">
                <Mic className="w-4 h-4 text-blue-500" /> தமிழ் AI குரல் உதவி
              </h3>
              <button onClick={() => setVoiceOpen(false)} className={`text-xs px-2.5 py-1 rounded-lg border ${bgInput}`}>மூடு</button>
            </div>
            <div className="flex flex-col items-center py-2">
              <button
                onClick={startSpeechRecognition}
                className={`w-16 h-16 rounded-full flex items-center justify-center shadow-lg transition ${listening ? 'bg-rose-600 animate-pulse' : 'bg-blue-600 hover:bg-blue-500'}`}
              >
                <Mic className="w-7 h-7 text-white" />
              </button>
              <p className={`text-xs mt-2.5 ${textMuted}`}>{listening ? '🎙️ கேட்டுக்கொண்டிருக்கிறேன்...' : 'மைக் அழுத்திப் பேசவும் அல்லது தட்டவும்'}</p>
            </div>
            <div className="flex flex-wrap gap-1.5">
              <button onClick={() => handleVoiceSubmit('டீசல் ₹1500 பதிவு செய்')} className={`text-xs px-2.5 py-1.5 rounded-lg border ${bgInput}`}>⛽ "டீசல் ₹1500"</button>
              <button onClick={() => handleVoiceSubmit('அருகிலுள்ள பெட்ரோல் பங்க் எங்கே?')} className={`text-xs px-2.5 py-1.5 rounded-lg border ${bgInput}`}>📍 "அருகிலுள்ள பங்க்?"</button>
              <button onClick={() => handleVoiceSubmit('டோல் ₹180 பதிவு செய்')} className={`text-xs px-2.5 py-1.5 rounded-lg border ${bgInput}`}>🛣️ "டோல் ₹180"</button>
            </div>
            <div className="flex gap-2">
              <input
                type="text"
                value={voiceInput}
                onChange={(e) => setVoiceInput(e.target.value)}
                onKeyDown={(e) => e.key === 'Enter' && handleVoiceSubmit()}
                placeholder="தமிழில் எழுதவும்..."
                className={`flex-1 px-3 py-2 rounded-xl border text-xs ${bgInput}`}
              />
              <button onClick={() => handleVoiceSubmit()} className="px-3 py-2 rounded-xl bg-blue-600 text-white text-xs font-semibold">அனுப்பு</button>
            </div>
            {voiceReply && <div className={`p-3 rounded-xl border text-xs text-emerald-500 leading-relaxed ${bgSub}`}>{voiceReply}</div>}
          </div>
        </div>
      )}

      {/* SOS Modal */}
      {sosOpen && (
        <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-center justify-center p-4">
          <div className={`w-full max-w-sm rounded-2xl border-2 border-rose-600 p-5 space-y-4 ${bgCard}`}>
            <div className="flex items-center gap-2 text-rose-500">
              <AlertTriangle className="w-6 h-6" />
              <h3 className="text-base font-bold">SOS அவசர உதவி</h3>
            </div>
            <p className={`text-xs ${textMuted}`}>உரிமையாளருக்கு உங்கள் நேரடி GPS இருப்பிடம் அனுப்பப்படும்.</p>
            <div className="grid grid-cols-2 gap-2">
              <button onClick={() => handleSosTrigger('வண்டி பழுது / பிரேக்டவுன்')} className={`p-2.5 rounded-xl border text-xs font-semibold ${bgInput}`}>🔧 வண்டி பழுது</button>
              <button onClick={() => handleSosTrigger('மருத்துவ / விபத்து உதவி')} className={`p-2.5 rounded-xl border text-xs font-semibold ${bgInput}`}>🚑 மருத்துவ உதவி</button>
            </div>
            <div className="flex gap-2">
              <button onClick={() => setSosOpen(false)} className={`flex-1 py-2.5 rounded-xl border text-xs font-semibold ${bgInput}`}>ரத்து செய்</button>
              <button onClick={() => handleSosTrigger('அவசர SOS எச்சரிக்கை')} className="flex-1 py-2.5 rounded-xl bg-rose-600 text-white text-xs font-bold">உடனே அனுப்பு</button>
            </div>
          </div>
        </div>
      )}

      {/* Add Vehicle Modal */}
      {addVehicleOpen && (
        <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-center justify-center p-4">
          <form onSubmit={handleAddVehicle} className={`w-full max-w-sm rounded-2xl border p-5 space-y-3 ${bgCard}`}>
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-bold">{t.addVehicle}</h3>
              <button type="button" onClick={() => setAddVehicleOpen(false)} className={`text-xs ${textMuted}`}>மூடு</button>
            </div>
            <input type="text" required value={newReg} onChange={(e) => setNewReg(e.target.value)} placeholder="வாகன எண் (TN 10 XY 1234)" className={`w-full px-3 py-2 rounded-xl border text-xs ${bgInput}`} />
            <input type="text" required value={newModel} onChange={(e) => setNewModel(e.target.value)} placeholder="மாடல் (பொலேரோ பிக்கப்)" className={`w-full px-3 py-2 rounded-xl border text-xs ${bgInput}`} />
            <select value={newType} onChange={(e) => setNewType(e.target.value)} className={`w-full px-3 py-2 rounded-xl border text-xs ${bgInput}`}>
              <option value="கார் / டாக்ஸி">கார் / டாக்ஸி</option>
              <option value="சரக்கு வாகனம்">சரக்கு வாகனம்</option>
              <option value="லாரி / பேருந்து">லாரி / பேருந்து</option>
            </select>
            <input type="text" value={newDriver} onChange={(e) => setNewDriver(e.target.value)} placeholder="ஓட்டுனர் பெயர்" className={`w-full px-3 py-2 rounded-xl border text-xs ${bgInput}`} />
            <button type="submit" className="w-full py-2.5 rounded-xl bg-blue-600 text-white text-xs font-bold">சேமிக்கவும்</button>
          </form>
        </div>
      )}

      {/* Add Driver Modal */}
      {addDriverOpen && (
        <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-center justify-center p-4">
          <form onSubmit={handleAddDriver} className={`w-full max-w-sm rounded-2xl border p-5 space-y-3 ${bgCard}`}>
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-bold">{t.addDriver}</h3>
              <button type="button" onClick={() => setAddDriverOpen(false)} className={`text-xs ${textMuted}`}>மூடு</button>
            </div>
            <input type="text" required value={drvName} onChange={(e) => setDrvName(e.target.value)} placeholder="ஓட்டுனர் பெயர்" className={`w-full px-3 py-2 rounded-xl border text-xs ${bgInput}`} />
            <input type="tel" required value={drvPhone} onChange={(e) => setDrvPhone(e.target.value)} placeholder="மொபைல் எண்" className={`w-full px-3 py-2 rounded-xl border text-xs ${bgInput}`} />
            <input type="text" required value={drvPin} onChange={(e) => setDrvPin(e.target.value)} placeholder="4 இலக்க PIN (எ.கா. 4444)" className={`w-full px-3 py-2 rounded-xl border text-xs ${bgInput}`} />
            <input type="number" required value={drvSalary} onChange={(e) => setDrvSalary(e.target.value)} placeholder="மாத சம்பளம் (₹)" className={`w-full px-3 py-2 rounded-xl border text-xs ${bgInput}`} />
            <button type="submit" className="w-full py-2.5 rounded-xl bg-blue-600 text-white text-xs font-bold">ஓட்டுனரைச் சேர்</button>
          </form>
        </div>
      )}

      {/* Assign Trip Modal */}
      {addTripOpen && (
        <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-center justify-center p-4">
          <form onSubmit={handleAddTrip} className={`w-full max-w-sm rounded-2xl border p-5 space-y-3 ${bgCard}`}>
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-bold">{t.addTrip}</h3>
              <button type="button" onClick={() => setAddTripOpen(false)} className={`text-xs ${textMuted}`}>மூடு</button>
            </div>
            <select value={tripVehicleId} onChange={(e) => setTripVehicleId(e.target.value)} className={`w-full px-3 py-2 rounded-xl border text-xs ${bgInput}`}>
              {data.vehicles.map((v) => (
                <option key={v.id} value={v.id}>{v.reg} ({v.driver_name})</option>
              ))}
            </select>
            <input type="text" required value={tripRoute} onChange={(e) => setTripRoute(e.target.value)} placeholder="வழித்தடம் (சென்னை → மதுரை)" className={`w-full px-3 py-2 rounded-xl border text-xs ${bgInput}`} />
            <div className="grid grid-cols-2 gap-2">
              <input type="number" required value={tripFare} onChange={(e) => setTripFare(e.target.value)} placeholder="வாடகை (₹)" className={`w-full px-3 py-2 rounded-xl border text-xs ${bgInput}`} />
              <input type="number" required value={tripDist} onChange={(e) => setTripDist(e.target.value)} placeholder="தூரம் (கி.மீ)" className={`w-full px-3 py-2 rounded-xl border text-xs ${bgInput}`} />
            </div>
            <button type="submit" className="w-full py-2.5 rounded-xl bg-emerald-600 text-white text-xs font-bold">டிரிப் தொடங்கு</button>
          </form>
        </div>
      )}

      {/* Add Maintenance Alert Modal */}
      {addAlertOpen && (
        <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-center justify-center p-4">
          <form onSubmit={handleAddAlert} className={`w-full max-w-sm rounded-2xl border p-5 space-y-3 ${bgCard}`}>
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-bold">{t.addAlert}</h3>
              <button type="button" onClick={() => setAddAlertOpen(false)} className={`text-xs ${textMuted}`}>மூடு</button>
            </div>
            <select value={alVehicle} onChange={(e) => setAlVehicle(e.target.value)} className={`w-full px-3 py-2 rounded-xl border text-xs ${bgInput}`}>
              {data.vehicles.map((v) => (
                <option key={v.id} value={v.reg}>{v.reg}</option>
              ))}
            </select>
            <input type="text" required value={alTitle} onChange={(e) => setAlTitle(e.target.value)} placeholder="விவரம் (டயர் மாற்றம் / FC)" className={`w-full px-3 py-2 rounded-xl border text-xs ${bgInput}`} />
            <input type="text" required value={alDue} onChange={(e) => setAlDue(e.target.value)} placeholder="கால அளவு (இன்னும் 10 நாட்கள்)" className={`w-full px-3 py-2 rounded-xl border text-xs ${bgInput}`} />
            <select value={alLevel} onChange={(e) => setAlLevel(e.target.value)} className={`w-full px-3 py-2 rounded-xl border text-xs ${bgInput}`}>
              <option value="warning">எச்சரிக்கை (Warning)</option>
              <option value="error">அவசரம் (Urgent)</option>
              <option value="success">சாதாரணம் (Info)</option>
            </select>
            <button type="submit" className="w-full py-2.5 rounded-xl bg-blue-600 text-white text-xs font-bold">சேமிக்கவும்</button>
          </form>
        </div>
      )}
    </div>
  );
}
