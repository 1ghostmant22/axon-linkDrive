import { useState } from 'react';
import api from '../services/api';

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
      <div className="w-full max-w-sm">
        {/* Logo */}
        <div className="text-center mb-10">
          <div className="inline-flex items-center gap-2 mb-2">
            <div className="w-10 h-10 rounded-xl bg-accent/15 flex items-center justify-center">
              <span className="text-accent font-extrabold text-lg">A</span>
            </div>
            <div>
              <span className="text-accent font-bold text-xl tracking-tight">AXON</span>
              <span className="text-fg font-bold text-xl tracking-tight">LINK</span>
            </div>
          </div>
          <p className="text-fg-muted text-sm">Administration Drive</p>
        </div>

        {/* Card */}
        <div className="bg-surface-card border border-line rounded-2xl p-6">
          <h2 className="text-fg font-semibold text-lg mb-1">Connexion</h2>
          <p className="text-fg-muted text-sm mb-6">Accès réservé aux administrateurs</p>

          {error && (
            <div className="bg-danger/10 border border-danger/20 rounded-xl px-4 py-3 mb-4">
              <p className="text-danger text-sm">{error}</p>
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label className="block text-fg-muted text-xs mb-1.5 font-medium uppercase tracking-wide">
                Numéro de téléphone
              </label>
              <input
                type="tel"
                className="w-full bg-surface border border-line rounded-xl px-4 py-3 text-fg text-sm placeholder:text-fg-muted/50 focus:border-accent focus:outline-none transition-colors"
                placeholder="+227 XX XX XX XX"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                autoFocus
                autoComplete="username"
              />
            </div>

            <div>
              <label className="block text-fg-muted text-xs mb-1.5 font-medium uppercase tracking-wide">
                Mot de passe
              </label>
              <div className="relative">
                <input
                  type={showPwd ? 'text' : 'password'}
                  className="w-full bg-surface border border-line rounded-xl px-4 py-3 pr-12 text-fg text-sm placeholder:text-fg-muted/50 focus:border-accent focus:outline-none transition-colors"
                  placeholder="••••••••"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  autoComplete="current-password"
                />
                <button
                  type="button"
                  onClick={() => setShowPwd(v => !v)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-fg-muted hover:text-fg transition-colors text-base"
                >
                  {showPwd ? '🙈' : '👁️'}
                </button>
              </div>
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full bg-accent hover:bg-accent-dark text-white font-semibold py-3 rounded-xl transition-colors disabled:opacity-50 mt-2"
            >
              {loading ? 'Connexion...' : 'Se connecter'}
            </button>
          </form>
        </div>

        <p className="text-center text-fg-muted/40 text-xs mt-8">Axon Link Drive v1.0.0</p>
      </div>
    </div>
  );
}
