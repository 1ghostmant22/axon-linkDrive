import { useEffect, useState } from 'react';
import { Search, ToggleLeft, ToggleRight, Car, CheckCircle, XCircle } from 'lucide-react';
import api from '../services/api';

const STATUS_BADGE = {
  ACTIVE:          { label: 'Abonné actif',     bg: 'bg-success/10', text: 'text-success', border: 'border-success/20' },
  EXPIRED:         { label: 'Expiré',           bg: 'bg-danger/10',  text: 'text-danger',  border: 'border-danger/20' },
  PENDING_PAYMENT: { label: 'Paiement en cours', bg: 'bg-warning/10', text: 'text-warning', border: 'border-warning/20' },
};

export default function Drivers() {
  const [drivers, setDrivers] = useState([]);
  const [total, setTotal]     = useState(0);
  const [search, setSearch]   = useState('');
  const [filter, setFilter]   = useState('all');
  const [loading, setLoading] = useState(true);

  const fetchDrivers = async () => {
    setLoading(true);
    try {
      const res = await api.get('/admin/drivers', { params: { search, filter } });
      setDrivers(res.data.drivers);
      setTotal(res.data.pagination.total);
    } finally { setLoading(false); }
  };

  useEffect(() => { fetchDrivers(); }, [search, filter]);

  const toggleDriver = async (id) => {
    await api.patch(`/admin/drivers/${id}/toggle`);
    fetchDrivers();
  };

  const approveDriver = async (id, approved) => {
    const reason = approved ? null : prompt('Raison du refus (optionnel):');
    await api.patch(`/admin/drivers/${id}/approve`, { approved, reason });
    fetchDrivers();
  };

  return (
    <div className="p-6 max-w-[1400px] mx-auto animate-fade-in">
      <div className="flex items-center justify-between mb-6">
        <div>
          <p className="text-fg-muted text-[13px]">{total} chauffeur{total !== 1 ? 's' : ''} enregistré{total !== 1 ? 's' : ''}</p>
        </div>
        <div className="flex items-center gap-2">
          <div className="w-9 h-9 rounded-xl bg-accent/10 flex items-center justify-center">
            <Car size={16} className="text-accent" />
          </div>
        </div>
      </div>

      {/* Filters */}
      <div className="flex gap-3 mb-5">
        <div className="relative flex-1">
          <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-fg-muted" />
          <input
            className="w-full bg-surface-card border border-line rounded-xl py-2.5 pl-9 pr-4 text-fg text-[13px] placeholder:text-fg-muted/60 transition-all"
            placeholder="Rechercher par nom ou téléphone..."
            value={search}
            onChange={e => setSearch(e.target.value)}
          />
        </div>
        <select
          className="bg-surface-card border border-line rounded-xl px-4 py-2.5 text-fg text-[13px] cursor-pointer transition-all"
          value={filter}
          onChange={e => setFilter(e.target.value)}
        >
          <option value="all">Tous</option>
          <option value="active">Abonné actif</option>
          <option value="expired">Abonnement expiré</option>
          <option value="no_sub">Sans abonnement</option>
        </select>
      </div>

      {/* Table */}
      <div className="bg-surface-card border border-line rounded-2xl overflow-hidden">
        <table className="w-full text-[13px]">
          <thead>
            <tr className="border-b border-line">
              {['Chauffeur', 'Téléphone', 'Véhicule', 'Note', 'Courses', 'Abonnement', 'Approbation', 'Action'].map(h => (
                <th key={h} className="text-left px-4 py-3 text-fg-muted font-medium text-[12px] uppercase tracking-wider">{h}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {loading ? (
              <tr><td colSpan={8} className="text-center py-12 text-fg-muted"><div className="loader mx-auto" /></td></tr>
            ) : drivers.length === 0 ? (
              <tr><td colSpan={8} className="text-center py-12 text-fg-muted text-[13px]">Aucun chauffeur trouvé</td></tr>
            ) : drivers.map(d => {
              const sub = d.currentSubscription;
              const badge = sub ? STATUS_BADGE[sub.status] : null;
              return (
                <tr key={d.id} className="border-b border-line/30 table-row-hover">
                  <td className="px-4 py-3">
                    <div className="flex items-center gap-3">
                      <div className="w-8 h-8 rounded-full bg-accent/10 flex items-center justify-center text-accent font-bold text-[12px] shrink-0">
                        {d.name?.[0]?.toUpperCase()}
                      </div>
                      <div>
                        <p className="text-fg font-medium">{d.name}</p>
                        <p className="text-fg-muted text-[11px]">{d.reviewCount} avis</p>
                      </div>
                    </div>
                  </td>
                  <td className="px-4 py-3 text-fg-muted">{d.phone}</td>
                  <td className="px-4 py-3 text-fg-muted">{d.vehicle ? `${d.vehicle.type} · ${d.vehicle.brand}` : '—'}</td>
                  <td className="px-4 py-3 text-warning font-semibold">⭐ {d.rating?.toFixed(1)}</td>
                  <td className="px-4 py-3 text-fg">{d.totalTrips}</td>
                  <td className="px-4 py-3">
                    {badge ? (
                      <span className={`text-[11px] px-2.5 py-1 rounded-full font-medium border ${badge.bg} ${badge.text} ${badge.border}`}>
                        {badge.label}
                      </span>
                    ) : (
                      <span className="text-[11px] text-fg-muted">Aucun</span>
                    )}
                  </td>
                  <td className="px-4 py-3">
                    {d.isApproved ? (
                      <span className="inline-flex items-center gap-1 text-[11px] text-success font-semibold">
                        <CheckCircle size={12} /> Approuvé
                      </span>
                    ) : (
                      <div className="flex gap-1.5">
                        <button onClick={() => approveDriver(d.id, true)}
                          className="text-[11px] bg-success/10 text-success border border-success/20 rounded-lg px-2.5 py-1 hover:bg-success/20 transition-colors">
                          ✓ Approuver
                        </button>
                        <button onClick={() => approveDriver(d.id, false)}
                          className="text-[11px] bg-danger/10 text-danger border border-danger/20 rounded-lg px-2.5 py-1 hover:bg-danger/20 transition-colors">
                          ✗
                        </button>
                      </div>
                    )}
                  </td>
                  <td className="px-4 py-3">
                    <button
                      onClick={() => toggleDriver(d.id)}
                      className={`p-1.5 rounded-lg transition-colors ${d.isActive ? 'text-success hover:bg-success/10' : 'text-danger hover:bg-danger/10'}`}
                    >
                      {d.isActive ? <ToggleRight size={20} /> : <ToggleLeft size={20} />}
                    </button>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}
