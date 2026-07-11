import { useEffect, useState } from 'react';
import { Star, Search, Eye, EyeOff, ThumbsUp, MessageSquare, ShieldOff } from 'lucide-react';
import { BarChart, Bar, XAxis, YAxis, ResponsiveContainer, Tooltip, Cell } from 'recharts';
import api from '../services/api';
import ErrorState from '../components/ErrorState';

const STAR_COLORS = ['#ef4444', '#f59e0b', '#f59e0b', '#22c55e', '#22c55e'];

const KpiCard = ({ icon: Icon, label, value, color }) => (
  <div className="bg-surface-card border border-line rounded-2xl p-4 animate-slide-up">
    <div className="flex items-center gap-3">
      <div className="w-9 h-9 rounded-xl flex items-center justify-center shrink-0" style={{ background: `${color}15` }}>
        <Icon size={16} style={{ color }} />
      </div>
      <div>
        <p className="text-xl font-bold text-fg">{value}</p>
        <p className="text-xs text-fg-muted">{label}</p>
      </div>
    </div>
  </div>
);

const StarDisplay = ({ score }) => (
  <div className="flex items-center gap-0.5">
    {[1, 2, 3, 4, 5].map(i => (
      <Star key={i} size={13} fill={i <= score ? '#f59e0b' : 'transparent'} stroke={i <= score ? '#f59e0b' : '#3a3a55'} strokeWidth={1.5} />
    ))}
  </div>
);

const TAG_LABELS = {
  ponctuel: 'Ponctuel', propre: 'Propre', sympa: 'Sympa',
  conduite_sure: 'Conduite sûre', connait_la_ville: 'Connaît la ville', professionnel: 'Professionnel',
};

export default function Reviews() {
  const [reviews, setReviews] = useState([]);
  const [stats, setStats]     = useState(null);
  const [pagination, setPagination] = useState({ page: 1, pages: 1, total: 0 });
  const [search, setSearch]   = useState('');
  const [scoreFilter, setScoreFilter] = useState('');
  const [page, setPage]       = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError]     = useState(null);

  const fetchReviews = async () => {
    setLoading(true);
    setError(null);
    try {
      const params = { page, limit: 15, ...(search && { search }), ...(scoreFilter && { score: scoreFilter }) };
      const res = await api.get('/admin/reviews', { params });
      setReviews(res.data.reviews);
      setStats(res.data.stats);
      setPagination(res.data.pagination);
    } catch (e) {
      setError(e?.message || 'Impossible de charger les avis');
    } finally { setLoading(false); }
  };

  useEffect(() => { fetchReviews(); }, [search, scoreFilter, page]);

  const hideReview = async (id) => {
    if (!confirm('Masquer cet avis ?')) return;
    try {
      await api.delete(`/admin/reviews/${id}`);
      fetchReviews();
    } catch (e) { alert(e?.message || 'Erreur lors de la modification'); }
  };

  const distributionData = stats?.distribution?.map(d => ({
    name: `${d.score}★`,
    count: d.count,
    score: d.score,
  })) || [];

  if (error) return <ErrorState message={error} onRetry={fetchReviews} />;

  return (
    <div className="p-6 max-w-[1400px] mx-auto animate-fade-in">
      <div className="mb-6">
        <p className="text-fg-muted text-sm">Gérer les avis des passagers sur les chauffeurs</p>
      </div>

      {/* KPIs */}
      {stats && (
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 mb-6">
          <KpiCard icon={Star}         label="Note moyenne"     value={`${stats.average}/5`}      color="#f59e0b" />
          <KpiCard icon={MessageSquare} label="Total avis"      value={stats.total}                color="#3b82f6" />
          <KpiCard icon={ThumbsUp}     label="Avis positifs"    value={`${stats.positiveRate}%`}   color="#22c55e" />
          <KpiCard icon={ShieldOff}    label="Avis masqués"     value={stats.hidden}               color="#ef4444" />
        </div>
      )}

      {/* Distribution chart + Filters */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4 mb-5">
        <div className="bg-surface-card border border-line rounded-2xl p-4 lg:col-span-1">
          <p className="text-fg font-semibold text-sm mb-3">Distribution des notes</p>
          <ResponsiveContainer width="100%" height={140}>
            <BarChart data={distributionData} layout="vertical">
              <XAxis type="number" hide />
              <YAxis type="category" dataKey="name" tick={{ fill: '#6b6b80', fontSize: 12 }} axisLine={false} tickLine={false} width={30} />
              <Tooltip contentStyle={{ background: '#111122', border: '1px solid #1e1e3a', borderRadius: 10, fontSize: 12 }} />
              <Bar dataKey="count" radius={[0, 6, 6, 0]} maxBarSize={18} name="Avis">
                {distributionData.map((entry, i) => (
                  <Cell key={i} fill={STAR_COLORS[entry.score - 1]} fillOpacity={0.8} />
                ))}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </div>

        <div className="lg:col-span-2 flex flex-col sm:flex-row sm:items-end gap-3">
          <div className="relative flex-1">
            <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-fg-muted" />
            <input
              className="w-full bg-surface-card border border-line rounded-xl py-2.5 pl-9 pr-4 text-fg text-sm placeholder:text-fg-muted/60 transition-all"
              placeholder="Rechercher par chauffeur, passager ou commentaire..."
              value={search}
              onChange={e => { setSearch(e.target.value); setPage(1); }}
            />
          </div>
          <select
            className="bg-surface-card border border-line rounded-xl px-4 py-2.5 text-fg text-sm cursor-pointer transition-all"
            value={scoreFilter}
            onChange={e => { setScoreFilter(e.target.value); setPage(1); }}
          >
            <option value="">Toutes les notes</option>
            {[5, 4, 3, 2, 1].map(s => <option key={s} value={s}>{s} étoile{s > 1 ? 's' : ''}</option>)}
          </select>
        </div>
      </div>

      {/* Reviews table */}
      <div className="bg-surface-card border border-line rounded-2xl overflow-x-auto">
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b border-line">
              {['Chauffeur', 'Passager', 'Note', 'Tags', 'Commentaire', 'Date', ''].map(h => (
                <th key={h} className="text-left px-4 py-3 text-fg-muted font-medium text-xs uppercase tracking-wider">{h}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {loading ? (
              <tr><td colSpan={7} className="text-center py-12"><div className="loader mx-auto" /></td></tr>
            ) : reviews.length === 0 ? (
              <tr><td colSpan={7} className="text-center py-12 text-fg-muted text-sm">Aucun avis trouvé</td></tr>
            ) : reviews.map(r => (
              <tr key={r.id} className="border-b border-line/30 table-row-hover">
                <td className="px-4 py-3">
                  <div className="flex items-center gap-2.5">
                    <div className="w-7 h-7 rounded-full bg-accent/10 flex items-center justify-center text-accent font-bold text-xs shrink-0">
                      {r.driver?.name?.[0]?.toUpperCase()}
                    </div>
                    <div>
                      <p className="text-fg font-medium text-xs">{r.driver?.name}</p>
                      <p className="text-fg-muted text-xs">⭐ {r.driver?.rating?.toFixed(1)}</p>
                    </div>
                  </div>
                </td>
                <td className="px-4 py-3 text-fg-muted">{r.passenger?.name}</td>
                <td className="px-4 py-3"><StarDisplay score={r.score} /></td>
                <td className="px-4 py-3">
                  <div className="flex flex-wrap gap-1">
                    {r.tags?.slice(0, 2).map(tag => (
                      <span key={tag} className="text-xs px-2 py-0.5 rounded-full bg-info/10 text-info border border-info/20">
                        {TAG_LABELS[tag] || tag}
                      </span>
                    ))}
                    {r.tags?.length > 2 && <span className="text-xs text-fg-muted">+{r.tags.length - 2}</span>}
                  </div>
                </td>
                <td className="px-4 py-3 text-fg-muted text-xs max-w-[200px] truncate">{r.comment || '—'}</td>
                <td className="px-4 py-3 text-fg-muted text-xs">
                  {new Date(r.createdAt).toLocaleDateString('fr-FR', { day: '2-digit', month: 'short' })}
                </td>
                <td className="px-4 py-3">
                  {r.isVisible ? (
                    <button onClick={() => hideReview(r.id)} className="p-1.5 rounded-lg text-fg-muted hover:bg-danger/10 hover:text-danger transition-colors" title="Masquer">
                      <EyeOff size={15} />
                    </button>
                  ) : (
                    <span className="flex items-center gap-1 text-xs text-danger/60"><Eye size={13} /> Masqué</span>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>

        {/* Pagination */}
        {pagination.pages > 1 && (
          <div className="flex items-center justify-between px-4 py-3 border-t border-line">
            <p className="text-fg-muted text-xs">
              Page {pagination.page} sur {pagination.pages} · {pagination.total} avis
            </p>
            <div className="flex gap-1.5">
              {Array.from({ length: Math.min(pagination.pages, 5) }, (_, i) => i + 1).map(p => (
                <button
                  key={p}
                  onClick={() => setPage(p)}
                  className={`w-8 h-8 rounded-lg text-xs font-medium transition-colors ${
                    p === page ? 'bg-accent text-white' : 'text-fg-muted hover:bg-white/5'
                  }`}
                >
                  {p}
                </button>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
