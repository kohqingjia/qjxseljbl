// Personal rooms: the offer after a confirmed activity, the portals in the home room, and the room scene.
// App hooks in with: noteRoomOffer(result) after each /api/activities/confirm, <RoomStage> around the stage
// contents, and <RoomPortals> beside the shelf souvenirs. Everything else lives here.
import { useEffect, useRef, useState, useSyncExternalStore, type FormEvent, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { AvatarSprite } from './Onboarding';
import { useAvatarUrl } from './playerStore';
import './rooms.css';
import { useWalk } from './useWalk';

const ROOM_BOUNDS = { minX: 60, maxX: 660, minY: 300, maxY: 372 };

type Template = 'cafe' | 'gym' | 'library' | 'workshop' | 'garden';
export type Room = { id: string; template: string; name: string; categories: string[]; createdAt?: string };
export type RoomOffer = { template: string; suggestedName: string; categories: string[]; because: string };
type Souvenir = { emoji?: string; imageUrl?: string };
type RoomMemory = { id: string; title: string; category: string; date?: string; souvenir?: Souvenir };
type RoomQuest = { id: string; title: string; category: string; status: string; day?: string };
type RoomsState = { rooms?: Room[]; memories?: RoomMemory[]; quests?: RoomQuest[]; sprite: { name: string } };
type Mood = 'idle' | 'listening' | 'talking' | 'celebrating';

const TEMPLATES: Record<Template, { tint: string; spawn: [number, number]; invite: (because: string) => string; arrive: string }> = {
  cafe: { tint: '#bd6f5a', spawn: [330, 356], arrive: 'Smells like fresh coffee in here.',
    invite: b => b === 'social' ? 'You have been making time for people for real. Shall we open a portal to a little café of our own?' : 'You have been eating well for real. Shall we open a portal to a little café of our own?' },
  gym: { tint: '#7fa7a0', spawn: [352, 356], arrive: 'Mats are out. Ready when you are.',
    invite: () => 'You have been moving your body for real. Shall we open a portal to a studio of our own?' },
  library: { tint: '#8d6b4b', spawn: [372, 356], arrive: 'Quiet shelves, and a seat by the window.',
    invite: () => 'You have been studying for real. Shall we open a portal to a quiet library?' },
  workshop: { tint: '#e9b23c', spawn: [352, 352], arrive: 'Tools on the wall, something half-built on the bench.',
    invite: b => b === 'creative' ? 'You have been making things for real. Shall we open a portal to a workshop?' : 'You have been putting the work in for real. Shall we open a portal to a workshop?' },
  garden: { tint: '#8db280', spawn: [300, 372], arrive: 'Fresh air. Nothing to do here but breathe.',
    invite: b => b === 'chores' ? 'You have been looking after your space for real. Shall we open a portal to a garden?' : 'You have been resting properly for real. Shall we open a portal to a garden?' },
};
const known = (t: string): t is Template => t in TEMPLATES;
const meta = (t: string) => known(t) ? TEMPLATES[t] : { tint: '#8db280', spawn: [352, 356] as [number, number], arrive: 'A new corner of our world.', invite: () => 'You have earned a new place for real. Shall we open a portal to it?' };

// ---- tiny module store, so the offer, the portals and the scene need no props threaded through App ----
type Snap = { offer: RoomOffer | null; visiting: string | null; fresh: string | null; home: Room[] };
let snap: Snap = { offer: null, visiting: null, fresh: null, home: [] };
const subs = new Set<() => void>();
const subscribe = (fn: () => void) => { subs.add(fn); return () => { subs.delete(fn); }; };
function set(patch: Partial<Snap>) { snap = { ...snap, ...patch }; subs.forEach(fn => fn()); }
const useRooms = () => useSyncExternalStore(subscribe, () => snap);
let offerTimer = 0;

/** Call with every /api/activities/confirm response. Shows the invitation once the reward animation has had a moment. */
export function noteRoomOffer(result: unknown) {
  const o = (result as { roomOffer?: Partial<RoomOffer> | null } | null)?.roomOffer;
  if (!o || typeof o.template !== 'string') return;
  const offer: RoomOffer = { template: o.template, suggestedName: String(o.suggestedName ?? 'New room'), categories: Array.isArray(o.categories) ? o.categories.map(String) : [], because: String(o.because ?? '') };
  window.clearTimeout(offerTimer);
  offerTimer = window.setTimeout(() => set({ offer }), 2500);
}

async function post<T>(path: string, body: unknown): Promise<T> {
  const res = await fetch(path, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
  const data = await res.json().catch(() => null);
  if (!res.ok || data === null) {
    const msg = data?.detail ?? data?.error;
    throw new Error(typeof msg === 'string' ? msg : msg ? JSON.stringify(msg) : 'Request failed (' + res.status + ')');
  }
  return data as T;
}
function useGameLayer() {
  const [el, setEl] = useState<Element | null>(null);
  useEffect(() => { setEl(document.querySelector('.game') ?? document.body); }, []);
  return el;
}

// ---- pixel icons ----
const Px = ({ d, size = 16 }: { d: string; size?: number }) => <svg width={size} height={size} viewBox="0 0 16 16" shapeRendering="crispEdges" fill="currentColor" fillRule="evenodd" aria-hidden="true"><path d={d} /></svg>;
const HOME = 'M7 1h2v1h1v1h1v1h1v1h1v1h1v2h-2v6H9v-4H7v4H4V8H2V6h1V5h1V4h1V3h1V2h1z';
const CROSS = 'M3 4h1V3h1v1h1v1h1v1h2V5h1V4h1V3h1v1h1v1h-1v1h-1v1h-1v2h1v1h1v1h1v1h-1v1h-1v-1h-1v-1h-1v-1H7v1H6v1H5v1H4v1H3v-1H2v-1h1v-1h1v-1h1V7H4V6H3V5H2V4z';
const BOX = 'M2 3h12v3h-1v7H3V6H2zM4 6v6h8V6zM6 7h4v2H6z';
const TICK = 'M12 3h2v2h-1v2h-1v2h-1v2h-1v2H7v-2H5V9H3V7h2v2h2V9h1V7h1V5h1V4h2z';

function PortalArt({ tint }: { tint: string }) {
  return <svg viewBox="0 0 16 25" shapeRendering="crispEdges" aria-hidden="true">
    <path d="M3 1h10v1h1v1h1v20H1V3h1V2h1z" fill="#3a2e22" />
    <path d="M4 2h8v1h1v1h1v18H2V4h1V3h1z" fill="#8d6b4b" />
    <path d="M4 2h8v1H4zM3 3h1v1H3zM2 4h1v18H2z" fill="#c99966" />
    <path d="M5 4h6v1h1v17H4V5h1z" fill="#3a2e22" />
    <path d="M5 5h6v1h0v16H5z" fill={tint} />
    <g className="portal-shimmer a" fill="#fff8e0"><rect x="6" y="7" width="1" height="3" /><rect x="9" y="12" width="1" height="2" /><rect x="7" y="17" width="1" height="2" /></g>
    <g className="portal-shimmer b" fill="#fff8e0"><rect x="9" y="6" width="1" height="2" /><rect x="6" y="13" width="1" height="3" /><rect x="9" y="18" width="1" height="2" /></g>
    <rect x="5" y="5" width="6" height="2" fill="#fff8e0" opacity=".35" />
    <rect x="0" y="23" width="16" height="2" fill="#3a2e22" /><rect x="1" y="23" width="14" height="1" fill="#c99966" />
  </svg>;
}

// Anchor slots on the home room's back wall, in room units (720x440): clear of the window, frame, shelf and desk.
// Ordered so the first ones stay clear of the character's spots and the thought bubble.
const PORTAL_SLOTS: [number, number][] = [[280, 178], [346, 178], [412, 178], [672, 178], [478, 178]];

/** Portals for the player's rooms. Render inside the home stage, beside the shelf souvenirs. */
export function RoomPortals({ state }: { state: { rooms?: Room[]; sprite: unknown } }) {
  const { fresh } = useRooms();
  const rooms = state.rooms;
  const sig = (rooms ?? []).map(r => r.id + r.name).join('|');
  useEffect(() => { set({ home: rooms ?? [] }); }, [sig]); // eslint-disable-line react-hooks/exhaustive-deps
  if (!rooms?.length) return null;
  return <>{rooms.slice(0, PORTAL_SLOTS.length).map((room, i) => {
    const [x, y] = PORTAL_SLOTS[i];
    return <button key={room.id} type="button" className={'room-portal' + (room.id === fresh ? ' appear' : '') + (x > 600 ? ' edge' : '')}
      style={{ left: x / 7.2 + '%', top: y / 4.4 + '%' }} aria-label={'Portal to ' + room.name}
      onAnimationEnd={e => { if (e.animationName === 'room-portal-appear') set({ fresh: null }); }}
      onClick={() => set({ visiting: room.id, fresh: null })}>
      <PortalArt tint={meta(room.template).tint} />
      <span className="room-portal-name" aria-hidden="true">{room.name}</span>
    </button>;
  })}</>;
}

/** The door art, drawn inside the home room's SVG behind the character so the character walks in front of it. */
export function HomePortalArt() {
  const { home } = useRooms();
  return <g>{home.slice(0, PORTAL_SLOTS.length).map((room, i) => {
    const [x, y] = PORTAL_SLOTS[i];
    return <svg key={room.id} x={x} y={y} width={56} height={87.5}><PortalArt tint={meta(room.template).tint} /></svg>;
  })}</g>;
}

const tapRef: { current: ((e: React.PointerEvent<SVGSVGElement>) => void) | null } = { current: null };

function RoomCharacter({ mood, audioLevel, at }: { mood: Mood; audioLevel: number; at: [number, number] }) {
  const avatar = useAvatarUrl();
  const [tick, setTick] = useState(0);
  useEffect(() => { const t = window.setInterval(() => setTick(v => (v + 1) % 60), 180); return () => window.clearInterval(t); }, []);
  const walk = useWalk(at, ROOM_BOUNDS);
  useEffect(() => { tapRef.current = walk.onPointerDown; });
  const frame = mood === 'celebrating' ? 6 : walk.moving ? 4 + tick % 2 : mood === 'talking' ? (audioLevel > .035 ? 3 : 0) : mood === 'listening' ? 2 : tick % 24 === 23 ? 1 : 0;
  const flip = walk.manual && walk.dir < 0;
  return <g transform={`translate(${walk.pos[0] - 73 + (flip ? 145.6 : 0)} ${walk.pos[1] - 139}) scale(${flip ? -1.3 : 1.3} 1.3)`}>
    {avatar ? <AvatarSprite url={avatar} mood={mood} walking={walk.moving} />
      : <svg width="112" height="112" viewBox={(frame * 112) + ' 0 112 112'} overflow="hidden"><image href="/daylings/pip-frames.svg" width="896" height="112" style={{ imageRendering: 'pixelated' }} /></svg>}
  </g>;
}

function RoomScene({ room, state, mood, audioLevel }: { room: Room; state: RoomsState; mood: Mood; audioLevel: number }) {
  const m = meta(room.template);
  const layer = useGameLayer();
  const [artFailed, setArtFailed] = useState(false);
  const [brokenImg, setBrokenImg] = useState<Record<string, boolean>>({});
  const [listOpen, setListOpen] = useState(() => typeof window !== 'undefined' && !!window.matchMedia?.('(min-width: 900px)').matches);
  const homeBtn = useRef<HTMLButtonElement>(null);
  useEffect(() => { homeBtn.current?.focus({ preventScroll: true }); }, []);
  useEffect(() => {
    if (!listOpen) return;
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape' && !document.querySelector('.overlay,.room-offer')) setListOpen(false); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [listOpen]);
  const inRoom = (c: string) => room.categories.includes(c);
  const memories = (state.memories ?? []).filter(x => inRoom(x.category)).slice().reverse();
  const quests = (state.quests ?? []).filter(q => q.status === 'done' && inRoom(q.category)).slice().reverse();
  const count = memories.length + quests.length;
  return <>
    <svg className="room-scene" data-template={room.template} onPointerDown={e => tapRef.current?.(e)} viewBox="0 0 720 440" preserveAspectRatio="xMidYMid meet" role="img" aria-label={room.name + ', one of your rooms'}>
      {artFailed
        ? <><image href="/daylings/room-reference.svg" width="720" height="440" /><rect width="720" height="440" fill={m.tint} opacity=".28" /></>
        : <image href={'/daylings/rooms/' + room.template + '.svg'} width="720" height="440" onError={() => setArtFailed(true)} />}
      <RoomCharacter mood={mood} audioLevel={audioLevel} at={m.spawn} />
    </svg>
    <div className="room-bar">
      <button ref={homeBtn} type="button" className="room-btn" onClick={() => set({ visiting: null })} aria-label="Go back home"><Px d={HOME} size={20} /><span>Home</span></button>
      <span className="room-plate" role="status"><b>{room.name}</b><small>{m.arrive}</small></span>
      <button type="button" className="room-btn" aria-expanded={listOpen} aria-controls="room-items" onClick={() => setListOpen(o => !o)}><Px d={BOX} size={20} /><span>{count}</span><span className="sr-only"> things in this room</span></button>
    </div>
    {listOpen && layer && createPortal(<aside id="room-items" className="panel room-items" aria-label={'In this room: ' + room.name}>
      <header><h2>In this room</h2><button type="button" className="room-x" aria-label="Close list" onClick={() => setListOpen(false)}><Px d={CROSS} /></button></header>
      {count === 0 ? <p className="room-empty">Nothing here yet. Things you really do in {room.categories.join(' or ')} will show up here.</p> : <ul>
        {memories.map(x => <li key={'m' + x.id}>
          <span className="room-thumb">{x.souvenir?.imageUrl && !brokenImg[x.id]
            ? <img src={x.souvenir.imageUrl} alt="" draggable={false} onError={() => setBrokenImg(b => ({ ...b, [x.id]: true }))} />
            : <span aria-hidden="true">{x.souvenir?.emoji ?? ''}</span>}</span>
          <span className="room-item-text"><b>{x.title}</b><small>Memory{x.date ? ' · ' + x.date : ''}</small></span>
        </li>)}
        {quests.map(q => <li key={'q' + q.id}>
          <span className="room-thumb quest"><Px d={TICK} size={18} /></span>
          <span className="room-item-text"><b>{q.title}</b><small>Quest finished{q.day ? ' · ' + q.day : ''}</small></span>
        </li>)}
      </ul>}
    </aside>, layer)}
  </>;
}

function OfferCard({ offer, player, spriteName, onState }: { offer: RoomOffer; player: string; spriteName: string; onState: (s: never) => void }) {
  const [name, setName] = useState(offer.suggestedName.slice(0, 30));
  const [busy, setBusy] = useState<'accept' | 'dismiss' | null>(null);
  const [error, setError] = useState('');
  const openBtn = useRef<HTMLButtonElement>(null);
  useEffect(() => { openBtn.current?.focus({ preventScroll: true }); }, []);
  useEffect(() => {
    // Esc puts the card away for now without answering; "Not now" is the lasting no.
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape' && !busy && !document.querySelector('.overlay')) set({ offer: null }); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [busy]);
  async function accept(e: FormEvent) {
    e.preventDefault();
    if (busy) return;
    setBusy('accept'); setError('');
    try {
      const r = await post<{ state: never; room?: Room }>('/api/rooms/accept', { player, template: offer.template, name: name.trim() || offer.suggestedName });
      set({ offer: null, fresh: r.room?.id ?? offer.template });
      onState(r.state);
    } catch (err) { setError(err instanceof Error ? err.message : String(err)); setBusy(null); }
  }
  async function dismiss() {
    if (busy) return;
    setBusy('dismiss'); setError('');
    try {
      const r = await post<{ state: never }>('/api/rooms/dismiss', { player, template: offer.template });
      set({ offer: null });
      onState(r.state);
    } catch (err) { setError(err instanceof Error ? err.message : String(err)); setBusy(null); }
  }
  return <form className="panel room-offer" role="dialog" aria-labelledby="room-offer-line" onSubmit={accept}>
    <div className="room-offer-art"><PortalArt tint={meta(offer.template).tint} /></div>
    <div className="room-offer-body">
      <div className="room-offer-who">{spriteName} <span>· has an idea</span></div>
      <p id="room-offer-line">{meta(offer.template).invite(offer.because)}</p>
      {error && <div className="room-offer-error" role="alert">{error}</div>}
      <label className="room-offer-name">Name it<input value={name} maxLength={30} disabled={!!busy} onChange={e => setName(e.target.value)} autoComplete="off" /></label>
      <div className="room-offer-actions">
        <button type="button" className="btn" disabled={!!busy} onClick={() => void dismiss()}>{busy === 'dismiss' ? 'Okay…' : 'Not now'}</button>
        <button ref={openBtn} type="submit" className="btn primary" disabled={!!busy}>{busy === 'accept' ? 'Opening…' : 'Open portal'}</button>
      </div>
    </div>
  </form>;
}

type StageProps<S extends RoomsState> = { children: ReactNode; player: string; state: S; onState: (s: S) => void; mood?: Mood; audioLevel?: number };
/** Wraps the stage contents. At home it renders them untouched; while visiting, the room scene takes over the stage
 *  (so the Explore control is hidden too). The HUD, dock, dialogue and voice session live outside and keep running. */
export function RoomStage<S extends RoomsState>({ children, player, state, onState, mood = 'idle', audioLevel = 0 }: StageProps<S>) {
  const { offer, visiting } = useRooms();
  const layer = useGameLayer();
  const room = visiting ? state.rooms?.find(r => r.id === visiting) : undefined;
  useEffect(() => { if (visiting && !room) set({ visiting: null }); }, [visiting, room]);
  const owned = !!offer && !!state.rooms?.some(r => r.template === offer.template);
  useEffect(() => { if (owned) set({ offer: null }); }, [owned]);
  return <>
    {room ? <RoomScene key={room.id} room={room} state={state} mood={mood} audioLevel={audioLevel} /> : children}
    {offer && !owned && layer && createPortal(<OfferCard key={offer.template} offer={offer} player={player} spriteName={state.sprite.name} onState={onState as (s: never) => void} />, layer)}
  </>;
}
