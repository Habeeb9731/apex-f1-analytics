import { useCallback, useEffect, useRef, useState, type FormEvent } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { ArrowUp, RotateCcw, X } from 'lucide-react';
import { cn } from '@/lib/utils';
import { ApexDriver } from '@/components/apex-driver';

type AskStatus = { available: boolean; owner?: boolean; limit?: number; remaining?: number | null };
type ChatAction = { type: 'open_page'; page: string } | { type: 'select_race'; meeting_key: number; name: string };
type Message = { role: 'user' | 'bot'; text: string; action?: ChatAction; note?: boolean };
type Turn = { role: 'user' | 'assistant'; content: string };

const MAX_QUESTION = 300;
const SUGGESTIONS = ['Summarize this race', 'Explain the standings', 'How does DRS work?'];
const SUGGESTION_QUESTIONS: Record<string, string> = {
  'Summarize this race': 'Summarize the selected Grand Prix.',
  'Explain the standings': 'What stands out in the current championship standings?',
  'How does DRS work?': 'How does DRS work in Formula 1?',
};
const TEXT = {
  greeting: 'Hi! Ask me about this race, a driver or the standings.',
  offTopic: 'I can only answer questions about Formula 1 and this dashboard. Try “Who won this race?”',
  limit: 'To prevent abuse, chats are limited. Come back tomorrow to ask more, or explore the race and standings pages in the meantime.',
  burst: 'Please wait a minute before asking again.',
  error: 'Something went wrong on my side. Please try again in a moment.',
  offline: 'Ask Apex is offline right now. The dashboard works as usual.',
};
const PAGE_LABELS: Record<string, string> = { overview: 'Overview', race: 'Race', compare: 'Compare', telemetry: 'Telemetry', strategy: 'Strategy', standings: 'Standings', drivers: 'Drivers', circuit: 'Circuit', weather: 'Weather' };
const pagePaths: Record<string, string> = { overview: '/', race: '/race', compare: '/compare', telemetry: '/telemetry', strategy: '/strategy', standings: '/standings', drivers: '/drivers', circuit: '/circuit', weather: '/weather' };

// Habeeb's own browser skips the limits: open the site once with ?ask_owner=<token> (or =off to remove it).
function ownerKey(): string | null {
  try {
    const url = new URL(window.location.href);
    const given = url.searchParams.get('ask_owner');
    if (given) {
      if (given === 'off') localStorage.removeItem('ask-owner');
      else localStorage.setItem('ask-owner', given);
      url.searchParams.delete('ask_owner');
      window.history.replaceState(window.history.state, '', url.pathname + url.search + url.hash);
    }
    return localStorage.getItem('ask-owner');
  } catch {
    return null;
  }
}

const finePointer = () => window.matchMedia('(pointer: fine)').matches;

export function AssistantWidget({ context, onSelectRace }: { context: Record<string, unknown>; onSelectRace: (meetingKey: number) => void }) {
  const location = useLocation();
  const navigate = useNavigate();
  const [shown, setShown] = useState(false);
  const [open, setOpen] = useState(false);
  const [greet, setGreet] = useState(false);
  const [pumping, setPumping] = useState(false);
  const [status, setStatus] = useState<AskStatus | null>(null);
  const [messages, setMessages] = useState<Message[]>([]);
  const [busy, setBusy] = useState(false);
  const [locked, setLocked] = useState(false);
  const [input, setInput] = useState('');
  const history = useRef<Turn[]>([]);
  const owner = useRef<string | null>(null);
  const log = useRef<HTMLDivElement>(null);
  const field = useRef<HTMLInputElement>(null);

  const ownerHeaders = (): Record<string, string> => (owner.current ? { 'x-ask-owner': owner.current } : {});

  // Appear after 2 seconds; greet once per visit and fade the greeting after 10 seconds.
  useEffect(() => {
    owner.current = ownerKey();
    let greeted = false;
    try { greeted = sessionStorage.getItem('ask-greeted') === '1'; } catch { /* storage blocked */ }
    const a = setTimeout(() => setShown(true), 2000);
    const b = greeted ? undefined : setTimeout(() => setGreet(true), 2500);
    // Pump the fist once it has landed, at the same moment as the greeting.
    const c = setTimeout(() => setPumping(true), 2700);
    const d = setTimeout(() => setPumping(false), 4100);
    return () => {
      [a, c, d].forEach(clearTimeout);
      if (b) clearTimeout(b);
    };
  }, []);

  const dismissGreeting = useCallback(() => {
    setGreet(false);
    try { sessionStorage.setItem('ask-greeted', '1'); } catch { /* storage blocked */ }
  }, []);

  useEffect(() => {
    if (!greet) return;
    const timer = setTimeout(dismissGreeting, 10_000);
    return () => clearTimeout(timer);
  }, [greet, dismissGreeting]);

  useEffect(() => {
    if (!open || status) return;
    let cancelled = false;
    fetch('/api/ask/status', { headers: ownerHeaders() })
      .then(response => (response.ok ? response.json() as Promise<AskStatus> : Promise.reject(new Error())))
      .then(next => {
        if (cancelled) return;
        setStatus(next);
        if (next.available && next.remaining === 0) {
          setLocked(true);
          setMessages(m => (m.length ? m : [{ role: 'bot', note: true, text: TEXT.limit }]));
        }
      })
      .catch(() => { if (!cancelled) setStatus({ available: false }); });
    return () => { cancelled = true; };
  }, [open, status]);

  useEffect(() => {
    if (log.current) log.current.scrollTop = log.current.scrollHeight;
  }, [messages, busy]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(false);
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open]);

  const toggle = () => {
    dismissGreeting();
    setOpen(v => {
      if (!v && finePointer()) setTimeout(() => field.current?.focus(), 50);
      return !v;
    });
  };

  function performAction(action: ChatAction) {
    if (action.type === 'select_race') {
      const options = Array.isArray(context.grandPrixOptions) ? context.grandPrixOptions as Array<{ meeting_key: number }> : [];
      if (!options.some(option => option.meeting_key === action.meeting_key)) return;
      onSelectRace(action.meeting_key);
    } else {
      const target = pagePaths[action.page];
      if (!target) return;
      const query = new URLSearchParams(location.search);
      navigate(`${target}${query.toString() ? `?${query.toString()}` : ''}`);
    }
    if (!finePointer()) setOpen(false);
  }

  async function ask(raw: string) {
    const question = raw.trim().slice(0, MAX_QUESTION);
    if (!question || busy || locked) return;
    setBusy(true);
    setInput('');
    setMessages(m => [...m, { role: 'user', text: question }]);
    try {
      const response = await fetch('/api/ask', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', ...ownerHeaders() },
        body: JSON.stringify({ question, history: history.current, context }),
      });
      const data = await response.json().catch(() => ({}));
      if (response.status === 429 && data.error === 'burst_limit') {
        setMessages(m => [...m, { role: 'bot', note: true, text: TEXT.burst }]);
        return;
      }
      if (response.status === 429) {
        setLocked(true);
        setMessages(m => [...m, { role: 'bot', note: true, text: TEXT.limit }]);
        return;
      }
      if (!response.ok) throw new Error(String(response.status));
      if (data.on_topic) {
        setMessages(m => [...m, { role: 'bot', text: data.answer, action: data.action }]);
        history.current = [...history.current, { role: 'user' as const, content: question }, { role: 'assistant' as const, content: data.answer }].slice(-8);
      } else {
        setMessages(m => [...m, { role: 'bot', note: true, text: TEXT.offTopic }]);
      }
      if (typeof data.remaining === 'number') {
        setStatus(s => (s ? { ...s, remaining: data.remaining } : s));
        if (data.remaining === 0) {
          setLocked(true);
          setMessages(m => [...m, { role: 'bot', note: true, text: TEXT.limit }]);
        }
      }
    } catch {
      setMessages(m => [...m, { role: 'bot', note: true, text: TEXT.error }]);
    } finally {
      setBusy(false);
      if (finePointer()) setTimeout(() => field.current?.focus(), 30);
    }
  }

  const clear = () => {
    if (busy) return;
    history.current = [];
    setMessages(locked ? [{ role: 'bot', note: true, text: TEXT.limit }] : []);
  };

  const submit = (e: FormEvent) => {
    e.preventDefault();
    void ask(input);
  };

  const offline = status !== null && !status.available;
  const hasChat = messages.length > 0;

  return (
    <div className={cn('pointer-events-none fixed right-4 bottom-4 z-50 flex flex-col items-end gap-3 md:right-6 md:bottom-6', 'transition-opacity duration-200', shown ? 'opacity-100' : 'opacity-0')}>
      {open && (
        <div
          role="dialog"
          aria-label="Ask Apex"
          className="pointer-events-auto relative isolate flex max-h-[min(640px,calc(100dvh-8.5rem))] w-[min(390px,calc(100vw-2rem))] origin-bottom-right animate-in fade-in zoom-in-95 slide-in-from-bottom-2 flex-col overflow-hidden rounded-[1.75rem] border border-black/10 bg-[#f2f0eb] text-[#15161b] shadow-2xl duration-300"
        >
          <PanelBackdrop />
          <div className="shrink-0 px-5 pt-5 pb-3">
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="font-display text-base tracking-wide">ASK APEX</p>
                <p className="mt-1.5 text-xs text-[#15161b]/60">From the race you’re viewing and the project notes</p>
              </div>
              <div className="flex shrink-0 items-center gap-1.5">
                {status?.available && typeof status.remaining === 'number' && (
                  <span className="mr-1 rounded-full border border-black/15 bg-white/80 px-2.5 py-1 text-[11px] tabular-nums text-[#15161b]/75">{status.remaining}/{status.limit} today</span>
                )}
                {hasChat && (
                  <button type="button" onClick={clear} title="Clear chat" aria-label="Clear chat" className="grid size-8 place-items-center rounded-full border border-black/15 bg-white/80 backdrop-blur transition hover:-rotate-45 hover:bg-white">
                    <RotateCcw className="size-3.5" aria-hidden />
                  </button>
                )}
                <button type="button" onClick={() => setOpen(false)} aria-label="Close" className="grid size-8 place-items-center rounded-full border border-black/15 bg-white/80 backdrop-blur transition hover:rotate-90 hover:bg-white">
                  <X className="size-4" aria-hidden />
                </button>
              </div>
            </div>
          </div>

          <div ref={log} className="flex min-h-0 flex-1 flex-col gap-2.5 overflow-y-auto overscroll-contain px-4 py-4" aria-live="polite">
            {offline && <p className="rounded-2xl border border-black/10 bg-white/90 px-3.5 py-2.5 text-sm text-[#15161b]/80">{TEXT.offline}</p>}
            {!offline && !hasChat && (
              <div className="py-2">
                <p className="text-2xl font-medium tracking-tight">What would you like to know?</p>
                <p className="mt-1 text-sm text-[#15161b]/65">Results, drivers, standings, strategy, or how F1 works.</p>
                <div className="mt-4 flex flex-wrap gap-2">
                  {SUGGESTIONS.map(s => (
                    <button key={s} type="button" disabled={busy || !status?.available} onClick={() => void ask(SUGGESTION_QUESTIONS[s])} className="rounded-full border border-black/15 bg-white/85 px-3.5 py-2 text-sm text-[#15161b] shadow-sm backdrop-blur-md transition-colors hover:border-[#e10600]/60 hover:bg-white disabled:opacity-50">
                      {s}
                    </button>
                  ))}
                </div>
              </div>
            )}
            {messages.map((m, i) => (
              m.role === 'user'
                ? <p key={i} className="max-w-[85%] self-end rounded-2xl rounded-br-md bg-[#e10600] px-3.5 py-2 text-sm text-white">{m.text}</p>
                : <div key={i} className="flex max-w-[92%] flex-col items-start gap-2 self-start">
                    <p className={cn('rounded-2xl rounded-bl-md border border-black/10 bg-white/92 px-3.5 py-2.5 text-sm leading-relaxed text-[#15161b] shadow-sm backdrop-blur-md', m.note && 'text-[#15161b]/70')}>{m.text}</p>
                    {m.action && (
                      <button type="button" onClick={() => performAction(m.action!)} className="rounded-full border border-[#e10600]/40 bg-white/90 px-3 py-1.5 text-xs font-medium text-[#b30500] shadow-sm backdrop-blur-md transition-colors hover:bg-[#e10600] hover:text-white">
                        {m.action.type === 'select_race' ? `Show ${m.action.name}` : `Open ${PAGE_LABELS[m.action.page] ?? m.action.page}`} →
                      </button>
                    )}
                  </div>
            ))}
            {busy && (
              <div className="flex w-fit gap-1 rounded-2xl rounded-bl-md border border-black/10 bg-white/92 px-3.5 py-3 shadow-sm backdrop-blur-md" aria-label="Thinking">
                {[0, 1, 2].map(d => <span key={d} className="size-1.5 animate-bounce rounded-full bg-[#15161b]/50" style={{ animationDelay: `${d * 120}ms` }} />)}
              </div>
            )}
          </div>

          <form onSubmit={submit} className="flex shrink-0 items-center gap-2 border-t border-black/10 bg-white/70 p-3 backdrop-blur-md">
            <input
              ref={field}
              value={input}
              onChange={e => setInput(e.target.value)}
              maxLength={MAX_QUESTION}
              disabled={locked || offline}
              aria-label="Ask a question"
              placeholder={locked || offline ? '' : 'Ask about this race…'}
              className="h-11 min-w-0 flex-1 rounded-full border border-black/15 bg-white px-4 text-sm text-[#15161b] outline-none transition placeholder:text-[#15161b]/45 focus:border-[#e10600]/60 disabled:opacity-50"
            />
            <button type="submit" disabled={busy || locked || offline || !input.trim()} aria-label="Send question" className="grid size-11 shrink-0 place-items-center rounded-full bg-[#e10600] text-white transition hover:bg-[#ff2a1f] disabled:opacity-40">
              <ArrowUp className="size-4.5" aria-hidden />
            </button>
          </form>
        </div>
      )}

      {greet && !open && (
        <div className="pointer-events-auto flex max-w-64 animate-in fade-in slide-in-from-bottom-1 items-start gap-1 rounded-2xl rounded-br-md border bg-card py-3 pr-2 pl-4 text-sm text-card-foreground shadow-lg duration-300">
          <button type="button" onClick={toggle} className="text-left">{TEXT.greeting}</button>
          <button type="button" onClick={dismissGreeting} aria-label="Dismiss" className="grid size-6 shrink-0 place-items-center rounded-full text-muted-foreground hover:bg-secondary">
            <X className="size-3.5" aria-hidden />
          </button>
        </div>
      )}

      <button
        type="button"
        onClick={toggle}
        aria-expanded={open}
        aria-label="Ask Apex"
        className={cn('ad-launcher pointer-events-auto relative -mb-1 rounded-3xl outline-none focus-visible:ring-3 focus-visible:ring-ring/40', shown && 'is-entering')}
      >
        <ApexDriver pumping={pumping} className="h-[90px] w-[72px] max-md:h-[74px] max-md:w-[59px]" />
        <span aria-hidden className="absolute inset-x-3 -bottom-0.5 -z-10 h-2.5 rounded-[50%] bg-[#e10600]/25 blur-[3px]" />
      </button>
    </div>
  );
}

/* A cream page with a slightly tilted grid and racing doodles (an original take on a
 * racing-sticker wallpaper, with the Apex logo in the middle). A light wash keeps text readable. */
function PanelBackdrop() {
  return (
    <div aria-hidden className="pointer-events-none absolute inset-0 -z-10 overflow-hidden">
      <svg className="absolute inset-0 size-full" viewBox="0 0 390 640" preserveAspectRatio="xMidYMid slice">
        <defs>
          <pattern id="apGrid" width="78" height="78" patternUnits="userSpaceOnUse" patternTransform="rotate(-3)">
            <path d="M78 0H0V78" fill="none" stroke="#1c1d22" strokeWidth="1.6" />
          </pattern>
          <pattern id="apChk" width="12" height="12" patternUnits="userSpaceOnUse">
            <rect width="12" height="12" fill="#fff" />
            <rect width="6" height="6" fill="#15161b" />
            <rect x="6" y="6" width="6" height="6" fill="#15161b" />
          </pattern>
          <pattern id="apChkBig" width="28" height="28" patternUnits="userSpaceOnUse">
            <rect width="28" height="28" fill="#fff" />
            <rect width="14" height="14" fill="#15161b" />
            <rect x="14" y="14" width="14" height="14" fill="#15161b" />
          </pattern>
          <linearGradient id="apGauge" x1="0" x2="1">
            <stop offset="0" stopColor="#15161b" />
            <stop offset="1" stopColor="#e10600" />
          </linearGradient>
        </defs>
        <rect width="390" height="640" fill="#f2f0eb" />
        {/* Soft paper swirls */}
        <g fill="#fff" opacity=".55">
          <ellipse cx="80" cy="60" rx="70" ry="34" transform="rotate(-24 80 60)" />
          <ellipse cx="300" cy="300" rx="80" ry="30" transform="rotate(32 300 300)" />
          <ellipse cx="120" cy="420" rx="90" ry="28" transform="rotate(-12 120 420)" />
          <ellipse cx="310" cy="560" rx="70" ry="26" transform="rotate(18 310 560)" />
        </g>
        <rect width="390" height="640" fill="url(#apGrid)" />
        {/* Chevrons */}
        <g fill="none" stroke="#15161b" strokeWidth="9" strokeLinejoin="miter" transform="translate(276 -6)">
          <path d="M0 0l22 24L0 48" /><path d="M20 0l22 24-22 24" />
        </g>
        {/* Race car */}
        <g transform="translate(34 92)" fill="#c8160d">
          <path d="M0 30l26-6 34-3 8-13h12l4 12 26 1 6-9h12v18H0z" />
          <circle cx="20" cy="34" r="12" /><circle cx="20" cy="34" r="6" fill="#fff" /><circle cx="20" cy="34" r="3" />
          <circle cx="106" cy="34" r="12" /><circle cx="106" cy="34" r="6" fill="#fff" /><circle cx="106" cy="34" r="3" />
        </g>
        {/* Crossed chequered flags */}
        <g transform="translate(236 176)">
          <path d="M8 76 62 6" stroke="#15161b" strokeWidth="3" /><path d="M110 76 56 6" stroke="#15161b" strokeWidth="3" />
          <path d="M62 6c-14 8-34-2-50 8l-14 22c16-10 36 0 50-8z" fill="url(#apChk)" stroke="#15161b" strokeWidth="1.5" />
          <path d="M56 6c14 8 34-2 50 8l14 22c-16-10-36 0-50-8z" fill="url(#apChk)" stroke="#15161b" strokeWidth="1.5" />
        </g>
        {/* Trophy */}
        <g transform="translate(14 262)" fill="#7a7b82">
          <path d="M12 0h44v14c0 18-10 28-22 28S12 32 12 14z" />
          <path d="M12 6H2c0 14 6 20 14 20M56 6h10c0 14-6 20-14 20" fill="none" stroke="#7a7b82" strokeWidth="4" />
          <rect x="29" y="40" width="10" height="14" /><rect x="18" y="54" width="32" height="8" rx="2" fill="#55565d" />
          <path d="M34 8l2.8 5.8 6.2.6-4.7 4.2 1.4 6.2-5.7-3.3-5.7 3.3 1.4-6.2-4.7-4.2 6.2-.6z" fill="#fff" />
        </g>
        {/* Apex logo */}
        <svg x="96" y="292" width="210" height="120" viewBox="40 100 1710 720">
          <path fill="#e10600" d="M58 735 L555 235 Q630 155 770 155 L1735 155 L1600 290 Q1560 330 1500 330 L790 330 Q720 330 670 380 L318 735 Z" />
          <g fill="#15161b">
            <path d="M355 763 L705 420 Q745 382 800 382 L1497 382 L1385 490 Q1345 530 1290 530 L885 530 Q835 530 795 572 L620 735 Q590 763 545 763 Z" />
            <path d="M1495 468 L1682 468 L1610 568 L1420 568 Z" />
            <path d="M1235 578 L1420 578 L1340 672 L1157 672 Z" />
            <path d="M1365 668 L1545 668 L1470 763 L1290 763 Z" />
          </g>
        </svg>
        {/* Tyre */}
        <g transform="translate(338 352) rotate(-12)">
          <ellipse rx="22" ry="30" fill="#15161b" />
          <ellipse rx="12" ry="18" fill="none" stroke="#3a3b42" strokeWidth="2" />
          <g stroke="#f2f0eb" strokeWidth="2" strokeLinecap="round">
            <path d="M-18-14l6 4M-21 0h7M-18 14l6-4M18-14l-6 4M21 0h-7M18 14l-6-4" />
          </g>
        </g>
        {/* Steering wheel */}
        <g transform="translate(76 484)" fill="none" stroke="#15161b">
          <circle r="27" strokeWidth="7" />
          <path d="M-26 2c10-6 42-6 52 0M0 8v18" strokeWidth="6" />
          <circle r="7" fill="#15161b" />
        </g>
        {/* Speed gauge */}
        <g transform="translate(272 520)">
          <path d="M-58 22a58 58 0 0 1 116 0z" fill="none" stroke="#15161b" strokeWidth="5" />
          <path d="M-40 6a44 44 0 0 1 78-22" fill="none" stroke="url(#apGauge)" strokeWidth="11" />
          <path d="M0 18 30-22" stroke="#15161b" strokeWidth="3.5" strokeLinecap="round" />
          <circle cy="18" r="5" fill="#15161b" />
        </g>
        {/* Chequered band */}
        <path d="M118 640q40-60 150-82l18 26q-104 20-140 78z" fill="url(#apChkBig)" />
      </svg>
      {/* Wash so text and bubbles stay readable */}
      <div className="absolute inset-0 bg-gradient-to-b from-[#f2f0eb]/85 via-[#f2f0eb]/40 to-[#f2f0eb]/75" />
    </div>
  );
}
