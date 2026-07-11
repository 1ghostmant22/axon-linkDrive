import { useEffect, useState } from 'react';
import { RefreshCw, TrendingUp, CheckCircle, XCircle, DollarSign } from 'lucide-react';
import {
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer,
  AreaChart, Area, Cell,
} from 'recharts';
import api from '../services/api';
import ErrorState from '../components/ErrorState';

const VEHICLE_COLORS = { MOTO: '#f59e0b', TRICYCLE: '#3b82f6', SEDAN: '#22c55e', SUV: '#8b5cf6', MINIVAN: '#E8593C' };

const chartStyle = {
  contentStyle: { background: '#111122', border: '1px solid #1e1e3a', borderRadius: 10, fontSize: 12 },
  itemStyle: { color: '#eeeef5' },
  labelStyle: { color: '#6b6b80' },
};

const KpiMini = ({ icon: Icon, label, value, color }) => (
  <div className="bg-surface-card border border-line rounded-2xl p-5 flex items-center gap-4">
    <div className="w-10 h-10 rounded-xl flex items-center justify-center shrink-0" style={{ background: `${color}18` }}>
      <Icon size={18} style={{ color }} />
    </div>
    <div>
      <div className="text-xl font-bold text-fg">{value}</div>
      <div className="text-fg-muted text-xs">{label}</div>
    </div>
  </div>
);

export default function Analytics() {
  const [data, setData]       = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError]     = useState(null);

  const fetchData = async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await api.get('/admin/analytics');
      setData(res.data);
    } catch (e) {
      setError(e?.message || 'Impossible de charger les analytics');
    } finally { setLoading(false); }
  };

  useEffect(() => { fetchData(); }, []);

  if (loading) return <div className="flex items-center justify-center h-64"><div className="loader" /></div>;
  if (error)   return <ErrorState message={error} onRetry={fetchData} />;
  if (!data)   return null;

  const { summary, byHour, byDay, byVehicle, daily } = data;
  const peakHour = [...byHour].sort((a, b) => b.count - a.count)[0];

  return (
    <div className="p-6 max-w-[1400px] mx-auto animate-fade-in">
      {/* Header */}
      <div className="flex items-center justify-between mb-6">
        <p className="text-fg-muted text-sm">30 derniers jours</p>
        <button onClick={fetchData} className="flex items-center gap-2 px-3 py-2 rounded-xl border border-line text-fg-muted text-xs hover:text-fg">
          <RefreshCw size={13} /> Actualiser
        </button>
      </div>

      {/* KPIs */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 mb-6">
        <KpiMini icon={TrendingUp}  label="Courses totales (30j)"   value={summary.total}                color="#3b82f6" />
        <KpiMini icon={CheckCircle} label="Courses complétées"       value={`${summary.completed} (${summary.convRate}%)`} color="#22c55e" />
        <KpiMini icon={XCircle}     label="Courses annulées"         value={summary.cancelled}            color="#E74C3C" />
        <KpiMini icon={DollarSign}  label="Prix moyen final"         value={`${summary.avgPrice.toLocaleString()} F`} color="#f59e0b" />
      </div>

      {/* Volume quotidien + Répartition par heure */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 mb-4">
        <div className="bg-surface-card border border-line rounded-2xl p-5">
          <p className="text-fg font-semibold text-sm mb-1">Volume quotidien (14 jours)</p>
          <p className="text-fg-muted text-xs mb-4">Courses totales vs complétées</p>
          <ResponsiveContainer width="100%" height={220}>
            <AreaChart data={daily}>
              <defs>
                <linearGradient id="totalGrad" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#3b82f6" stopOpacity={0.3} />
                  <stop offset="100%" stopColor="#3b82f6" stopOpacity={0} />
                </linearGradient>
                <linearGradient id="compGrad" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#22c55e" stopOpacity={0.3} />
                  <stop offset="100%" stopColor="#22c55e" stopOpacity={0} />
                </linearGradient>
              </defs>
              <CartesianGrid strokeDasharray="3 3" stroke="#1e1e3a" />
              <XAxis dataKey="date" tick={{ fill: '#6b6b80', fontSize: 10 }} axisLine={false} tickLine={false} />
              <YAxis tick={{ fill: '#6b6b80', fontSize: 10 }} axisLine={false} tickLine={false} />
              <Tooltip {...chartStyle} />
              <Area type="monotone" dataKey="total"     name="Total"      stroke="#3b82f6" fill="url(#totalGrad)" strokeWidth={2} dot={false} />
              <Area type="monotone" dataKey="completed" name="Complétées" stroke="#22c55e" fill="url(#compGrad)"  strokeWidth={2} dot={false} />
            </AreaChart>
          </ResponsiveContainer>
        </div>

        <div className="bg-surface-card border border-line rounded-2xl p-5">
          <div className="flex items-start justify-between mb-1">
            <p className="text-fg font-semibold text-sm">Courses par heure</p>
            {peakHour && <span className="text-xs bg-accent/10 text-accent px-2 py-0.5 rounded-full">Pic : {peakHour.hour}h</span>}
          </div>
          <p className="text-fg-muted text-xs mb-4">Distribution sur 24h</p>
          <ResponsiveContainer width="100%" height={220}>
            <BarChart data={byHour}>
              <CartesianGrid strokeDasharray="3 3" stroke="#1e1e3a" />
              <XAxis dataKey="hour" tick={{ fill: '#6b6b80', fontSize: 9 }} axisLine={false} tickLine={false} tickFormatter={h => `${h}h`} />
              <YAxis tick={{ fill: '#6b6b80', fontSize: 10 }} axisLine={false} tickLine={false} />
              <Tooltip {...chartStyle} formatter={v => [v, 'Courses']} labelFormatter={h => `${h}h00`} />
              <Bar dataKey="count" name="Courses" radius={[3, 3, 0, 0]} maxBarSize={20}>
                {byHour.map((entry, i) => (
                  <Cell key={i} fill={entry.count === peakHour?.count ? '#E8593C' : '#3b82f6'} fillOpacity={0.7} />
                ))}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>

      {/* Répartition par jour + par véhicule */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div className="bg-surface-card border border-line rounded-2xl p-5">
          <p className="text-fg font-semibold text-sm mb-4">Courses par jour de la semaine</p>
          <ResponsiveContainer width="100%" height={200}>
            <BarChart data={byDay}>
              <CartesianGrid strokeDasharray="3 3" stroke="#1e1e3a" />
              <XAxis dataKey="day" tick={{ fill: '#6b6b80', fontSize: 11 }} axisLine={false} tickLine={false} />
              <YAxis tick={{ fill: '#6b6b80', fontSize: 10 }} axisLine={false} tickLine={false} />
              <Tooltip {...chartStyle} formatter={v => [v, 'Courses']} />
              <Bar dataKey="count" name="Courses" fill="#8b5cf6" fillOpacity={0.8} radius={[4, 4, 0, 0]} maxBarSize={40} />
            </BarChart>
          </ResponsiveContainer>
        </div>

        <div className="bg-surface-card border border-line rounded-2xl p-5">
          <p className="text-fg font-semibold text-sm mb-4">Répartition par type de véhicule</p>
          {byVehicle.length === 0 ? (
            <div className="flex items-center justify-center h-40 text-fg-muted text-sm">Aucune donnée</div>
          ) : (
            <div className="space-y-3 pt-2">
              {byVehicle.sort((a, b) => b.count - a.count).map(({ type, count }) => {
                const total = byVehicle.reduce((s, v) => s + v.count, 0);
                const pct = total > 0 ? Math.round((count / total) * 100) : 0;
                const color = VEHICLE_COLORS[type] || '#8A8A9A';
                return (
                  <div key={type}>
                    <div className="flex justify-between text-xs mb-1">
                      <span className="text-fg font-medium">{type}</span>
                      <span className="text-fg-muted">{count} courses · {pct}%</span>
                    </div>
                    <div className="h-2 bg-line/40 rounded-full overflow-hidden">
                      <div className="h-full rounded-full transition-all" style={{ width: `${pct}%`, backgroundColor: color }} />
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
