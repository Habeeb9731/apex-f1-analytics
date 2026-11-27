import { useEffect, useRef } from 'react';
import { cn } from '@/lib/utils';

/* Apex's mascot: a chibi racing driver in Apex red (#e10600) with the Apex speed stripes on the
 * helmet and chest, one fist raised. Its eyes glow inside the visor and follow the cursor, the
 * helmet tilts toward it, and it blinks now and then. `pumping` plays a fist pump. Drawn in SVG
 * with layered gradients for a soft, matte 3D look, like depower's robot. */
export function ApexDriver({ className, pumping = false }: { className?: string; pumping?: boolean }) {
  const root = useRef<SVGSVGElement>(null);
  const face = useRef<SVGGElement>(null);
  const head = useRef<SVGGElement>(null);
  const eyes = useRef<SVGGElement>(null);

  useEffect(() => {
    const svg = root.current;
    if (!svg) return;
    const still = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    let frame = 0;
    let target: { x: number; y: number } | null = null;

    const look = () => {
      frame = 0;
      if (!target || !face.current || !head.current) return;
      const box = svg.getBoundingClientRect();
      const cx = box.left + box.width / 2;
      const cy = box.top + box.height * 0.36;
      const dx = target.x - cx;
      const dy = target.y - cy;
      const d = Math.hypot(dx, dy) || 1;
      const r = Math.min(4, d / 40);
      face.current.setAttribute('transform', `translate(${((dx / d) * r).toFixed(2)} ${((dy / d) * r * 0.6).toFixed(2)})`);
      const tilt = Math.max(-6, Math.min(6, dx / 60));
      head.current.style.transform = `rotate(${tilt.toFixed(2)}deg)`;
    };
    const onMove = (e: PointerEvent) => {
      if (e.pointerType !== 'mouse') return;
      target = { x: e.clientX, y: e.clientY };
      if (!frame) frame = requestAnimationFrame(look);
    };
    window.addEventListener('pointermove', onMove, { passive: true });

    // On touch screens there is no cursor, so it glances around now and then.
    let glance: ReturnType<typeof setInterval> | undefined;
    if (!window.matchMedia('(pointer: fine)').matches && !still) {
      glance = setInterval(() => {
        if (document.hidden) return;
        const box = svg.getBoundingClientRect();
        target = { x: box.left + (Math.random() - 0.6) * 500, y: box.top + (Math.random() - 0.7) * 400 };
        look();
      }, 2800);
    }

    let blinkTimer: ReturnType<typeof setTimeout> | undefined;
    const blink = () => {
      blinkTimer = setTimeout(() => {
        eyes.current?.classList.add('is-blinking');
        setTimeout(() => {
          eyes.current?.classList.remove('is-blinking');
          blink();
        }, 140);
      }, 2400 + Math.random() * 3600);
    };
    if (!still) blink();

    return () => {
      window.removeEventListener('pointermove', onMove);
      if (frame) cancelAnimationFrame(frame);
      if (glance) clearInterval(glance);
      if (blinkTimer) clearTimeout(blinkTimer);
    };
  }, []);

  return (
    <svg ref={root} viewBox="0 0 120 150" className={cn('apex-driver overflow-visible', pumping && 'is-pumping', className)} aria-hidden>
      <defs>
        <radialGradient id="adRed" cx="0.36" cy="0.28" r="0.85">
          <stop offset="0" stopColor="#ff5a4e" />
          <stop offset="0.55" stopColor="#e10600" />
          <stop offset="1" stopColor="#a10400" />
        </radialGradient>
        <radialGradient id="adShell" cx="0.36" cy="0.26" r="0.82">
          <stop offset="0" stopColor="#ff6a5f" />
          <stop offset="0.5" stopColor="#e10600" />
          <stop offset="1" stopColor="#8f0300" />
        </radialGradient>
        <linearGradient id="adVisor" x1="0" y1="0" x2="0.3" y2="1">
          <stop offset="0" stopColor="#3a3d49" />
          <stop offset="0.55" stopColor="#1c1d22" />
          <stop offset="1" stopColor="#0b0c10" />
        </linearGradient>
        <radialGradient id="adBlack" cx="0.36" cy="0.3" r="0.8">
          <stop offset="0" stopColor="#4a4c57" />
          <stop offset="1" stopColor="#15161b" />
        </radialGradient>
        <filter id="adSoft" x="-40%" y="-40%" width="180%" height="180%">
          <feGaussianBlur stdDeviation="2.2" />
        </filter>
        <filter id="adGlow" x="-80%" y="-80%" width="260%" height="260%">
          <feGaussianBlur stdDeviation="1.4" result="b" />
          <feMerge><feMergeNode in="b" /><feMergeNode in="SourceGraphic" /></feMerge>
        </filter>
      </defs>

      {/* Body */}
      <g className="ad-body">
        {/* Boots */}
        <ellipse cx="49" cy="141" rx="10.5" ry="5.5" fill="url(#adBlack)" />
        <ellipse cx="71" cy="141" rx="10.5" ry="5.5" fill="url(#adBlack)" />
        <path d="M41 140.5q8 2.2 16 0" stroke="#e10600" strokeWidth="1.6" fill="none" strokeLinecap="round" />
        <path d="M63 140.5q8 2.2 16 0" stroke="#e10600" strokeWidth="1.6" fill="none" strokeLinecap="round" />
        {/* Legs */}
        <rect x="43" y="116" width="13" height="24" rx="5.5" fill="url(#adRed)" />
        <rect x="64" y="116" width="13" height="24" rx="5.5" fill="url(#adRed)" />
        {/* Left arm, hand by the hip */}
        <path d="M41 97q-9 8-8 21" stroke="url(#adRed)" strokeWidth="10" strokeLinecap="round" fill="none" />
        <circle cx="33" cy="120" r="6" fill="url(#adBlack)" />
        {/* Torso */}
        <rect x="37" y="89" width="46" height="35" rx="15" fill="url(#adRed)" />
        <path d="M39 104q-1 10 6 18" stroke="#15161b" strokeWidth="5" strokeLinecap="round" fill="none" opacity=".85" />
        <rect x="38" y="111" width="44" height="3.2" rx="1.6" fill="#fff" opacity=".92" />
        {/* Collar */}
        <ellipse cx="60" cy="90" rx="15" ry="4.6" fill="#15161b" />
        {/* Apex stripes on the chest */}
        <g fill="#fff" transform="translate(63 96)">
          <path d="M0 6 5 0h8l-5 6z" />
          <path d="M9 9.5l3-3.5h7l-3 3.5z" opacity=".8" />
        </g>
      </g>

      {/* Helmet */}
      <g ref={head} className="ad-head">
        <ellipse cx="60" cy="52" rx="38" ry="37" fill="url(#adShell)" />
        <rect x="30" y="62" width="60" height="27" rx="13" fill="url(#adShell)" />
        {/* Dark crown stripe and a white pinstripe */}
        <path d="M30 34Q60 6 90 34" stroke="#15161b" strokeWidth="7" fill="none" strokeLinecap="round" />
        <path d="M26.5 42Q60 13 93.5 42" stroke="#fff" strokeWidth="2.4" fill="none" strokeLinecap="round" opacity=".9" />
        <ellipse cx="44" cy="24" rx="13" ry="5.5" fill="#fff" opacity=".3" filter="url(#adSoft)" />
        {/* Visor */}
        <rect x="27" y="46" width="66" height="27" rx="13.5" fill="url(#adVisor)" stroke="#0b0c10" strokeWidth="1.6" />
        <ellipse cx="45" cy="52.5" rx="13" ry="3.2" fill="#fff" opacity=".22" filter="url(#adSoft)" />
        <g ref={face}>
          <g ref={eyes} className="ad-eyes" filter="url(#adGlow)">
            <rect x="45" y="53" width="6" height="12" rx="3" fill="#fff" />
            <rect x="69" y="53" width="6" height="12" rx="3" fill="#fff" />
          </g>
          <path d="M55.5 67.2q4.5 3.4 9 0" fill="none" stroke="#fff" strokeWidth="2" strokeLinecap="round" filter="url(#adGlow)" />
        </g>
        {/* Apex stripes on the chin bar */}
        <g fill="#fff" transform="translate(34 77)">
          <path d="M0 6 5 0h7l-5 6z" />
          <path d="M8 9.5l3-3.5h6l-3 3.5z" opacity=".8" />
        </g>
      </g>

      {/* Drawn last so the raised fist stays in front of the helmet. */}
      <g className="ad-arm">
        <path d="M80 98q10-6 15-24" stroke="url(#adRed)" strokeWidth="10" strokeLinecap="round" fill="none" />
        <rect x="90" y="56" width="15" height="15" rx="6" fill="url(#adBlack)" />
        <path d="M93 60.5h9M93 64h9" stroke="#5b5e6b" strokeWidth="1.1" strokeLinecap="round" />
        <rect x="88.5" y="69" width="13" height="4.5" rx="2.2" fill="#e10600" />
      </g>
    </svg>
  );
}
