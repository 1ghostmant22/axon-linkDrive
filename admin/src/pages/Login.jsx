import { useState } from 'react';
import api from '../services/api';

export default function Login({ onLogin }) {
  const [phone, setPhone]       = useState('');
  const [code, setCode]         = useState('');
  const [step, setStep]         = useState('phone'); // 'phone' | 'otp'
  const [loading, setLoading]   = useState(false);
  const [error, setError]       = useState('');
  const [devCode, setDevCode]   = useState('');

  const sendOtp = async (e) => {
    e.preventDefault();
    if (!phone) return setError('Numéro requis');
    setLoading(true);
    setError('');
    try {
      const res = await api.post('/auth/send-otp', { phone });
      if (res.success) {
        setStep('otp');
        if (res.devCode) setDevCode(res.devCode);
      } else {
        setError(res.message || 'Erreur');
      }
    } catch (err) {
      setError(err.message || 'Erreur de connexion');
    } finally { setLoading(false); }
  };

  const verifyOtp = async (e) => {
    e.preventDefault();
    if (!code) return setError('Code requis');
    setLoading(true);
    setError('');
    try {
      const res = await api.post('/auth/verify-otp', { phone, code });
      if (res.success) {
        if (res.user?.role !== 'ADMIN') {
          setError('Accès réservé aux administrateurs');
          return;
        }
        localStorage.setItem('admin_token', res.token);
        onLogin(res.user);
      } else {
        setError(res.message || 'Code invalide');
      }
    } catch (err) {
      setError(err.message || 'Code invalide ou expiré');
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
          <h2 className="text-fg font-semibold text-lg mb-1">
            {step === 'phone' ? 'Connexion' : 'Vérification'}
          </h2>
          <p className="text-fg-muted text-[13px] mb-6">
            {step === 'phone'
              ? 'Entrez votre numéro de téléphone admin'
              : `Code envoyé au ${phone}`}
          </p>

          {error && (
            <div className="bg-danger/10 border border-danger/20 rounded-xl px-4 py-3 mb-4">
              <p className="text-danger text-[13px]">{error}</p>
            </div>
          )}

          {devCode && step === 'otp' && (
            <div className="bg-warning/10 border border-warning/20 rounded-xl px-4 py-3 mb-4">
              <p className="text-warning text-[13px]">Mode dev — Code : <strong>{devCode}</strong></p>
            </div>
          )}

          {step === 'phone' ? (
            <form onSubmit={sendOtp}>
              <label className="block text-fg-muted text-[12px] mb-1.5">Numéro de téléphone</label>
              <input
                type="tel"
                className="w-full bg-surface border border-line rounded-xl px-4 py-3 text-fg text-[14px] mb-5 placeholder:text-fg-muted/50 transition-all"
                placeholder="+227 XX XX XX XX"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                autoFocus
              />
              <button
                type="submit"
                disabled={loading}
                className="w-full bg-accent hover:bg-accent-dark text-white font-semibold py-3 rounded-xl transition-colors disabled:opacity-50"
              >
                {loading ? 'Envoi...' : 'Recevoir le code OTP'}
              </button>
            </form>
          ) : (
            <form onSubmit={verifyOtp}>
              <label className="block text-fg-muted text-[12px] mb-1.5">Code OTP</label>
              <input
                type="text"
                className="w-full bg-surface border border-line rounded-xl px-4 py-3 text-fg text-[14px] mb-5 placeholder:text-fg-muted/50 text-center tracking-[0.3em] text-lg font-bold transition-all"
                placeholder="• • • • • •"
                value={code}
                onChange={(e) => setCode(e.target.value)}
                maxLength={6}
                autoFocus
              />
              <button
                type="submit"
                disabled={loading}
                className="w-full bg-accent hover:bg-accent-dark text-white font-semibold py-3 rounded-xl transition-colors disabled:opacity-50 mb-3"
              >
                {loading ? 'Vérification...' : 'Se connecter'}
              </button>
              <button
                type="button"
                onClick={() => { setStep('phone'); setCode(''); setError(''); setDevCode(''); }}
                className="w-full text-fg-muted text-[13px] py-2 hover:text-fg transition-colors"
              >
                ← Changer de numéro
              </button>
            </form>
          )}
        </div>

        <p className="text-center text-fg-muted/40 text-[11px] mt-8">Axon Link Drive v1.0.0</p>
      </div>
    </div>
  );
}
