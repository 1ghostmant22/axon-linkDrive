import { useEffect, useState } from 'react';
import { Megaphone, Send, Users, Car, Globe } from 'lucide-react';
import api from '../services/api';
import ErrorState from '../components/ErrorState';

const TARGETS = [
  { key: 'ALL',        label: 'Tout le monde', icon: Globe, desc: 'Chauffeurs et passagers' },
  { key: 'DRIVERS',    label: 'Chauffeurs',    icon: Car,   desc: 'Uniquement les chauffeurs' },
  { key: 'PASSENGERS', label: 'Passagers',     icon: Users, desc: 'Uniquement les passagers' },
];

export default function AnnouncementsPage() {
  const [announcements, setAnnouncements] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [showForm, setShowForm] = useState(false);
  const [title, setTitle] = useState('');
  const [body, setBody] = useState('');
  const [target, setTarget] = useState('ALL');
  const [sending, setSending] = useState(false);
  const [success, setSuccess] = useState('');

  const fetchData = async () => {
    setLoading(true); setError(null);
    try {
      const res = await api.get('/admin/announcements');
      if (res.data.success) setAnnouncements(res.data.data.announcements);
    } catch (err) { setError(err.message); }
    finally { setLoading(false); }
  };

  useEffect(() => { fetchData(); }, []);

  const handleSend = async () => {
    if (!title.trim() || !body.trim()) return;
    setSending(true);
    try {
      const res = await api.post('/admin/announcements', { title: title.trim(), body: body.trim(), target });
      if (res.data.success) {
        setAnnouncements(prev => [{ ...res.data.data, senderName: 'Vous' }, ...prev]);
        setShowForm(false);
        setTitle(''); setBody(''); setTarget('ALL');
        setSuccess(`Annonce envoyée à ${res.data.data.recipientCount} utilisateur(s)`);
        setTimeout(() => setSuccess(''), 5000);
      }
    } catch (err) { setError(err.message); }
    finally { setSending(false); }
  };

  if (error && !announcements.length) return <ErrorState message={error} onRetry={fetchData} />;

  return (
    <div className="p-6 max-w-4xl mx-auto">
      <div className="flex items-center justify-between mb-6">
        <div>
          <h2 className="text-fg text-xl font-bold flex items-center gap-2">
            <Megaphone size={22} className="text-accent" /> Annonces
          </h2>
          <p className="text-fg-muted text-[13px] mt-0.5">Envoyez des notifications push à vos utilisateurs</p>
        </div>
        <button onClick={() => setShowForm(!showForm)}
          className={`flex items-center gap-2 px-5 py-2.5 rounded-xl text-[13px] font-semibold transition-all ${
            showForm ? 'bg-surface-card border border-line text-fg-muted' : 'bg-accent text-white hover:bg-accent/90'
          }`}>
          {showForm ? 'Annuler' : '+ Nouvelle annonce'}
        </button>
      </div>

      {success && (
        <div className="bg-success/10 border border-success/20 text-success rounded-xl px-4 py-3 text-[13px] font-medium mb-6">
          ✅ {success}
        </div>
      )}

      {showForm && (
        <div className="bg-surface-card border border-line rounded-2xl p-6 mb-6">
          <h3 className="text-fg font-semibold text-[15px] mb-4">Nouvelle annonce</h3>

          <div className="mb-4">
            <label className="text-fg-muted text-[12px] font-medium mb-1.5 block">Titre</label>
            <input type="text" value={title} onChange={(e) => setTitle(e.target.value)}
              placeholder="Ex: Maintenance prévue ce soir"
              className="w-full bg-surface border border-line rounded-xl px-4 py-2.5 text-fg text-[13px] focus:border-accent/50 focus:outline-none" />
          </div>

          <div className="mb-4">
            <label className="text-fg-muted text-[12px] font-medium mb-1.5 block">Message</label>
            <textarea value={body} onChange={(e) => setBody(e.target.value)}
              placeholder="Le contenu de votre annonce..."
              className="w-full bg-surface border border-line rounded-xl px-4 py-3 text-fg text-[13px] h-28 resize-none focus:border-accent/50 focus:outline-none" />
          </div>

          <div className="mb-5">
            <label className="text-fg-muted text-[12px] font-medium mb-2 block">Destinataires</label>
            <div className="grid grid-cols-3 gap-3">
              {TARGETS.map(t => {
                const Icon = t.icon;
                return (
                  <button key={t.key} onClick={() => setTarget(t.key)}
                    className={`flex flex-col items-center gap-2 p-4 rounded-xl border transition-all ${
                      target === t.key
                        ? 'bg-accent/10 border-accent/30 text-accent'
                        : 'bg-surface border-line text-fg-muted hover:bg-white/[0.03]'
                    }`}>
                    <Icon size={20} />
                    <span className="text-[12px] font-semibold">{t.label}</span>
                    <span className="text-[10px] opacity-70">{t.desc}</span>
                  </button>
                );
              })}
            </div>
          </div>

          <button onClick={handleSend} disabled={sending || !title.trim() || !body.trim()}
            className="flex items-center justify-center gap-2 w-full py-3 bg-accent text-white rounded-xl text-[14px] font-semibold hover:bg-accent/90 transition-all disabled:opacity-50 disabled:cursor-not-allowed">
            <Send size={16} /> {sending ? 'Envoi en cours...' : 'Envoyer l\'annonce'}
          </button>
        </div>
      )}

      {loading ? (
        <div className="flex items-center justify-center h-40"><div className="loader" /></div>
      ) : announcements.length === 0 ? (
        <div className="text-center py-16">
          <p className="text-fg-muted text-3xl mb-3">📢</p>
          <p className="text-fg-muted text-[14px]">Aucune annonce envoyée</p>
        </div>
      ) : (
        <div className="space-y-3">
          {announcements.map(a => {
            const targetInfo = TARGETS.find(t => t.key === a.target) || TARGETS[0];
            const Icon = targetInfo.icon;
            return (
              <div key={a.id} className="bg-surface-card border border-line rounded-2xl p-5">
                <div className="flex items-start justify-between mb-2">
                  <div className="flex items-center gap-2">
                    <span className="text-accent font-semibold text-[14px]">{a.title}</span>
                    <span className="bg-accent/10 text-accent border border-accent/20 text-[10px] font-medium px-2 py-0.5 rounded-full flex items-center gap-1">
                      <Icon size={10} /> {targetInfo.label}
                    </span>
                  </div>
                  <span className="text-fg-muted text-[11px]">
                    {new Date(a.sentAt).toLocaleString('fr-FR', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' })}
                  </span>
                </div>
                <p className="text-fg text-[13px] leading-relaxed">{a.body}</p>
                <p className="text-fg-muted text-[11px] mt-2">Par {a.senderName}</p>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
