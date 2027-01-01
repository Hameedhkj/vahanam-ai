import React, { useEffect, useRef } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';

export default function LiveMap({ vehicles = [], selectedVehicleId = 1 }) {
  const mapRef = useRef(null);
  const instanceRef = useRef(null);
  const markersRef = useRef([]);

  const focusVehicle = vehicles.find((v) => v.id === selectedVehicleId) || vehicles[0] || {
    lat: 12.6921,
    lng: 79.9756,
    reg: 'TN 01 AB 4521',
    location: 'செங்கல்பட்டு NH-45',
    speed: 64
  };

  useEffect(() => {
    if (!mapRef.current || instanceRef.current) return;

    const map = L.map(mapRef.current, {
      center: [focusVehicle.lat || 12.6921, focusVehicle.lng || 79.9756],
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
  }, []);

  useEffect(() => {
    const map = instanceRef.current;
    if (!map) return;

    // Clear old markers
    markersRef.current.forEach((m) => m.remove());
    markersRef.current = [];

    vehicles.forEach((v) => {
      const lat = v.lat || 12.6921;
      const lng = v.lng || 79.9756;
      const isRunning = v.status === 'ஓடுகிறது';
      const marker = L.circleMarker([lat, lng], {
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

    if (focusVehicle && focusVehicle.lat && focusVehicle.lng) {
      map.setView([focusVehicle.lat, focusVehicle.lng], map.getZoom(), { animate: true });
    }
  }, [vehicles, selectedVehicleId]);

  return (
    <div className="relative rounded-xl overflow-hidden border border-slate-700/60 bg-slate-900">
      <div ref={mapRef} className="w-full h-48 z-0" />
      <div className="absolute bottom-2 left-2 z-[400] px-2.5 py-1 rounded-lg bg-slate-950/85 text-white text-[11px] font-medium backdrop-blur-sm border border-slate-700">
        📍 {focusVehicle.reg}: {focusVehicle.location} ({focusVehicle.speed} km/h)
      </div>
    </div>
  );
}
