import { useEffect, useState } from 'react';
import { Search, MapPin, CheckCircle, XCircle, Clock, Navigation, ArrowRight, Download } from 'lucide-react';
import api from '../services/api';
import { SkeletonCard, SkeletonTable } from '../components/Skeleton';
import ErrorState from '../components/ErrorState';

const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:5000/api/v1';

const STATUS_CONFIG = {
  COMPLETED:   { label: 'Terminée',    bg: 'bg-success/10', text: 'text-success', border: 'border-success/20', icon: CheckCircle },
  CANCELLED:   { label: 'Annulée',     bg: 'bg-danger/10',  text: 'text-danger',  border: 'border-danger/20',  icon: XCircle },
  PENDING:     { label: 'En attente',  bg: 'bg-info/10',    text: 'text-info',    border: 'border-info/20',    icon: Clock },
  NEGOTIATING: { label: 'Négociation', bg: 'bg-warning/10', text: 'text-warning', border: 'border-warning/20', icon: Navigation },
  ACCEPTED:    { label: 'Acceptée',    bg: 'bg-info/10',    text: 'text-info',    border: 'border-info/20',    icon: CheckCircle },
  STARTED:     { label: 'En cours',    bg: 'bg-accent/10',  text: 'text-accent',  border: 'border-accent/20',  icon: Navigation },
};

const KpiCard = ({ icon: Icon, label, value, color }) => (
  <div className="bg-surface-card border border-line rounded-2xl p-4 animate-slide-up">
    <div className="flex items-center gap-3">
      <div className="w-9 h-9 rounded-xl flex items-center justify-center shrink-0" style={{ background: `${color}15` }}>
        <Icon size={16} style={{ color }} />
      </div>
      <div>
        <p className="text-xl font-bold text-fg">{value}</p>
        <p className="text-xs text-fg-muted">{label}</p>
      </div>
    </div>
  </div>
);

export default function Rides() {
  const [rides, setRides]     = useState([]);
  const [stats, setStats]     = useState(null);
  const [pagination, setPagination] = useState({ page: 1, pages: 1, total: 0 });
  const [status, setStatus]   = useState('');
  const [page, setPage]       = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError]     = useState(null);

  useEffect(() => {
    const fetchRides = async () => {
      setLoading(true);
      setError(null);
      try {
        const params = { page, limit: 15, ...(status && { status }) };
        const [ridesRes, dashRes] = await Promise.all([
          api.get('/admin/rides', { params }),
          !stats ? api.get('/admin/dashboard') : Promise.resolve(null),
        ]);
        setRides(ridesRes.data.rides);
        setPagination(ridesRes.data.pagination);
        if (dashRes) setStats(dashRes.data.rides);
      } catch (e) {
        setError(e?.message || 'Impossible de charger les courses');
      } finally { setLoading(false); }
    };
    fetchRides();
  }, [status, page]);

  if (error) return <ErrorState message={error} onRetry={() => setPage(p => p)} />;

  return (
    <div className="p-6 max-w-[1400px] mx-auto animate-fade-in">
      <div className="mb-6">
        <p className="text-fg-muted text-sm">Historique et suivi de toutes les courses</p>
      </div>

      {/* KPIs */}
      {stats && (
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 mb-6">
          <KpiCard icon={MapPin}      label="Total courses"     value={stats.total}     color="#E8593C" />
          <KpiCard icon={CheckCircle} label="Terminées"         value={stats.completed} color="#22c55e" />
          <KpiCard icon={XCircle}     label="Annulées"          value={stats.cancelled} color="#ef4444" />
          <KpiCard icon={Clock}       label="En attente"        value={stats.pending}   color="#3b82f6" />
        </div>
      )}

      {/* Filters */}
      <div className="flex gap-3 mb-5">
        <a
          href={`${API_URL}/admin/export/rides`}
          target="_blank"
          rel="noreferrer"
          className="flex items-center gap-2 px-4 py-2.5 rounded-xl bg-surface-card border border-line text-fg-muted text-sm hover:text-fg hover:border-accent/30 transition-all"
        >
          <Download size={14} /> Export CSV
        </a>
        <select
          className="bg-surface-card border border-line rounded-xl px-4 py-2.5 text-fg text-sm cursor-pointer transition-all"
          value={status}
          onChange={e => { setStatus(e.target.value); setPage(1); }}
        >
          <option value="">Tous les statuts</option>
          <option value="COMPLETED">Terminées</option>
          <option value="CANCELLED">Annulées</option>
          <option value="PENDING">En attente</option>
          <option value="NEGOTIATING">En négociation</option>
          <option value="STARTED">En cours</option>
          <option value="ACCEPTED">Acceptées</option>
        </select>
        <div className="ml-auto text-fg-muted text-sm flex items-center">
          {pagination.total} course{pagination.total !== 1 ? 's' : ''}
        </div>
      </div>

      {/* Table */}
      <div className="bg-surface-card border border-line rounded-2xl overflow-x-auto">
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b border-line">
              {['Passager', 'Chauffeur', 'Trajet', 'Budget', 'Prix final', 'Statut', 'Date'].map(h => (
                <th key={h} className="text-left px-4 py-3 text-fg-muted font-medium text-xs uppercase tracking-wider">{h}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {loading ? (
              <tr><td colSpan={7} className="text-center py-12"><div className="loader mx-auto" /></td></tr>
            ) : rides.length === 0 ? (
              <tr><td colSpan={7} className="text-center py-12 text-fg-muted text-sm">Aucune course trouvée</td></tr>
            ) : rides.map(r => {
              const cfg = STATUS_CONFIG[r.status] || STATUS_CONFIG.PENDING;
              const StatusIcon = cfg.icon;
              return (
                <tr key={r.id} className="border-b border-line/30 table-row-hover">
                  <td className="px-4 py-3">
                    <div className="flex items-center gap-2.5">
                      <div className="w-7 h-7 rounded-full bg-info/10 flex items-center justify-center text-info font-bold text-xs shrink-0">
                        {r.passenger?.name?.[0]?.toUpperCase()}
                      </div>
                      <div>
                        <p className="text-fg font-medium text-xs">{r.passenger?.name}</p>
                        <p className="text-fg-muted text-xs">{r.passenger?.phone}</p>
                      </div>
                    </div>
                  </td>
                  <td className="px-4 py-3">
                    {r.driver ? (
                      <div className="flex items-center gap-2">
                        <div className="w-6 h-6 rounded-full bg-accent/10 flex items-center justify-center text-accent font-bold text-xs shrink-0">
                          {r.driver.name?.[0]?.toUpperCase()}
                        </div>
                        <span className="text-fg text-xs">{r.driver.name}</span>
                      </div>
                    ) : (
                      <span className="text-fg-muted text-xs">—</span>
                    )}
                  </td>
                  <td className="px-4 py-3">
                    <div className="flex items-center gap-1.5 text-xs">
                      <span className="text-fg-muted truncate max-w-[100px]" title={r.pickupAddress}>{r.pickupAddress?.split(',')[0]}</span>
                      <ArrowRight size={11} className="text-fg-muted/50 shrink-0" />
                      <span className="text-fg truncate max-w-[100px]" title={r.dropoffAddress}>{r.dropoffAddress?.split(',')[0]}</span>
                    </div>
                  </td>
                  <td className="px-4 py-3 text-fg-muted">{r.passengerBudget?.toLocaleString()} F</td>
                  <td className="px-4 py-3 text-fg font-semibold">
                    {r.finalPrice ? `${r.finalPrice.toLocaleString()} F` : '—'}
                  </td>
                  <td className="px-4 py-3">
                    <span className={`inline-flex items-center gap-1 text-xs px-2.5 py-1 rounded-full font-medium border ${cfg.bg} ${cfg.text} ${cfg.border}`}>
                      <StatusIcon size={11} />
                      {cfg.label}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-fg-muted text-xs">
                    {new Date(r.createdAt).toLocaleDateString('fr-FR', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' })}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>

        {/* Pagination */}
        {pagination.pages > 1 && (
          <div className="flex items-center justify-between px-4 py-3 border-t border-line">
            <p className="text-fg-muted text-xs">
              Page {pagination.page} sur {pagination.pages}
            </p>
            <div className="flex gap-1.5">
              {Array.from({ length: Math.min(pagination.pages, 7) }, (_, i) => i + 1).map(p => (
                <button
                  key={p}
                  onClick={() => setPage(p)}
                  className={`w-8 h-8 rounded-lg text-xs font-medium transition-colors ${
                    p === page ? 'bg-accent text-white' : 'text-fg-muted hover:bg-white/5'
                  }`}
                >
                  {p}
                </button>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
