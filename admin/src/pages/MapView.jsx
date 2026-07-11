import { useEffect, useRef, useState, useCallback } from 'react';
import { RefreshCw, Car, MapPin, Clock, Users } from 'lucide-react';
import api from '../services/api';

const NIAMEY = [13.5137, 2.1098];

const STATUS_COLOR = { ACCEPTED: '#F5A623', STARTED: '#27AE60' };

export default function MapViewPage() {
  const iframeRef       = useRef(null);
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [lastUpdate, setLastUpdate] = useState(null);
  const intervalRef = useRef(null);

  const fetchData = useCallback(async () => {
    try {
      const res = await api.get('/admin/map');
      setData(res.data);
      setLastUpdate(new Date());
      sendToMap(res.data);
    } catch {}
    finally { setLoading(false); }
  }, []);

  const sendToMap = (mapData) => {
    if (iframeRef.current?.contentWindow) {
      iframeRef.current.contentWindow.postMessage({ type: 'UPDATE_MAP', data: mapData }, '*');
    }
  };

  useEffect(() => {
    fetchData();
    intervalRef.current = setInterval(fetchData, 15000);
    return () => clearInterval(intervalRef.current);
  }, [fetchData]);

  const mapHtml = `<!DOCTYPE html>
<html><head>
<meta charset="utf-8"/>
<link rel="stylesheet" href="https://unpkg.com/leaflet@1.9.4/dist/leaflet.css"/>
<script src="https://unpkg.com/leaflet@1.9.4/dist/leaflet.js"></script>
<style>
  html,body,#map { height:100%;margin:0;padding:0;background:#1A1A2E; }
  .driver-marker { background:#E8593C;color:white;border-radius:50%;width:32px;height:32px;display:flex;align-items:center;justify-content:center;font-size:16px;border:2px solid white;box-shadow:0 2px 8px rgba(0,0,0,.4); }
  .ride-popup { font-family:system-ui;font-size:13px; }
  .ride-popup b { color:#E8593C; }
</style>
</head><body>
<div id="map"></div>
<script>
const map = L.map('map', { zoomControl: true }).setView([13.5137, 2.1098], 13);
L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
  attribution:'© OpenStreetMap',
  className: 'map-tiles'
}).addTo(map);

let driverMarkers = {}, rideMarkers = {};

function updateMap(data) {
  if (!data) return;

  // Supprimer anciens marqueurs
  Object.values(driverMarkers).forEach(m => map.removeLayer(m));
  Object.values(rideMarkers).forEach(m => map.removeLayer(m));
  driverMarkers = {}; rideMarkers = {};

  // Chauffeurs en ligne avec position GPS réelle
  data.activeDrivers.forEach(d => {
    if (!d.lastLat || !d.lastLng) return; // ignorer si pas de position connue
    const el = document.createElement('div');
    el.className = 'driver-marker';
    el.innerHTML = '🚗';
    const marker = L.marker([d.lastLat, d.lastLng], {
      icon: L.divIcon({ html: el.outerHTML, className: '', iconSize: [32,32], iconAnchor:[16,16] })
    });
    marker.bindPopup('<div class="ride-popup"><b>' + d.name + '</b><br>⭐ ' + d.rating + ' · ' + d.totalTrips + ' courses<br>' + (d.vehicle ? d.vehicle.type + ' ' + d.vehicle.brand : '') + '</div>');
    marker.addTo(map);
    driverMarkers[d.id] = marker;
  });

  // Courses actives
  data.activeRides.forEach(r => {
    if (!r.pickupLat) return;
    const color = r.status === 'STARTED' ? '#27AE60' : '#F5A623';
    const pickup = L.circleMarker([r.pickupLat, r.pickupLng], { radius:10, color, fillColor:color, fillOpacity:0.8, weight:2 });
    pickup.bindPopup('<div class="ride-popup"><b>' + (r.status==='STARTED'?'🚀 En cours':'⏳ Acceptée') + '</b><br>📍 ' + (r.pickupAddress||'').split(',')[0] + '<br>🎯 ' + (r.dropoffAddress||'').split(',')[0] + '<br>💰 ' + (r.finalPrice||0).toLocaleString() + ' FCFA<br>👤 ' + (r.passenger?.name||'?') + '<br>🚗 ' + (r.driver?.name||'?') + '</div>');
    pickup.addTo(map);
    rideMarkers[r.id] = pickup;

    if (r.dropoffLat) {
      const line = L.polyline([[r.pickupLat, r.pickupLng],[r.dropoffLat, r.dropoffLng]], { color, weight:2, dashArray:'6,4', opacity:0.6 }).addTo(map);
    }
  });
}

window.addEventListener('message', e => {
  if (e.data?.type === 'UPDATE_MAP') updateMap(e.data.data);
});
</script>
</body></html>`;

  const blobUrl = URL.createObjectURL(new Blob([mapHtml], { type: 'text/html' }));

  return (
    <div className="flex flex-col h-full">
      {/* Header */}
      <div className="flex items-center justify-between px-6 py-4 border-b border-line shrink-0">
        <div>
          <h1 className="text-xl font-bold text-fg">Carte temps réel</h1>
          <p className="text-fg-muted text-xs mt-0.5">
            {lastUpdate ? `Mis à jour à ${lastUpdate.toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit', second: '2-digit' })} · actualisation auto toutes les 15s` : 'Chargement...'}
          </p>
        </div>
        <button onClick={fetchData} className="flex items-center gap-2 px-3 py-2 rounded-xl border border-line text-fg-muted text-xs hover:text-fg transition-colors">
          <RefreshCw size={15} /> Actualiser
        </button>
      </div>

      {/* KPIs */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 px-6 py-3 border-b border-line shrink-0">
        <div className="flex items-center gap-3 bg-surface-card rounded-xl px-4 py-3">
          <div className="w-9 h-9 rounded-lg bg-accent/10 flex items-center justify-center">
            <Car size={18} className="text-accent" />
          </div>
          <div>
            <div className="text-xl font-bold text-fg">{loading ? '—' : data?.activeDrivers?.length ?? 0}</div>
            <div className="text-fg-muted text-xs">Chauffeurs en ligne</div>
          </div>
        </div>
        <div className="flex items-center gap-3 bg-surface-card rounded-xl px-4 py-3">
          <div className="w-9 h-9 rounded-lg bg-success/10 flex items-center justify-center">
            <MapPin size={18} className="text-success" />
          </div>
          <div>
            <div className="text-xl font-bold text-fg">{loading ? '—' : data?.activeRides?.filter(r => r.status === 'STARTED')?.length ?? 0}</div>
            <div className="text-fg-muted text-xs">Courses en cours</div>
          </div>
        </div>
        <div className="flex items-center gap-3 bg-surface-card rounded-xl px-4 py-3">
          <div className="w-9 h-9 rounded-lg bg-yellow-500/10 flex items-center justify-center">
            <Clock size={18} className="text-yellow-400" />
          </div>
          <div>
            <div className="text-xl font-bold text-fg">{loading ? '—' : data?.activeRides?.filter(r => r.status === 'ACCEPTED')?.length ?? 0}</div>
            <div className="text-fg-muted text-xs">Courses acceptées</div>
          </div>
        </div>
        <div className="flex items-center gap-3 bg-surface-card rounded-xl px-4 py-3">
          <div className="w-9 h-9 rounded-lg bg-info/10 flex items-center justify-center">
            <Users size={18} className="text-info" />
          </div>
          <div>
            <div className="text-xl font-bold text-fg">{loading ? '—' : data?.pendingRides ?? 0}</div>
            <div className="text-fg-muted text-xs">En attente chauffeur</div>
          </div>
        </div>
      </div>

      {/* Map + sidebar */}
      <div className="flex flex-col lg:flex-row flex-1 overflow-hidden">
        <iframe
          ref={iframeRef}
          src={blobUrl}
          className="flex-1 border-0 min-h-[280px]"
          title="Carte temps réel"
          onLoad={() => { if (data) sendToMap(data); }}
        />

        {/* Sidebar courses actives */}
        <div className="w-full lg:w-72 max-h-[40vh] lg:max-h-none border-t lg:border-t-0 lg:border-l border-line overflow-y-auto bg-surface-card shrink-0">
          <div className="p-4 border-b border-line">
            <p className="text-fg font-semibold text-sm">Courses actives</p>
          </div>
          {loading ? (
            <div className="flex justify-center p-8"><div className="loader" /></div>
          ) : !data?.activeRides?.length ? (
            <div className="text-center p-8 text-fg-muted text-sm">Aucune course active</div>
          ) : (
            data.activeRides.map(r => (
              <div key={r.id} className="p-4 border-b border-line hover:bg-surface-hover transition-colors">
                <div className="flex items-center gap-2 mb-2">
                  <span className="w-2 h-2 rounded-full" style={{ backgroundColor: STATUS_COLOR[r.status] || '#8A8A9A' }} />
                  <span className="text-xs font-semibold" style={{ color: STATUS_COLOR[r.status] }}>
                    {r.status === 'STARTED' ? 'En cours' : 'Acceptée'}
                  </span>
                  <span className="text-fg-muted text-xs ml-auto">{r.finalPrice?.toLocaleString()} F</span>
                </div>
                <p className="text-fg text-xs font-medium mb-1 truncate">👤 {r.passenger?.name}</p>
                <p className="text-fg-muted text-xs truncate">🚗 {r.driver?.name}</p>
                <p className="text-fg-muted text-xs truncate mt-1">📍 {r.pickupAddress?.split(',')[0]}</p>
                <p className="text-fg-muted text-xs truncate">🎯 {r.dropoffAddress?.split(',')[0]}</p>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
}
