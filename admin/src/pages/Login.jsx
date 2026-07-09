import { useState } from 'react';
import { Phone, Lock, Eye, EyeOff, ArrowRight } from 'lucide-react';
import api from '../services/api';

function BrandPanel() {
  return (
    <div
      className="relative hidden lg:flex flex-col justify-between overflow-hidden p-12"
      style={{ width: '400px', minWidth: '400px', background: '#0b0b14' }}
    >
      {/* Glow orbs */}
      <div className="absolute top-[-100px] left-[-100px] w-[350px] h-[350px] rounded-full bg-accent/10 blur-[120px] pointer-events-none" />
      <div className="absolute bottom-[-80px] right-[-80px] w-[280px] h-[280px] rounded-full bg-accent/8 blur-[90px] pointer-events-none" />

      {/* Subtle grid */}
      <div
        className="absolute inset-0 opacity-[0.025]"
        style={{
          backgroundImage: `linear-gradient(#E8593C 1px, transparent 1px), linear-gradient(90deg, #E8593C 1px, transparent 1px)`,
          backgroundSize: '36px 36px',
        }}
      />

      {/* Logo */}
      <div className="relative z-10">
        <div className="flex items-center gap-3">
          <div className="w-11 h-11 rounded-2xl bg-accent/15 border border-accent/20 flex items-center justify-center">
            <span className="text-accent font-black text-xl">A</span>
          </div>
          <div>
            <div className="flex items-baseline gap-0">
              <span className="text-accent font-black text-[1.5rem] tracking-tight leading-none">AXON</span>
              <span className="text-fg font-black text-[1.5rem] tracking-tight leading-none">LINK</span>
            </div>
            <p className="text-fg-muted text-[0.65rem] tracking-[0.18em] uppercase font-semibold mt-0.5">Drive Admin</p>
          </div>
        </div>
      </div>

      {/* Center message */}
      <div className="relative z-10 space-y-6">
        <h2 className="text-fg font-bold text-[1.7rem] leading-[1.25]">
          Gérez votre<br />
          <span className="text-accent">plateforme</span><br />
          en toute confiance
        </h2>
        <p className="text-fg-muted text-sm leading-relaxed max-w-[260px]">
          Supervisez les courses, chauffeurs et revenus depuis un espace d'administration sécurisé.
        </p>

        {/* Feature chips */}
        <div className="flex flex-col gap-2.5">
          {[
            { dot: 'bg-accent',   text: 'Courses en temps réel' },
            { dot: 'bg-success',  text: 'Chauffeurs & documents' },
            { dot: 'bg-info',     text: 'Analytics & revenus' },
          ].map(({ dot, text }) => (
            <div key={text} className="flex items-center gap-2.5">
              <span className={`w-1.5 h-1.5 rounded-full ${dot} shrink-0`} />
              <span className="text-fg-muted text-xs">{text}</span>
            </div>
          ))}
        </div>
      </div>

      {/* Footer */}
      <div className="relative z-10">
        <p className="text-fg-muted/25 text-xs">© 2026 Axon Link Drive</p>
      </div>
    </div>
  );
}

export default function Login({ onLogin }) {
  const [phone,    setPhone]    = useState('');
  const [password, setPassword] = useState('');
  const [showPwd,  setShowPwd]  = useState(false);
  const [loading,  setLoading]  = useState(false);
  const [error,    setError]    = useState('');

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!phone || !password) return setError('Tous les champs sont requis');
    setLoading(true);
    setError('');
    try {
      const res = await api.post('/auth/login-password', { phone, password });
      if (res.success) {
        if (res.user?.role !== 'ADMIN') {
          setError('Accès réservé aux administrateurs');
          return;
        }
        localStorage.setItem('admin_token', res.token);
        onLogin(res.user);
      } else {
        setError(res.message || 'Identifiants incorrects');
      }
    } catch (err) {
      setError(err.message || 'Erreur de connexion');
    } finally { setLoading(false); }
  };

  return (
    <div className="min-h-screen bg-surface flex items-center justify-center p-4">
      <div className="w-full max-w-[740px] flex rounded-3xl border border-line overflow-hidden shadow-2xl shadow-black/50 animate-fade-in">

        <BrandPanel />

        {/* Right — form */}
        <div className="flex-1 bg-surface-card p-10 flex flex-col justify-center">

          {/* Mobile-only logo */}
          <div className="flex items-center gap-2 mb-10 lg:hidden">
            <div className="w-9 h-9 rounded-xl bg-accent/15 flex items-center justify-center">
              <span className="text-accent font-black">A</span>
            </div>
            <span className="text-accent font-black text-lg tracking-tight">AXON</span>
            <span className="text-fg font-black text-lg tracking-tight">LINK</span>
          </div>

          <div className="mb-8">
            <h1 className="text-fg font-bold text-2xl mb-1">Connexion</h1>
            <p className="text-fg-muted text-sm">Espace administrateur</p>
          </div>

          {error && (
            <div className="flex items-center gap-3 bg-danger/8 border border-danger/20 rounded-2xl px-4 py-3 mb-6 animate-slide-up">
              <span className="text-danger text-sm shrink-0">⚠</span>
              <p className="text-danger text-sm">{error}</p>
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-5">
            {/* Phone */}
            <div className="space-y-1.5">
              <label className="block text-fg-muted text-xs font-semibold uppercase tracking-widest">
                Téléphone
              </label>
              <div className="relative">
                <Phone size={14} className="absolute left-4 top-1/2 -translate-y-1/2 text-fg-muted/40 pointer-events-none" />
                <input
                  type="tel"
                  className="w-full bg-surface border border-line rounded-2xl pl-10 pr-4 py-3.5 text-fg text-sm placeholder:text-fg-muted/30 focus:border-accent focus:outline-none transition-colors"
                  placeholder="+227 XX XX XX XX"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  autoFocus
                  autoComplete="username"
                />
              </div>
            </div>

            {/* Password */}
            <div className="space-y-1.5">
              <label className="block text-fg-muted text-xs font-semibold uppercase tracking-widest">
                Mot de passe
              </label>
              <div className="relative">
                <Lock size={14} className="absolute left-4 top-1/2 -translate-y-1/2 text-fg-muted/40 pointer-events-none" />
                <input
                  type={showPwd ? 'text' : 'password'}
                  className="w-full bg-surface border border-line rounded-2xl pl-10 pr-12 py-3.5 text-fg text-sm placeholder:text-fg-muted/30 focus:border-accent focus:outline-none transition-colors"
                  placeholder="••••••••"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  autoComplete="current-password"
                />
                <button
                  type="button"
                  onClick={() => setShowPwd(v => !v)}
                  className="absolute right-4 top-1/2 -translate-y-1/2 text-fg-muted/40 hover:text-fg-muted transition-colors"
                >
                  {showPwd ? <EyeOff size={14} /> : <Eye size={14} />}
                </button>
              </div>
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full bg-accent hover:bg-accent-dark active:scale-[0.99] text-white font-semibold py-3.5 rounded-2xl transition-all duration-200 disabled:opacity-50 flex items-center justify-center gap-2 mt-2 group"
            >
              {loading ? (
                <>
                  <span className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                  Connexion en cours…
                </>
              ) : (
                <>
                  Se connecter
                  <ArrowRight size={15} className="group-hover:translate-x-0.5 transition-transform" />
                </>
              )}
            </button>
          </form>

          <p className="text-center text-fg-muted/25 text-xs mt-10">Axon Link Drive v1.0.0</p>
        </div>
      </div>
    </div>
  );
}
