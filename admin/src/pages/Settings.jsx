import { useEffect, useState } from 'react';
import { Save, RefreshCw } from 'lucide-react';
import api from '../services/api';
import ErrorState from '../components/ErrorState';

const CATEGORY_LABELS = {
  general:         'Général',
  pricing:         'Tarification',
  rides:           'Courses',
  wallet:          'Portefeuille',
  safety:          'Sécurité',
  vehicle_pricing: 'Tarification par véhicule',
};

export default function SettingsPage() {
  const [settings, setSettings] = useState({});
  const [original, setOriginal] = useState({});
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState(null);
  const [success, setSuccess] = useState('');

  const fetchData = async () => {
    setLoading(true); setError(null);
    try {
      const res = await api.get('/admin/settings');
      if (res.success) {
        const map = {};
        for (const s of res.data.settings) map[s.key] = s;
        setSettings(map);
        setOriginal(JSON.parse(JSON.stringify(map)));
      }
    } catch (err) { setError(err.message); }
    finally { setLoading(false); }
  };

  useEffect(() => { fetchData(); }, []);

  const handleChange = (key, value) => {
    setSettings(prev => ({ ...prev, [key]: { ...prev[key], value } }));
  };

  const hasChanges = JSON.stringify(settings) !== JSON.stringify(original);

  const handleSave = async () => {
    setSaving(true); setSuccess('');
    try {
      const updates = Object.entries(settings)
        .filter(([k, v]) => v.value !== original[k]?.value)
        .map(([k, v]) => ({ key: k, value: v.value }));

      if (updates.length === 0) return;
      await api.patch('/admin/settings', { settings: updates });
      setOriginal(JSON.parse(JSON.stringify(settings)));
      setSuccess('Paramètres sauvegardés');
      setTimeout(() => setSuccess(''), 3000);
    } catch (err) { setError(err.message); }
    finally { setSaving(false); }
  };

  if (loading) return <div className="flex items-center justify-center h-64"><div className="loader" /></div>;
  if (error) return <ErrorState message={error} onRetry={fetchData} />;

  const grouped = {};
  for (const [key, s] of Object.entries(settings)) {
    const cat = s.category || 'general';
    if (!grouped[cat]) grouped[cat] = [];
    grouped[cat].push({ ...s, key });
  }

  return (
    <div className="p-6 max-w-4xl mx-auto">
      <div className="flex items-center justify-between mb-6">
        <div>
          <h2 className="text-fg text-xl font-bold">Paramètres</h2>
          <p className="text-fg-muted text-sm mt-0.5">Configuration de l'application</p>
        </div>
        <div className="flex gap-3">
          <button onClick={fetchData} className="flex items-center gap-2 px-4 py-2.5 bg-surface-card border border-line rounded-xl text-fg-muted text-sm hover:bg-white/[0.03] transition-colors">
            <RefreshCw size={14} /> Réinitialiser
          </button>
          <button
            onClick={handleSave}
            disabled={!hasChanges || saving}
            className={`flex items-center gap-2 px-5 py-2.5 rounded-xl text-sm font-semibold transition-all ${
              hasChanges ? 'bg-accent text-white hover:bg-accent/90' : 'bg-surface-card text-fg-muted border border-line cursor-not-allowed'
            }`}
          >
            <Save size={14} /> {saving ? 'Sauvegarde...' : 'Sauvegarder'}
          </button>
        </div>
      </div>

      {success && (
        <div className="bg-success/10 border border-success/20 text-success rounded-xl px-4 py-3 text-sm font-medium mb-6">
          ✅ {success}
        </div>
      )}

      {Object.entries(grouped).map(([cat, items]) => (
        <div key={cat} className="bg-surface-card border border-line rounded-2xl p-6 mb-6">
          <h3 className="text-fg font-semibold text-base mb-4 flex items-center gap-2">
            {CATEGORY_LABELS[cat] || cat}
          </h3>
          <div className="space-y-4">
            {items.map(s => (
              <div key={s.key} className="flex items-center justify-between gap-4">
                <div className="flex-1">
                  <label className="text-fg text-sm font-medium">{s.label}</label>
                  <p className="text-fg-muted text-xs mt-0.5">{s.key}</p>
                </div>
                {s.value === 'true' || s.value === 'false' ? (
                  <button
                    onClick={() => handleChange(s.key, s.value === 'true' ? 'false' : 'true')}
                    className={`w-12 h-6 rounded-full relative transition-colors ${s.value === 'true' ? 'bg-accent' : 'bg-line'}`}
                  >
                    <div className={`absolute top-0.5 w-5 h-5 bg-white rounded-full shadow transition-transform ${s.value === 'true' ? 'translate-x-6' : 'translate-x-0.5'}`} />
                  </button>
                ) : (
                  <input
                    type="text"
                    value={s.value}
                    onChange={(e) => handleChange(s.key, e.target.value)}
                    className="bg-surface border border-line rounded-xl px-4 py-2.5 text-fg text-sm w-48 focus:border-accent/50 focus:outline-none transition-colors"
                  />
                )}
              </div>
            ))}
          </div>
        </div>
      ))}
    </div>
  );
}
