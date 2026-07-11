import { useEffect, useState } from 'react';
import { Tag, Plus, ToggleLeft, ToggleRight, Percent, DollarSign } from 'lucide-react';
import api from '../services/api';
import ErrorState from '../components/ErrorState';

export default function Promos() {
  const [promos, setPromos] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError]   = useState(null);
  const [showForm, setShowForm] = useState(false);
  const [form, setForm] = useState({ code: '', discountType: 'PERCENTAGE', discountValue: '', maxUses: '100', minBudget: '', expiresAt: '' });

  const fetchPromos = async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await api.get('/promo/admin');
      if (res.success) setPromos(res.data);
    } catch (e) {
      setError(e?.message || 'Impossible de charger les codes promo');
    } finally { setLoading(false); }
  };

  useEffect(() => { fetchPromos(); }, []);

  const handleCreate = async (e) => {
    e.preventDefault();
    try {
      await api.post('/promo/admin', {
        ...form,
        discountValue: parseInt(form.discountValue),
        maxUses: parseInt(form.maxUses) || 100,
        minBudget: parseInt(form.minBudget) || 0,
        expiresAt: form.expiresAt || null,
      });
      setShowForm(false);
      setForm({ code: '', discountType: 'PERCENTAGE', discountValue: '', maxUses: '100', minBudget: '', expiresAt: '' });
      fetchPromos();
    } catch (err) { alert(err.message || 'Erreur'); }
  };

  const togglePromo = async (id) => {
    try {
      await api.patch(`/promo/admin/${id}/toggle`);
      fetchPromos();
    } catch (e) { alert(e?.message || 'Erreur lors de la modification'); }
  };

  if (error) return <ErrorState message={error} onRetry={fetchPromos} />;

  return (
    <div className="p-6 max-w-[1400px] mx-auto animate-fade-in">
      <div className="flex items-center justify-between mb-6">
        <p className="text-fg-muted text-sm">Gérer les codes promotionnels</p>
        <button onClick={() => setShowForm(!showForm)}
          className="flex items-center gap-2 px-4 py-2 rounded-xl bg-accent text-white text-sm font-medium hover:bg-accent-dark transition-colors">
          <Plus size={14} /> Nouveau code
        </button>
      </div>

      {/* Formulaire création */}
      {showForm && (
        <form onSubmit={handleCreate} className="bg-surface-card border border-line rounded-2xl p-5 mb-6 animate-slide-up">
          <p className="text-fg font-semibold text-base mb-4">Créer un code promo</p>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 mb-4">
            <div>
              <label className="block text-fg-muted text-xs mb-1">Code</label>
              <input className="w-full bg-surface border border-line rounded-xl py-2.5 px-4 text-fg text-sm uppercase"
                placeholder="EX: NIAMEY20" value={form.code} onChange={e => setForm(f => ({ ...f, code: e.target.value }))} required />
            </div>
            <div>
              <label className="block text-fg-muted text-xs mb-1">Type</label>
              <select className="w-full bg-surface border border-line rounded-xl py-2.5 px-4 text-fg text-sm"
                value={form.discountType} onChange={e => setForm(f => ({ ...f, discountType: e.target.value }))}>
                <option value="PERCENTAGE">Pourcentage (%)</option>
                <option value="FIXED">Montant fixe (FCFA)</option>
              </select>
            </div>
            <div>
              <label className="block text-fg-muted text-xs mb-1">Valeur ({form.discountType === 'PERCENTAGE' ? '%' : 'FCFA'})</label>
              <input type="number" className="w-full bg-surface border border-line rounded-xl py-2.5 px-4 text-fg text-sm"
                placeholder={form.discountType === 'PERCENTAGE' ? 'Ex: 15' : 'Ex: 500'} value={form.discountValue}
                onChange={e => setForm(f => ({ ...f, discountValue: e.target.value }))} required />
            </div>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 mb-4">
            <div>
              <label className="block text-fg-muted text-xs mb-1">Utilisations max</label>
              <input type="number" className="w-full bg-surface border border-line rounded-xl py-2.5 px-4 text-fg text-sm"
                value={form.maxUses} onChange={e => setForm(f => ({ ...f, maxUses: e.target.value }))} />
            </div>
            <div>
              <label className="block text-fg-muted text-xs mb-1">Budget minimum (FCFA)</label>
              <input type="number" className="w-full bg-surface border border-line rounded-xl py-2.5 px-4 text-fg text-sm"
                placeholder="0" value={form.minBudget} onChange={e => setForm(f => ({ ...f, minBudget: e.target.value }))} />
            </div>
            <div>
              <label className="block text-fg-muted text-xs mb-1">Expire le</label>
              <input type="date" className="w-full bg-surface border border-line rounded-xl py-2.5 px-4 text-fg text-sm"
                value={form.expiresAt} onChange={e => setForm(f => ({ ...f, expiresAt: e.target.value }))} />
            </div>
          </div>
          <div className="flex gap-3">
            <button type="submit" className="px-6 py-2.5 rounded-xl bg-accent text-white text-sm font-medium">Créer</button>
            <button type="button" onClick={() => setShowForm(false)} className="px-6 py-2.5 rounded-xl bg-surface border border-line text-fg-muted text-sm">Annuler</button>
          </div>
        </form>
      )}

      {/* Table */}
      <div className="bg-surface-card border border-line rounded-2xl overflow-x-auto">
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b border-line">
              {['Code', 'Type', 'Valeur', 'Utilisations', 'Budget min', 'Expire', 'Statut', ''].map(h => (
                <th key={h} className="text-left px-4 py-3 text-fg-muted font-medium text-xs uppercase tracking-wider">{h}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {loading ? (
              <tr><td colSpan={8} className="text-center py-12"><div className="loader mx-auto" /></td></tr>
            ) : promos.length === 0 ? (
              <tr><td colSpan={8} className="text-center py-12 text-fg-muted">Aucun code promo</td></tr>
            ) : promos.map(p => (
              <tr key={p.id} className="border-b border-line/30 table-row-hover">
                <td className="px-4 py-3">
                  <span className="font-mono font-bold text-accent">{p.code}</span>
                </td>
                <td className="px-4 py-3">
                  {p.discountType === 'PERCENTAGE'
                    ? <span className="flex items-center gap-1 text-fg-muted"><Percent size={12} /> Pourcentage</span>
                    : <span className="flex items-center gap-1 text-fg-muted"><DollarSign size={12} /> Fixe</span>
                  }
                </td>
                <td className="px-4 py-3 text-fg font-semibold">
                  {p.discountType === 'PERCENTAGE' ? `${p.discountValue}%` : `${p.discountValue.toLocaleString()} F`}
                </td>
                <td className="px-4 py-3 text-fg-muted">{p.usedCount} / {p.maxUses}</td>
                <td className="px-4 py-3 text-fg-muted">{p.minBudget > 0 ? `${p.minBudget.toLocaleString()} F` : '—'}</td>
                <td className="px-4 py-3 text-fg-muted text-xs">
                  {p.expiresAt ? new Date(p.expiresAt).toLocaleDateString('fr-FR') : 'Illimité'}
                </td>
                <td className="px-4 py-3">
                  <span className={`text-xs px-2.5 py-1 rounded-full font-medium border ${
                    p.isActive ? 'bg-success/10 text-success border-success/20' : 'bg-danger/10 text-danger border-danger/20'
                  }`}>{p.isActive ? 'Actif' : 'Inactif'}</span>
                </td>
                <td className="px-4 py-3">
                  <button onClick={() => togglePromo(p.id)}
                    className={`p-1.5 rounded-lg transition-colors ${p.isActive ? 'text-success hover:bg-success/10' : 'text-danger hover:bg-danger/10'}`}>
                    {p.isActive ? <ToggleRight size={20} /> : <ToggleLeft size={20} />}
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
