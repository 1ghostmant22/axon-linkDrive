import { useEffect, useState } from 'react';
import { Search, ToggleLeft, ToggleRight, Car, CheckCircle, Plus, Pencil, Trash2 } from 'lucide-react';
import api from '../services/api';
import ErrorState from '../components/ErrorState';
import Modal from '../components/Modal';

const STATUS_BADGE = {
  ACTIVE:          { label: 'Abonné actif',      bg: 'bg-success/10', text: 'text-success', border: 'border-success/20' },
  EXPIRED:         { label: 'Expiré',            bg: 'bg-danger/10',  text: 'text-danger',  border: 'border-danger/20' },
  PENDING_PAYMENT: { label: 'Paiement en cours', bg: 'bg-warning/10', text: 'text-warning', border: 'border-warning/20' },
};
const VEHICLE_TYPES = ['SEDAN', 'SUV', 'MINIVAN', 'MOTO', 'TRICYCLE'];
const VEHICLE_LABELS = { SEDAN: 'Berline', SUV: 'SUV', MINIVAN: 'Minivan', MOTO: 'Moto', TRICYCLE: 'Tricycle' };

const EMPTY_FORM = {
  name: '', phone: '', email: '', password: '',
  vehicleBrand: '', vehicleModel: '', vehicleType: 'SEDAN',
  vehiclePlate: '', vehicleColor: '', vehicleYear: '',
};

function DriverForm({ initial = EMPTY_FORM, onSubmit, loading, error, isEdit }) {
  const [form, setForm] = useState(initial);
  const set = (k) => (e) => setForm(p => ({ ...p, [k]: e.target.value }));

  const handleSubmit = (e) => {
    e.preventDefault();
    onSubmit({
      name: form.name, phone: form.phone,
      email: form.email || undefined,
      ...(form.password && { password: form.password }),
      vehicle: form.vehicleBrand ? {
        brand: form.vehicleBrand, model: form.vehicleModel,
        type: form.vehicleType, plateNumber: form.vehiclePlate,
        color: form.vehicleColor, year: form.vehicleYear || undefined,
      } : undefined,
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
    <form onSubmit={handleSubmit} className="space-y-5">
      {error && (
        <div className="bg-danger/8 border border-danger/20 rounded-xl px-4 py-2.5 text-danger text-sm">{error}</div>
      )}

      <div>
        <p className="text-fg-muted text-xs font-bold uppercase tracking-widest mb-3">Informations personnelles</p>
        <div className="space-y-3">
          {field('Nom complet *', 'name', { placeholder: 'Moussa Mahamane', required: true })}
          {field('Téléphone *', 'phone', { placeholder: '+227 90 00 00 00', required: true, type: 'tel' })}
          {field('Email', 'email', { placeholder: 'chauffeur@email.com', type: 'email' })}
          {field(isEdit ? 'Nouveau mot de passe (laisser vide pour ne pas changer)' : 'Mot de passe', 'password', { placeholder: '••••••••', type: 'password' })}
        </div>
      </div>

      <div>
        <p className="text-fg-muted text-xs font-bold uppercase tracking-widest mb-3">Véhicule (optionnel)</p>
        <div className="space-y-3">
          <div className="grid grid-cols-2 gap-3">
            {field('Marque', 'vehicleBrand', { placeholder: 'Toyota' })}
            {field('Modèle', 'vehicleModel', { placeholder: 'Corolla' })}
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-fg-muted text-xs font-semibold uppercase tracking-widest mb-1.5">Type</label>
              <select
                value={form.vehicleType}
                onChange={set('vehicleType')}
                className="w-full bg-surface border border-line rounded-xl px-3.5 py-2.5 text-fg text-sm focus:border-accent focus:outline-none transition-colors"
              >
                {VEHICLE_TYPES.map(t => <option key={t} value={t}>{VEHICLE_LABELS[t]}</option>)}
              </select>
            </div>
            {field('Année', 'vehicleYear', { placeholder: '2022', type: 'number' })}
          </div>
          <div className="grid grid-cols-2 gap-3">
            {field('Plaque', 'vehiclePlate', { placeholder: 'NE-1234-A' })}
            {field('Couleur', 'vehicleColor', { placeholder: 'Blanc' })}
          </div>
        </div>
      </div>

      <button
        type="submit"
        disabled={loading}
        className="w-full bg-accent hover:bg-accent-dark text-white font-semibold py-3 rounded-xl transition-colors disabled:opacity-50"
      >
        {loading ? 'Enregistrement…' : isEdit ? 'Enregistrer les modifications' : 'Créer le chauffeur'}
      </button>
    </form>
  );
}

export default function Drivers() {
  const [drivers, setDrivers] = useState([]);
  const [total, setTotal]     = useState(0);
  const [search, setSearch]   = useState('');
  const [filter, setFilter]   = useState('all');
  const [page, setPage]       = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError]     = useState(null);

  const [modal, setModal]     = useState(null); // null | 'create' | 'edit' | 'delete'
  const [selected, setSelected] = useState(null);
  const [formLoading, setFormLoading] = useState(false);
  const [formError, setFormError]     = useState('');

  const fetchDrivers = async () => {
    setLoading(true); setError(null);
    try {
      const res = await api.get('/admin/drivers', { params: { search, filter, page, limit: 20 } });
      setDrivers(res.data.drivers);
      setTotal(res.data.pagination.total);
    } catch (e) { setError(e?.message || 'Impossible de charger les chauffeurs'); }
    finally { setLoading(false); }
  };

  useEffect(() => { fetchDrivers(); }, [search, filter, page]);

  const totalPages = Math.ceil(total / 20);

  const toggleDriver = async (id) => {
    try { await api.patch(`/admin/drivers/${id}/toggle`); fetchDrivers(); }
    catch (e) { alert(e?.message || 'Erreur'); }
  };

  const approveDriver = async (id, approved) => {
    const reason = approved ? null : prompt('Raison du refus (optionnel):');
    try { await api.patch(`/admin/drivers/${id}/approve`, { approved, reason }); fetchDrivers(); }
    catch (e) { alert(e?.message || 'Erreur'); }
  };

  const openEdit = (d) => {
    setSelected(d);
    setFormError('');
    setModal('edit');
  };

  const openDelete = (d) => { setSelected(d); setModal('delete'); };
  const closeModal = () => { setModal(null); setSelected(null); setFormError(''); };

  const handleCreate = async (data) => {
    setFormLoading(true); setFormError('');
    try {
      await api.post('/admin/drivers', data);
      closeModal(); fetchDrivers();
    } catch (e) { setFormError(e?.message || 'Erreur lors de la création'); }
    finally { setFormLoading(false); }
  };

  const handleUpdate = async (data) => {
    setFormLoading(true); setFormError('');
    try {
      await api.patch(`/admin/drivers/${selected.id}`, data);
      closeModal(); fetchDrivers();
    } catch (e) { setFormError(e?.message || 'Erreur lors de la mise à jour'); }
    finally { setFormLoading(false); }
  };

  const handleDelete = async () => {
    setFormLoading(true);
    try {
      await api.delete(`/admin/drivers/${selected.id}`);
      closeModal(); fetchDrivers();
    } catch (e) { alert(e?.message || 'Erreur lors de la suppression'); }
    finally { setFormLoading(false); }
  };

  const editInitial = selected ? {
    name: selected.name || '', phone: selected.phone || '',
    email: selected.email || '', password: '',
    vehicleBrand: selected.vehicle?.brand || '',
    vehicleModel: selected.vehicle?.model || '',
    vehicleType:  selected.vehicle?.type  || 'SEDAN',
    vehiclePlate: selected.vehicle?.plateNumber || '',
    vehicleColor: selected.vehicle?.color || '',
    vehicleYear:  selected.vehicle?.year ? String(selected.vehicle.year) : '',
  } : EMPTY_FORM;

  if (error) return <ErrorState message={error} onRetry={fetchDrivers} />;

  return (
    <div className="p-6 max-w-[1400px] mx-auto animate-fade-in">
      {/* Header */}
      <div className="flex items-center justify-between mb-6">
        <p className="text-fg-muted text-sm">{total} chauffeur{total !== 1 ? 's' : ''} enregistré{total !== 1 ? 's' : ''}</p>
        <button
          onClick={() => { setFormError(''); setModal('create'); }}
          className="flex items-center gap-2 bg-accent hover:bg-accent-dark text-white text-sm font-semibold px-4 py-2.5 rounded-xl transition-colors"
        >
          <Plus size={15} /> Nouveau chauffeur
        </button>
      </div>

      {/* Filtres */}
      <div className="flex gap-3 mb-5">
        <div className="relative flex-1">
          <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-fg-muted" />
          <input
            className="w-full bg-surface-card border border-line rounded-xl py-2.5 pl-9 pr-4 text-fg text-sm placeholder:text-fg-muted/60"
            placeholder="Rechercher par nom ou téléphone..."
            value={search}
            onChange={e => { setSearch(e.target.value); setPage(1); }}
          />
        </div>
        <select
          className="bg-surface-card border border-line rounded-xl px-4 py-2.5 text-fg text-sm"
          value={filter}
          onChange={e => { setFilter(e.target.value); setPage(1); }}
        >
          <option value="all">Tous</option>
          <option value="active">Abonné actif</option>
          <option value="expired">Abonnement expiré</option>
          <option value="no_sub">Sans abonnement</option>
        </select>
      </div>

      {/* Table */}
      <div className="bg-surface-card border border-line rounded-2xl overflow-x-auto">
        {totalPages > 1 && (
          <div className="flex items-center justify-between px-4 py-3 border-b border-line">
            <p className="text-fg-muted text-xs">{total} chauffeur{total !== 1 ? 's' : ''}</p>
            <div className="flex items-center gap-2">
              <button onClick={() => setPage(p => Math.max(1, p - 1))} disabled={page === 1}
                className="px-3 py-1 rounded-lg text-xs border border-line text-fg-muted disabled:opacity-40 hover:text-fg">←</button>
              <span className="text-xs text-fg-muted">{page} / {totalPages}</span>
              <button onClick={() => setPage(p => Math.min(totalPages, p + 1))} disabled={page === totalPages}
                className="px-3 py-1 rounded-lg text-xs border border-line text-fg-muted disabled:opacity-40 hover:text-fg">→</button>
            </div>
          </div>
        )}
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b border-line">
              {['Chauffeur', 'Téléphone', 'Véhicule', 'Note', 'Courses', 'Abonnement', 'Approbation', 'Actions'].map(h => (
                <th key={h} className="text-left px-4 py-3 text-fg-muted font-medium text-xs uppercase tracking-wider">{h}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {loading ? (
              <tr><td colSpan={8} className="text-center py-12"><div className="loader mx-auto" /></td></tr>
            ) : drivers.length === 0 ? (
              <tr><td colSpan={8} className="text-center py-12 text-fg-muted text-sm">Aucun chauffeur trouvé</td></tr>
            ) : drivers.map(d => {
              const sub   = d.currentSubscription;
              const badge = sub ? STATUS_BADGE[sub.status] : null;
              return (
                <tr key={d.id} className="border-b border-line/30 table-row-hover">
                  <td className="px-4 py-3">
                    <div className="flex items-center gap-3">
                      <div className="w-8 h-8 rounded-full bg-accent/10 flex items-center justify-center text-accent font-bold text-xs shrink-0">
                        {d.name?.[0]?.toUpperCase()}
                      </div>
                      <div>
                        <p className="text-fg font-medium">{d.name}</p>
                        <p className="text-fg-muted text-xs">{d.reviewCount} avis</p>
                      </div>
                    </div>
                  </td>
                  <td className="px-4 py-3 text-fg-muted">{d.phone}</td>
                  <td className="px-4 py-3 text-fg-muted text-xs">{d.vehicle ? `${VEHICLE_LABELS[d.vehicle.type] || d.vehicle.type} · ${d.vehicle.brand}` : '—'}</td>
                  <td className="px-4 py-3 text-warning font-semibold">⭐ {d.rating?.toFixed(1)}</td>
                  <td className="px-4 py-3 text-fg">{d.totalTrips}</td>
                  <td className="px-4 py-3">
                    {badge ? (
                      <span className={`text-xs px-2.5 py-1 rounded-full font-medium border ${badge.bg} ${badge.text} ${badge.border}`}>{badge.label}</span>
                    ) : <span className="text-xs text-fg-muted">Aucun</span>}
                  </td>
                  <td className="px-4 py-3">
                    {d.isApproved ? (
                      <span className="inline-flex items-center gap-1 text-xs text-success font-semibold">
                        <CheckCircle size={12} /> Approuvé
                      </span>
                    ) : (
                      <div className="flex gap-1.5">
                        <button onClick={() => approveDriver(d.id, true)} className="text-xs bg-success/10 text-success border border-success/20 rounded-lg px-2.5 py-1 hover:bg-success/20 transition-colors">✓ Approuver</button>
                        <button onClick={() => approveDriver(d.id, false)} className="text-xs bg-danger/10 text-danger border border-danger/20 rounded-lg px-2.5 py-1 hover:bg-danger/20 transition-colors">✗</button>
                      </div>
                    )}
                  </td>
                  <td className="px-4 py-3">
                    <div className="flex items-center gap-1.5">
                      <button onClick={() => toggleDriver(d.id)} className={`p-1.5 rounded-lg transition-colors ${d.isActive ? 'text-success hover:bg-success/10' : 'text-danger hover:bg-danger/10'}`} title={d.isActive ? 'Désactiver' : 'Réactiver'}>
                        {d.isActive ? <ToggleRight size={18} /> : <ToggleLeft size={18} />}
                      </button>
                      <button onClick={() => openEdit(d)} className="p-1.5 rounded-lg text-fg-muted hover:text-accent hover:bg-accent/10 transition-colors" title="Modifier">
                        <Pencil size={14} />
                      </button>
                      <button onClick={() => openDelete(d)} className="p-1.5 rounded-lg text-fg-muted hover:text-danger hover:bg-danger/10 transition-colors" title="Supprimer">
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
        <Modal title="Nouveau chauffeur" onClose={closeModal} width="max-w-2xl">
          <DriverForm onSubmit={handleCreate} loading={formLoading} error={formError} isEdit={false} />
        </Modal>
      )}

      {/* Modal modifier */}
      {modal === 'edit' && selected && (
        <Modal title={`Modifier — ${selected.name}`} onClose={closeModal} width="max-w-2xl">
          <DriverForm initial={editInitial} onSubmit={handleUpdate} loading={formLoading} error={formError} isEdit />
        </Modal>
      )}

      {/* Modal supprimer */}
      {modal === 'delete' && selected && (
        <Modal title="Supprimer le chauffeur" onClose={closeModal} width="max-w-sm">
          <div className="space-y-4">
            <p className="text-fg text-sm">
              Vous êtes sur le point de supprimer définitivement le chauffeur{' '}
              <strong>{selected.name}</strong> ({selected.phone}).
            </p>
            <div className="bg-danger/8 border border-danger/20 rounded-xl px-4 py-3 text-danger text-xs">
              Cette action est irréversible. Toutes les données associées (courses, avis, abonnements) seront supprimées.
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
