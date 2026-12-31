const STORAGE_KEY = 'vahanam_ai_local_state_v1';

const DEFAULT_STATE = {
  vehicles: [
    { id: 1, reg: 'TN 01 AB 4521', model: 'இன்னோவா கிரிஸ்டா', type: 'கார் / டாக்ஸி', driver_name: 'முருகன்', status: 'ஓடுகிறது', speed: 64, fuel: 72, odometer: 48210, location: 'செங்கல்பட்டு NH-45', trip: 'சென்னை → திருச்சி', today_revenue: 6800 },
    { id: 2, reg: 'TN 09 CD 8832', model: 'டாடா ஏஸ் (சரக்கு)', type: 'சரக்கு வாகனம்', driver_name: 'கார்த்திக்', status: 'ஓடுகிறது', speed: 48, fuel: 45, odometer: 71430, location: 'ஸ்ரீபெரும்புதூர்', trip: 'அம்பத்தூர் → ஓசூர்', today_revenue: 4200 },
    { id: 3, reg: 'TN 37 EF 1094', model: 'அசோக் லேலண்ட்', type: 'லாரி / பேருந்து', driver_name: 'செல்வம்', status: 'நிறுத்தம்', speed: 0, fuel: 28, odometer: 125600, location: 'கோவை யார்டு', trip: 'சர்வீஸ் முடிந்தது', today_revenue: 0 }
  ],
  drivers: [
    { id: 1, name: 'முருகன்', phone: '9876543210', pin: '1111', vehicle_id: 1, status: 'பணியில்', trips_today: 2, batta_today: 850, batta_paid: 0, monthly_salary: 22000, safety_score: 96 },
    { id: 2, name: 'கார்த்திக்', phone: '9876501234', pin: '2222', vehicle_id: 2, status: 'பணியில்', trips_today: 3, batta_today: 950, batta_paid: 0, monthly_salary: 20000, safety_score: 92 },
    { id: 3, name: 'செல்வம்', phone: '9876598765', pin: '3333', vehicle_id: 3, status: 'ஓய்வு', trips_today: 0, batta_today: 600, batta_paid: 1, monthly_salary: 24000, safety_score: 98 }
  ],
  expenses: [
    { id: 1, vehicle_id: 1, vehicle_reg: 'TN 01 AB 4521', driver_name: 'முருகன்', type: 'எரிபொருள்', amount: 2500, note: 'HP பங்க் - 26.5L டீசல்', created_at: '10:15 AM' },
    { id: 2, vehicle_id: 1, vehicle_reg: 'TN 01 AB 4521', driver_name: 'முருகன்', type: 'டோல்', amount: 240, note: 'பரனூர் டோல் பிளாசா', created_at: '11:05 AM' },
    { id: 3, vehicle_id: 2, vehicle_reg: 'TN 09 CD 8832', driver_name: 'கார்த்திக்', type: 'எரிபொருள்', amount: 1800, note: 'IOCL பங்க் - டீசல்', created_at: '09:30 AM' }
  ],
  alerts: [
    { id: 1, vehicle_reg: 'TN 01 AB 4521', title: 'ஆயில் சர்வீஸ் (Engine Oil)', due_text: 'இன்னும் 420 கி.மீ', level: 'warning', reminded: 0, resolved: 0 },
    { id: 2, vehicle_reg: 'TN 37 EF 1094', title: 'இன்சூரன்ஸ் புதுப்பிப்பு', due_text: '5 நாட்களில் முடிவடைகிறது', level: 'error', reminded: 0, resolved: 0 },
    { id: 3, vehicle_reg: 'TN 09 CD 8832', title: 'FC சான்றிதழ்', due_text: '28 நாட்கள் உள்ளது', level: 'success', reminded: 0, resolved: 0 }
  ],
  activeSos: [],
  activities: [
    { id: 1, message: 'முருகன் காலைப் பணியைத் தொடங்கினார் (TN 01 AB 4521)', level: 'success', created_at: '07:40 AM' },
    { id: 2, message: 'முருகன் ₹2,500 எரிபொருள் செலவு பதிவு செய்தார்', level: 'info', created_at: '10:15 AM' },
    { id: 3, message: 'முருகன் ₹240 டோல் செலவு பதிவு செய்தார்', level: 'info', created_at: '11:05 AM' }
  ]
};

export function loadLocalState() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) return JSON.parse(raw);
  } catch {
    // ignore storage errors
  }
  return JSON.parse(JSON.stringify(DEFAULT_STATE));
}

export function saveLocalState(state) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    // ignore storage errors
  }
}

export async function apiRequest(path, options = {}, onLocalUpdate) {
  try {
    const res = await fetch(path, options);
    if (res.ok || res.status === 401 || res.status === 400) {
      return await res.json();
    }
    throw new Error('Server unavailable');
  } catch {
    if (onLocalUpdate) {
      return onLocalUpdate();
    }
    return null;
  }
}
