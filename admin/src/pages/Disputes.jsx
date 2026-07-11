import { useEffect, useState } from 'react';
import { AlertTriangle, CheckCircle, XCircle, Clock, ChevronDown, ChevronUp } from 'lucide-react';
import api from '../services/api';
import ErrorState from '../components/ErrorState';

const TYPE_LABELS = {
  WRONG_ROUTE: { label: 'Mauvais itinéraire', color: 'text-blue-400' },
  PRICE_ISSUE: { label: 'Problème de prix',    color: 'text-yellow-400' },
  BEHAVIOR:    { label: 'Comportement',         color: 'text-orange-400' },
  ACCIDENT:    { label: 'Accident',             color: 'text-red-400' },
  OTHER:       { label: 'Autre',                color: 'text-fg-muted' },
};

const STATUS_BADGE = {
  OPEN:       { label: 'Ouvert',       bg: 'bg-red-500/10',    text: 'text-red-400',     border: 'border-red-500/20' },
  IN_REVIEW:  { label: 'En cours',     bg: 'bg-yellow-500/10', text: 'text-yellow-400',  border: 'border-yellow-500/20' },
  RESOLVED:   { label: 'Résolu',       bg: 'bg-green-500/10',  text: 'text-green-400',   border: 'border-green-500/20' },
  DISMISSED:  { label: 'Classé',       bg: 'bg-fg-muted/10',   text: 'text-fg-muted',    border: 'border-line' },
};

export default function DisputesPage() {
  const [disputes, setDisputes] = useState([]);
  const [stats, setStats]       = useState([]);
  const [loading, setLoading]   = useState(true);
  const [error, setError]       = useState(null);
  const [statusFilter, setStatusFilter] = useState('');
  const [expanded, setExpanded] = useState(null);
  const [resolving, setResolving] = useState(null);
  const [resolution, setResolution] = useState('');

  const fetchData = async () => {
    try {
      const res = await api.get(`/disputes${statusFilter ? `?status=${statusFilter}` : ''}`);
      setDisputes(res.data.disputes);
      setStats(res.data.stats);
    } catch (e) { setError(e.message); }
    finally { setLoading(false); }
  };

  useEffect(() => { fetchData(); }, [statusFilter]);

  const handleResolve = async (id, status) => {
    try {
      await api.patch(`/disputes/${id}`, { status, resolution });
      setExpanded(null); setResolving(null); setResolution('');
      fetchData();
    } catch (e) { alert(e.message); }
  };

  if (error) return <ErrorState message={error} onRetry={fetchData} />;

  return (
    <div className="p-6">
      <div className="mb-6">
        <h1 className="text-2xl font-bold text-fg">Litiges & Signalements</h1>
        <p className="text-fg-muted text-sm mt-1">Gérez les plaintes des utilisateurs</p>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 mb-6">
        {stats.map(s => {
          const badge = STATUS_BADGE[s.status] || {};
          return (
            <button key={s.status} onClick={() => setStatusFilter(s.status === statusFilter ? '' : s.status)}
              className={`bg-surface-card rounded-2xl p-4 text-left border-2 transition-all ${statusFilter === s.status ? 'border-accent' : 'border-line'}`}>
              <div className={`text-2xl font-bold ${badge.text}`}>{s.count}</div>
              <div className="text-fg-muted text-sm mt-1">{badge.label}</div>
            </button>
          );
        })}
      </div>

      {/* Table */}
      <div className="bg-surface-card border border-line rounded-2xl overflow-x-auto">
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b border-line">
              {['Signalant', 'Type', 'Course', 'Statut', 'Date', ''].map(h => (
                <th key={h} className="text-left px-4 py-3 text-fg-muted font-medium text-xs uppercase tracking-wider">{h}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {loading ? (
              <tr><td colSpan={6} className="text-center py-12"><div className="loader mx-auto" /></td></tr>
            ) : disputes.length === 0 ? (
              <tr><td colSpan={6} className="text-center py-12 text-fg-muted">Aucun signalement</td></tr>
            ) : disputes.map(d => {
              const badge = STATUS_BADGE[d.status] || STATUS_BADGE.OPEN;
              const type  = TYPE_LABELS[d.type] || TYPE_LABELS.OTHER;
              const isExp = expanded === d.id;
              return (
                <>
                  <tr key={d.id} className="border-b border-line hover:bg-surface-hover transition-colors">
                    <td className="px-4 py-3">
                      <div className="font-medium text-fg">{d.reporter?.name || '—'}</div>
                      <div className="text-fg-muted text-xs">{d.reporter?.role}</div>
                    </td>
                    <td className="px-4 py-3">
                      <span className={`font-medium ${type.color}`}>{type.label}</span>
                    </td>
                    <td className="px-4 py-3 text-fg-muted max-w-[200px]">
                      <div className="truncate">{d.ride?.pickupAddress?.split(',')[0]} → {d.ride?.dropoffAddress?.split(',')[0]}</div>
                      {d.ride?.finalPrice && <div className="text-xs">{d.ride.finalPrice.toLocaleString()} FCFA</div>}
                    </td>
                    <td className="px-4 py-3">
                      <span className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold border ${badge.bg} ${badge.text} ${badge.border}`}>
                        {d.status === 'OPEN' && <AlertTriangle size={10} />}
                        {d.status === 'RESOLVED' && <CheckCircle size={10} />}
                        {d.status === 'DISMISSED' && <XCircle size={10} />}
                        {d.status === 'IN_REVIEW' && <Clock size={10} />}
                        {badge.label}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-fg-muted text-xs">
                      {new Date(d.createdAt).toLocaleDateString('fr-FR', { day: '2-digit', month: 'short' })}
                    </td>
                    <td className="px-4 py-3">
                      <button onClick={() => setExpanded(isExp ? null : d.id)} className="text-fg-muted hover:text-fg">
                        {isExp ? <ChevronUp size={16} /> : <ChevronDown size={16} />}
                      </button>
                    </td>
                  </tr>
                  {isExp && (
                    <tr key={`${d.id}-detail`} className="bg-surface-hover">
                      <td colSpan={6} className="px-6 py-4">
                        <div className="mb-3">
                          <div className="text-fg-muted text-xs uppercase tracking-wider mb-1">Description</div>
                          <div className="text-fg text-sm">{d.description}</div>
                        </div>
                        {d.resolution && (
                          <div className="mb-3">
                            <div className="text-fg-muted text-xs uppercase tracking-wider mb-1">Résolution</div>
                            <div className="text-success text-sm">{d.resolution}</div>
                          </div>
                        )}
                        {d.status !== 'RESOLVED' && d.status !== 'DISMISSED' && (
                          <div>
                            <textarea
                              value={resolving === d.id ? resolution : ''}
                              onChange={e => { setResolving(d.id); setResolution(e.target.value); }}
                              placeholder="Message de résolution (optionnel)..."
                              className="w-full bg-surface border border-line rounded-lg p-3 text-fg text-sm resize-none h-20 mb-3"
                            />
                            <div className="flex flex-wrap gap-2">
                              <button onClick={() => handleResolve(d.id, 'IN_REVIEW')}
                                className="flex items-center gap-1.5 text-xs font-medium px-2.5 py-1.5 rounded-lg transition-colors bg-yellow-500/10 text-yellow-400 border border-yellow-500/20 hover:bg-yellow-500/20">
                                En cours d'examen
                              </button>
                              <button onClick={() => handleResolve(d.id, 'RESOLVED')}
                                className="flex items-center gap-1.5 text-xs font-medium px-2.5 py-1.5 rounded-lg transition-colors bg-success/10 text-success border border-success/20 hover:bg-success/20">
                                <CheckCircle size={14} /> Résolu
                              </button>
                              <button onClick={() => handleResolve(d.id, 'DISMISSED')}
                                className="flex items-center gap-1.5 text-xs font-medium px-2.5 py-1.5 rounded-lg transition-colors bg-fg-muted/10 text-fg-muted border border-line hover:bg-white/[0.03]">
                                <XCircle size={14} /> Classer sans suite
                              </button>
                            </div>
                          </div>
                        )}
                      </td>
                    </tr>
                  )}
                </>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}
