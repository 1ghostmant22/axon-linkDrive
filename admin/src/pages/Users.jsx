import { useEffect, useState, useCallback } from 'react';
import { Search, Users as UsersIcon, Car, User, ToggleLeft, ToggleRight, Plus, Pencil, Trash2 } from 'lucide-react';
import api from '../services/api';
import ErrorState from '../components/ErrorState';
import Modal from '../components/Modal';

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
const EMPTY_FORM = { name: '', phone: '', email: '', role: 'PASSENGER', password: '' };

function UserForm({ initial = EMPTY_FORM, onSubmit, loading, error, isEdit }) {
  const [form, setForm] = useState(initial);
  const set = (k) => (e) => setForm(p => ({ ...p, [k]: e.target.value }));

  const handleSubmit = (e) => {
    e.preventDefault();
    onSubmit({
      name: form.name, phone: form.phone, role: form.role,
      email: form.email || undefined,
      ...(form.password && { password: form.password }),
    });
  };

  const field = (label, key, opts = {}) => (
    <div>
      <label className="block text-fg-muted text-xs font-semibold uppercase tracking-widest mb-1.5">{label}</label>
      <input
        {...opts}
        value={form[key]}
        onChange={set(key)}
        className="w-full bg-surface border border-line rounded-xl px-3.5 py-2.5 text-fg text-sm placeholder:text-fg-muted/40 focus:border-accent focus:outline-none transition-colors"
      />
    </div>
  );

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      {error && (
        <div className="bg-danger/8 border border-danger/20 rounded-xl px-4 py-2.5 text-danger text-sm">{error}</div>
      )}
      {field('Nom complet *', 'name', { placeholder: 'Aïchatou Mahamane', required: true })}
      {field('Téléphone *', 'phone', { placeholder: '+227 90 00 00 00', required: true, type: 'tel' })}
      {field('Email', 'email', { placeholder: 'utilisateur@email.com', type: 'email' })}
      <div>
        <label className="block text-fg-muted text-xs font-semibold uppercase tracking-widest mb-1.5">Rôle</label>
        <select
          value={form.role}
          onChange={set('role')}
          className="w-full bg-surface border border-line rounded-xl px-3.5 py-2.5 text-fg text-sm focus:border-accent focus:outline-none transition-colors"
        >
          <option value="PASSENGER">Passager</option>
          <option value="DRIVER">Chauffeur</option>
          <option value="ADMIN">Admin</option>
        </select>
      </div>
      {field(isEdit ? 'Nouveau mot de passe (laisser vide pour ne pas changer)' : 'Mot de passe', 'password', { placeholder: '••••••••', type: 'password' })}
      <button
        type="submit"
        disabled={loading}
        className="w-full bg-accent hover:bg-accent-dark text-white font-semibold py-3 rounded-xl transition-colors disabled:opacity-50 mt-2"
      >
        {loading ? 'Enregistrement…' : isEdit ? 'Enregistrer les modifications' : 'Créer l\'utilisateur'}
      </button>
    </form>
  );
}

export default function UsersPage() {
  const [users, setUsers]           = useState([]);
  const [total, setTotal]           = useState(0);
  const [search, setSearch]         = useState('');
  const [roleFilter, setRoleFilter] = useState('all');
  const [page, setPage]             = useState(1);
  const [loading, setLoading]       = useState(true);
  const [error, setError]           = useState(null);
  const [stats, setStats]           = useState(null);

  const [modal, setModal]           = useState(null); // null | 'create' | 'edit' | 'delete'
  const [selected, setSelected]     = useState(null);
  const [formLoading, setFormLoading] = useState(false);
  const [formError, setFormError]     = useState('');

  const fetchData = useCallback(async () => {
    setLoading(true); setError(null);
    try {
      const params = { page, limit: 20 };
      if (search)             params.search = search;
      if (roleFilter !== 'all') params.role  = roleFilter;

      const [usersRes, dashRes] = await Promise.all([
        api.get('/admin/users', { params }),
        !stats ? api.get('/admin/dashboard') : Promise.resolve(null),
      ]);
      if (dashRes) setStats(dashRes.data.users);
      setUsers(usersRes.data.users);
      setTotal(usersRes.data.total);
    } catch (err) { setError(err.message || 'Erreur de chargement'); }
    finally { setLoading(false); }
  }, [search, roleFilter, page]);

  useEffect(() => { fetchData(); }, [fetchData]);

  const handleToggle = async (id) => {
    await api.patch(`/admin/users/${id}/toggle`);
    fetchData();
  };

  const openEdit   = (u) => { setSelected(u); setFormError(''); setModal('edit'); };
  const openDelete = (u) => { setSelected(u); setModal('delete'); };
  const closeModal = () => { setModal(null); setSelected(null); setFormError(''); };

  const handleCreate = async (data) => {
    setFormLoading(true); setFormError('');
    try { await api.post('/admin/users', data); closeModal(); fetchData(); }
    catch (e) { setFormError(e?.message || 'Erreur lors de la création'); }
    finally { setFormLoading(false); }
  };

  const handleUpdate = async (data) => {
    setFormLoading(true); setFormError('');
    try { await api.patch(`/admin/users/${selected.id}`, data); closeModal(); fetchData(); }
    catch (e) { setFormError(e?.message || 'Erreur lors de la mise à jour'); }
    finally { setFormLoading(false); }
  };

  const handleDelete = async () => {
    setFormLoading(true);
    try { await api.delete(`/admin/users/${selected.id}`); closeModal(); fetchData(); }
    catch (e) { alert(e?.message || 'Erreur lors de la suppression'); }
    finally { setFormLoading(false); }
  };

  const totalPages = Math.ceil(total / 20);
  if (error) return <ErrorState message={error} onRetry={fetchData} />;

  const editInitial = selected
    ? { name: selected.name || '', phone: selected.phone || '', email: selected.email || '', role: selected.role || 'PASSENGER', password: '' }
    : EMPTY_FORM;

  return (
    <div className="p-6 max-w-[1400px] mx-auto animate-fade-in">
      {/* Header */}
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-xl font-bold text-fg">Utilisateurs</h1>
          <p className="text-fg-muted text-sm">Gestion de tous les utilisateurs de la plateforme</p>
        </div>
        <button
          onClick={() => { setFormError(''); setModal('create'); }}
          className="flex items-center gap-2 bg-accent hover:bg-accent-dark text-white text-sm font-semibold px-4 py-2.5 rounded-xl transition-colors"
        >
          <Plus size={15} /> Nouvel utilisateur
        </button>
      </div>

      {/* Stats */}
      {stats && (
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 mb-6">
          {[
            { icon: UsersIcon, label: 'Total utilisateurs', value: stats.total,      color: '#3b82f6' },
            { icon: Car,       label: 'Chauffeurs',         value: stats.drivers,    color: '#E8593C' },
            { icon: User,      label: 'Passagers',          value: stats.passengers, color: '#22c55e' },
          ].map(({ icon: Icon, label, value, color }) => (
            <div key={label} className="bg-surface-card border border-line rounded-2xl p-4 flex items-center gap-3 animate-slide-up">
              <div className="w-9 h-9 rounded-xl flex items-center justify-center shrink-0" style={{ background: `${color}18` }}>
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
      <div className="bg-surface-card border border-line rounded-2xl overflow-x-auto">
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
              {['Utilisateur', 'Téléphone', 'Rôle', 'Courses', 'Wallet', 'Inscrit le', 'Statut', 'Actions'].map(h => (
                <th key={h} className="text-left px-4 py-3 text-fg-muted font-medium text-xs uppercase tracking-wider">{h}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {loading ? (
              <tr><td colSpan={8} className="text-center py-12"><div className="loader mx-auto" /></td></tr>
            ) : users.length === 0 ? (
              <tr><td colSpan={8} className="text-center py-12 text-fg-muted text-sm">Aucun utilisateur trouvé</td></tr>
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
                  <td className="px-4 py-3 text-fg">{u.totalTrips}</td>
                  <td className="px-4 py-3 text-fg-muted text-xs">
                    {u.wallet ? `${u.wallet.balance?.toLocaleString()} F` : '—'}
                  </td>
                  <td className="px-4 py-3 text-fg-muted text-xs">
                    {new Date(u.createdAt).toLocaleDateString('fr-FR', { day: '2-digit', month: 'short', year: 'numeric' })}
                  </td>
                  <td className="px-4 py-3">
                    <span className={`text-xs px-2 py-0.5 rounded-full font-medium ${u.isActive ? 'text-success' : 'text-danger'}`}>
                      {u.isActive ? '● Actif' : '● Inactif'}
                    </span>
                  </td>
                  <td className="px-4 py-3">
                    <div className="flex items-center gap-1">
                      <button onClick={() => handleToggle(u.id)} className={`p-1.5 rounded-lg transition-colors ${u.isActive ? 'text-success hover:bg-success/10' : 'text-danger hover:bg-danger/10'}`} title={u.isActive ? 'Désactiver' : 'Réactiver'}>
                        {u.isActive ? <ToggleRight size={18} /> : <ToggleLeft size={18} />}
                      </button>
                      <button onClick={() => openEdit(u)} className="p-1.5 rounded-lg text-fg-muted hover:text-accent hover:bg-accent/10 transition-colors" title="Modifier">
                        <Pencil size={14} />
                      </button>
                      <button onClick={() => openDelete(u)} className="p-1.5 rounded-lg text-fg-muted hover:text-danger hover:bg-danger/10 transition-colors" title="Supprimer">
                        <Trash2 size={14} />
                      </button>
                    </div>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {/* Modal créer */}
      {modal === 'create' && (
        <Modal title="Nouvel utilisateur" onClose={closeModal}>
          <UserForm onSubmit={handleCreate} loading={formLoading} error={formError} isEdit={false} />
        </Modal>
      )}

      {/* Modal modifier */}
      {modal === 'edit' && selected && (
        <Modal title={`Modifier — ${selected.name}`} onClose={closeModal}>
          <UserForm initial={editInitial} onSubmit={handleUpdate} loading={formLoading} error={formError} isEdit />
        </Modal>
      )}

      {/* Modal supprimer */}
      {modal === 'delete' && selected && (
        <Modal title="Supprimer l'utilisateur" onClose={closeModal} width="max-w-sm">
          <div className="space-y-4">
            <p className="text-fg text-sm">
              Vous êtes sur le point de supprimer définitivement{' '}
              <strong>{selected.name}</strong> ({selected.phone}).
            </p>
            <div className="bg-danger/8 border border-danger/20 rounded-xl px-4 py-3 text-danger text-xs">
              Cette action est irréversible. Tout l'historique (courses, avis, wallet) sera supprimé.
            </div>
            <div className="flex gap-3">
              <button onClick={closeModal} className="flex-1 py-2.5 rounded-xl border border-line text-fg-muted hover:text-fg text-sm transition-colors">Annuler</button>
              <button
                onClick={handleDelete}
                disabled={formLoading}
                className="flex-1 py-2.5 rounded-xl bg-danger hover:bg-danger/90 text-white text-sm font-semibold transition-colors disabled:opacity-50"
              >
                {formLoading ? 'Suppression…' : 'Supprimer'}
              </button>
            </div>
          </div>
        </Modal>
      )}
    </div>
  );
}
