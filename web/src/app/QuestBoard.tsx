import { useEffect, useRef, useState, type KeyboardEvent as ReactKeyboardEvent } from 'react';
import './quest-board.css';
import QuestNavigator, { type QuestLocation } from './QuestNavigator';

// Quest board: Available / In progress / Completed on the left, the selected quest and its rewards on the right.
// Every mutation returns the full game state, which is handed straight back to the app.

type RewardExtra = { kind: string; label: string };
type QuestRewards = { xp: number; attribute?: { key: string; name: string; points: number } | null; extras?: RewardExtra[] };
export type BoardQuest = {
  id: string; title: string; category: string; effort: number; minutes: number;
  priority?: string; status?: string; day?: string; rewardXp?: number;
  note?: string; source?: string; rewards?: QuestRewards; location?: QuestLocation | null;
};
type Board = { available?: BoardQuest[]; inProgress?: BoardQuest[]; completed?: BoardQuest[] };
type BoardHolder = { board?: Board; quests?: BoardQuest[]; sprite: { name: string } };
type Tab = 'available' | 'inProgress' | 'completed';
type Busy = 'suggest' | 'accept' | 'finish' | 'forfeit' | null;

type Props<S extends BoardHolder, R> = {
  player: string;
  state: S;
  onState: (next: S) => void;
  /** The untouched /api/activities/confirm response: the app plays its usual reward sequence with it. */
  onFinished: (result: R) => void;
  onClose: () => void;
};

const TABS: { id: Tab; label: string }[] = [
  { id: 'available', label: 'Available' },
  { id: 'inProgress', label: 'In progress' },
  { id: 'completed', label: 'Completed' },
];

async function post<T>(path: string, body: unknown): Promise<T> {
  const res = await fetch(path, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
  const data = await res.json().catch(() => null);
  if (!res.ok || data === null) {
    const msg = data?.detail ?? data?.error;
    throw new Error(typeof msg === 'string' ? msg : msg ? JSON.stringify(msg) : 'Request failed (' + res.status + ')');
  }
  return data as T;
}
const errText = (e: unknown) => (e instanceof Error ? e.message : String(e));
const duration = (n: number) => (n >= 60 ? Math.floor(n / 60) + 'h' + (n % 60 ? ' ' + (n % 60) + 'm' : '') : n + 'm');
const cap = (s: string) => (s ? s[0].toUpperCase() + s.slice(1) : s);

// Pixel glyphs on a 16×16 grid: [x, y, w, h, tone]. Tone 0 = ink, 1 = the glyph's accent, 2 = paper.
type Rect = [number, number, number, number, 0 | 1 | 2];
type Glyph = { accent: string; rects: Rect[] };
const SAGE = 'var(--sage)', GOLD = 'var(--xp)', WOOD = 'var(--wood-light)', CLAY = '#d98a6a';
const GLYPHS: Record<string, Glyph> = {
  study: { accent: SAGE, rects: [[2, 3, 12, 11, 0], [3, 4, 4, 9, 2], [9, 4, 4, 9, 2], [4, 6, 2, 1, 1], [4, 8, 2, 1, 1], [4, 10, 2, 1, 1], [10, 6, 2, 1, 1], [10, 8, 2, 1, 1], [10, 10, 2, 1, 1]] },
  work: { accent: WOOD, rects: [[5, 2, 6, 1, 0], [5, 3, 1, 2, 0], [10, 3, 1, 2, 0], [1, 5, 14, 9, 0], [2, 6, 12, 7, 1], [2, 9, 12, 1, 0], [7, 8, 2, 3, 2]] },
  fitness: { accent: CLAY, rects: [[1, 6, 1, 4, 0], [14, 6, 1, 4, 0], [2, 4, 3, 8, 0], [11, 4, 3, 8, 0], [3, 5, 1, 6, 1], [12, 5, 1, 6, 1], [5, 7, 6, 2, 0]] },
  social: { accent: GOLD, rects: [[2, 2, 12, 9, 0], [3, 3, 10, 7, 2], [4, 11, 3, 2, 0], [4, 13, 2, 1, 0], [4, 6, 2, 2, 1], [7, 6, 2, 2, 1], [10, 6, 2, 2, 1]] },
  food: { accent: GOLD, rects: [[5, 1, 1, 3, 0], [8, 2, 1, 3, 0], [11, 1, 1, 3, 0], [1, 6, 14, 2, 0], [2, 8, 12, 4, 0], [4, 12, 8, 2, 0], [3, 8, 10, 3, 1], [5, 11, 6, 2, 1], [5, 14, 6, 1, 0]] },
  rest: { accent: SAGE, rects: [[2, 4, 8, 2, 0], [7, 6, 2, 2, 0], [5, 8, 2, 2, 0], [3, 10, 2, 2, 0], [2, 12, 8, 2, 0], [11, 2, 4, 1, 1], [13, 3, 1, 1, 1], [12, 4, 1, 1, 1], [11, 5, 4, 1, 1]] },
  chores: { accent: WOOD, rects: [[12, 1, 2, 2, 0], [11, 3, 2, 2, 0], [9, 5, 2, 2, 0], [8, 7, 2, 2, 0], [3, 9, 8, 6, 0], [4, 10, 6, 4, 1], [6, 11, 1, 3, 0], [8, 11, 1, 3, 0]] },
  creative: { accent: CLAY, rects: [[5, 1, 6, 11, 0], [6, 2, 4, 2, 1], [6, 5, 4, 6, 2], [7, 5, 2, 6, 1], [6, 12, 4, 1, 0], [7, 13, 2, 2, 0]] },
  other: { accent: SAGE, rects: [[7, 2, 2, 12, 0], [5, 4, 6, 8, 0], [3, 6, 10, 4, 0], [7, 4, 2, 8, 1], [5, 6, 6, 4, 1]] },
  // reward glyphs
  xp: { accent: GOLD, rects: [[5, 2, 6, 12, 0], [3, 4, 10, 8, 0], [5, 3, 6, 10, 1], [4, 5, 8, 6, 1], [7, 5, 2, 6, 0]] },
  attribute: { accent: SAGE, rects: [[7, 2, 2, 1, 0], [6, 3, 4, 1, 0], [5, 4, 6, 1, 0], [4, 5, 8, 1, 0], [3, 6, 10, 2, 0], [6, 8, 4, 6, 0], [7, 4, 2, 9, 1]] },
  room: { accent: WOOD, rects: [[4, 1, 8, 1, 0], [3, 2, 10, 13, 0], [5, 3, 6, 12, 1], [9, 9, 1, 2, 2]] },
  memory: { accent: SAGE, rects: [[4, 3, 8, 1, 0], [3, 4, 10, 3, 0], [4, 7, 8, 2, 0], [5, 9, 6, 2, 0], [6, 11, 4, 2, 0], [7, 13, 2, 1, 0], [5, 4, 6, 3, 1], [6, 7, 4, 2, 1], [7, 9, 2, 2, 1], [5, 4, 2, 1, 2]] },
  back: { accent: SAGE, rects: [[7, 3, 2, 2, 0], [5, 5, 2, 2, 0], [3, 7, 10, 2, 0], [5, 9, 2, 2, 0], [7, 11, 2, 2, 0]] },
  close: { accent: SAGE, rects: [[3, 3, 2, 2, 0], [5, 5, 2, 2, 0], [7, 7, 2, 2, 0], [9, 9, 2, 2, 0], [11, 11, 2, 2, 0], [11, 3, 2, 2, 0], [9, 5, 2, 2, 0], [5, 9, 2, 2, 0], [3, 11, 2, 2, 0]] },
};
function Icon({ name, size = 16 }: { name: string; size?: number }) {
  const g = GLYPHS[name] ?? GLYPHS.other;
  return <svg className="qb-icon" width={size} height={size} viewBox="0 0 16 16" shapeRendering="crispEdges" aria-hidden="true">
    {g.rects.map(([x, y, w, h, tone], i) => <rect key={i} x={x} y={y} width={w} height={h} fill={tone === 0 ? 'currentColor' : tone === 1 ? g.accent : 'var(--cream)'} />)}
  </svg>;
}

export default function QuestBoard<S extends BoardHolder, R extends { state: S; reward?: unknown; duplicate?: boolean }>({ player, state, onState, onFinished, onClose }: Props<S, R>) {
  const quests = state.quests ?? [];
  const lists: Record<Tab, BoardQuest[]> = {
    available: state.board?.available ?? [],
    inProgress: state.board?.inProgress ?? quests.filter(q => q.status === 'active'),
    completed: state.board?.completed ?? quests.filter(q => q.status === 'done').reverse(),
  };
  const [tab, setTab] = useState<Tab>(() => (lists.inProgress.length ? 'inProgress' : 'available'));
  const [picked, setPicked] = useState<string | null>(null);
  const [detailOpen, setDetailOpen] = useState(false); // phones only: list → detail
  const [busy, setBusy] = useState<Busy>(null);
  const busyRef = useRef<Busy>(null);
  const [error, setError] = useState('');
  const [ask, setAsk] = useState<'finish' | 'forfeit' | null>(null);
  const autoAsked = useRef(false);
  const windowRef = useRef<HTMLElement>(null);
  const name = state.sprite.name;

  const list = lists[tab];
  const quest = list.find(q => q.id === picked) ?? list[0] ?? null;
  const locked = busy !== null && busy !== 'suggest';

  function begin(kind: Exclude<Busy, null>) { if (busyRef.current) return false; busyRef.current = kind; setBusy(kind); setError(''); return true; }
  function end() { busyRef.current = null; setBusy(null); }
  function showTab(next: Tab) { setTab(next); setPicked(null); setDetailOpen(false); setAsk(null); setError(''); }
  function close() { if (!locked) onClose(); }

  async function suggest() {
    if (!begin('suggest')) return;
    try { const r = await post<{ state: S }>('/api/quests/suggest', { player }); onState(r.state); setPicked(null); }
    catch (e) { setError(errText(e)); } finally { end(); }
  }
  const placeTimer = useRef<number | undefined>(undefined);
  function savePlace(questId: string, value: string) {
    window.clearTimeout(placeTimer.current);
    placeTimer.current = window.setTimeout(() => {
      post<{ state: S }>('/api/quests/location', { player, questId, label: value.trim() || null })
        .then(r => onState(r.state)).catch(e => setError(errText(e)));
    }, 700);
  }
  async function accept(q: BoardQuest) {
    if (!begin('accept')) return;
    try {
      const r = await post<{ state: S; quest?: BoardQuest }>('/api/quests/accept', { player, questId: q.id });
      onState(r.state); setTab('inProgress'); setPicked(r.quest?.id ?? null); setAsk(null);
    } catch (e) { setError(errText(e)); } finally { end(); }
  }
  async function forfeit(q: BoardQuest) {
    if (!begin('forfeit')) return;
    try { const r = await post<{ state: S }>('/api/quests/forfeit', { player, questId: q.id }); onState(r.state); setPicked(null); setDetailOpen(false); setAsk(null); }
    catch (e) { setError(errText(e)); } finally { end(); }
  }
  async function finish(q: BoardQuest) {
    if (!begin('finish')) return;
    try {
      const r = await post<R>('/api/activities/confirm', { player, summary: 'Finished: ' + q.title, category: q.category, questIds: [q.id], idempotencyKey: 'board:' + q.id });
      if (r.duplicate || !r.reward) { onState(r.state); setAsk(null); setError('That quest was already logged. No extra XP was awarded.'); }
      else onFinished(r);
    } catch (e) { setError(errText(e)); } finally { end(); }
  }

  // Available opened with nothing on it: ask for today's quests once per visit to the board.
  useEffect(() => {
    if (tab !== 'available' || lists.available.length || autoAsked.current) return;
    autoAsked.current = true; void suggest();
  }, [tab, lists.available.length]);

  // Focus: start inside the window, give it back to whatever opened the board on the way out.
  useEffect(() => {
    const opener = document.activeElement as HTMLElement | null;
    windowRef.current?.querySelector<HTMLElement>('[role=tab][aria-selected=true]')?.focus();
    return () => { if (opener?.isConnected) opener.focus(); };
  }, []);
  useEffect(() => {
    if (!window.matchMedia?.('(max-width: 640px)').matches) return;
    const target = detailOpen ? '.qb-back' : picked ? '.qb-row[aria-current=true]' : null;
    if (target) windowRef.current?.querySelector<HTMLElement>(target)?.focus();
  }, [detailOpen]);
  useEffect(() => { if (ask) windowRef.current?.querySelector<HTMLElement>('.qb-ask .btn')?.focus(); }, [ask]);

  // Esc steps back one layer at a time; Tab stays inside the board.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const root = windowRef.current;
      if (!root) return;
      if (e.key === 'Escape') {
        if (ask) { if (!locked) setAsk(null); }
        else if (detailOpen && window.matchMedia?.('(max-width: 640px)').matches) { if (!locked) setDetailOpen(false); }
        else close();
        return;
      }
      if (e.key !== 'Tab') return;
      const items = Array.from(root.querySelectorAll<HTMLElement>('button:not(:disabled)')).filter(el => el.offsetParent !== null && el.tabIndex >= 0);
      if (!items.length) return;
      const first = items[0], last = items[items.length - 1], at = document.activeElement;
      const outside = !root.contains(at);
      if (e.shiftKey && (at === first || outside)) { e.preventDefault(); last.focus(); }
      else if (!e.shiftKey && (at === last || outside)) { e.preventDefault(); first.focus(); }
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  });
  function onTabKey(e: ReactKeyboardEvent<HTMLButtonElement>) {
    const dir = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0;
    if (!dir) return;
    e.preventDefault();
    const next = TABS[(TABS.findIndex(t => t.id === tab) + dir + TABS.length) % TABS.length].id;
    showTab(next);
    requestAnimationFrame(() => windowRef.current?.querySelector<HTMLElement>('#qb-tab-' + next)?.focus());
  }

  const rewards = quest?.rewards;
  const xp = rewards?.xp ?? quest?.rewardXp ?? 0;
  const fromPip = quest?.source === 'gemini';
  const emptyText = tab === 'available' ? (busy === 'suggest' ? '' : 'No quests on the board right now.')
    : tab === 'inProgress' ? 'Nothing in progress. Accept a quest from Available, or plan with ' + name + '.'
    : 'Finished quests are kept here.';

  return <div className="qb-overlay" onClick={close}>
    <section ref={windowRef} className={'qb-window' + (detailOpen ? ' qb-detail-open' : '')} role="dialog" aria-modal="true" aria-labelledby="qb-heading" onClick={e => e.stopPropagation()}>
      <header className="qb-titlebar">
        <h2 id="qb-heading">Quest board</h2>
        <button className="qb-close" aria-label="Close quest board" disabled={locked} onClick={close}><Icon name="close" /></button>
      </header>

      <div className="qb-tabs" role="tablist" aria-label="Quest lists">
        {TABS.map(t => <button key={t.id} id={'qb-tab-' + t.id} className="qb-tab" role="tab" aria-selected={tab === t.id} aria-controls="qb-list" tabIndex={tab === t.id ? 0 : -1} disabled={locked} onClick={() => showTab(t.id)} onKeyDown={onTabKey}>
          <span>{t.label}</span><span className="qb-count">{lists[t.id].length}</span>
        </button>)}
      </div>

      {error && <div className="qb-error" role="alert"><span>{error}</span><button className="btn small" onClick={() => setError('')}>Dismiss</button></div>}

      <div className="qb-body">
        <div className="qb-list-pane" id="qb-list" role="tabpanel" aria-labelledby={'qb-tab-' + tab}>
          {busy === 'suggest' && <p className="qb-thinking" role="status"><img src="/daylings/pip-portrait.svg" alt="" width={28} height={28} /><span>{name} is thinking…</span></p>}
          {list.length ? <ul className="qb-list">
            {list.map(q => <li key={q.id}>
              <button className="qb-row" aria-current={quest?.id === q.id ? 'true' : undefined} disabled={locked} onClick={() => { setPicked(q.id); setDetailOpen(true); setAsk(null); }}>
                <span className="qb-row-icon"><Icon name={q.category} size={24} /></span>
                <span className="qb-row-title">{q.title}</span>
                <span className="qb-xp">+{q.rewards?.xp ?? q.rewardXp ?? 0} XP</span>
              </button>
            </li>)}
          </ul> : emptyText && <p className="qb-empty">{emptyText}</p>}
          {tab === 'available' && <div className="qb-list-foot">
            <button className="btn qb-btn" disabled={busy !== null} onClick={() => void suggest()}>{busy === 'suggest' ? 'Fetching…' : 'New quests'}</button>
          </div>}
        </div>

        <div className="qb-detail-pane">
          {quest ? <>
            <div className="qb-detail-scroll">
              <button className="btn small qb-back" disabled={locked} onClick={() => { setDetailOpen(false); setAsk(null); }}><Icon name="back" size={14} /><span>Back</span></button>
              <div className="qb-head">
                <div className="qb-portrait"><img src="/daylings/pip-portrait.svg" alt="" width={52} height={52} /></div>
                <div className="qb-head-text">
                  <p className="qb-giver">{fromPip ? 'Posted by ' + name : 'Your own quest'}</p>
                  <h3>{quest.title}</h3>
                  <ul className="qb-meta" aria-label="Quest details">
                    <li><Icon name={quest.category} />{cap(quest.category)}</li>
                    <li>{quest.effort} EP · Effort</li>
                    <li>{duration(quest.minutes)}</li>
                  </ul>
                </div>
                {tab === 'completed' && <span className="qb-stamp">Done</span>}
              </div>

              <h4>Quest summary</h4>
              <p className="qb-summary">{quest.note?.trim() || quest.title}</p>

              <h4>Rewards</h4>
              <ul className="qb-rewards">
                <li className="qb-reward-main"><Icon name="xp" size={24} /><b>+{xp} XP</b></li>
                {rewards?.attribute && <li className="qb-reward-main"><Icon name="attribute" size={24} /><b>+{rewards.attribute.points} {rewards.attribute.name}</b></li>}
                {(rewards?.extras ?? []).map((x, i) => <li key={i} className="qb-reward-extra"><Icon name={x.kind === 'room' ? 'room' : 'memory'} /><span>{x.label}</span></li>)}
              </ul>

              {tab !== 'completed' && <QuestNavigator key={quest.id} location={quest.location} onDestinationChange={v => savePlace(quest.id, v)} />}
            </div>

            <footer className="qb-foot">
              {tab === 'available' && <button className="btn primary qb-btn" disabled={busy !== null} onClick={() => void accept(quest)}>{busy === 'accept' ? 'Accepting…' : 'Accept'}</button>}
              {tab === 'inProgress' && !ask && <>
                <button className="btn qb-btn" disabled={busy !== null} onClick={() => setAsk('forfeit')}>Forfeit</button>
                <button className="btn primary qb-btn" disabled={busy !== null} onClick={() => setAsk('finish')}>Finish quest</button>
              </>}
              {tab === 'inProgress' && ask && <div className="qb-ask" role="group" aria-label={ask === 'finish' ? 'Confirm finishing' : 'Confirm forfeit'}>
                <p>{ask === 'finish' ? 'All done with this one? You earn ' + xp + ' XP.' : 'Give this quest up? There is no penalty.'}</p>
                <div className="qb-ask-actions">
                  {ask === 'finish'
                    ? <button className="btn primary qb-btn" disabled={busy !== null} onClick={() => void finish(quest)}>{busy === 'finish' ? 'Saving…' : 'Yes, finished'}</button>
                    : <button className="btn qb-btn qb-danger" disabled={busy !== null} onClick={() => void forfeit(quest)}>{busy === 'forfeit' ? 'Forfeiting…' : 'Yes, forfeit'}</button>}
                  <button className="btn qb-btn" disabled={busy !== null} onClick={() => setAsk(null)}>{ask === 'finish' ? 'Not yet' : 'Keep it'}</button>
                </div>
              </div>}
              {tab === 'completed' && <p className="qb-done-note">Completed{quest.day ? ' on ' + quest.day : ''}. Rewards already collected.</p>}
            </footer>
          </> : <p className="qb-empty qb-detail-empty">{busy === 'suggest' ? name + ' is writing today\'s quests.' : 'Pick a quest to see what it asks and what it gives.'}</p>}
        </div>
      </div>
    </section>
  </div>;
}
