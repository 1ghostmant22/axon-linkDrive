import { useEffect, useState } from 'react';
import { Search, Users as UsersIcon, Car, User, ToggleLeft, ToggleRight } from 'lucide-react';
import api from '../services/api';
import ErrorState from '../components/ErrorState';

const toggleUser = async (id, fetchData) => {
  await api.patch(`/admin/drivers/${id}/toggle`);
  fetchData();
};

const ROLE_BADGE = {
  PASSENGER: { label: 'Passager',   bg: 'bg-info/10',    text: 'text-info',    border: 'border-info/20' },
  DRIVER:    { label: 'Chauffeur',  bg: 'bg-accent/10',  text: 'text-accent',  border: 'border-accent/20' },
  ADMIN:     { label: 'Admin',      bg: 'bg-warning/10', text: 'text-warning', border: 'border-warning/20' },
};

export default function UsersPage() {
  const [users, setUsers]         = useState([]);
  const [total, setTotal]         = useState(0);
  const [search, setSearch]       = useState('');
  const [roleFilter, setRoleFilter] = useState('all');
  const [page, setPage]           = useState(1);
  const [loading, setLoading]     = useState(true);
  const [error, setError]         = useState(null);
  const [stats, setStats]         = useState(null);

  const fetchData = async () => {
    setLoading(true);
    setError(null);
    try {
      const [usersRes, dashRes] = await Promise.all([
        api.get('/admin/drivers', { params: { search, filter: 'all', page, limit: 20 } }),
        !stats ? api.get('/admin/dashboard') : Promise.resolve(null),
      ]);

      if (dashRes) setStats(dashRes.data.users);

      // Since we don't have a dedicated admin/users endpoint, we use the dashboard stats
      // and show drivers from the drivers endpoint
      setUsers(usersRes.data.drivers);
      setTotal(usersRes.data.pagination.total);
    } catch (err) {
      setError(err.message || 'Erreur de chargement');
    } finally { setLoading(false); }
  };

  useEffect(() => { fetchData(); }, [search, page]);

  if (error) return <ErrorState message={error} onRetry={fetchData} />;

  return (
    <div className="p-6 max-w-[1400px] mx-auto animate-fade-in">
      <div className="mb-6">
        <p className="text-fg-muted text-[13px]">Gestion des utilisateurs de la plateforme</p>
      </div>

      {/* Stats */}
      {stats && (
        <div className="grid grid-cols-3 gap-4 mb-6">
          {[
            { icon: UsersIcon, label: 'Total utilisateurs', value: stats.total, color: '#3b82f6' },
            { icon: Car,       label: 'Chauffeurs',          value: stats.drivers, color: '#E8593C' },
            { icon: User,      label: 'Passagers',           value: stats.passengers, color: '#22c55e' },
          ].map(({ icon: Icon, label, value, color }) => (
            <div key={label} className="bg-surface-card border border-line rounded-2xl p-4 flex items-center gap-3 animate-slide-up">
              <div className="w-9 h-9 rounded-xl flex items-center justify-center shrink-0" style={{ background: `${color}15` }}>
                <Icon size={16} style={{ color }} />
              </div>
              <div>
                <p className="text-xl font-bold text-fg">{value}</p>
                <p className="text-[11px] text-fg-muted">{label}</p>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Search */}
      <div className="flex gap-3 mb-5">
        <div className="relative flex-1">
          <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-fg-muted" />
          <input
            className="w-full bg-surface-card border border-line rounded-xl py-2.5 pl-9 pr-4 text-fg text-[13px] placeholder:text-fg-muted/60 transition-all"
            placeholder="Rechercher par nom ou téléphone..."
            value={search}
            onChange={e => { setSearch(e.target.value); setPage(1); }}
          />
        </div>
      </div>

      {/* Table */}
      <div className="bg-surface-card border border-line rounded-2xl overflow-hidden">
        <table className="w-full text-[13px]">
          <thead>
            <tr className="border-b border-line">
              {['Utilisateur', 'Téléphone', 'Rôle', 'Note', 'Courses', 'Inscrit le', 'Statut'].map(h => (
                <th key={h} className="text-left px-4 py-3 text-fg-muted font-medium text-[12px] uppercase tracking-wider">{h}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {loading ? (
              <tr><td colSpan={7} className="text-center py-12"><div className="loader mx-auto" /></td></tr>
            ) : users.length === 0 ? (
              <tr><td colSpan={7} className="text-center py-12 text-fg-muted text-[13px]">Aucun utilisateur trouvé</td></tr>
            ) : users.map(u => {
              const role = ROLE_BADGE[u.role || 'DRIVER'];
              return (
                <tr key={u.id} className="border-b border-line/30 table-row-hover">
                  <td className="px-4 py-3">
                    <div className="flex items-center gap-3">
                      <div className="w-8 h-8 rounded-full bg-accent/10 flex items-center justify-center text-accent font-bold text-[12px] shrink-0">
                        {u.name?.[0]?.toUpperCase()}
                      </div>
                      <div>
                        <p className="text-fg font-medium">{u.name}</p>
                        {u.email && <p className="text-fg-muted text-[10px]">{u.email}</p>}
                      </div>
                    </div>
                  </td>
                  <td className="px-4 py-3 text-fg-muted">{u.phone}</td>
                  <td className="px-4 py-3">
                    <span className={`text-[11px] px-2.5 py-1 rounded-full font-medium border ${role.bg} ${role.text} ${role.border}`}>
                      {role.label}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-warning font-semibold">⭐ {u.rating?.toFixed(1)}</td>
                  <td className="px-4 py-3 text-fg">{u.totalTrips}</td>
                  <td className="px-4 py-3 text-fg-muted text-[12px]">
                    {new Date(u.createdAt).toLocaleDateString('fr-FR', { day: '2-digit', month: 'short', year: 'numeric' })}
                  </td>
                  <td className="px-4 py-3">
                    <button
                      onClick={() => toggleUser(u.id, fetchData)}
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
