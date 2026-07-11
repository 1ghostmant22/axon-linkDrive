import { useEffect, useState, useCallback } from 'react';
import { Search, CreditCard, CheckCircle, Clock, XCircle } from 'lucide-react';
import api from '../services/api';
import ErrorState from '../components/ErrorState';

const STATUS_CFG = {
  active:    { label: 'Actif',    bg: 'bg-success/10', text: 'text-success',  border: 'border-success/20',  icon: CheckCircle },
  expired:   { label: 'Expiré',   bg: 'bg-danger/10',  text: 'text-danger',   border: 'border-danger/20',   icon: XCircle },
  cancelled: { label: 'Annulé',   bg: 'bg-fg-muted/10',text: 'text-fg-muted', border: 'border-fg-muted/20', icon: XCircle },
};

function SubBadge({ status, daysLeft }) {
  const cfg = STATUS_CFG[status] || STATUS_CFG.expired;
  const Icon = cfg.icon;
  return (
    <span className={`inline-flex items-center gap-1 text-xs px-2.5 py-1 rounded-full font-medium border ${cfg.bg} ${cfg.text} ${cfg.border}`}>
      <Icon size={10} />
      {cfg.label}{status === 'active' && daysLeft !== undefined ? ` · ${daysLeft}j` : ''}
    </span>
  );
}

export default function Subscriptions() {
  const [data, setData]       = useState(null);
  const [loading, setLoading] = useState(true);
  const [search, setSearch]   = useState('');
  const [filter, setFilter]   = useState('all');
  const [page, setPage]       = useState(1);
  const [error, setError]     = useState(null);

  const fetchData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await api.get('/admin/subscriptions', {
        params: { search, status: filter !== 'all' ? filter : undefined, page },
      });
      setData(res.data);
    } catch (e) {
      setError(e?.message || 'Impossible de charger les abonnements');
    } finally { setLoading(false); }
  }, [search, filter, page]);

  useEffect(() => { setPage(1); }, [search, filter]);
  useEffect(() => { fetchData(); }, [fetchData]);

  if (error) return <ErrorState message={error} onRetry={fetchData} />;

  const subs = data?.subscriptions || [];

  return (
    <div className="p-6 max-w-[1400px] mx-auto animate-fade-in">
      {/* Stats */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 mb-6">
        <div className="bg-surface-card border border-line rounded-2xl p-5 flex items-center gap-4">
          <div className="w-10 h-10 rounded-xl bg-success/10 flex items-center justify-center">
            <CheckCircle size={18} className="text-success" />
          </div>
          <div>
            <div className="text-2xl font-bold text-fg">{data?.activeCount ?? '—'}</div>
            <div className="text-fg-muted text-xs">Abonnements actifs</div>
          </div>
        </div>
        <div className="bg-surface-card border border-line rounded-2xl p-5 flex items-center gap-4">
          <div className="w-10 h-10 rounded-xl bg-danger/10 flex items-center justify-center">
            <XCircle size={18} className="text-danger" />
          </div>
          <div>
            <div className="text-2xl font-bold text-fg">{data?.expiredCount ?? '—'}</div>
            <div className="text-fg-muted text-xs">Abonnements expirés</div>
          </div>
        </div>
        <div className="bg-surface-card border border-line rounded-2xl p-5 flex items-center gap-4">
          <div className="w-10 h-10 rounded-xl bg-accent/10 flex items-center justify-center">
            <CreditCard size={18} className="text-accent" />
          </div>
          <div>
            <div className="text-2xl font-bold text-fg">{data?.total ?? '—'}</div>
            <div className="text-fg-muted text-xs">Total abonnements</div>
          </div>
        </div>
      </div>

      {/* Filters */}
      <div className="flex gap-3 mb-5">
        <div className="relative flex-1">
          <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-fg-muted" />
          <input
            className="w-full bg-surface-card border border-line rounded-xl py-2.5 pl-9 pr-4 text-fg text-sm placeholder:text-fg-muted/60"
            placeholder="Rechercher par nom ou téléphone..."
            value={search}
            onChange={e => setSearch(e.target.value)}
          />
        </div>
        {['all', 'active', 'expired', 'cancelled'].map(f => (
          <button key={f} onClick={() => setFilter(f)}
            className={`px-4 py-2.5 rounded-xl text-sm border transition-all ${filter === f ? 'bg-accent/10 text-accent border-accent/30' : 'bg-surface-card text-fg-muted border-line hover:text-fg'}`}>
            {{ all: 'Tous', active: 'Actifs', expired: 'Expirés', cancelled: 'Annulés' }[f]}
          </button>
        ))}
      </div>

      {/* Table */}
      <div className="bg-surface-card border border-line rounded-2xl overflow-x-auto">
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b border-line">
              {['Chauffeur', 'Téléphone', 'Véhicule', 'Plan', 'Statut', 'Expiration', 'Dernier paiement'].map(h => (
                <th key={h} className="text-left px-4 py-3 text-fg-muted font-medium text-xs uppercase tracking-wider">{h}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {loading ? (
              <tr><td colSpan={7} className="text-center py-12"><div className="loader mx-auto" /></td></tr>
            ) : subs.length === 0 ? (
              <tr><td colSpan={7} className="text-center py-12 text-fg-muted">Aucun abonnement trouvé</td></tr>
            ) : subs.map(s => {
              const subStatus = s.status === 'ACTIVE' && new Date(s.endDate) > new Date() ? 'active'
                : s.status === 'CANCELLED' ? 'cancelled' : 'expired';
              return (
                <tr key={s.id} className="border-b border-line/30 hover:bg-white/[0.02] transition-colors">
                  <td className="px-4 py-3">
                    <div className="flex items-center gap-3">
                      <div className="w-8 h-8 rounded-full bg-accent/10 flex items-center justify-center text-accent font-bold text-xs">
                        {s.driver?.name?.[0]?.toUpperCase()}
                      </div>
                      <div>
                        <p className="text-fg font-medium">{s.driver?.name}</p>
                        <p className="text-fg-muted text-xs">⭐ {s.driver?.rating?.toFixed(1)}</p>
                      </div>
                    </div>
                  </td>
                  <td className="px-4 py-3 text-fg-muted">{s.driver?.phone}</td>
                  <td className="px-4 py-3 text-fg-muted">{s.driver?.vehicle ? `${s.driver.vehicle.type} · ${s.driver.vehicle.brand}` : '—'}</td>
                  <td className="px-4 py-3">
                    <span className={`text-xs px-2 py-0.5 rounded-full font-medium ${s.plan === 'WEEKLY' ? 'bg-info/10 text-info' : 'bg-accent/10 text-accent'}`}>
                      {s.plan === 'WEEKLY' ? '📅 Hebdo' : '📆 Mensuel'}
                    </span>
                  </td>
                  <td className="px-4 py-3">
                    <SubBadge status={subStatus} daysLeft={s.daysLeft} />
                  </td>
                  <td className="px-4 py-3 text-fg-muted text-xs">
                    {s.endDate ? new Date(s.endDate).toLocaleDateString('fr-FR') : '—'}
                  </td>
                  <td className="px-4 py-3 text-fg-muted text-xs">
                    {s.lastPayment ? (
                      <span>
                        {s.lastPayment.amount?.toLocaleString()} F<br />
                        <span className="text-xs opacity-60">{s.lastPayment.paidAt ? new Date(s.lastPayment.paidAt).toLocaleDateString('fr-FR') : '—'}</span>
                      </span>
                    ) : '—'}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {/* Pagination */}
      {data?.pagination && data.pagination.totalPages > 1 && (
        <div className="flex items-center justify-between mt-4">
          <p className="text-fg-muted text-xs">{data.total} abonnements au total</p>
          <div className="flex gap-2">
            <button onClick={() => setPage(p => Math.max(1, p - 1))} disabled={page === 1}
              className="px-3 py-1.5 rounded-lg bg-surface-card border border-line text-fg-muted text-xs hover:text-fg disabled:opacity-40">
              ← Précédent
            </button>
            <span className="px-3 py-1.5 text-fg text-xs">Page {page} / {data.pagination.totalPages}</span>
            <button onClick={() => setPage(p => Math.min(data.pagination.totalPages, p + 1))} disabled={page === data.pagination.totalPages}
              className="px-3 py-1.5 rounded-lg bg-surface-card border border-line text-fg-muted text-xs hover:text-fg disabled:opacity-40">
              Suivant →
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
