import React, { useEffect } from 'react';

const ACCENT = '#E8593C';

const PARTICLES = Array.from({ length: 12 }, (_, i) => ({
  left:     `${(i * 8.3 + Math.sin(i * 1.7) * 8) % 100}%`,
  bottom:   `${(i * 7.1) % 30}%`,
  size:     `${3 + (i % 4)}px`,
  color:    i % 3 === 0 ? ACCENT : i % 3 === 1 ? `${ACCENT}88` : '#ffffff28',
  duration: `${4 + (i % 5)}s`,
  delay:    `${(i * 0.45) % 4}s`,
}));

export const WEB_ANIMATED_CSS = `
  @keyframes axon-float1 { 0%,100%{transform:translateY(0) scale(1)} 50%{transform:translateY(-22px) scale(1.06)} }
  @keyframes axon-float2 { 0%,100%{transform:translateY(0) scale(1)} 50%{transform:translateY(18px)  scale(0.94)} }
  @keyframes axon-float3 { 0%,100%{transform:translateX(0)}           50%{transform:translateX(14px)} }
  @keyframes axon-rise {
    0%   { transform:translateY(0);   opacity:0   }
    8%   { opacity:0.65 }
    90%  { opacity:0.2 }
    100% { transform:translateY(-95vh); opacity:0 }
  }
  @keyframes axon-pulse { 0%{transform:scale(0.5);opacity:0.5} 100%{transform:scale(1.8);opacity:0} }

  .axon-bg       { position:fixed; inset:0; overflow:hidden; pointer-events:none; z-index:0; background:#08080F; }
  .axon-orb1     { position:absolute; width:500px; height:500px; border-radius:50%; background:${ACCENT}50; top:-150px; right:-130px; animation:axon-float1 7s ease-in-out infinite; filter:blur(80px); }
  .axon-orb2     { position:absolute; width:350px; height:350px; border-radius:50%; background:#3B8BD448;    bottom:20px; left:-100px; animation:axon-float2 9s ease-in-out infinite; filter:blur(70px); }
  .axon-orb3     { position:absolute; width:250px; height:250px; border-radius:50%; background:${ACCENT}38; top:40%; left:-50px;    animation:axon-float3 11s ease-in-out infinite; filter:blur(55px); }
  .axon-particle { position:absolute; border-radius:50%; animation:axon-rise linear infinite; }
  .axon-ring     { position:absolute; border-radius:50%; border:1.5px solid; animation:axon-pulse 2s ease-out infinite; transform-origin:center; }
`;

export function WebAnimatedBg({ rings = false, ringsTop = '13%' }) {
  useEffect(() => {
    if (typeof document === 'undefined') return;
    const id = 'axon-bg-css';
    if (!document.getElementById(id)) {
      const el = document.createElement('style');
      el.id = id;
      el.textContent = WEB_ANIMATED_CSS;
      document.head.appendChild(el);
    }
  }, []);

  return (
    <div className="axon-bg">
      <div className="axon-orb1" />
      <div className="axon-orb2" />
      <div className="axon-orb3" />

      {rings && (
        <div style={{ position: 'absolute', top: ringsTop, left: '50%', transform: 'translate(-50%,-50%)' }}>
          {[0, 600, 1200].map((d, i) => (
            <div key={i} className="axon-ring" style={{
              width: 160, height: 160, top: -80, left: -80,
              borderColor: `${ACCENT}${i === 0 ? '55' : i === 1 ? '38' : '22'}`,
              animationDelay: `${d}ms`,
            }} />
          ))}
        </div>
      )}

      {PARTICLES.map((p, i) => (
        <div key={i} className="axon-particle" style={{
          left: p.left, bottom: p.bottom,
          width: p.size, height: p.size,
          background: p.color,
          animationDuration: p.duration,
          animationDelay: p.delay,
        }} />
      ))}
    </div>
  );
}
