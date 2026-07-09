import { useState, useEffect, useRef } from 'react';
import { Phone, Lock, Eye, EyeOff, ArrowRight } from 'lucide-react';
import api from '../services/api';

function ParticleCanvas() {
  const ref = useRef(null);
  useEffect(() => {
    const canvas = ref.current;
    const ctx = canvas.getContext('2d');
    let id;

    const resize = () => {
      canvas.width = window.innerWidth;
      canvas.height = window.innerHeight;
    };
    resize();
    window.addEventListener('resize', resize);

    const pts = Array.from({ length: 60 }, () => ({
      x: Math.random() * canvas.width,
      y: Math.random() * canvas.height,
      vx: (Math.random() - 0.5) * 0.38,
      vy: (Math.random() - 0.5) * 0.38,
      r: Math.random() * 1.3 + 0.4,
    }));

    const tick = () => {
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      for (const p of pts) {
        p.x += p.vx; p.y += p.vy;
        if (p.x < 0 || p.x > canvas.width) p.vx *= -1;
        if (p.y < 0 || p.y > canvas.height) p.vy *= -1;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.r, 0, 6.28);
        ctx.fillStyle = 'rgba(232,89,60,0.6)';
        ctx.fill();
      }
      for (let i = 0; i < pts.length; i++) {
        for (let j = i + 1; j < pts.length; j++) {
          const dx = pts[i].x - pts[j].x;
          const dy = pts[i].y - pts[j].y;
          const d = Math.hypot(dx, dy);
          if (d < 135) {
            ctx.beginPath();
            ctx.moveTo(pts[i].x, pts[i].y);
            ctx.lineTo(pts[j].x, pts[j].y);
            ctx.strokeStyle = `rgba(232,89,60,${(1 - d / 135) * 0.18})`;
            ctx.lineWidth = 0.6;
            ctx.stroke();
          }
        }
      }
      id = requestAnimationFrame(tick);
    };
    tick();
    return () => { cancelAnimationFrame(id); window.removeEventListener('resize', resize); };
  }, []);

  return (
    <canvas
      ref={ref}
      style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', pointerEvents: 'none' }}
    />
  );
}

export default function Login({ onLogin }) {
  const [phone, setPhone]       = useState('');
  const [password, setPassword] = useState('');
  const [showPwd, setShowPwd]   = useState(false);
  const [loading, setLoading]   = useState(false);
  const [error, setError]       = useState('');

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!phone || !password) return setError('Tous les champs sont requis');
    setLoading(true); setError('');
    try {
      const res = await api.post('/auth/login-password', { phone, password });
      if (res.success) {
        if (res.user?.role !== 'ADMIN') { setError('Accès réservé aux administrateurs'); return; }
        localStorage.setItem('admin_token', res.token);
        onLogin(res.user);
      } else {
        setError(res.message || 'Identifiants incorrects');
      }
    } catch (err) {
      setError(err.message || 'Erreur de connexion');
    } finally { setLoading(false); }
  };

  const focusInput = (e) => { e.target.style.borderColor = '#E8593C'; e.target.style.boxShadow = '0 0 0 3px rgba(232,89,60,0.15), 0 0 24px rgba(232,89,60,0.07)'; };
  const blurInput  = (e) => { e.target.style.borderColor = '#1e1e3a'; e.target.style.boxShadow = 'none'; };

  return (
    <>
      <style>{`
        @keyframes float1 {
          0%,100% { transform: translate(0,0) scale(1); }
          33%      { transform: translate(70px,-90px) scale(1.12); }
          66%      { transform: translate(-50px,55px) scale(0.94); }
        }
        @keyframes float2 {
          0%,100% { transform: translate(0,0) scale(1); }
          40%     { transform: translate(-80px,65px) scale(1.08); }
          70%     { transform: translate(55px,-45px) scale(1.05); }
        }
        @keyframes float3 {
          0%,100% { transform: translate(0,0) scale(1); }
          50%     { transform: translate(45px,45px) scale(1.1); }
        }
        @keyframes cardIn {
          from { opacity:0; transform:translateY(40px) scale(0.96); }
          to   { opacity:1; transform:translateY(0)    scale(1);    }
        }
        @keyframes logoPulse {
          0%,100% { box-shadow:0 0 0 0   rgba(232,89,60,0.45); }
          50%     { box-shadow:0 0 0 12px rgba(232,89,60,0);    }
        }
        @keyframes shimmer {
          0%   { background-position:-200% center; }
          100% { background-position: 200% center; }
        }
        @keyframes scanline {
          0%   { transform:translateY(-2px); opacity:0; }
          10%  { opacity:1; }
          90%  { opacity:1; }
          100% { transform:translateY(100vh); opacity:0; }
        }
        @keyframes borderGlow {
          0%,100% { opacity:0.5; }
          50%     { opacity:1;   }
        }
        @keyframes spin { to { transform:rotate(360deg); } }

        .axon-card-in  { animation: cardIn 0.7s cubic-bezier(.22,1,.36,1) both; }
        .axon-logo-pulse { animation: logoPulse 2.8s ease-in-out infinite; }
        .axon-btn {
          background-size: 200% auto;
          background-image: linear-gradient(105deg,#c94428 0%,#E8593C 35%,#ff7a5c 55%,#E8593C 75%,#c94428 100%);
          animation: shimmer 3.5s linear infinite;
          transition: opacity .2s, transform .15s;
        }
        .axon-btn:hover  { filter:brightness(1.08); }
        .axon-btn:active { transform:scale(0.98) !important; }
        .axon-scanline { animation: scanline 9s linear infinite; }
        .axon-border-glow { animation: borderGlow 3s ease-in-out infinite; }
        .axon-spin { animation: spin 0.7s linear infinite; }
      `}</style>

      <div style={{ position:'relative', minHeight:'100vh', background:'#0b0b14', display:'flex', alignItems:'center', justifyContent:'center', padding:'1rem', overflow:'hidden' }}>

        {/* Particle network */}
        <ParticleCanvas />

        {/* Orb 1 — large warm */}
        <div style={{ position:'absolute', top:'5%', left:'5%', width:600, height:600, borderRadius:'50%', background:'radial-gradient(circle,rgba(232,89,60,0.13) 0%,transparent 68%)', filter:'blur(70px)', animation:'float1 20s ease-in-out infinite', pointerEvents:'none' }} />
        {/* Orb 2 — medium warm bottom-right */}
        <div style={{ position:'absolute', bottom:'5%', right:'5%', width:480, height:480, borderRadius:'50%', background:'radial-gradient(circle,rgba(232,89,60,0.10) 0%,transparent 65%)', filter:'blur(90px)', animation:'float2 25s ease-in-out infinite', pointerEvents:'none' }} />
        {/* Orb 3 — blue accent center */}
        <div style={{ position:'absolute', top:'45%', left:'55%', width:360, height:360, borderRadius:'50%', background:'radial-gradient(circle,rgba(59,130,246,0.07) 0%,transparent 65%)', filter:'blur(65px)', animation:'float3 17s ease-in-out infinite', pointerEvents:'none' }} />

        {/* Horizontal scanline */}
        <div className="axon-scanline" style={{ position:'absolute', left:0, right:0, height:1, background:'linear-gradient(90deg,transparent,rgba(232,89,60,0.12),transparent)', pointerEvents:'none', zIndex:1 }} />

        {/* Glass card */}
        <div
          className="axon-card-in"
          style={{
            position:'relative', zIndex:10,
            width:'100%', maxWidth:400,
            background:'rgba(17,17,34,0.78)',
            backdropFilter:'blur(28px)', WebkitBackdropFilter:'blur(28px)',
            border:'1px solid rgba(30,30,58,0.9)',
            borderRadius:24,
            padding:'2.5rem 2.25rem',
            boxShadow:'0 40px 100px rgba(0,0,0,0.55), 0 0 0 1px rgba(255,255,255,0.03) inset',
          }}
        >
          {/* Top glow line */}
          <div className="axon-border-glow" style={{ position:'absolute', top:0, left:'15%', right:'15%', height:1, background:'linear-gradient(90deg,transparent,rgba(232,89,60,0.6),transparent)', borderRadius:1 }} />
          {/* Bottom glow line */}
          <div className="axon-border-glow" style={{ position:'absolute', bottom:0, left:'35%', right:'35%', height:1, background:'linear-gradient(90deg,transparent,rgba(232,89,60,0.25),transparent)', borderRadius:1, animationDelay:'1.4s' }} />

          {/* Logo */}
          <div style={{ textAlign:'center', marginBottom:'2rem' }}>
            <div
              className="axon-logo-pulse"
              style={{ display:'inline-flex', alignItems:'center', justifyContent:'center', width:60, height:60, borderRadius:18, background:'rgba(232,89,60,0.12)', border:'1px solid rgba(232,89,60,0.3)', marginBottom:'0.9rem' }}
            >
              <span style={{ color:'#E8593C', fontWeight:900, fontSize:'1.6rem', lineHeight:1 }}>A</span>
            </div>
            <div style={{ display:'flex', alignItems:'baseline', justifyContent:'center' }}>
              <span style={{ color:'#E8593C', fontWeight:900, fontSize:'1.65rem', letterSpacing:'-0.03em' }}>AXON</span>
              <span style={{ color:'#eeeef5', fontWeight:900, fontSize:'1.65rem', letterSpacing:'-0.03em' }}>LINK</span>
            </div>
            <p style={{ color:'#6b6b80', fontSize:'0.65rem', letterSpacing:'0.22em', textTransform:'uppercase', fontWeight:700, marginTop:4 }}>Admin Drive</p>
          </div>

          <h2 style={{ color:'#eeeef5', fontWeight:700, fontSize:'1.15rem', margin:'0 0 4px' }}>Connexion</h2>
          <p style={{ color:'#6b6b80', fontSize:'0.82rem', margin:'0 0 1.6rem' }}>Espace réservé aux administrateurs</p>

          {error && (
            <div style={{ display:'flex', alignItems:'center', gap:10, background:'rgba(239,68,68,0.08)', border:'1px solid rgba(239,68,68,0.22)', borderRadius:14, padding:'0.7rem 1rem', marginBottom:'1.2rem' }}>
              <span style={{ color:'#ef4444', fontSize:'0.85rem', flexShrink:0 }}>⚠</span>
              <p style={{ color:'#ef4444', fontSize:'0.82rem', margin:0 }}>{error}</p>
            </div>
          )}

          <form onSubmit={handleSubmit} style={{ display:'flex', flexDirection:'column', gap:'1rem' }}>
            {/* Phone */}
            <div>
              <label style={{ display:'block', color:'#6b6b80', fontSize:'0.63rem', fontWeight:700, letterSpacing:'0.17em', textTransform:'uppercase', marginBottom:6 }}>Téléphone</label>
              <div style={{ position:'relative' }}>
                <Phone size={13} style={{ position:'absolute', left:13, top:'50%', transform:'translateY(-50%)', color:'rgba(107,107,128,0.45)', pointerEvents:'none' }} />
                <input
                  type="tel"
                  style={{ width:'100%', background:'rgba(11,11,20,0.9)', border:'1px solid #1e1e3a', borderRadius:13, padding:'0.78rem 1rem 0.78rem 2.35rem', color:'#eeeef5', fontSize:'0.87rem', outline:'none', transition:'border-color .2s, box-shadow .2s', boxSizing:'border-box' }}
                  placeholder="+227 XX XX XX XX"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  onFocus={focusInput} onBlur={blurInput}
                  autoFocus autoComplete="username"
                />
              </div>
            </div>

            {/* Password */}
            <div>
              <label style={{ display:'block', color:'#6b6b80', fontSize:'0.63rem', fontWeight:700, letterSpacing:'0.17em', textTransform:'uppercase', marginBottom:6 }}>Mot de passe</label>
              <div style={{ position:'relative' }}>
                <Lock size={13} style={{ position:'absolute', left:13, top:'50%', transform:'translateY(-50%)', color:'rgba(107,107,128,0.45)', pointerEvents:'none' }} />
                <input
                  type={showPwd ? 'text' : 'password'}
                  style={{ width:'100%', background:'rgba(11,11,20,0.9)', border:'1px solid #1e1e3a', borderRadius:13, padding:'0.78rem 2.8rem 0.78rem 2.35rem', color:'#eeeef5', fontSize:'0.87rem', outline:'none', transition:'border-color .2s, box-shadow .2s', boxSizing:'border-box' }}
                  placeholder="••••••••"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  onFocus={focusInput} onBlur={blurInput}
                  autoComplete="current-password"
                />
                <button
                  type="button"
                  onClick={() => setShowPwd(v => !v)}
                  style={{ position:'absolute', right:12, top:'50%', transform:'translateY(-50%)', background:'none', border:'none', cursor:'pointer', color:'rgba(107,107,128,0.5)', display:'flex', padding:4 }}
                >
                  {showPwd ? <EyeOff size={13} /> : <Eye size={13} />}
                </button>
              </div>
            </div>

            {/* Submit */}
            <button
              type="submit"
              disabled={loading}
              className="axon-btn"
              style={{ width:'100%', color:'white', fontWeight:700, padding:'0.88rem 1rem', borderRadius:13, border:'none', cursor: loading ? 'not-allowed' : 'pointer', opacity: loading ? 0.65 : 1, display:'flex', alignItems:'center', justifyContent:'center', gap:8, fontSize:'0.9rem', marginTop:4, transform:'scale(1)' }}
            >
              {loading ? (
                <>
                  <span className="axon-spin" style={{ width:15, height:15, border:'2px solid rgba(255,255,255,0.28)', borderTopColor:'white', borderRadius:'50%', display:'inline-block' }} />
                  Connexion en cours…
                </>
              ) : (
                <>
                  Se connecter
                  <ArrowRight size={15} />
                </>
              )}
            </button>
          </form>

          <p style={{ textAlign:'center', color:'rgba(107,107,128,0.28)', fontSize:'0.68rem', marginTop:'1.8rem' }}>Axon Link Drive v1.0.0</p>
        </div>
      </div>
    </>
  );
}
