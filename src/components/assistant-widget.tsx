import { useEffect, useRef, useState, type FormEvent } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { Bot, MessageCircle, Send, Sparkles } from 'lucide-react';
import { cn } from '@/lib/utils';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Empty, EmptyContent, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from '@/components/ui/empty';
import { InputGroup, InputGroupAddon, InputGroupButton, InputGroupText, InputGroupTextarea } from '@/components/ui/input-group';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Spinner } from '@/components/ui/spinner';

type AskStatus = { available: boolean; owner?: boolean; limit?: number; remaining?: number | null };
type ChatAction = { type: 'open_page'; page: string } | { type: 'select_race'; meeting_key: number; name: string };
type ChatMessage = { role: 'user' | 'assistant'; content: string; action?: ChatAction; offTopic?: boolean };

const MAX_QUESTION = 300;
const OFF_TOPIC = 'I can only help with Formula 1 and this dashboard. Try asking about the selected race, a driver or the standings.';
const ERRORS: Record<string, string> = {
  visitor_limit: 'You have used today’s 5 questions. Come back tomorrow.',
  daily_limit: 'Ask Apex has reached today’s limit for everyone. Please try again tomorrow.',
  burst_limit: 'Please wait a minute before asking again.',
  unavailable: 'Ask Apex can’t answer right now. Please try again in a moment.',
};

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

export function AssistantWidget({ context, onSelectRace }: { context: Record<string, unknown>; onSelectRace: (meetingKey: number) => void }) {
  const location = useLocation();
  const navigate = useNavigate();
  const owner = useRef<string | null>(null);
  const [open, setOpen] = useState(false);
  const [status, setStatus] = useState<AskStatus | null>(null);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [draft, setDraft] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const endRef = useRef<HTMLDivElement>(null);

  const ownerHeaders = (): Record<string, string> => (owner.current ? { 'x-ask-owner': owner.current } : {});

  useEffect(() => { owner.current = ownerKey(); }, []);

  useEffect(() => {
    if (!open || status) return;
    let cancelled = false;
    fetch('/api/ask/status', { headers: ownerHeaders() })
      .then(response => (response.ok ? response.json() as Promise<AskStatus> : Promise.reject(new Error())))
      .then(next => { if (!cancelled) setStatus(next); })
      .catch(() => { if (!cancelled) setStatus({ available: false }); });
    return () => { cancelled = true; };
  }, [open, status]);

  useEffect(() => { endRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' }); }, [messages, busy]);

  function performAction(action?: ChatAction) {
    if (!action) return;
    if (action.type === 'select_race') {
      const options = Array.isArray(context.grandPrixOptions) ? context.grandPrixOptions as Array<{ meeting_key: number }> : [];
      if (!options.some(option => option.meeting_key === action.meeting_key)) return;
      onSelectRace(action.meeting_key);
      setOpen(false);
      return;
    }
    const target = pagePaths[action.page];
    if (!target) return;
    const query = new URLSearchParams(location.search);
    navigate(`${target}${query.toString() ? `?${query.toString()}` : ''}`);
    setOpen(false);
  }

  async function sendMessage(event?: FormEvent, suggested?: string) {
    event?.preventDefault();
    const content = (suggested ?? draft).trim().slice(0, MAX_QUESTION);
    if (!content || busy) return;
    const history = messages.filter(m => !m.offTopic).slice(-8).map(({ role, content: text }) => ({ role, content: text }));
    setMessages(list => [...list, { role: 'user', content }]);
    setDraft('');
    setError('');
    setBusy(true);
    try {
      const response = await fetch('/api/ask', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', ...ownerHeaders() },
        body: JSON.stringify({ question: content, history, context }),
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) {
        if (data.error === 'visitor_limit') setStatus(current => current ? { ...current, remaining: 0 } : current);
        throw new Error(ERRORS[data.error] || ERRORS.unavailable);
      }
      setMessages(list => [...list, data.on_topic
        ? { role: 'assistant', content: data.answer, action: data.action }
        : { role: 'assistant', content: OFF_TOPIC, offTopic: true }]);
      if (typeof data.remaining === 'number') setStatus(current => current ? { ...current, remaining: data.remaining } : current);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : ERRORS.unavailable);
    } finally {
      setBusy(false);
    }
  }

  const canChat = !!status?.available && status.remaining !== 0;
  const actionLabel = (action: ChatAction) => action.type === 'select_race' ? `Select ${action.name}` : `Open ${action.page}`;

  return <>
    <Button size="lg" className="fixed right-5 bottom-5 z-40 rounded-full shadow-lg shadow-primary/20" onClick={() => { setError(''); setOpen(true); }} aria-label="Open Apex race analyst">
      <Sparkles data-icon="inline-start" /> Ask Apex
    </Button>
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogContent className="flex max-h-[min(720px,90vh)] flex-col gap-4 sm:max-w-lg">
        <DialogHeader className="flex-row items-center gap-3 space-y-0 text-left">
          <div className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-primary text-primary-foreground"><Bot className="size-4" /></div>
          <div className="min-w-0 flex-1 space-y-0.5">
            <DialogTitle>Apex race analyst</DialogTitle>
            <DialogDescription>Answers grounded in the selected race data.</DialogDescription>
          </div>
          {status?.available && typeof status.remaining === 'number' && <Badge variant="outline" className="mr-6 tabular-nums">{status.remaining}/{status.limit} today</Badge>}
        </DialogHeader>

        {!status && <div className="flex items-center gap-2 py-6 text-sm text-muted-foreground"><Spinner /> Starting…</div>}

        {status && !status.available && <Empty className="border border-dashed">
          <EmptyHeader>
            <EmptyMedia variant="icon"><Sparkles /></EmptyMedia>
            <EmptyTitle>Ask Apex is offline</EmptyTitle>
            <EmptyDescription>The race analyst isn’t available right now. The dashboard works as usual.</EmptyDescription>
          </EmptyHeader>
          <EmptyContent><Button variant="outline" size="sm" onClick={() => setOpen(false)}>Got it</Button></EmptyContent>
        </Empty>}

        {status?.available && <>
          <ScrollArea className="-mx-2 min-h-0 flex-1 px-2">
            <div className="flex min-h-64 flex-col gap-3 pb-1" aria-live="polite">
              {!messages.length && <Empty className="flex-1 p-4">
                <EmptyHeader>
                  <EmptyMedia variant="icon"><Sparkles /></EmptyMedia>
                  <EmptyTitle>What would you like to know?</EmptyTitle>
                  <EmptyDescription>Ask about the selected Grand Prix, a driver, the standings or how F1 works.</EmptyDescription>
                </EmptyHeader>
                <EmptyContent className="flex-row flex-wrap justify-center">
                  <Button variant="outline" size="sm" disabled={!canChat} onClick={() => void sendMessage(undefined, 'Summarize the selected Grand Prix.')}>Summarize this race</Button>
                  <Button variant="outline" size="sm" disabled={!canChat} onClick={() => void sendMessage(undefined, 'What stands out in the current championship standings?')}>Explain the standings</Button>
                </EmptyContent>
              </Empty>}
              {messages.map((message, index) => (
                <div key={`${index}-${message.role}`} className={cn('flex max-w-[85%] flex-col gap-1.5', message.role === 'user' ? 'self-end items-end' : 'self-start items-start')}>
                  <span className="text-[10px] font-medium tracking-wider text-muted-foreground">{message.role === 'assistant' ? 'APEX' : 'YOU'}</span>
                  <p className={cn('rounded-lg px-3 py-2 text-sm whitespace-pre-wrap', message.role === 'user' ? 'bg-primary text-primary-foreground' : 'bg-muted')}>{message.content}</p>
                  {message.action && <Button variant="outline" size="xs" onClick={() => performAction(message.action)}>{actionLabel(message.action)}</Button>}
                </div>
              ))}
              {busy && <div className="flex items-center gap-2 self-start rounded-lg bg-muted px-3 py-2 text-sm text-muted-foreground"><Spinner /> Checking the session data…</div>}
              <div ref={endRef} />
            </div>
          </ScrollArea>
          {error && <Alert variant="destructive"><AlertDescription role="alert">{error}</AlertDescription></Alert>}
          {status.remaining === 0 && !error && <Alert><AlertDescription>{ERRORS.visitor_limit}</AlertDescription></Alert>}
          <form onSubmit={sendMessage}>
            <InputGroup>
              <InputGroupTextarea value={draft} onChange={event => setDraft(event.target.value.slice(0, MAX_QUESTION))} onKeyDown={event => { if (event.key === 'Enter' && !event.shiftKey) { event.preventDefault(); void sendMessage(); } }} maxLength={MAX_QUESTION} placeholder="Ask about this race…" aria-label="Ask the race analyst" disabled={busy || !canChat} rows={2} />
              <InputGroupAddon align="block-end">
                <InputGroupText className="text-xs"><MessageCircle /> Historical OpenF1 data · answers may be incomplete</InputGroupText>
                <InputGroupButton type="submit" variant="default" size="icon-xs" className="ml-auto rounded-full" aria-label="Send question" disabled={busy || !draft.trim() || !canChat}><Send /></InputGroupButton>
              </InputGroupAddon>
            </InputGroup>
          </form>
        </>}
      </DialogContent>
    </Dialog>
  </>;
}
