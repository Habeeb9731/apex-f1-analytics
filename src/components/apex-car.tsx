import { useEffect, useRef } from 'react';
import { cn } from '@/lib/utils';

/* Apex's mascot: a stubby little racer in Apex red (#e10600) with the Apex speed stripes down its
 * side, seen from the front left. Its eyes sit in the windscreen and follow the cursor, the body
 * leans toward it on its suspension, and it blinks now and then. `revving` spins the wheels.
 * Drawn in SVG with layered gradients for a glossy toy-car look. */
export function ApexCar({ className, revving = false }: { className?: string; revving?: boolean }) {
  const root = useRef<SVGSVGElement>(null);
  const face = useRef<SVGGElement>(null);
  const body = useRef<SVGGElement>(null);
  const eyes = useRef<SVGGElement>(null);

  useEffect(() => {
    const svg = root.current;
    if (!svg) return;
    const still = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    let frame = 0;
    let target: { x: number; y: number } | null = null;

    const look = () => {
      frame = 0;
      if (!target || !face.current || !body.current) return;
      const box = svg.getBoundingClientRect();
      const cx = box.left + box.width / 2;
      const cy = box.top + box.height * 0.32;
      const dx = target.x - cx;
      const dy = target.y - cy;
      const d = Math.hypot(dx, dy) || 1;
      const r = Math.min(5, d / 32);
      face.current.setAttribute('transform', `translate(${((dx / d) * r).toFixed(2)} ${((dy / d) * r * 0.7).toFixed(2)})`);
      const tilt = Math.max(-2, Math.min(2, dx / 200));
      body.current.style.transform = `rotate(${tilt.toFixed(2)}deg)`;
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
    <svg ref={root} viewBox="0 0 200 134" className={cn('apex-car overflow-visible', revving && 'is-revving', className)} aria-hidden>
      <defs>
        <linearGradient id="acBody" x1="0.2" y1="0" x2="0.35" y2="1">
          <stop offset="0" stopColor="#ff4a3d" />
          <stop offset="0.45" stopColor="#e10600" />
          <stop offset="1" stopColor="#8f0300" />
        </linearGradient>
        <linearGradient id="acSide" x1="0" y1="0" x2="0.15" y2="1">
          <stop offset="0" stopColor="#e8140c" />
          <stop offset="0.5" stopColor="#c20500" />
          <stop offset="1" stopColor="#740200" />
        </linearGradient>
        <linearGradient id="acHood" x1="0.3" y1="0" x2="0.4" y2="1">
          <stop offset="0" stopColor="#d80600" />
          <stop offset="0.6" stopColor="#ff5a4c" />
          <stop offset="1" stopColor="#ee1a10" />
        </linearGradient>
        <linearGradient id="acGlass" x1="0" y1="0" x2="0.4" y2="1">
          <stop offset="0" stopColor="#4c5263" />
          <stop offset="1" stopColor="#14151b" />
        </linearGradient>
        <linearGradient id="acEye" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#d9e2ee" />
          <stop offset="0.45" stopColor="#fff" />
        </linearGradient>
        <radialGradient id="acIris" cx="0.45" cy="0.4" r="0.6">
          <stop offset="0" stopColor="#57c3ff" />
          <stop offset="1" stopColor="#0b62b8" />
        </radialGradient>
        <radialGradient id="acTyre" cx="0.4" cy="0.35" r="0.75">
          <stop offset="0" stopColor="#4a4c57" />
          <stop offset="1" stopColor="#101116" />
        </radialGradient>
        <filter id="acSoft" x="-40%" y="-80%" width="180%" height="260%">
          <feGaussianBlur stdDeviation="2" />
        </filter>
        <clipPath id="acScreen">
          <path d={SCREEN} />
        </clipPath>
      </defs>

      {/* Far wheels, tucked under the nose */}
      <ellipse cx="35" cy="108" rx="14" ry="15" fill="url(#acTyre)" />

      <g ref={body} className="ac-body">
        {/* Rear wing */}
        <path d="M157 48l3-19M181 51l3-20" stroke="#15161b" strokeWidth="4" strokeLinecap="round" />
        <path d="M143 24q26-7 50-2 4 1 4 5v5q0 3-4 2.5-24-3-47 1-4 .5-4-3v-4q0-3.5 1-4.5z" fill="url(#acBody)" />
        <path d="M145 25q24-6 47-1" stroke="#fff" strokeOpacity=".45" strokeWidth="1.6" fill="none" strokeLinecap="round" />

        {/* Side */}
        <path d="M112 62q14-14 24-12 34-4 52 3 7 14 3 36-1 7-8 8l-68 15q-14-20-3-50z" fill="url(#acSide)" />
        <path d="M112 100q-1-24 21-26 20 0 23 24l-1 8-42 9z" fill="#3d0100" />
        <path d="M166 92q0-20 15-22 9 0 12 10l-1 20-24 5z" fill="#3d0100" />
        {/* Cabin */}
        <path d="M54 58q8-26 20-33 5-3 12-3.5 24-2 41 0 8 .8 14 6 14 11 24 23l-29 11z" fill="url(#acBody)" />
        <path d="M135 31q14 9 20 19.5l-16 4.5q-2-14-6-22.5z" fill="url(#acGlass)" />
        <path d="M137.5 34.5q5 9 6 18" stroke="#fff" strokeOpacity=".28" strokeWidth="2" fill="none" />
        {/* Airbox */}
        <path d="M90 22q1-10 11-10t12 10z" fill="url(#acBody)" />
        <path d="M95 21q1-5.5 6-5.5t7 5.5z" fill="#15161b" />

        {/* Front: one soft shape from hood to chin */}
        <path d="M10 84q0-19 18-24 14-4 28-5h70q9 3 8 12-1 30-13 44-6 7-20 9-36 4-68-3-17-4-21-17-2-8-2-16z" fill="url(#acBody)" />
        <path d="M22 68q12-11 36-12h66q5 1 5 6-14 8-50 9-34 2-57-3z" fill="url(#acHood)" />
        <ellipse cx="52" cy="62.5" rx="20" ry="2.6" fill="#fff" opacity=".55" filter="url(#acSoft)" />
        <path d="M14 84q1-13 14-18" stroke="#fff" strokeOpacity=".55" strokeWidth="2.2" fill="none" strokeLinecap="round" />
        <path d="M45 80q22 4 44-.5" stroke="#ff8a7e" strokeOpacity=".7" strokeWidth="3" fill="none" strokeLinecap="round" filter="url(#acSoft)" />
        <path d="M24 108q40 9 86 2" stroke="#ff5a4c" strokeOpacity=".55" strokeWidth="1.6" fill="none" strokeLinecap="round" />
        <path d="M57 50q6-18 15-25 4-2.6 10-3" stroke="#fff" strokeOpacity=".5" strokeWidth="1.8" fill="none" strokeLinecap="round" />
        {/* Racing stripes over the nose */}
        <path d="M70 56h12l-5 15q-7 .6-13 .5zM87 56h5l-6 14.5-5 .4z" fill="#fff" />

        {/* Windscreen eyes */}
        <path d={SCREEN} fill="url(#acEye)" stroke="#5e0200" strokeWidth="2.2" strokeLinejoin="round" />
        <g clipPath="url(#acScreen)">
          <g ref={face}>
            {[80, 108].map((x) => (
              <g key={x}>
                <circle cx={x} cy="45" r="8.6" fill="url(#acIris)" />
                <circle cx={x} cy="45" r="5" fill="#0c0d12" />
                <circle cx={x - 2.5} cy="41.8" r="2.2" fill="#fff" />
              </g>
            ))}
          </g>
          {/* Lids: a cheeky slant, and they drop to blink */}
          <g ref={eyes} className="ac-lids">
            <path d="M50 20h95v19l-20-5.5q-18 0-30.5 6.5Q82 33.5 70 33l-20 5z" fill="#c90500" />
            <path d="M58 35q22-2 36.5 5 14-6.8 40-4" stroke="#7d0300" strokeWidth="1.8" fill="none" strokeLinecap="round" />
          </g>
        </g>

        {/* Headlights */}
        <path d="M17 77q7-6 17-4 2 5-1 10-9 3-17 1-1-4 1-7z" fill="#fff6d6" stroke="#5e0200" strokeWidth="1.5" />
        <path d="M94 74q13-4 24-3 2 6-3 11-11 3-22 1-1-5 1-9z" fill="#fff6d6" stroke="#5e0200" strokeWidth="1.5" />
        <path d="M20 78.5q5-3 10-2.5M98 76.8q7-2 14-2" stroke="#fff" strokeWidth="2.2" strokeLinecap="round" />

        {/* Grin */}
        <path d="M34 90q32 8 68-2 3-.8 2 2-7 18-37 19-27 0-35-16-1-3.6 2-3z" fill="#3a0504" />
        <path d="M37.5 92.5q31 6 62-1.8-3 7-8 9.6-24 4-46 .4-6-3-8-8.2z" fill="#fff" />
        <path d="M31 89q2-2.5 5-2M106 87q-2-2.5-5-1.8" stroke="#7d0300" strokeWidth="2" strokeLinecap="round" fill="none" />
        {/* Splitter */}
        <path d="M17 106q8 9 20 10.5 34 5 66 1 12-1.5 18-8l1 5q-6 8-18 9.5-36 4.5-70-1-13-2.5-15-14z" fill="#15161b" />

        {/* Apex speed stripes along the side */}
        <g fill="#fff" transform="translate(141 62)">
          <path d="M0 11 9 1q2-1.5 5-2l31-3-7 9q-2 2-5 2.5z" />
          <path d="M3 17l4-4.5 24-4-4 5.5q-1.5 1.5-4 2z" opacity=".75" />
        </g>
        <path d="M136 59q24-6 50-4" stroke="#fff" strokeOpacity=".35" strokeWidth="1.8" fill="none" strokeLinecap="round" />
      </g>

      {/* Near wheels stay planted while the body leans */}
      <Wheel x={135} y={104} rx={18} ry={23} />
      <Wheel x={181} y={92} rx={12.5} ry={19} />
    </svg>
  );
}

const SCREEN = 'M60 56q7-21 16-27 3-2 8-2.3 20-1.5 37 0 5 .5 7 5 4 11 5 24-36 4-73 .3z';

function Wheel({ x, y, rx, ry }: { x: number; y: number; rx: number; ry: number }) {
  return (
    <g transform={`translate(${x} ${y}) scale(${rx / 20} ${ry / 20})`}>
      <circle cx="-3" r="20" fill="#08090c" />
      <circle r="20" fill="url(#acTyre)" />
      <path d="M-14-11a18 18 0 0 1 11-6.5" stroke="#fff" strokeOpacity=".4" strokeWidth="1.6" fill="none" strokeLinecap="round" />
      <g className="ac-wheel">
        <path d="M-11.5-11.5a16.3 16.3 0 0 1 23 0M11.5 11.5a16.3 16.3 0 0 1-23 0" fill="none" stroke="#ffd12e" strokeWidth="2.2" strokeLinecap="round" />
        <circle r="12" fill="#e8eaf0" />
        <g stroke="#2a2c35" strokeWidth="3.4" strokeLinecap="round">
          {[0, 72, 144, 216, 288].map((a) => (
            <path key={a} d="M0-5.5V-9.5" transform={`rotate(${a})`} />
          ))}
        </g>
        <circle r="3.8" fill="#e10600" />
      </g>
    </g>
  );
}
