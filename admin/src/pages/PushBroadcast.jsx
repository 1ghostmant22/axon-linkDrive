import { useState, useEffect } from 'react';
import { Send, Bell, Users, Car, RefreshCw } from 'lucide-react';
import api from '../services/api';

const TARGET_OPTIONS = [
  { value: 'ALL',        label: 'Tous les utilisateurs', icon: Users, color: '#3b82f6' },
  { value: 'DRIVERS',    label: 'Chauffeurs uniquement', icon: Car,   color: '#22c55e' },
  { value: 'PASSENGERS', label: 'Passagers uniquement',  icon: Bell,  color: '#f59e0b' },
];

const TEMPLATES = [
  { label: 'Promo',     title: '🎁 Offre spéciale !',         body: 'Profitez de -20% sur votre prochaine course ce week-end avec le code PROMO20.' },
  { label: 'Alerte',    title: '⚠️ Information importante',   body: 'Une maintenance est prévue ce soir de 23h à 1h. Merci de votre compréhension.' },
  { label: 'Bonus',     title: '🏆 Nouveau défi disponible !', body: 'Complétez 10 courses cette semaine et gagnez 2 000 FCFA de bonus.' },
  { label: 'Bienvenue', title: '👋 Bienvenue sur Axon Link !', body: 'Votre compte est activé. Commencez à utiliser l\'application dès maintenant.' },
];

export default function PushBroadcast() {
  const [target, setTarget]     = useState('ALL');
  const [title, setTitle]       = useState('');
  const [body, setBody]         = useState('');
  const [sending, setSending]   = useState(false);
  const [result, setResult]     = useState(null);
  const [history, setHistory]   = useState([]);
  const [loadingHistory, setLoadingHistory] = useState(true);

  const fetchHistory = async () => {
    setLoadingHistory(true);
    try {
      const res = await api.get('/admin/announcements');
      setHistory((res.data?.announcements || res.data || []).slice(0, 20));
    } finally { setLoadingHistory(false); }
  };

  useEffect(() => { fetchHistory(); }, []);

  const send = async () => {
    if (!title.trim() || !body.trim()) return;
    setSending(true);
    setResult(null);
    try {
      const res = await api.post('/admin/push/broadcast', { title: title.trim(), body: body.trim(), target });
      setResult({ success: true, message: res.data.message, count: res.data.count });
      setTitle(''); setBody('');
      fetchHistory();
    } catch (e) {
      setResult({ success: false, message: e?.response?.data?.message || 'Erreur lors de l\'envoi' });
    } finally { setSending(false); }
  };

  const applyTemplate = (t) => { setTitle(t.title); setBody(t.body); };

  const TargetCard = ({ opt }) => {
    const Icon = opt.icon;
    const active = target === opt.value;
    return (
      <button
        onClick={() => setTarget(opt.value)}
        className={`flex-1 flex items-center gap-3 p-4 rounded-2xl border transition-all ${
          active ? 'border-accent bg-accent/8' : 'border-line bg-surface-card hover:border-line/60'
        }`}
      >
        <div className="w-9 h-9 rounded-xl flex items-center justify-center shrink-0" style={{ background: `${opt.color}18` }}>
          <Icon size={17} style={{ color: opt.color }} />
        </div>
        <span className={`text-[13px] font-medium text-left ${active ? 'text-accent' : 'text-fg-muted'}`}>{opt.label}</span>
      </button>
    );
  };

  return (
    <div className="p-6 max-w-[1200px] mx-auto animate-fade-in">
      <div className="grid grid-cols-[1fr_360px] gap-6">
        {/* Formulaire */}
        <div className="space-y-5">
          {/* Cible */}
          <div className="bg-surface-card border border-line rounded-2xl p-5">
            <p className="text-fg font-semibold text-[14px] mb-4">Destinataires</p>
            <div className="flex gap-3">
              {TARGET_OPTIONS.map(opt => <TargetCard key={opt.value} opt={opt} />)}
            </div>
          </div>

          {/* Templates rapides */}
          <div className="bg-surface-card border border-line rounded-2xl p-5">
            <p className="text-fg font-semibold text-[14px] mb-3">Modèles rapides</p>
            <div className="flex flex-wrap gap-2">
              {TEMPLATES.map(t => (
                <button key={t.label} onClick={() => applyTemplate(t)}
                  className="px-3 py-1.5 rounded-xl border border-line text-fg-muted text-[12px] hover:border-accent/40 hover:text-accent transition-all">
                  {t.label}
                </button>
              ))}
            </div>
          </div>

          {/* Rédaction */}
          <div className="bg-surface-card border border-line rounded-2xl p-5 space-y-4">
            <p className="text-fg font-semibold text-[14px]">Message</p>

            <div>
              <label className="text-fg-muted text-[11px] font-semibold uppercase tracking-wider mb-2 block">Titre</label>
              <input
                className="w-full bg-surface border border-line rounded-xl px-4 py-3 text-fg text-[14px] placeholder:text-fg-muted/50 outline-none focus:border-accent/40"
                placeholder="Ex : 🎁 Offre spéciale ce week-end !"
                value={title}
                onChange={e => setTitle(e.target.value)}
                maxLength={80}
              />
              <p className="text-fg-muted text-[11px] mt-1 text-right">{title.length}/80</p>
            </div>

            <div>
              <label className="text-fg-muted text-[11px] font-semibold uppercase tracking-wider mb-2 block">Corps du message</label>
              <textarea
                className="w-full bg-surface border border-line rounded-xl px-4 py-3 text-fg text-[14px] placeholder:text-fg-muted/50 outline-none focus:border-accent/40 resize-none"
                placeholder="Contenu de la notification..."
                value={body}
                onChange={e => setBody(e.target.value)}
                rows={4}
                maxLength={200}
              />
              <p className="text-fg-muted text-[11px] mt-1 text-right">{body.length}/200</p>
            </div>

            {/* Résultat */}
            {result && (
              <div className={`rounded-xl px-4 py-3 text-[13px] font-medium ${
                result.success ? 'bg-success/10 text-success border border-success/20' : 'bg-danger/10 text-danger border border-danger/20'
              }`}>
                {result.success ? `✅ ${result.message}` : `❌ ${result.message}`}
              </div>
            )}

            <button
              onClick={send}
              disabled={sending || !title.trim() || !body.trim()}
              className="w-full flex items-center justify-center gap-2 bg-accent text-white rounded-xl py-3.5 font-semibold text-[14px] hover:bg-accent/90 transition-all disabled:opacity-40 disabled:cursor-not-allowed"
            >
              {sending ? <><RefreshCw size={15} className="animate-spin" /> Envoi en cours...</> : <><Send size={15} /> Envoyer la notification</>}
            </button>
          </div>
        </div>

        {/* Aperçu + Historique */}
        <div className="space-y-5">
          {/* Aperçu téléphone */}
          <div className="bg-surface-card border border-line rounded-2xl p-5">
            <p className="text-fg font-semibold text-[14px] mb-4">Aperçu</p>
            <div className="bg-[#1a1a1a] rounded-2xl p-4 border border-white/5">
              <div className="flex items-start gap-3">
                <div className="w-9 h-9 rounded-xl bg-accent/20 flex items-center justify-center shrink-0">
                  <span className="text-accent text-xs font-bold">AX</span>
                </div>
                <div className="flex-1 min-w-0">
                  <p className="text-white text-[13px] font-semibold truncate">{title || 'Titre de la notification'}</p>
                  <p className="text-white/60 text-[12px] mt-1 leading-relaxed line-clamp-3">{body || 'Corps du message...'}</p>
                </div>
              </div>
            </div>
            <p className="text-fg-muted text-[11px] mt-3 text-center">Rendu sur Android / iOS</p>
          </div>

          {/* Historique */}
          <div className="bg-surface-card border border-line rounded-2xl p-5">
            <div className="flex items-center justify-between mb-4">
              <p className="text-fg font-semibold text-[14px]">Historique</p>
              <button onClick={fetchHistory} className="text-fg-muted hover:text-fg">
                <RefreshCw size={13} />
              </button>
            </div>
            {loadingHistory ? (
              <div className="flex justify-center py-6"><div className="loader" /></div>
            ) : history.length === 0 ? (
              <p className="text-fg-muted text-[13px] text-center py-4">Aucune notification envoyée</p>
            ) : (
              <div className="space-y-3 max-h-[320px] overflow-y-auto pr-1">
                {history.map((h, i) => (
                  <div key={h.id || i} className="border border-line rounded-xl p-3">
                    <div className="flex items-center gap-2 mb-1">
                      <span className={`text-[10px] px-2 py-0.5 rounded-full font-semibold ${
                        h.target === 'DRIVERS' ? 'bg-success/10 text-success' :
                        h.target === 'PASSENGERS' ? 'bg-warning/10 text-warning' : 'bg-info/10 text-info'
                      }`}>
                        {h.target === 'DRIVERS' ? 'Chauffeurs' : h.target === 'PASSENGERS' ? 'Passagers' : 'Tous'}
                      </span>
                      <span className="text-fg-muted text-[10px] ml-auto">
                        {new Date(h.createdAt).toLocaleDateString('fr-FR', { day:'numeric', month:'short', hour:'2-digit', minute:'2-digit' })}
                      </span>
                    </div>
                    <p className="text-fg text-[12px] font-medium truncate">{h.title}</p>
                    <p className="text-fg-muted text-[11px] truncate mt-0.5">{h.body}</p>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
