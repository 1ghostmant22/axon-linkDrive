import { useEffect, useState } from 'react';
import { Save, RotateCcw } from 'lucide-react';
import api from '../services/api';
import ErrorState from '../components/ErrorState';

const VEHICLES = [
  { key: 'moto',     label: 'Moto',     emoji: '🏍️', color: 'text-orange-400' },
  { key: 'tricycle', label: 'Tricycle', emoji: '🛺', color: 'text-yellow-400' },
  { key: 'sedan',    label: 'Berline',  emoji: '🚗', color: 'text-blue-400' },
  { key: 'suv',      label: 'SUV',      emoji: '🚙', color: 'text-green-400' },
  { key: 'minivan',  label: 'Minivan',  emoji: '🚐', color: 'text-purple-400' },
];

export default function Pricing() {
  const [settings, setSettings] = useState({});
  const [loading, setLoading]   = useState(true);
  const [saving, setSaving]     = useState(false);
  const [saved, setSaved]       = useState(false);
  const [error, setError]       = useState(null);
  const [saveError, setSaveError] = useState(null);

  const fetchSettings = async () => {
    setError(null);
    try {
      const res = await api.get('/admin/settings');
      const map = {};
      for (const s of res.data.settings) map[s.key] = s.value;
      setSettings(map);
    } catch (e) {
      setError(e?.message || 'Impossible de charger les paramètres');
    } finally { setLoading(false); }
  };

  useEffect(() => { fetchSettings(); }, []);

  const handleChange = (key, value) => {
    setSettings(prev => ({ ...prev, [key]: value }));
    setSaved(false);
    setSaveError(null);
  };

  const handleSave = async () => {
    setSaving(true);
    setSaveError(null);
    try {
      const updates = VEHICLES.flatMap(v => [
        { key: `price_${v.key}_base`,   value: parseInt(settings[`price_${v.key}_base`] || 0) },
        { key: `price_${v.key}_per_km`, value: parseInt(settings[`price_${v.key}_per_km`] || 0) },
      ]);
      updates.push(
        { key: 'min_budget',      value: parseInt(settings.min_budget || 200) },
        { key: 'max_budget',      value: parseInt(settings.max_budget || 50000) },
        { key: 'commission_rate', value: parseInt(settings.commission_rate || 0) },
      );
      await api.patch('/admin/settings', { settings: updates });
      setSaved(true);
      setTimeout(() => setSaved(false), 3000);
    } catch (e) {
      setSaveError(e?.message || 'Erreur lors de la sauvegarde');
    } finally { setSaving(false); }
  };

  const estimateRange = (v) => {
    const base = parseInt(settings[`price_${v.key}_base`] || 0);
    const perKm = parseInt(settings[`price_${v.key}_per_km`] || 0);
    const min1km = base + perKm;
    const estimate5km = base + perKm * 5;
    return { min1km, estimate5km };
  };

  if (loading) return (
    <div className="p-6 flex items-center justify-center h-64">
      <div className="loader" />
    </div>
  );
  if (error) return <ErrorState message={error} onRetry={fetchSettings} />;

  return (
    <div className="p-6 max-w-4xl mx-auto animate-fade-in">
      {/* Header */}
      <div className="flex items-center justify-between mb-6">
        <div>
          <p className="text-fg-muted text-sm">Tarifs par type de véhicule · Course courte (&lt;5km)</p>
        </div>
        <div className="flex items-center gap-3">
          {saveError && <span className="text-danger text-xs">{saveError}</span>}
          <button onClick={handleSave} disabled={saving}
            className="flex items-center gap-2 px-4 py-2.5 rounded-xl text-sm font-semibold bg-accent text-white hover:bg-accent-dark transition-colors disabled:opacity-60">
            {saving ? <div className="loader !w-4 !h-4 border-white/30 border-t-white" /> : <Save size={15} />}
            {saved ? 'Sauvegardé ✓' : 'Sauvegarder'}
          </button>
        </div>
      </div>

      {/* General pricing */}
      <div className="bg-surface-card border border-line rounded-2xl p-5 mb-6">
        <h3 className="text-fg font-semibold text-sm mb-4">Paramètres généraux</h3>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          {[
            { key: 'min_budget',       label: 'Budget minimum (FCFA)' },
            { key: 'max_budget',       label: 'Budget maximum (FCFA)' },
            { key: 'commission_rate',  label: 'Commission Axon Link (%)' },
          ].map(({ key, label }) => (
            <div key={key}>
              <label className="text-fg-muted text-xs uppercase tracking-wider font-medium block mb-1.5">{label}</label>
              <input
                type="number"
                value={settings[key] || ''}
                onChange={e => handleChange(key, e.target.value)}
                className="w-full bg-surface border border-line rounded-xl px-3 py-2 text-fg text-sm transition-all"
              />
            </div>
          ))}
        </div>
      </div>

      {/* Vehicle pricing cards */}
      <div className="grid grid-cols-1 gap-4">
        {VEHICLES.map(v => {
          const { min1km, estimate5km } = estimateRange(v);
          return (
            <div key={v.key} className="bg-surface-card border border-line rounded-2xl p-5">
              <div className="flex items-center gap-3 mb-5">
                <span className="text-3xl">{v.emoji}</span>
                <div>
                  <h3 className={`font-bold text-base ${v.color}`}>{v.label}</h3>
                  <p className="text-fg-muted text-xs">
                    Estimé : ~{min1km.toLocaleString()} FCFA (1km) · ~{estimate5km.toLocaleString()} FCFA (5km)
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="text-fg-muted text-xs uppercase tracking-wider font-medium block mb-1.5">
                    Base (FCFA) — montant minimum
                  </label>
                  <div className="relative">
                    <input
                      type="number"
                      value={settings[`price_${v.key}_base`] || ''}
                      onChange={e => handleChange(`price_${v.key}_base`, e.target.value)}
                      className="w-full bg-surface border border-line rounded-xl px-3 py-2.5 text-fg text-sm pr-16 transition-all"
                    />
                    <span className="absolute right-3 top-1/2 -translate-y-1/2 text-fg-muted text-xs font-medium">FCFA</span>
                  </div>
                </div>
                <div>
                  <label className="text-fg-muted text-xs uppercase tracking-wider font-medium block mb-1.5">
                    Par kilomètre (FCFA)
                  </label>
                  <div className="relative">
                    <input
                      type="number"
                      value={settings[`price_${v.key}_per_km`] || ''}
                      onChange={e => handleChange(`price_${v.key}_per_km`, e.target.value)}
                      className="w-full bg-surface border border-line rounded-xl px-3 py-2.5 text-fg text-sm pr-20 transition-all"
                    />
                    <span className="absolute right-3 top-1/2 -translate-y-1/2 text-fg-muted text-xs font-medium">FCFA/km</span>
                  </div>
                </div>
              </div>

              {/* Visual preview bar */}
              <div className="mt-4 bg-surface rounded-xl p-3">
                <div className="flex justify-between text-xs text-fg-muted mb-2">
                  <span>1 km</span><span>3 km</span><span>5 km</span><span>10 km</span>
                </div>
                <div className="flex gap-1 h-2 rounded-full overflow-hidden bg-line">
                  {[1, 3, 5, 10].map((km, i) => {
                    const base = parseInt(settings[`price_${v.key}_base`] || 0);
                    const perKm = parseInt(settings[`price_${v.key}_per_km`] || 0);
                    const price = base + perKm * km;
                    const maxPrice = base + perKm * 10;
                    const pct = maxPrice > 0 ? Math.round((price / maxPrice) * 100) : 0;
                    return (
                      <div key={km} className="group relative flex-1">
                        <div className="h-full rounded-sm bg-accent/40 hover:bg-accent transition-colors" style={{ width: `${pct}%` }} />
                      </div>
                    );
                  })}
                </div>
                <div className="flex justify-between text-xs text-fg-muted/60 mt-1">
                  {[1, 3, 5, 10].map(km => {
                    const base = parseInt(settings[`price_${v.key}_base`] || 0);
                    const perKm = parseInt(settings[`price_${v.key}_per_km`] || 0);
                    return <span key={km}>{(base + perKm * km).toLocaleString()} F</span>;
                  })}
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {/* Tip */}
      <div className="mt-6 bg-info/5 border border-info/20 rounded-xl p-4 text-fg-muted text-xs">
        💡 Ces tarifs servent de <strong className="text-fg">référence indicative</strong> affichée aux passagers lors de l'estimation de prix.
        Les chauffeurs négocient librement leur prix dans le processus de négociation.
      </div>
    </div>
  );
}
