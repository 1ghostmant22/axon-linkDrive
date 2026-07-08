import { useEffect, useState, useCallback } from 'react';
import { Search, Users as UsersIcon, Car, User, ToggleLeft, ToggleRight } from 'lucide-react';
import api from '../services/api';
import ErrorState from '../components/ErrorState';

const ROLE_BADGE = {
  PASSENGER: { label: 'Passager',  bg: 'bg-info/10',    text: 'text-info',    border: 'border-info/20' },
  DRIVER:    { label: 'Chauffeur', bg: 'bg-accent/10',  text: 'text-accent',  border: 'border-accent/20' },
  ADMIN:     { label: 'Admin',     bg: 'bg-warning/10', text: 'text-warning', border: 'border-warning/20' },
};

const ROLES = [
  { value: 'all',       label: 'Tous' },
  { value: 'PASSENGER', label: 'Passagers' },
  { value: 'DRIVER',    label: 'Chauffeurs' },
  { value: 'ADMIN',     label: 'Admins' },
];

export default function UsersPage() {
  const [users, setUsers]         = useState([]);
  const [total, setTotal]         = useState(0);
  const [search, setSearch]       = useState('');
  const [roleFilter, setRoleFilter] = useState('all');
  const [page, setPage]           = useState(1);
  const [loading, setLoading]     = useState(true);
  const [error, setError]         = useState(null);
  const [stats, setStats]         = useState(null);

  const fetchData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const params = { page, limit: 20 };
      if (search)                  params.search = search;
      if (roleFilter !== 'all')    params.role   = roleFilter;

      const [usersRes, dashRes] = await Promise.all([
        api.get('/admin/users', { params }),
        !stats ? api.get('/admin/dashboard') : Promise.resolve(null),
      ]);

      if (dashRes) setStats(dashRes.data.users);
      setUsers(usersRes.data.users);
      setTotal(usersRes.data.total);
    } catch (err) {
      setError(err.message || 'Erreur de chargement');
    } finally { setLoading(false); }
  }, [search, roleFilter, page]);

  useEffect(() => { fetchData(); }, [fetchData]);

  const handleToggle = async (id) => {
    await api.patch(`/admin/users/${id}/toggle`);
    fetchData();
  };

  const totalPages = Math.ceil(total / 20);

  if (error) return <ErrorState message={error} onRetry={fetchData} />;

  return (
    <div className="p-6 max-w-[1400px] mx-auto animate-fade-in">
      <div className="mb-6">
        <h1 className="text-xl font-bold text-fg">Utilisateurs</h1>
        <p className="text-fg-muted text-sm">Gestion de tous les utilisateurs de la plateforme</p>
      </div>

      {/* Stats */}
      {stats && (
        <div className="grid grid-cols-3 gap-4 mb-6">
          {[
            { icon: UsersIcon, label: 'Total utilisateurs', value: stats.total,      color: '#3b82f6' },
            { icon: Car,       label: 'Chauffeurs',         value: stats.drivers,    color: '#E8593C' },
            { icon: User,      label: 'Passagers',          value: stats.passengers, color: '#22c55e' },
          ].map(({ icon: Icon, label, value, color }) => (
            <div key={label} className="bg-surface-card border border-line rounded-2xl p-4 flex items-center gap-3 animate-slide-up">
              <div className="w-9 h-9 rounded-xl flex items-center justify-center shrink-0" style={{ background: `${color}15` }}>
                <Icon size={16} style={{ color }} />
              </div>
              <div>
                <p className="text-xl font-bold text-fg">{value}</p>
                <p className="text-xs text-fg-muted">{label}</p>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Filtres */}
      <div className="flex gap-3 mb-5">
        <div className="relative flex-1">
          <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-fg-muted" />
          <input
            className="w-full bg-surface-card border border-line rounded-xl py-2.5 pl-9 pr-4 text-fg text-sm placeholder:text-fg-muted/60"
            placeholder="Rechercher par nom, téléphone ou email..."
            value={search}
            onChange={e => { setSearch(e.target.value); setPage(1); }}
          />
        </div>
        <div className="flex gap-1 bg-surface-card border border-line rounded-xl p-1">
          {ROLES.map(r => (
            <button
              key={r.value}
              onClick={() => { setRoleFilter(r.value); setPage(1); }}
              className={`px-3 py-1.5 rounded-lg text-sm font-medium transition-colors ${
                roleFilter === r.value ? 'bg-accent text-white' : 'text-fg-muted hover:text-fg'
              }`}
            >
              {r.label}
            </button>
          ))}
        </div>
      </div>

      {/* Table */}
      <div className="bg-surface-card border border-line rounded-2xl overflow-hidden">
        <div className="flex items-center justify-between px-4 py-3 border-b border-line">
          <p className="text-fg-muted text-xs">{total} utilisateur{total > 1 ? 's' : ''}</p>
          {totalPages > 1 && (
            <div className="flex items-center gap-2">
              <button onClick={() => setPage(p => Math.max(1, p-1))} disabled={page === 1}
                className="px-3 py-1 rounded-lg text-xs border border-line text-fg-muted disabled:opacity-40 hover:text-fg">←</button>
              <span className="text-xs text-fg-muted">{page} / {totalPages}</span>
              <button onClick={() => setPage(p => Math.min(totalPages, p+1))} disabled={page === totalPages}
                className="px-3 py-1 rounded-lg text-xs border border-line text-fg-muted disabled:opacity-40 hover:text-fg">→</button>
            </div>
          )}
        </div>
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b border-line">
              {['Utilisateur', 'Téléphone', 'Rôle', 'Véhicule', 'Note', 'Courses', 'Wallet', 'Inscrit le', 'Statut'].map(h => (
                <th key={h} className="text-left px-4 py-3 text-fg-muted font-medium text-xs uppercase tracking-wider">{h}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {loading ? (
              <tr><td colSpan={9} className="text-center py-12"><div className="loader mx-auto" /></td></tr>
            ) : users.length === 0 ? (
              <tr><td colSpan={9} className="text-center py-12 text-fg-muted text-sm">Aucun utilisateur trouvé</td></tr>
            ) : users.map(u => {
              const role = ROLE_BADGE[u.role] || ROLE_BADGE.PASSENGER;
              return (
                <tr key={u.id} className="border-b border-line/30 table-row-hover">
                  <td className="px-4 py-3">
                    <div className="flex items-center gap-3">
                      <div className="w-8 h-8 rounded-full bg-accent/10 flex items-center justify-center text-accent font-bold text-xs shrink-0">
                        {u.name?.[0]?.toUpperCase()}
                      </div>
                      <div>
                        <p className="text-fg font-medium">{u.name}</p>
                        {u.email && <p className="text-fg-muted text-xs">{u.email}</p>}
                      </div>
                    </div>
                  </td>
                  <td className="px-4 py-3 text-fg-muted font-mono text-xs">{u.phone}</td>
                  <td className="px-4 py-3">
                    <span className={`text-xs px-2.5 py-1 rounded-full font-medium border ${role.bg} ${role.text} ${role.border}`}>
                      {role.label}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-fg-muted text-xs">
                    {u.vehicle ? `${u.vehicle.brand} ${u.vehicle.model}` : '—'}
                  </td>
                  <td className="px-4 py-3 text-warning font-semibold">
                    {u.totalTrips > 0 ? `⭐ ${u.rating?.toFixed(1)}` : '—'}
                  </td>
                  <td className="px-4 py-3 text-fg">{u.totalTrips}</td>
                  <td className="px-4 py-3 text-fg-muted text-xs">
                    {u.wallet ? `${u.wallet.balance?.toLocaleString()} F` : '—'}
                  </td>
                  <td className="px-4 py-3 text-fg-muted text-xs">
                    {new Date(u.createdAt).toLocaleDateString('fr-FR', { day: '2-digit', month: 'short', year: 'numeric' })}
                  </td>
                  <td className="px-4 py-3">
                    <button
                      onClick={() => handleToggle(u.id)}
                      className={`p-1.5 rounded-lg transition-colors ${u.isActive ? 'text-success hover:bg-success/10' : 'text-danger hover:bg-danger/10'}`}
                      title={u.isActive ? 'Désactiver' : 'Réactiver'}
                    >
                      {u.isActive ? <ToggleRight size={20} /> : <ToggleLeft size={20} />}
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
