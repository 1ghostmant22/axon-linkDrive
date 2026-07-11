import { useEffect, useState } from 'react';
import { Trophy, Plus, ToggleLeft, ToggleRight, DollarSign, Users } from 'lucide-react';
import api from '../services/api';
import ErrorState from '../components/ErrorState';

export default function BonusPage() {
  const [campaigns, setCampaigns] = useState([]);
  const [loading, setLoading]     = useState(true);
  const [error, setError]         = useState(null);
  const [showForm, setShowForm]   = useState(false);
  const [form, setForm]           = useState({ title: '', description: '', targetTrips: '', bonusAmount: '', startDate: '', endDate: '' });
  const [saving, setSaving]       = useState(false);

  const fetchData = async () => {
    try {
      const res = await api.get('/bonus/admin/campaigns');
      setCampaigns(res.data);
    } catch (e) { setError(e.message); }
    finally { setLoading(false); }
  };

  useEffect(() => { fetchData(); }, []);

  const handleCreate = async () => {
    if (!form.title || !form.targetTrips || !form.bonusAmount || !form.startDate || !form.endDate)
      return alert('Tous les champs sont requis');
    setSaving(true);
    try {
      await api.post('/bonus/admin/campaigns', form);
      setForm({ title: '', description: '', targetTrips: '', bonusAmount: '', startDate: '', endDate: '' });
      setShowForm(false);
      fetchData();
    } catch (e) { alert(e.message); }
    finally { setSaving(false); }
  };

  const handleToggle = async (id) => {
    await api.patch(`/bonus/admin/campaigns/${id}/toggle`);
    fetchData();
  };

  if (error) return <ErrorState message={error} onRetry={fetchData} />;

  const now = new Date();
  const active   = campaigns.filter(c => c.isActive && new Date(c.endDate) >= now);
  const inactive = campaigns.filter(c => !c.isActive || new Date(c.endDate) < now);

  return (
    <div className="p-6">
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-2xl font-bold text-fg">Bonus & Campagnes</h1>
          <p className="text-fg-muted text-sm mt-1">Créez des défis pour motiver les chauffeurs</p>
        </div>
        <button onClick={() => setShowForm(!showForm)} className="flex items-center gap-2 bg-accent hover:bg-accent-dark text-white text-sm font-semibold px-4 py-2.5 rounded-xl transition-colors">
          <Plus size={16} /> Nouvelle campagne
        </button>
      </div>

      {/* Formulaire */}
      {showForm && (
        <div className="bg-surface-card border border-line rounded-2xl p-6 mb-6">
          <h2 className="text-lg font-semibold text-fg mb-4">Créer une campagne</h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 mb-4">
            <div className="col-span-1 sm:col-span-2">
              <label className="text-fg-muted text-sm mb-1 block">Titre *</label>
              <input className="w-full bg-surface border border-line rounded-xl px-3.5 py-2.5 text-fg text-sm placeholder:text-fg-muted/40 focus:border-accent focus:outline-none transition-colors" placeholder="Ex: 10 courses = 1000 FCFA"
                value={form.title} onChange={e => setForm(f => ({ ...f, title: e.target.value }))} />
            </div>
            <div className="col-span-1 sm:col-span-2">
              <label className="text-fg-muted text-sm mb-1 block">Description</label>
              <input className="w-full bg-surface border border-line rounded-xl px-3.5 py-2.5 text-fg text-sm placeholder:text-fg-muted/40 focus:border-accent focus:outline-none transition-colors" placeholder="Détails de la campagne..."
                value={form.description} onChange={e => setForm(f => ({ ...f, description: e.target.value }))} />
            </div>
            <div>
              <label className="text-fg-muted text-sm mb-1 block">Courses cibles *</label>
              <input className="w-full bg-surface border border-line rounded-xl px-3.5 py-2.5 text-fg text-sm placeholder:text-fg-muted/40 focus:border-accent focus:outline-none transition-colors" type="number" placeholder="10"
                value={form.targetTrips} onChange={e => setForm(f => ({ ...f, targetTrips: e.target.value }))} />
            </div>
            <div>
              <label className="text-fg-muted text-sm mb-1 block">Bonus (FCFA) *</label>
              <input className="w-full bg-surface border border-line rounded-xl px-3.5 py-2.5 text-fg text-sm placeholder:text-fg-muted/40 focus:border-accent focus:outline-none transition-colors" type="number" placeholder="1000"
                value={form.bonusAmount} onChange={e => setForm(f => ({ ...f, bonusAmount: e.target.value }))} />
            </div>
            <div>
              <label className="text-fg-muted text-sm mb-1 block">Début *</label>
              <input className="w-full bg-surface border border-line rounded-xl px-3.5 py-2.5 text-fg text-sm placeholder:text-fg-muted/40 focus:border-accent focus:outline-none transition-colors" type="datetime-local"
                value={form.startDate} onChange={e => setForm(f => ({ ...f, startDate: e.target.value }))} />
            </div>
            <div>
              <label className="text-fg-muted text-sm mb-1 block">Fin *</label>
              <input className="w-full bg-surface border border-line rounded-xl px-3.5 py-2.5 text-fg text-sm placeholder:text-fg-muted/40 focus:border-accent focus:outline-none transition-colors" type="datetime-local"
                value={form.endDate} onChange={e => setForm(f => ({ ...f, endDate: e.target.value }))} />
            </div>
          </div>
          <div className="flex flex-col sm:flex-row gap-3 justify-end">
            <button onClick={() => setShowForm(false)} className="px-4 py-2.5 rounded-xl text-sm font-semibold border border-line text-fg-muted hover:text-fg transition-colors">Annuler</button>
            <button onClick={handleCreate} disabled={saving} className="px-4 py-2.5 rounded-xl text-sm font-semibold bg-accent hover:bg-accent-dark text-white transition-colors disabled:opacity-50">
              {saving ? 'Création...' : 'Créer la campagne'}
            </button>
          </div>
        </div>
      )}

      {/* Campagnes actives */}
      {loading ? (
        <div className="bg-surface-card border border-line rounded-2xl p-12 flex justify-center"><div className="loader" /></div>
      ) : (
        <>
          {active.length > 0 && (
            <div className="mb-6">
              <h2 className="text-sm font-semibold text-success uppercase tracking-wider mb-3">En cours ({active.length})</h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                {active.map(c => <CampaignCard key={c.id} c={c} onToggle={handleToggle} />)}
              </div>
            </div>
          )}
          {inactive.length > 0 && (
            <div>
              <h2 className="text-sm font-semibold text-fg-muted uppercase tracking-wider mb-3">Inactives ({inactive.length})</h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                {inactive.map(c => <CampaignCard key={c.id} c={c} onToggle={handleToggle} />)}
              </div>
            </div>
          )}
          {campaigns.length === 0 && (
            <div className="bg-surface-card border border-line rounded-2xl p-16 text-center">
              <Trophy size={40} className="mx-auto text-fg-muted mb-4" />
              <div className="text-fg font-semibold mb-1">Aucune campagne</div>
              <div className="text-fg-muted text-sm">Créez votre première campagne pour motiver les chauffeurs</div>
            </div>
          )}
        </>
      )}
    </div>
  );
}

function CampaignCard({ c, onToggle }) {
  const completed = c.totalCompleted || 0;
  const participants = c.totalParticipants || 0;
  const now = new Date();
  const end = new Date(c.endDate);
  const expired = end < now;

  return (
    <div className={`bg-surface-card border border-line rounded-2xl p-5 ${!c.isActive || expired ? 'opacity-60' : ''}`}>
      <div className="flex items-start justify-between mb-3">
        <div className="flex-1">
          <div className="font-semibold text-fg text-base mb-1">{c.title}</div>
          {c.description && <div className="text-fg-muted text-sm">{c.description}</div>}
        </div>
        <button onClick={() => onToggle(c.id)} className="ml-3 text-fg-muted hover:text-fg">
          {c.isActive && !expired ? <ToggleRight size={22} className="text-success" /> : <ToggleLeft size={22} />}
        </button>
      </div>

      <div className="grid grid-cols-3 gap-3 mb-4">
        <div className="bg-surface rounded-lg p-3 text-center">
          <div className="text-accent font-bold text-lg">{c.targetTrips}</div>
          <div className="text-fg-muted text-xs">courses</div>
        </div>
        <div className="bg-surface rounded-lg p-3 text-center">
          <div className="text-success font-bold text-lg">{c.bonusAmount.toLocaleString()}</div>
          <div className="text-fg-muted text-xs">FCFA</div>
        </div>
        <div className="bg-surface rounded-lg p-3 text-center">
          <div className="text-info font-bold text-lg">{completed}</div>
          <div className="text-fg-muted text-xs">complétés</div>
        </div>
      </div>

      <div className="flex items-center gap-2 text-xs text-fg-muted">
        <Users size={12} />
        <span>{participants} participants</span>
        <span className="mx-1">·</span>
        <span>{expired ? '⛔ Terminée' : `jusqu'au ${end.toLocaleDateString('fr-FR', { day: '2-digit', month: 'short' })}`}</span>
      </div>
    </div>
  );
}
