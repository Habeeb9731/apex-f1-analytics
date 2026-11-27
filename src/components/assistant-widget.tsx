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
          className="pointer-events-auto relative isolate flex max-h-[min(640px,calc(100dvh-8.5rem))] w-[min(390px,calc(100vw-2rem))] origin-bottom-right animate-in fade-in zoom-in-95 slide-in-from-bottom-2 flex-col overflow-hidden rounded-[1.75rem] border border-white/10 bg-[#101116] text-white shadow-2xl duration-300"
        >
          <PanelBackdrop />
          <div className="shrink-0 px-5 pt-5 pb-3">
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="font-display text-base tracking-wide">ASK APEX</p>
                <p className="mt-1.5 text-xs text-white/65">From the race you’re viewing and the project notes</p>
              </div>
              <div className="flex shrink-0 items-center gap-1.5">
                {status?.available && typeof status.remaining === 'number' && (
                  <span className="mr-1 rounded-full border border-white/15 bg-white/10 px-2.5 py-1 text-[11px] tabular-nums text-white/80">{status.remaining}/{status.limit} today</span>
                )}
                {hasChat && (
                  <button type="button" onClick={clear} title="Clear chat" aria-label="Clear chat" className="grid size-8 place-items-center rounded-full border border-white/20 bg-white/10 backdrop-blur transition hover:-rotate-45 hover:bg-white/20">
                    <RotateCcw className="size-3.5" aria-hidden />
                  </button>
                )}
                <button type="button" onClick={() => setOpen(false)} aria-label="Close" className="grid size-8 place-items-center rounded-full border border-white/20 bg-white/10 backdrop-blur transition hover:rotate-90 hover:bg-white/20">
                  <X className="size-4" aria-hidden />
                </button>
              </div>
            </div>
          </div>

          <div ref={log} className="flex min-h-0 flex-1 flex-col gap-2.5 overflow-y-auto overscroll-contain px-4 py-4" aria-live="polite">
            {offline && <p className="rounded-2xl border border-white/15 bg-white/10 px-3.5 py-2.5 text-sm text-white/80">{TEXT.offline}</p>}
            {!offline && !hasChat && (
              <div className="py-2">
                <p className="text-2xl font-medium tracking-tight">What would you like to know?</p>
                <p className="mt-1 text-sm text-white/65">Results, drivers, standings, strategy, or how F1 works.</p>
                <div className="mt-4 flex flex-wrap gap-2">
                  {SUGGESTIONS.map(s => (
                    <button key={s} type="button" disabled={busy || !status?.available} onClick={() => void ask(SUGGESTION_QUESTIONS[s])} className="rounded-full border border-white/20 bg-white/10 px-3.5 py-2 text-sm text-white backdrop-blur-md transition-colors hover:border-[#e10600]/70 hover:bg-[#e10600]/20 disabled:opacity-50">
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
                    <p className={cn('rounded-2xl rounded-bl-md border border-white/12 bg-white/10 px-3.5 py-2.5 text-sm leading-relaxed text-white backdrop-blur-md', m.note && 'text-white/75')}>{m.text}</p>
                    {m.action && (
                      <button type="button" onClick={() => performAction(m.action!)} className="rounded-full border border-white/20 bg-white/10 px-3 py-1.5 text-xs font-medium text-white backdrop-blur-md transition-colors hover:border-[#e10600]/70 hover:bg-[#e10600]/25">
                        {m.action.type === 'select_race' ? `Show ${m.action.name}` : `Open ${PAGE_LABELS[m.action.page] ?? m.action.page}`} →
                      </button>
                    )}
                  </div>
            ))}
            {busy && (
              <div className="flex w-fit gap-1 rounded-2xl rounded-bl-md border border-white/12 bg-white/10 px-3.5 py-3 backdrop-blur-md" aria-label="Thinking">
                {[0, 1, 2].map(d => <span key={d} className="size-1.5 animate-bounce rounded-full bg-white/70" style={{ animationDelay: `${d * 120}ms` }} />)}
              </div>
            )}
          </div>

          <form onSubmit={submit} className="flex shrink-0 items-center gap-2 border-t border-white/10 p-3">
            <input
              ref={field}
              value={input}
              onChange={e => setInput(e.target.value)}
              maxLength={MAX_QUESTION}
              disabled={locked || offline}
              aria-label="Ask a question"
              placeholder={locked || offline ? '' : 'Ask about this race…'}
              className="h-11 min-w-0 flex-1 rounded-full border border-white/20 bg-white/10 px-4 text-sm text-white outline-none backdrop-blur-md transition placeholder:text-white/50 focus:border-white/50 focus:bg-white/15 disabled:opacity-50"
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

/* Dark asphalt with the Apex speed stripes and a chequered band, so white text stays readable. */
function PanelBackdrop() {
  return (
    <div aria-hidden className="pointer-events-none absolute inset-0 -z-10 overflow-hidden">
      <div className="absolute inset-0 bg-[radial-gradient(120%_70%_at_100%_0%,#3a0b0a_0%,#16171d_55%,#0c0d11_100%)]" />
      <svg className="absolute -top-6 -right-16 w-[300px] opacity-[0.22]" viewBox="40 -395 1710 1710">
        <path fill="#e10600" d="M58 735 L555 235 Q630 155 770 155 L1735 155 L1600 290 Q1560 330 1500 330 L790 330 Q720 330 670 380 L318 735 Z" />
        <g fill="#ffffff" opacity=".55">
          <path d="M355 763 L705 420 Q745 382 800 382 L1497 382 L1385 490 Q1345 530 1290 530 L885 530 Q835 530 795 572 L620 735 Q590 763 545 763 Z" />
          <path d="M1495 468 L1682 468 L1610 568 L1420 568 Z" />
          <path d="M1235 578 L1420 578 L1340 672 L1157 672 Z" />
          <path d="M1365 668 L1545 668 L1470 763 L1290 763 Z" />
        </g>
      </svg>
      <div className="absolute inset-x-0 top-[5.25rem] h-3 opacity-[0.12] [background-image:repeating-conic-gradient(#fff_0_25%,transparent_0_50%)] [background-size:12px_12px]" />
      <div className="absolute inset-x-0 bottom-0 h-40 bg-gradient-to-t from-[#0c0d11] to-transparent" />
    </div>
  );
}
