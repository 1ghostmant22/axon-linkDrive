import { useEffect, useState } from 'react';
import { Users, Car, CreditCard, Star, CheckCircle, XCircle, Clock, TrendingUp, Activity } from 'lucide-react';
import { AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, BarChart, Bar } from 'recharts';
import api from '../services/api';
import ErrorState from '../components/ErrorState';
import { SkeletonCard, SkeletonChart } from '../components/Skeleton';

const KpiCard = ({ icon: Icon, label, value, sub, color }) => (
  <div className="bg-surface-card border border-line rounded-2xl p-5 animate-slide-up hover:border-line/80 transition-colors">
    <div className="w-9 h-9 rounded-xl flex items-center justify-center mb-3" style={{ background: `${color}15` }}>
      <Icon size={18} style={{ color }} />
    </div>
    <p className="text-2xl font-bold text-fg tracking-tight">{value}</p>
    <p className="text-sm text-fg-muted mt-1">{label}</p>
    {sub && <p className="text-xs text-fg-muted mt-0.5">{sub}</p>}
  </div>
);

const StatCard = ({ icon: Icon, value, label, color }) => (
  <div className="bg-surface-card border border-line rounded-2xl p-4 flex items-center gap-3 animate-slide-up">
    <div className="w-10 h-10 rounded-xl flex items-center justify-center shrink-0" style={{ background: `${color}15` }}>
      <Icon size={18} style={{ color }} />
    </div>
    <div>
      <p className="text-lg font-bold text-fg">{value}</p>
      <p className="text-xs text-fg-muted">{label}</p>
    </div>
  </div>
);

const chartTooltipStyle = {
  contentStyle: { background: '#111122', border: '1px solid #1e1e3a', borderRadius: 10, fontSize: 12 },
  itemStyle: { color: '#eeeef5' },
  labelStyle: { color: '#6b6b80' },
};

export default function Dashboard() {
  const [data, setData] = useState(null);
  const [revenue, setRevenue] = useState([]);
  const [activity, setActivity] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const fetchData = () => {
    setLoading(true);
    setError(null);
    Promise.all([api.get('/admin/dashboard'), api.get('/admin/revenue?months=6'), api.get('/admin/activity')])
      .then(([dash, rev, act]) => { setData(dash.data); setRevenue(rev.data); setActivity(act.data || []); })
      .catch((err) => setError(err.message || 'Erreur de chargement'))
      .finally(() => setLoading(false));
  };

  useEffect(() => { fetchData(); }, []);

  // Rafraîchissement automatique toutes les 30s
  useEffect(() => {
    if (!data) return;
    const interval = setInterval(() => {
      api.get('/admin/dashboard')
        .then(res => setData(res.data))
        .catch(() => {});
    }, 30000);
    return () => clearInterval(interval);
  }, [data]);

  if (loading) return (
    <div className="p-6 max-w-[1400px] mx-auto">
      <div className="h-4 w-60 bg-line/30 rounded mb-6" />
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 mb-6">{Array.from({ length: 4 }).map((_, i) => <SkeletonCard key={i} />)}</div>
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 mb-6"><SkeletonChart /><SkeletonChart /></div>
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">{Array.from({ length: 4 }).map((_, i) => <SkeletonCard key={i} />)}</div>
    </div>
  );
  if (error) return <ErrorState message={error} onRetry={fetchData} />;
  if (!data) return null;

  const { users, subscriptions, rides, quality, realtime } = data;

  return (
    <div className="p-6 max-w-[1400px] mx-auto animate-fade-in">
      <div className="flex items-center justify-between mb-6">
        <p className="text-fg-muted text-sm">Vue d'ensemble de la plateforme</p>
        <div className="flex items-center gap-2 text-xs text-fg-muted">
          <span className="relative flex h-2 w-2">
            <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-success opacity-75"></span>
            <span className="relative inline-flex rounded-full h-2 w-2 bg-success"></span>
          </span>
          Données en direct
        </div>
      </div>

      {/* Temps réel */}
      {realtime && (
        <div className="flex gap-3 mb-4">
          <div className="flex items-center gap-2 px-4 py-2 bg-surface-card border border-success/20 rounded-xl text-xs">
            <span className="relative flex h-2 w-2">
              <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-success opacity-75"></span>
              <span className="relative inline-flex rounded-full h-2 w-2 bg-success"></span>
            </span>
            <span className="text-success font-semibold">{realtime.onlineDrivers}</span>
            <span className="text-fg-muted">chauffeurs en ligne</span>
          </div>
          <div className="flex items-center gap-2 px-4 py-2 bg-surface-card border border-warning/20 rounded-xl text-xs">
            <Clock size={12} className="text-warning" />
            <span className="text-warning font-semibold">{realtime.pendingRides}</span>
            <span className="text-fg-muted">courses en attente</span>
          </div>
        </div>
      )}

      {/* KPIs */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4 mb-6">
        <KpiCard icon={Users}      label="Utilisateurs"         value={users.total}                             sub={`${users.drivers} chauffeurs · ${users.passengers} passagers`} color="#3b82f6" />
        <KpiCard icon={CreditCard} label="Abonnements actifs"   value={subscriptions.active}                    sub={`${subscriptions.revenueThisMonth?.toLocaleString()} FCFA ce mois`} color="#22c55e" />
        <KpiCard icon={Car}        label="Courses ce mois"      value={rides.thisMonth}                         sub={`${rides.completionRate}% complétées`} color="#E8593C" />
        <KpiCard icon={TrendingUp} label="Projection mensuelle" value={`${(subscriptions.estimatedMonthlyRecurring || 0).toLocaleString()} F`} sub="Revenus récurrents estimés" color="#8b5cf6" />
        <KpiCard icon={Star}       label="Note moy. chauffeurs" value={`${quality.avgDriverRating}/5`}         sub="Toutes évaluations" color="#f59e0b" />
      </div>

      {/* Charts */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 mb-6">
        <div className="bg-surface-card border border-line rounded-2xl p-5">
          <p className="text-fg font-semibold text-sm mb-4">Revenus abonnements</p>
          <ResponsiveContainer width="100%" height={220}>
            <AreaChart data={revenue}>
              <defs>
                <linearGradient id="revGrad" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#E8593C" stopOpacity={0.25} />
                  <stop offset="100%" stopColor="#E8593C" stopOpacity={0} />
                </linearGradient>
              </defs>
              <CartesianGrid strokeDasharray="3 3" stroke="#1e1e3a" />
              <XAxis dataKey="month" tick={{ fill: '#6b6b80', fontSize: 11 }} axisLine={false} tickLine={false} />
              <YAxis tick={{ fill: '#6b6b80', fontSize: 11 }} axisLine={false} tickLine={false} />
              <Tooltip formatter={(v) => [`${v.toLocaleString()} FCFA`, 'Revenus']} {...chartTooltipStyle} />
              <Area type="monotone" dataKey="revenue" stroke="#E8593C" fill="url(#revGrad)" strokeWidth={2} dot={false} />
            </AreaChart>
          </ResponsiveContainer>
        </div>

        <div className="bg-surface-card border border-line rounded-2xl p-5">
          <p className="text-fg font-semibold text-sm mb-4">Nouveaux chauffeurs / mois</p>
          <ResponsiveContainer width="100%" height={220}>
            <BarChart data={revenue}>
              <CartesianGrid strokeDasharray="3 3" stroke="#1e1e3a" />
              <XAxis dataKey="month" tick={{ fill: '#6b6b80', fontSize: 11 }} axisLine={false} tickLine={false} />
              <YAxis tick={{ fill: '#6b6b80', fontSize: 11 }} axisLine={false} tickLine={false} />
              <Tooltip {...chartTooltipStyle} />
              <Bar dataKey="newDrivers" fill="#f59e0b" radius={[6, 6, 0, 0]} name="Nouveaux chauffeurs" maxBarSize={40} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>

      {/* Bottom: Stats + Activity */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        <div className="lg:col-span-2 grid grid-cols-2 gap-3">
          <StatCard icon={CheckCircle} value={rides.completed}  label="Courses terminées"  color="#22c55e" />
          <StatCard icon={XCircle}     value={rides.cancelled}  label="Courses annulées"   color="#ef4444" />
          <StatCard icon={Clock}       value={rides.pending}    label="En attente"          color="#3b82f6" />
          <StatCard icon={TrendingUp}  value={`${subscriptions.revenueTotal?.toLocaleString()} F`} label="Revenus total" color="#E8593C" />
        </div>

        {/* Journal d'activité */}
        <div className="bg-surface-card border border-line rounded-2xl p-4">
          <div className="flex items-center gap-2 mb-3">
            <Activity size={15} className="text-accent" />
            <p className="text-fg font-semibold text-sm">Activité récente</p>
          </div>
          <div className="space-y-2.5 max-h-[200px] overflow-y-auto">
            {activity.length === 0 ? (
              <p className="text-fg-muted text-xs text-center py-4">Aucune activité</p>
            ) : activity.map((evt, i) => {
              const emoji = evt.type === 'ride' ? '🚗' : evt.type === 'payment' ? '💳' : '⭐';
              const ago = Math.round((Date.now() - new Date(evt.time)) / 60000);
              const timeLabel = ago < 60 ? `${ago}min` : ago < 1440 ? `${Math.round(ago/60)}h` : `${Math.round(ago/1440)}j`;
              return (
                <div key={i} className="flex items-start gap-2.5">
                  <span className="text-sm mt-0.5 shrink-0">{emoji}</span>
                  <div className="flex-1 min-w-0">
                    <p className="text-fg text-xs leading-4 truncate">{evt.text}</p>
                    <p className="text-fg-muted text-xs">il y a {timeLabel}</p>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}
