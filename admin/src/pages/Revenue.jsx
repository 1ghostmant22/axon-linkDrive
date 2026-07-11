import { useEffect, useState } from 'react';
import { Wallet, TrendingUp, ArrowUpRight, ArrowDownRight, Receipt, Calendar, Download } from 'lucide-react';
import { AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, BarChart, Bar } from 'recharts';
import api from '../services/api';
import ErrorState from '../components/ErrorState';

const KpiCard = ({ icon: Icon, label, value, sub, color, trend }) => (
  <div className="bg-surface-card border border-line rounded-2xl p-5 animate-slide-up">
    <div className="flex items-start justify-between mb-3">
      <div className="w-9 h-9 rounded-xl flex items-center justify-center" style={{ background: `${color}15` }}>
        <Icon size={17} style={{ color }} />
      </div>
      {trend !== undefined && (
        <span className={`flex items-center gap-0.5 text-xs font-medium px-2 py-0.5 rounded-full ${
          trend >= 0 ? 'bg-success/10 text-success' : 'bg-danger/10 text-danger'
        }`}>
          {trend >= 0 ? <ArrowUpRight size={12} /> : <ArrowDownRight size={12} />}
          {Math.abs(trend)}%
        </span>
      )}
    </div>
    <p className="text-2xl font-bold text-fg tracking-tight">{value}</p>
    <p className="text-xs text-fg-muted mt-1">{label}</p>
    {sub && <p className="text-xs text-fg-muted mt-0.5">{sub}</p>}
  </div>
);

const chartTooltipStyle = {
  contentStyle: { background: '#111122', border: '1px solid #1e1e3a', borderRadius: 10, fontSize: 12 },
  itemStyle: { color: '#eeeef5' },
  labelStyle: { color: '#6b6b80' },
};

export default function Revenue() {
  const [data, setData]         = useState(null);
  const [settings, setSettings] = useState(null);
  const [loading, setLoading]   = useState(true);
  const [error, setError]       = useState(null);

  const fetchData = () => {
    setLoading(true); setError(null);
    Promise.all([
      api.get('/admin/revenue/details?months=12'),
      api.get('/admin/settings'),
    ])
      .then(([rev, sett]) => {
        setData(rev.data);
        const map = {};
        for (const s of (sett.data?.settings || [])) map[s.key] = parseFloat(s.value) || s.value;
        setSettings(map);
      })
      .catch(err => setError(err.message || 'Erreur'))
      .finally(() => setLoading(false));
  };

  useEffect(() => { fetchData(); }, []);

  if (loading) return <div className="flex items-center justify-center h-full"><div className="loader" /></div>;
  if (error) return <ErrorState message={error} onRetry={fetchData} />;
  if (!data) return null;

  const { summary, planBreakdown, monthly, recentPayments } = data;
  const weeklyPrice  = settings?.weekly_subscription_price  || 1500;
  const monthlyPrice = settings?.monthly_subscription_price || 5000;
  const totalPlanCount = planBreakdown.weekly.count + planBreakdown.monthly.count;
  const weeklyPct = totalPlanCount > 0 ? Math.round((planBreakdown.weekly.count / totalPlanCount) * 100) : 0;
  const monthlyPct = 100 - weeklyPct;

  return (
    <div className="p-6 max-w-[1400px] mx-auto animate-fade-in">
      <div className="flex items-center justify-between mb-6">
        <p className="text-fg-muted text-sm">Suivi des abonnements et paiements MyNita</p>
        <a
          href={`${import.meta.env.VITE_API_URL || 'http://localhost:5000/api/v1'}/admin/export/revenue`}
          target="_blank"
          rel="noreferrer"
          className="flex items-center gap-2 px-4 py-2 rounded-xl bg-surface-card border border-line text-fg-muted text-sm hover:text-fg hover:border-accent/30 transition-all"
        >
          <Download size={14} /> Export CSV
        </a>
      </div>

      {/* KPIs */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 mb-6">
        <KpiCard icon={Wallet}     label="Revenus total"           value={`${summary.totalRevenue.toLocaleString()} F`} color="#E8593C" />
        <KpiCard icon={TrendingUp} label="Revenus ce mois"         value={`${summary.revenueThisMonth.toLocaleString()} F`} color="#22c55e" trend={summary.growth} />
        <KpiCard icon={Receipt}    label="Transactions ce mois"    value={summary.transactionsThisMonth} color="#3b82f6" />
        <KpiCard icon={Calendar}   label="Répartition plans"       value={`${weeklyPct}% / ${monthlyPct}%`} sub="Hebdo / Mensuel" color="#f59e0b" />
      </div>

      {/* Charts */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4 mb-6">
        {/* Revenue chart */}
        <div className="lg:col-span-2 bg-surface-card border border-line rounded-2xl p-5">
          <p className="text-fg font-semibold text-sm mb-4">Évolution des revenus (FCFA)</p>
          <ResponsiveContainer width="100%" height={260}>
            <AreaChart data={monthly}>
              <defs>
                <linearGradient id="revDetailGrad" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#E8593C" stopOpacity={0.3} />
                  <stop offset="100%" stopColor="#E8593C" stopOpacity={0} />
                </linearGradient>
              </defs>
              <CartesianGrid strokeDasharray="3 3" stroke="#1e1e3a" />
              <XAxis dataKey="month" tick={{ fill: '#6b6b80', fontSize: 11 }} axisLine={false} tickLine={false} />
              <YAxis tick={{ fill: '#6b6b80', fontSize: 11 }} axisLine={false} tickLine={false} />
              <Tooltip formatter={(v) => [`${v.toLocaleString()} FCFA`, 'Revenus']} {...chartTooltipStyle} />
              <Area type="monotone" dataKey="revenue" stroke="#E8593C" fill="url(#revDetailGrad)" strokeWidth={2.5} dot={{ fill: '#E8593C', r: 3 }} activeDot={{ r: 5, fill: '#E8593C' }} />
            </AreaChart>
          </ResponsiveContainer>
        </div>

        {/* Plan breakdown */}
        <div className="bg-surface-card border border-line rounded-2xl p-5 flex flex-col">
          <p className="text-fg font-semibold text-sm mb-4">Répartition par plan</p>

          <div className="flex-1 flex flex-col justify-center gap-5">
            {/* Weekly */}
            <div>
              <div className="flex justify-between text-xs mb-1.5">
                <span className="text-fg font-medium">Hebdomadaire</span>
                <span className="text-fg-muted">{planBreakdown.weekly.count} paiements</span>
              </div>
              <div className="h-2.5 bg-line/50 rounded-full overflow-hidden">
                <div className="h-full bg-info rounded-full transition-all duration-500" style={{ width: `${weeklyPct}%` }} />
              </div>
              <p className="text-xs text-fg-muted mt-1">{planBreakdown.weekly.revenue.toLocaleString()} FCFA · {weeklyPrice.toLocaleString()} F/sem</p>
            </div>

            {/* Monthly */}
            <div>
              <div className="flex justify-between text-xs mb-1.5">
                <span className="text-fg font-medium">Mensuel</span>
                <span className="text-fg-muted">{planBreakdown.monthly.count} paiements</span>
              </div>
              <div className="h-2.5 bg-line/50 rounded-full overflow-hidden">
                <div className="h-full bg-accent rounded-full transition-all duration-500" style={{ width: `${monthlyPct}%` }} />
              </div>
              <p className="text-xs text-fg-muted mt-1">{planBreakdown.monthly.revenue.toLocaleString()} FCFA · {monthlyPrice.toLocaleString()} F/mois</p>
            </div>
          </div>

          <div className="mt-4 pt-4 border-t border-line">
            <div className="flex justify-between text-xs">
              <span className="text-fg-muted">Total encaissé</span>
              <span className="text-fg font-semibold">{summary.totalRevenue.toLocaleString()} FCFA</span>
            </div>
          </div>
        </div>
      </div>

      {/* Transactions chart */}
      <div className="bg-surface-card border border-line rounded-2xl p-5 mb-6">
        <p className="text-fg font-semibold text-sm mb-4">Transactions par mois</p>
        <ResponsiveContainer width="100%" height={180}>
          <BarChart data={monthly}>
            <CartesianGrid strokeDasharray="3 3" stroke="#1e1e3a" />
            <XAxis dataKey="month" tick={{ fill: '#6b6b80', fontSize: 11 }} axisLine={false} tickLine={false} />
            <YAxis tick={{ fill: '#6b6b80', fontSize: 11 }} axisLine={false} tickLine={false} />
            <Tooltip {...chartTooltipStyle} />
            <Bar dataKey="transactions" fill="#3b82f6" radius={[6, 6, 0, 0]} name="Transactions" maxBarSize={36} />
          </BarChart>
        </ResponsiveContainer>
      </div>

      {/* Recent payments */}
      <div className="bg-surface-card border border-line rounded-2xl overflow-x-auto">
        <div className="px-5 py-4 border-b border-line">
          <p className="text-fg font-semibold text-sm">Derniers paiements</p>
        </div>
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b border-line">
              {['Chauffeur', 'Téléphone', 'Plan', 'Montant', 'Référence', 'Date'].map(h => (
                <th key={h} className="text-left px-4 py-3 text-fg-muted font-medium text-xs uppercase tracking-wider">{h}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {recentPayments.length === 0 ? (
              <tr><td colSpan={6} className="text-center py-12 text-fg-muted text-sm">Aucun paiement</td></tr>
            ) : recentPayments.map(p => (
              <tr key={p.id} className="border-b border-line/30 table-row-hover">
                <td className="px-4 py-3">
                  <div className="flex items-center gap-2.5">
                    <div className="w-7 h-7 rounded-full bg-accent/10 flex items-center justify-center text-accent font-bold text-xs shrink-0">
                      {p.driverName?.[0]?.toUpperCase()}
                    </div>
                    <span className="text-fg font-medium">{p.driverName}</span>
                  </div>
                </td>
                <td className="px-4 py-3 text-fg-muted">{p.driverPhone}</td>
                <td className="px-4 py-3">
                  <span className={`text-xs px-2.5 py-1 rounded-full font-medium border ${
                    p.plan === 'MONTHLY'
                      ? 'bg-accent/10 text-accent border-accent/20'
                      : 'bg-info/10 text-info border-info/20'
                  }`}>
                    {p.plan === 'MONTHLY' ? 'Mensuel' : 'Hebdo'}
                  </span>
                </td>
                <td className="px-4 py-3 text-fg font-semibold">{p.amount.toLocaleString()} F</td>
                <td className="px-4 py-3 text-fg-muted text-xs font-mono">{p.reference || '—'}</td>
                <td className="px-4 py-3 text-fg-muted text-xs">
                  {p.paidAt ? new Date(p.paidAt).toLocaleDateString('fr-FR', { day: '2-digit', month: 'short', year: 'numeric' }) : '—'}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
