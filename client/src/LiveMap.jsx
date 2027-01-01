import React, { useEffect, useRef, useState } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';

export default function LiveMap({ vehicles = [], selectedVehicleId = 1 }) {
  const [mapProvider, setMapProvider] = useState('google'); // 'google' | 'leaflet'
  const mapRef = useRef(null);
  const instanceRef = useRef(null);
  const markersRef = useRef([]);

  const focusVehicle = vehicles.find((v) => v.id === selectedVehicleId) || vehicles[0] || {
    lat: 12.6921,
    lng: 79.9756,
    reg: 'TN 01 AB 4521',
    location: 'செங்கல்பட்டு NH-45',
    trip: 'சென்னை → திருச்சி',
    speed: 64
  };

  const lat = focusVehicle.lat || 12.6921;
  const lng = focusVehicle.lng || 79.9756;
  const googleEmbedUrl = `https://maps.google.com/maps?q=${lat},${lng}&z=13&output=embed`;
  const googleOpenUrl = `https://www.google.com/maps/search/?api=1&query=${lat},${lng}`;
  const destination = encodeURIComponent((focusVehicle.trip || '').split('→').pop()?.trim() || focusVehicle.location || 'Trichy');
  const googleDirectionsUrl = `https://www.google.com/maps/dir/?api=1&origin=${lat},${lng}&destination=${destination}&travelmode=driving`;

  useEffect(() => {
    if (mapProvider !== 'leaflet') {
      if (instanceRef.current) {
        instanceRef.current.remove();
        instanceRef.current = null;
      }
      return;
    }

    if (!mapRef.current || instanceRef.current) return;

    const map = L.map(mapRef.current, {
      center: [lat, lng],
      zoom: 9,
      zoomControl: true,
      attributionControl: false
    });

    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      maxZoom: 18
    }).addTo(map);

    instanceRef.current = map;

    return () => {
      map.remove();
      instanceRef.current = null;
    };
  }, [mapProvider]);

  useEffect(() => {
    const map = instanceRef.current;
    if (!map || mapProvider !== 'leaflet') return;

    markersRef.current.forEach((m) => m.remove());
    markersRef.current = [];

    vehicles.forEach((v) => {
      const vLat = v.lat || 12.6921;
      const vLng = v.lng || 79.9756;
      const isRunning = v.status === 'ஓடுகிறது';
      const marker = L.circleMarker([vLat, vLng], {
        radius: 9,
        color: '#ffffff',
        weight: 2,
        fillColor: isRunning ? '#10b981' : '#f59e0b',
        fillOpacity: 0.95
      })
        .addTo(map)
        .bindPopup(`<b>${v.reg}</b><br/>${v.driver_name} • ${v.speed} km/h<br/>${v.location}`);
      markersRef.current.push(marker);
    });

    map.setView([lat, lng], map.getZoom(), { animate: true });
  }, [vehicles, selectedVehicleId, mapProvider, lat, lng]);

  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between gap-2">
        <div className="inline-flex rounded-xl bg-slate-200/70 dark:bg-slate-800 p-0.5 text-xs font-bold">
          <button
            type="button"
            onClick={() => setMapProvider('google')}
            className={`px-2.5 py-1 rounded-lg transition ${mapProvider === 'google' ? 'bg-blue-600 text-white shadow' : 'text-slate-600 dark:text-slate-300'}`}
          >
            Google Maps
          </button>
          <button
            type="button"
            onClick={() => setMapProvider('leaflet')}
            className={`px-2.5 py-1 rounded-lg transition ${mapProvider === 'leaflet' ? 'bg-blue-600 text-white shadow' : 'text-slate-600 dark:text-slate-300'}`}
          >
            OSM Map
          </button>
        </div>
        <span className="text-[11px] text-slate-500 font-semibold truncate">
          📍 {focusVehicle.location} ({focusVehicle.speed} km/h)
        </span>
      </div>

      <div className="relative rounded-2xl overflow-hidden border border-slate-300 dark:border-slate-700 bg-slate-100 dark:bg-slate-900">
        {mapProvider === 'google' ? (
          <iframe
            title="Google Maps Live Vehicle"
            src={googleEmbedUrl}
            className="w-full h-52 border-0"
            loading="lazy"
            referrerPolicy="no-referrer-when-downgrade"
          />
        ) : (
          <div ref={mapRef} className="w-full h-52 z-0" />
        )}
      </div>

      <div className="grid grid-cols-2 gap-2">
        <a
          href={googleDirectionsUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="py-2 px-3 rounded-xl bg-blue-600 text-white text-xs font-bold text-center hover:bg-blue-700 transition"
        >
          🧭 Google Maps வழி
        </a>
        <a
          href={googleOpenUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="py-2 px-3 rounded-xl bg-emerald-600 text-white text-xs font-bold text-center hover:bg-emerald-700 transition"
        >
          📍 Google Maps-இல் திற
        </a>
      </div>
    </div>
  );
}
