import { useEffect, useState } from 'react';
import { AlertTriangle, CheckCircle, XCircle, RefreshCw } from 'lucide-react';
import api from '../services/api';
import ErrorState from '../components/ErrorState';

const STATUS_BADGE = {
  ACTIVE:      { label: 'Active',      bg: 'bg-danger/10',  text: 'text-danger',  border: 'border-danger/20' },
  RESOLVED:    { label: 'Résolue',     bg: 'bg-success/10', text: 'text-success', border: 'border-success/20' },
  FALSE_ALARM: { label: 'Fausse alerte', bg: 'bg-warning/10', text: 'text-warning', border: 'border-warning/20' },
};

export default function SosAlertsPage() {
  const [alerts, setAlerts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [filter, setFilter] = useState('all');
  const [resolving, setResolving] = useState(null);

  const fetchData = async () => {
    setLoading(true); setError(null);
    try {
      const params = filter !== 'all' ? `?status=${filter}` : '';
      const res = await api.get(`/admin/sos${params}`);
      if (res.data.success) setAlerts(res.data.data.alerts);
    } catch (err) { setError(err.message); }
    finally { setLoading(false); }
  };

  useEffect(() => { fetchData(); }, [filter]);

  const handleResolve = async (id, status) => {
    setResolving(id);
    try {
      const note = status === 'FALSE_ALARM' ? 'Marquée comme fausse alerte' : 'Résolue par l\'admin';
      await api.patch(`/admin/sos/${id}/resolve`, { status, note });
      setAlerts(prev => prev.map(a => a.id === id ? { ...a, status, resolvedAt: new Date().toISOString() } : a));
    } catch (err) { console.error(err); }
    finally { setResolving(null); }
  };

  const activeCount = alerts.filter(a => a.status === 'ACTIVE').length;

  if (error) return <ErrorState message={error} onRetry={fetchData} />;

  return (
    <div className="p-6">
      <div className="flex items-center justify-between mb-6">
        <div>
          <h2 className="text-fg text-xl font-bold flex items-center gap-2">
            <AlertTriangle size={22} className="text-danger" /> Alertes SOS
            {activeCount > 0 && (
              <span className="bg-danger text-white text-xs font-bold px-2.5 py-1 rounded-full animate-pulse">{activeCount}</span>
            )}
          </h2>
          <p className="text-fg-muted text-[13px] mt-0.5">Alertes d'urgence déclenchées par les utilisateurs</p>
        </div>
        <button onClick={fetchData} className="flex items-center gap-2 px-4 py-2.5 bg-surface-card border border-line rounded-xl text-fg-muted text-[13px] hover:bg-white/[0.03]">
          <RefreshCw size={14} /> Actualiser
        </button>
      </div>

      {/* Filtres */}
      <div className="flex gap-2 mb-6">
        {[
          { key: 'all', label: 'Toutes' },
          { key: 'ACTIVE', label: 'Actives' },
          { key: 'RESOLVED', label: 'Résolues' },
          { key: 'FALSE_ALARM', label: 'Fausses alertes' },
        ].map(f => (
          <button key={f.key} onClick={() => setFilter(f.key)}
            className={`px-4 py-2 rounded-xl text-[12px] font-medium transition-colors ${
              filter === f.key ? 'bg-accent text-white' : 'bg-surface-card border border-line text-fg-muted hover:bg-white/[0.03]'
            }`}>
            {f.label}
          </button>
        ))}
      </div>

      {loading ? (
        <div className="flex items-center justify-center h-40"><div className="loader" /></div>
      ) : alerts.length === 0 ? (
        <div className="text-center py-16">
          <p className="text-fg-muted text-3xl mb-3">🛡️</p>
          <p className="text-fg-muted text-[14px]">Aucune alerte SOS</p>
        </div>
      ) : (
        <div className="space-y-3">
          {alerts.map(alert => {
            const badge = STATUS_BADGE[alert.status] || STATUS_BADGE.ACTIVE;
            return (
              <div key={alert.id} className={`bg-surface-card border rounded-2xl p-5 transition-all ${
                alert.status === 'ACTIVE' ? 'border-danger/30 shadow-lg shadow-danger/5' : 'border-line'
              }`}>
                <div className="flex items-start justify-between">
                  <div className="flex items-start gap-4">
                    <div className={`w-10 h-10 rounded-xl flex items-center justify-center ${
                      alert.status === 'ACTIVE' ? 'bg-danger/15' : 'bg-surface'
                    }`}>
                      <AlertTriangle size={20} className={alert.status === 'ACTIVE' ? 'text-danger' : 'text-fg-muted'} />
                    </div>
                    <div>
                      <div className="flex items-center gap-3 mb-1">
                        <span className="text-fg font-semibold text-[14px]">{alert.user?.name || 'Inconnu'}</span>
                        <span className={`${badge.bg} ${badge.text} ${badge.border} border text-[11px] font-medium px-2.5 py-0.5 rounded-full`}>
                          {badge.label}
                        </span>
                      </div>
                      <p className="text-fg-muted text-[12px]">
                        {alert.user?.phone} · {alert.user?.role === 'DRIVER' ? 'Chauffeur' : 'Passager'}
                      </p>
                      <p className="text-fg-muted text-[12px] mt-1">
                        📍 {alert.latitude?.toFixed(5)}, {alert.longitude?.toFixed(5)}
                        {alert.rideId && <span className="ml-2">· Course #{alert.rideId.slice(0, 8)}</span>}
                      </p>
                      <p className="text-fg-muted text-[11px] mt-1">
                        {new Date(alert.createdAt).toLocaleString('fr-FR')}
                        {alert.resolvedAt && <span className="ml-2">· Résolu le {new Date(alert.resolvedAt).toLocaleString('fr-FR')}</span>}
                      </p>
                    </div>
                  </div>

                  {alert.status === 'ACTIVE' && (
                    <div className="flex gap-2">
                      <button
                        onClick={() => handleResolve(alert.id, 'RESOLVED')}
                        disabled={resolving === alert.id}
                        className="flex items-center gap-1.5 px-3 py-2 bg-success/10 text-success border border-success/20 rounded-xl text-[12px] font-medium hover:bg-success/20 transition-colors"
                      >
                        <CheckCircle size={14} /> Résolu
                      </button>
                      <button
                        onClick={() => handleResolve(alert.id, 'FALSE_ALARM')}
                        disabled={resolving === alert.id}
                        className="flex items-center gap-1.5 px-3 py-2 bg-warning/10 text-warning border border-warning/20 rounded-xl text-[12px] font-medium hover:bg-warning/20 transition-colors"
                      >
                        <XCircle size={14} /> Fausse alerte
                      </button>
                    </div>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
