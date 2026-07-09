import { useEffect, useState } from 'react';
import {
  Save, RefreshCw, SlidersHorizontal, CircleDollarSign,
  Car, Wallet, ShieldCheck, Truck, Palette, Sun, Moon,
} from 'lucide-react';
import api from '../services/api';
import ErrorState from '../components/ErrorState';
import { useTheme } from '../contexts/ThemeContext';

const CATEGORY_META = {
  general:         { label: 'Général',                   Icon: SlidersHorizontal  },
  pricing:         { label: 'Tarification',              Icon: CircleDollarSign   },
  rides:           { label: 'Courses',                   Icon: Car                },
  wallet:          { label: 'Portefeuille',              Icon: Wallet             },
  safety:          { label: 'Sécurité',                  Icon: ShieldCheck        },
  vehicle_pricing: { label: 'Tarification par véhicule', Icon: Truck              },
};

const isNumeric = (v) =>
  v !== 'true' && v !== 'false' && v.trim() !== '' && !isNaN(Number(v));

function Toggle({ checked, onChange }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      onClick={onChange}
      className={`relative w-11 h-6 rounded-full transition-colors duration-200 focus:outline-none focus-visible:ring-2 focus-visible:ring-accent/50 ${
        checked ? 'bg-accent' : 'bg-line'
      }`}
    >
      <span
        className={`absolute top-0.5 left-0.5 w-5 h-5 rounded-full bg-white shadow-sm transition-transform duration-200 ${
          checked ? 'translate-x-5' : 'translate-x-0'
        }`}
      />
    </button>
  );
}

function SettingRow({ label, keyName, value, onChange }) {
  const bool = value === 'true' || value === 'false';
  const numeric = !bool && isNumeric(value);

  return (
    <div className="flex items-center gap-4 py-4 border-b border-line last:border-0">
      <div className="flex-1 min-w-0">
        <p className="text-fg text-sm font-medium">{label}</p>
        <code className="text-fg-muted/60 text-xs font-mono">{keyName}</code>
      </div>
      <div className="shrink-0">
        {bool ? (
          <Toggle
            checked={value === 'true'}
            onChange={() => onChange(value === 'true' ? 'false' : 'true')}
          />
        ) : (
          <input
            type={numeric ? 'number' : 'text'}
            value={value}
            onChange={(e) => onChange(e.target.value)}
            className="w-44 bg-surface border border-line rounded-xl px-3 py-2 text-fg text-sm text-right focus:border-accent focus:outline-none transition-colors"
          />
        )}
      </div>
    </div>
  );
}

export default function SettingsPage() {
  const { theme, toggleTheme } = useTheme();
  const [settings, setSettings]   = useState({});
  const [original, setOriginal]   = useState({});
  const [loading, setLoading]     = useState(true);
  const [saving, setSaving]       = useState(false);
  const [error, setError]         = useState(null);
  const [saved, setSaved]         = useState(false);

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

  const handleChange = (key, value) =>
    setSettings(prev => ({ ...prev, [key]: { ...prev[key], value } }));

  const hasChanges = JSON.stringify(settings) !== JSON.stringify(original);

  const handleSave = async () => {
    setSaving(true);
    try {
      const updates = Object.entries(settings)
        .filter(([k, v]) => v.value !== original[k]?.value)
        .map(([k, v]) => ({ key: k, value: v.value }));
      if (updates.length === 0) return;
      await api.patch('/admin/settings', { settings: updates });
      setOriginal(JSON.parse(JSON.stringify(settings)));
      setSaved(true);
      setTimeout(() => setSaved(false), 3000);
    } catch (err) { setError(err.message); }
    finally { setSaving(false); }
  };

  const handleReset = () => setSettings(JSON.parse(JSON.stringify(original)));

  if (loading) return <div className="flex items-center justify-center h-64"><div className="loader" /></div>;
  if (error)   return <ErrorState message={error} onRetry={fetchData} />;

  const grouped = {};
  for (const [key, s] of Object.entries(settings)) {
    const cat = s.category || 'general';
    if (!grouped[cat]) grouped[cat] = [];
    grouped[cat].push({ ...s, key });
  }

  return (
    <div className="p-6 max-w-3xl mx-auto pb-28">

      {/* Page header */}
      <div className="mb-8">
        <h2 className="text-fg text-2xl font-bold">Paramètres</h2>
        <p className="text-fg-muted text-sm mt-1">Configuration et préférences de l'application</p>
      </div>

      {/* Banner succès */}
      {saved && (
        <div className="flex items-center gap-3 bg-success/10 border border-success/25 text-success rounded-2xl px-5 py-3 text-sm font-medium mb-6 animate-slide-up">
          <span>✓</span> Paramètres sauvegardés avec succès
        </div>
      )}

      {/* ── Apparence ─────────────────────────────── */}
      <div className="bg-surface-card border border-line rounded-2xl mb-5 overflow-hidden">
        <div className="flex items-center gap-3 px-6 py-4 border-b border-line">
          <div className="w-8 h-8 rounded-lg bg-accent/10 flex items-center justify-center">
            <Palette size={15} className="text-accent" />
          </div>
          <h3 className="text-fg font-semibold text-sm">Apparence</h3>
        </div>

        <div className="px-6 py-4 flex items-center gap-4">
          <div className="flex-1">
            <p className="text-fg text-sm font-medium">Thème de l'interface</p>
            <p className="text-fg-muted text-xs mt-0.5">Choisissez entre le mode clair et le mode sombre</p>
          </div>
          <div className="flex items-center gap-1 bg-surface rounded-xl p-1 border border-line">
            <button
              onClick={() => theme !== 'light' && toggleTheme()}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-all ${
                theme === 'light'
                  ? 'bg-surface-card text-fg shadow-sm border border-line'
                  : 'text-fg-muted hover:text-fg'
              }`}
            >
              <Sun size={13} /> Clair
            </button>
            <button
              onClick={() => theme !== 'dark' && toggleTheme()}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-all ${
                theme === 'dark'
                  ? 'bg-surface-card text-fg shadow-sm border border-line'
                  : 'text-fg-muted hover:text-fg'
              }`}
            >
              <Moon size={13} /> Sombre
            </button>
          </div>
        </div>
      </div>

      {/* ── Groupes de paramètres ─────────────────── */}
      {Object.entries(grouped).map(([cat, items]) => {
        const meta = CATEGORY_META[cat] || { label: cat, Icon: SlidersHorizontal };
        const { Icon } = meta;
        return (
          <div key={cat} className="bg-surface-card border border-line rounded-2xl mb-5 overflow-hidden">
            <div className="flex items-center gap-3 px-6 py-4 border-b border-line">
              <div className="w-8 h-8 rounded-lg bg-accent/10 flex items-center justify-center">
                <Icon size={15} className="text-accent" />
              </div>
              <h3 className="text-fg font-semibold text-sm">{meta.label}</h3>
              <span className="ml-auto text-fg-muted/50 text-xs">{items.length} paramètre{items.length > 1 ? 's' : ''}</span>
            </div>
            <div className="px-6">
              {items.map(s => (
                <SettingRow
                  key={s.key}
                  label={s.label}
                  keyName={s.key}
                  value={s.value}
                  onChange={(val) => handleChange(s.key, val)}
                />
              ))}
            </div>
          </div>
        );
      })}

      {/* ── Barre flottante de sauvegarde ─────────── */}
      {hasChanges && (
        <div className="fixed bottom-6 left-1/2 -translate-x-1/2 z-50 flex items-center gap-3 bg-surface-card border border-line rounded-2xl px-5 py-3 shadow-2xl shadow-black/30 animate-slide-up">
          <span className="w-2 h-2 rounded-full bg-warning shrink-0" />
          <span className="text-fg text-sm">Modifications non sauvegardées</span>
          <button
            onClick={handleReset}
            className="text-fg-muted text-sm hover:text-fg transition-colors ml-2"
          >
            Annuler
          </button>
          <button
            onClick={handleSave}
            disabled={saving}
            className="flex items-center gap-2 bg-accent hover:bg-accent-dark text-white text-sm font-semibold px-4 py-2 rounded-xl transition-colors disabled:opacity-50"
          >
            <Save size={13} />
            {saving ? 'Sauvegarde…' : 'Sauvegarder'}
          </button>
        </div>
      )}
    </div>
  );
}
