import { useEffect, useRef, useState, type KeyboardEvent as ReactKeyboardEvent } from 'react';
import './character-sheet.css';
import { markAvatarBroken, useAvatarUrl } from './playerStore';

// Character sheet: who the player is (Character), what they have earned (Achievements) and what happened (Journal).
// Read-only: everything shown is derived by the server and arrives on the game state.

type Attribute = { key: string; name: string; points: number; level: number };
type Achievement = { key: string; name: string; description: string; progress: number; goal: number; unlocked: boolean };
type Totals = { xpEarned?: number; questsDone?: number; questsActive?: number; memories?: number; rooms?: number; daysActive?: number };
type Stats = { title?: string; attributes?: Attribute[]; totals?: Totals; achievements?: Achievement[]; achievementsUnlocked?: number };
type SheetMemory = { id: string; title: string; category?: string; note?: string; date?: string; souvenir?: { emoji?: string; label?: string; imageUrl?: string } };
type TimelineEntry = { at?: string; kind?: string; text?: string; xp?: number };
type SheetProfile = { name?: string; joinedAt?: string; homeTheme?: { name?: string } };
export type SheetState = {
  sprite: { name: string; level: number; xp: number; xpToNext: number };
  memories?: SheetMemory[];
  timeline?: TimelineEntry[];
  stats?: Stats;
  profile?: SheetProfile;
};
export type SheetTab = 'character' | 'achievements' | 'journal';

const TABS: { id: SheetTab; label: string }[] = [
  { id: 'character', label: 'Character' },
  { id: 'achievements', label: 'Achievements' },
  { id: 'journal', label: 'Journal' },
];
const cap = (s: string) => (s ? s[0].toUpperCase() + s.slice(1) : s);
const num = (v: unknown) => (typeof v === 'number' && Number.isFinite(v) ? v : 0);
function niceDate(value?: string) {
  if (!value) return '';
  const d = new Date(/^\d{4}-\d{2}-\d{2}$/.test(value) ? value + 'T00:00:00' : value);
  if (Number.isNaN(d.getTime())) return value;
  return d.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });
}

// Pixel glyphs on a 16×16 grid: [x, y, w, h, tone]. Tone 0 = ink, 1 = accent, 2 = paper.
type Rect = [number, number, number, number, 0 | 1 | 2];
type Glyph = { accent: string; rects: Rect[] };
const SAGE = 'var(--sage)', GOLD = 'var(--xp)', WOOD = 'var(--wood-light)', CLAY = '#d98a6a';
const GLYPHS: Record<string, Glyph> = {
  // achievements
  first_quest: { accent: CLAY, rects: [[4, 2, 2, 12, 0], [6, 2, 8, 7, 0], [6, 3, 7, 5, 1], [2, 14, 6, 1, 0]] },
  first_memory: { accent: CLAY, rects: [[3, 3, 4, 1, 0], [9, 3, 4, 1, 0], [2, 4, 12, 4, 0], [3, 8, 10, 2, 0], [4, 10, 8, 1, 0], [5, 11, 6, 1, 0], [6, 12, 4, 1, 0], [7, 13, 2, 1, 0], [3, 4, 4, 3, 1], [9, 4, 4, 3, 1], [4, 7, 8, 2, 1], [5, 9, 6, 1, 1], [6, 10, 4, 1, 1], [7, 11, 2, 1, 1], [4, 5, 1, 1, 2]] },
  three_in_a_day: { accent: GOLD, rects: [[1, 9, 4, 5, 0], [6, 6, 4, 8, 0], [11, 3, 4, 11, 0], [2, 10, 2, 3, 1], [7, 7, 2, 6, 1], [12, 4, 2, 9, 1]] },
  big_one: { accent: SAGE, rects: [[1, 6, 1, 4, 0], [14, 6, 1, 4, 0], [2, 4, 3, 8, 0], [11, 4, 3, 8, 0], [3, 5, 1, 6, 1], [12, 5, 1, 6, 1], [5, 7, 6, 2, 0]] },
  collector: { accent: WOOD, rects: [[2, 4, 12, 10, 0], [3, 5, 10, 3, 1], [3, 9, 10, 4, 1], [7, 7, 2, 3, 2]] },
  pixel_art: { accent: SAGE, rects: [[2, 2, 12, 12, 0], [3, 3, 10, 10, 2], [10, 4, 2, 2, 0], [3, 10, 10, 3, 1], [5, 8, 4, 2, 1], [6, 7, 2, 1, 1]] },
  new_place: { accent: WOOD, rects: [[4, 1, 8, 1, 0], [3, 2, 10, 13, 0], [5, 3, 6, 12, 1], [9, 9, 1, 2, 2]] },
  level_3: { accent: GOLD, rects: [[7, 2, 2, 1, 0], [6, 3, 4, 1, 0], [5, 4, 6, 1, 0], [4, 5, 8, 1, 0], [3, 6, 10, 2, 0], [6, 8, 4, 6, 0], [7, 4, 2, 9, 1]] },
  two_days: { accent: CLAY, rects: [[2, 3, 12, 11, 0], [3, 4, 10, 2, 1], [3, 7, 10, 6, 2], [4, 1, 2, 3, 0], [10, 1, 2, 3, 0], [4, 8, 2, 2, 0], [8, 8, 2, 2, 1]] },
  fallback: { accent: GOLD, rects: [[5, 2, 6, 12, 0], [3, 4, 10, 8, 0], [5, 3, 6, 10, 1], [4, 5, 8, 6, 1], [7, 5, 2, 6, 0]] },
  // attributes
  intellect: { accent: SAGE, rects: [[2, 3, 12, 11, 0], [3, 4, 4, 9, 2], [9, 4, 4, 9, 2], [4, 6, 2, 1, 1], [4, 8, 2, 1, 1], [4, 10, 2, 1, 1], [10, 6, 2, 1, 1], [10, 8, 2, 1, 1], [10, 10, 2, 1, 1]] },
  career: { accent: WOOD, rects: [[5, 2, 6, 1, 0], [5, 3, 1, 2, 0], [10, 3, 1, 2, 0], [1, 5, 14, 9, 0], [2, 6, 12, 7, 1], [2, 9, 12, 1, 0], [7, 8, 2, 3, 2]] },
  fitness: { accent: CLAY, rects: [[1, 6, 1, 4, 0], [14, 6, 1, 4, 0], [2, 4, 3, 8, 0], [11, 4, 3, 8, 0], [3, 5, 1, 6, 1], [12, 5, 1, 6, 1], [5, 7, 6, 2, 0]] },
  social: { accent: GOLD, rects: [[2, 2, 12, 9, 0], [3, 3, 10, 7, 2], [4, 11, 3, 2, 0], [4, 13, 2, 1, 0], [4, 6, 2, 2, 1], [7, 6, 2, 2, 1], [10, 6, 2, 2, 1]] },
  creativity: { accent: CLAY, rects: [[5, 1, 6, 11, 0], [6, 2, 4, 2, 1], [6, 5, 4, 6, 2], [7, 5, 2, 6, 1], [6, 12, 4, 1, 0], [7, 13, 2, 2, 0]] },
  wellbeing: { accent: SAGE, rects: [[7, 2, 2, 12, 0], [5, 4, 6, 8, 0], [3, 6, 10, 4, 0], [7, 4, 2, 8, 1], [5, 6, 6, 4, 1]] },
  close: { accent: SAGE, rects: [[3, 3, 2, 2, 0], [5, 5, 2, 2, 0], [7, 7, 2, 2, 0], [9, 9, 2, 2, 0], [11, 11, 2, 2, 0], [11, 3, 2, 2, 0], [9, 5, 2, 2, 0], [5, 9, 2, 2, 0], [3, 11, 2, 2, 0]] },
};
function Icon({ name, size = 16, flat = false }: { name: string; size?: number; flat?: boolean }) {
  const g = GLYPHS[name] ?? GLYPHS.fallback;
  // flat: one tone only, for the silhouette of a locked badge (paper areas become cut-outs)
  return <svg className="cs-icon" width={size} height={size} viewBox="0 0 16 16" shapeRendering="crispEdges" aria-hidden="true">
    {g.rects.map(([x, y, w, h, tone], i) => <rect key={i} x={x} y={y} width={w} height={h} fill={flat ? (tone === 2 ? 'var(--cs-flat-bg)' : 'currentColor') : tone === 0 ? 'currentColor' : tone === 1 ? g.accent : 'var(--cream)'} />)}
  </svg>;
}

function Avatar({ name }: { name: string }) {
  const url = useAvatarUrl();
  return <div className={'cs-avatar' + (url ? ' cs-avatar-drawn' : '')}>
    {url
      ? <img src={url} alt={'Portrait of ' + name} draggable={false} onError={() => markAvatarBroken(url)} />
      : <img src="/daylings/pip-portrait.svg" alt={'Portrait of ' + name} draggable={false} />}
  </div>;
}

type Props = { state: SheetState; initialTab?: SheetTab; onClose: () => void };

export default function CharacterSheet({ state, initialTab = 'character', onClose }: Props) {
  const [tab, setTab] = useState<SheetTab>(initialTab);
  const windowRef = useRef<HTMLElement>(null);
  const { sprite, stats, profile } = state;
  const attributes = stats?.attributes ?? [];
  const achievements = stats?.achievements ?? [];
  const totals = stats?.totals;
  const unlockedCount = stats?.achievementsUnlocked ?? achievements.filter(a => a.unlocked).length;
  const [pickedKey, setPickedKey] = useState<string | null>(null);
  const picked = achievements.find(a => a.key === pickedKey) ?? achievements.find(a => a.unlocked) ?? achievements[0] ?? null;
  const memories = (state.memories ?? []).slice().reverse();
  const timeline = (state.timeline ?? []).slice().reverse();
  const [brokenArt, setBrokenArt] = useState<Record<string, boolean>>({});
  const playerName = profile?.name?.trim() || 'Traveller';
  const xpFill = Math.max(0, Math.min(1, num(sprite.xp) / Math.max(1, num(sprite.xpToNext))));

  // Focus: start on the open tab, give it back to whatever opened the sheet (or the Menu button if that is gone).
  useEffect(() => {
    const opener = document.activeElement as HTMLElement | null;
    windowRef.current?.querySelector<HTMLElement>('[role=tab][aria-selected=true]')?.focus();
    return () => {
      const back = opener?.isConnected && opener !== document.body ? opener : document.querySelector<HTMLElement>('.dock-btn[aria-label="Menu"]');
      back?.focus();
    };
  }, []);

  // Esc closes; Tab stays inside the sheet.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const root = windowRef.current;
      if (!root) return;
      if (e.key === 'Escape') { e.stopPropagation(); onClose(); return; }
      if (e.key !== 'Tab') return;
      const items = Array.from(root.querySelectorAll<HTMLElement>('button:not(:disabled),[tabindex="0"]')).filter(el => el.offsetParent !== null && el.tabIndex >= 0);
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
    setTab(next);
    requestAnimationFrame(() => windowRef.current?.querySelector<HTMLElement>('#cs-tab-' + next)?.focus());
  }

  const totalCells: [string, number][] = [
    ['XP earned', num(totals?.xpEarned)],
    ['Quests done', num(totals?.questsDone)],
    ['Memories', num(totals?.memories ?? state.memories?.length)],
    ['Rooms', num(totals?.rooms)],
    ['Days active', num(totals?.daysActive)],
  ];

  return <div className="cs-overlay" onClick={onClose}>
    <section ref={windowRef} className="cs-window" role="dialog" aria-modal="true" aria-labelledby="cs-heading" onClick={e => e.stopPropagation()}>
      <header className="cs-titlebar">
        <h2 id="cs-heading">Character</h2>
        <button className="cs-close" aria-label="Close character sheet" onClick={onClose}><Icon name="close" /></button>
      </header>

      <div className="cs-tabs" role="tablist" aria-label="Character sheet sections">
        {TABS.map(t => <button key={t.id} id={'cs-tab-' + t.id} className="cs-tab" role="tab" aria-selected={tab === t.id} aria-controls="cs-panel" tabIndex={tab === t.id ? 0 : -1} onClick={() => setTab(t.id)} onKeyDown={onTabKey}>
          <span>{t.label}</span>
          {t.id === 'achievements' && achievements.length > 0 && <span className="cs-count">{unlockedCount}/{achievements.length}</span>}
        </button>)}
      </div>

      <div className="cs-body" id="cs-panel" role="tabpanel" aria-labelledby={'cs-tab-' + tab} tabIndex={0} key={tab}>
        {tab === 'character' && <div className="cs-character">
          <div className="cs-id">
            <Avatar name={playerName} />
            <div className="cs-nameplate">
              <b>{playerName}</b>
              <span>{stats?.title || 'Newcomer'}</span>
            </div>
          </div>

          <div className="cs-sheet">
            <div className="cs-level">
              <div className="cs-level-badge" aria-hidden="true"><small>LV</small><b>{sprite.level}</b></div>
              <div className="cs-level-text">
                <div className="cs-level-row"><b>Level {sprite.level}</b><span>{num(sprite.xp)}/{num(sprite.xpToNext)} XP</span></div>
                <div className="cs-xp-bar" role="progressbar" aria-label="XP to next level" aria-valuemin={0} aria-valuenow={num(sprite.xp)} aria-valuemax={num(sprite.xpToNext)}><span style={{ width: xpFill * 100 + '%' }} /></div>
              </div>
            </div>

            <dl className="cs-facts">
              <div><dt>Companion</dt><dd>{sprite.name}</dd></div>
              <div><dt>Home</dt><dd>{profile?.homeTheme?.name || 'A cosy little room'}</dd></div>
              <div><dt>Joined</dt><dd>{niceDate(profile?.joinedAt) || 'Just arrived'}</dd></div>
            </dl>

            <h3>Attributes</h3>
            {attributes.length ? <ul className="cs-attrs">
              {attributes.map(a => {
                const points = Math.max(0, Math.floor(num(a.points)));
                const filled = points ? (points + 4) % 5 : 0;
                return <li key={a.key} className="cs-attr">
                  <span className="cs-attr-icon"><Icon name={a.key} size={24} /></span>
                  <span className="cs-attr-name">{a.name}</span>
                  <span className="cs-attr-level">Lv {num(a.level) || 1}</span>
                  <span className="cs-segs" role="img" aria-label={filled + ' of 5 points towards the next level'}>
                    {[0, 1, 2, 3, 4].map(i => <i key={i} className={i < filled ? 'on' : ''} />)}
                  </span>
                  <span className="cs-attr-points">{points} pt{points === 1 ? '' : 's'}</span>
                </li>;
              })}
            </ul> : <p className="cs-empty">No attributes yet. Finish a quest and {sprite.name} will start keeping score.</p>}

            <h3>So far</h3>
            <ul className="cs-totals">
              {totalCells.map(([label, value]) => <li key={label}><b>{value}</b><span>{label}</span></li>)}
            </ul>
          </div>
        </div>}

        {tab === 'achievements' && (achievements.length ? <div className="cs-achievements">
          {picked && <div className={'cs-ach-detail' + (picked.unlocked ? '' : ' locked')} aria-live="polite">
            <span className="cs-ach-big"><Icon name={picked.key in GLYPHS ? picked.key : 'fallback'} size={40} flat={!picked.unlocked} /></span>
            <div className="cs-ach-text">
              <p className="cs-ach-state">{picked.unlocked ? 'Unlocked' : 'Locked · ' + picked.progress + '/' + picked.goal}</p>
              <h3>{picked.name}</h3>
              <p>{picked.description}</p>
            </div>
          </div>}
          <ul className="cs-badges" aria-label={unlockedCount + ' of ' + achievements.length + ' achievements unlocked'}>
            {achievements.map(a => {
              const goal = Math.max(1, num(a.goal));
              const progress = Math.max(0, Math.min(goal, num(a.progress)));
              return <li key={a.key}>
                <button className={'cs-badge' + (a.unlocked ? ' unlocked' : ' locked')} aria-pressed={picked?.key === a.key} aria-label={a.name + (a.unlocked ? ', unlocked' : ', locked, ' + progress + ' of ' + goal)} onClick={() => setPickedKey(a.key)}>
                  <span className="cs-badge-art"><Icon name={a.key in GLYPHS ? a.key : 'fallback'} size={32} flat={!a.unlocked} /></span>
                  <span className="cs-badge-name">{a.name}</span>
                  {a.unlocked ? <span className="cs-badge-done">Unlocked</span> : <span className="cs-badge-progress">
                    <span className="cs-badge-bar"><span style={{ width: (progress / goal) * 100 + '%' }} /></span>
                    <span className="cs-badge-num">{progress}/{goal}</span>
                  </span>}
                </button>
              </li>;
            })}
          </ul>
        </div> : <p className="cs-empty cs-empty-page">The badge case is still empty. Finish your first quest and something will turn up here.</p>)}

        {tab === 'journal' && <div className="cs-journal">
          <h3>Memories</h3>
          {memories.length ? <ul className="cs-memories">
            {memories.map(m => <li key={m.id} className="cs-memory">
              <span className="cs-memory-art">
                {m.souvenir?.imageUrl && !brokenArt[m.id]
                  ? <img src={m.souvenir.imageUrl} alt="" draggable={false} onError={() => setBrokenArt(b => ({ ...b, [m.id]: true }))} />
                  : <span className="cs-memory-emoji" aria-hidden="true">{m.souvenir?.emoji || '·'}</span>}
              </span>
              <div className="cs-memory-text">
                <b>{m.title}</b>
                <p className="cs-memory-meta">{[niceDate(m.date), m.category ? cap(m.category) : ''].filter(Boolean).join(' · ')}</p>
                {m.note?.trim() && <p className="cs-memory-note">{m.note}</p>}
              </div>
            </li>)}
          </ul> : <p className="cs-empty">These pages are still blank. Tell {sprite.name} about something you did today and it will be written here.</p>}

          <h3>Adventure log</h3>
          {timeline.length ? <ol className="cs-timeline">
            {timeline.map((t, i) => <li key={i}>
              <span className="cs-time-date">{niceDate(t.at)}</span>
              <span className="cs-time-text">{t.text}</span>
              {num(t.xp) > 0 && <span className="cs-time-xp">+{t.xp} XP</span>}
            </li>)}
          </ol> : <p className="cs-empty">Nothing logged yet. Every little quest and outing will leave a line here.</p>}
        </div>}
      </div>
    </section>
  </div>;
}

/** Always-on: watches the game state and announces achievements that have just been unlocked. Silent on first load and after a reset. */
export function AchievementToast({ state, onOpen }: { state: SheetState & { playerId?: string }; onOpen?: () => void }) {
  const [queue, setQueue] = useState<{ id: number; key: string; name: string }[]>([]);
  const prev = useRef<{ player?: string; unlocked: Set<string>; memoryIds: string[]; timeline: number } | null>(null);
  const seq = useRef(0);
  const list = state.stats?.achievements;
  useEffect(() => {
    if (!list) return; // no stats yet (first paint, or an old server): nothing to compare
    const unlocked = new Set(list.filter(a => a.unlocked).map(a => a.key));
    const memoryIds = (state.memories ?? []).map(m => m.id);
    const timeline = state.timeline?.length ?? 0;
    const before = prev.current;
    prev.current = { player: state.playerId, unlocked, memoryIds, timeline };
    if (!before) return; // first real state is the baseline
    // A different player, or a world that was wiped and re-seeded, is a new baseline rather than a string of wins.
    const replaced = before.player !== state.playerId || timeline < before.timeline || timeline - before.timeline > 2 || memoryIds.length - before.memoryIds.length > 1
      || before.memoryIds.some(id => !memoryIds.includes(id)) || [...before.unlocked].some(k => !unlocked.has(k));
    if (replaced) { setQueue([]); return; }
    const fresh = list.filter(a => a.unlocked && !before.unlocked.has(a.key));
    if (fresh.length) setQueue(q => [...q, ...fresh.map(a => ({ id: ++seq.current, key: a.key, name: a.name }))]);
  }, [list, state.playerId]);
  const current = queue[0];
  useEffect(() => {
    if (!current) return;
    const t = setTimeout(() => setQueue(q => q.slice(1)), 5000);
    return () => clearTimeout(t);
  }, [current?.id]);
  if (!current) return null;
  return <>
    <span className="sr-only" role="status">Achievement unlocked: {current.name}</span>
    <button key={current.id} className="panel unlock cs-toast" aria-label={'Achievement unlocked: ' + current.name + '. Open achievements'} onClick={() => { setQueue(q => q.slice(1)); onOpen?.(); }}>
      <span className="unlock-art cs-toast-art"><Icon name={current.key in GLYPHS ? current.key : 'fallback'} size={40} /></span>
      <span className="unlock-text"><small>Achievement unlocked</small><b>{current.name}</b>{queue.length > 1 && <i>+{queue.length - 1} more</i>}</span>
    </button>
  </>;
}
