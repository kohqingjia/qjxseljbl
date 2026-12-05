import { useEffect, useRef, useState, type ReactNode } from 'react';
import './public-place-travel.css';
import { useWalk } from './useWalk';

export type SharedPlace = {
  id: string;
  name: string;
  description: string;
  category: string;
  mode: 'demo';
  background: string;
  width: number;
  height: number;
  spawn: { x: number; y: number };
  avatarHeight: number;
  artVersion: number;
};

type Props = {
  children: ReactNode;
  avatarUrl?: string | null;
  mood?: 'idle' | 'listening' | 'talking' | 'celebrating';
  audioLevel?: number;
};

type Emote = 'wave'|'cheer'|'coffee';
type EmoteEvent = {kind:Emote;id:string;to?:string};
type Visitor = { id: string; name: string; avatarUrl?: string | null; x: number; y: number; dir: number; moving: boolean; emote?:Emote|null; emoteTo?:string|null; linkedin?:string|null };
// Built-in hosts for the Google Singapore scene. Client-only: their ids must never be sent to the server.
const NPC_PLACE = 'demo-google-singapore';
const isNpc = (id?: string | null) => !!id && id.startsWith('npc-');
const NPCS: Visitor[] = [
  { id: 'npc-qj', name: 'QJ', avatarUrl: '/daylings/npcs/qj.png', x: 572, y: 372, dir: -1, moving: false, linkedin: 'https://www.linkedin.com/in/kohqingjia' },
  { id: 'npc-edsel', name: 'Edsel', avatarUrl: '/daylings/npcs/edsel.png', x: 640, y: 372, dir: -1, moving: false, linkedin: 'https://www.linkedin.com/in/edseltan' },
];
const EMOTES: {kind:Emote;label:string}[] = [{kind:'wave',label:'Wave'},{kind:'cheer',label:'Cheer'},{kind:'coffee',label:'Coffee'}];
function EmoteIcon({kind}:{kind:Emote}){
 return <svg viewBox="0 0 24 24" width="24" height="24" shapeRendering="crispEdges" aria-hidden="true">
 {kind==='wave'?<><path d="M3 10h4V5h3v5h2V3h3v7h2V6h3v11h-3v4H8v-4H5v-3H3z" fill="#c99b60"/><path d="M7 11h3V8h2v5h3V6h2v8h2v3h-3v3H9v-4H6z" fill="#ffe3a9"/><path d="M2 3h3v2H2zM19 1h3v3h-3z" fill="#8cae80"/></>:kind==='cheer'?<><path d="M10 1h4v7h4v3h5v3h-7v4h-3v5h-3v-6H6v-3H1v-3h6V8h3z" fill="#d99a37"/><path d="M11 4h2v7h7v2h-7v7h-2v-7H4v-2h7z" fill="#fff1ad"/></>:<><path d="M3 9h15v3h4v7h-5v3H5v-3H3z" fill="#7c6045"/><path d="M5 10h11v8h-2v2H7v-2H5zM18 14h2v3h-2z" fill="#fff1cf"/><path d="M6 11h9v3H6z" fill="#9c6f48"/><path d="M7 2h2v5H7zM12 1h2v5h-2z" fill="#b3c6a0"/></>}
 </svg>;
}
// A profile link the player typed themselves, not LinkedIn sign-in. Same pattern as the server.
const LINKEDIN_RE = /^https:\/\/(www\.)?linkedin\.com\/in\/[A-Za-z0-9\-_%]{3,100}\/?$/;
const validLinkedin = (v: unknown): v is string => typeof v === 'string' && LINKEDIN_RE.test(v);
function openLinkedin(url?: string | null) { if (validLinkedin(url)) window.open(url, '_blank', 'noopener,noreferrer'); }
function LinkedinGlyph(){
 return <svg viewBox="0 0 16 16" width="18" height="18" shapeRendering="crispEdges" aria-hidden="true"><rect width="16" height="16" fill="#0a66c2"/><path d="M3 6h2v7H3zM3 3h2v2H3zM7 6h2v1h3v1h1v5h-2V9H9v4H7z" fill="#fff"/></svg>;
}
function EmoteBubble({kind,size}:{kind:Emote;size:number}){
 return <g className="venue-emote-bubble" transform={`translate(0 ${-size-51})`} pointerEvents="none"><rect x="-18" y="-5" width="36" height="32" fill="#fff5da" stroke="#5d4b39" strokeWidth="2"/><path d="M-4 27h8l-4 6z" fill="#5d4b39"/><g transform="translate(-12 -1)"><EmoteIcon kind={kind}/></g></g>
}

function HomeIcon() {
  return <svg viewBox="0 0 24 24" width="22" height="22" fill="currentColor" aria-hidden="true">
    <path d="M12 2 2 11h3v10h5v-6h4v6h5V11h3L12 2Z"/>
  </svg>;
}
function ExploreIcon() {
  return <svg viewBox="0 0 24 24" width="22" height="22" fill="currentColor" aria-hidden="true">
    <path fillRule="evenodd" d="M12 2a10 10 0 1 0 0 20 10 10 0 0 0 0-20Zm5 5-3 7-7 3 3-7 7-3Z" clipRule="evenodd"/>
  </svg>;
}

export function PublicPlaceScene({ place, avatarUrl, mood = 'idle', audioLevel = 0, shared = false, emote, linkedin, onEmote }: {
  place: SharedPlace;
  avatarUrl?: string | null;
  mood?: Props['mood'];
  audioLevel?: number;
  shared?: boolean;
  emote?: EmoteEvent|null;
  linkedin?: string;
  onEmote?: (kind: Emote, to?: string) => void;
}) {
  const [tick, setTick] = useState(0);
  const [failedUrl, setFailedUrl] = useState<string | null>(null);
  useEffect(() => {
    const timer = window.setInterval(() => setTick(t => (t + 1) % 60), 180);
    return () => window.clearInterval(timer);
  }, []);
  const walk = useWalk([place.spawn.x, place.spawn.y], { minX: place.width * .08, maxX: place.width * .92, minY: place.height * .68, maxY: place.height * .9 });
  const flip = walk.manual && walk.dir < 0;
  // Other players in this shared place: send where we are a few times a second, draw whoever else is here.
  const [others, setOthers] = useState<Visitor[]>([]);
  const [you, setYou] = useState('');
  const [menuId, setMenuId] = useState<string | null>(null);
  const [dismissed, setDismissed] = useState<string | null>(null);
  const svgRef = useRef<SVGSVGElement>(null);
  const layerRef = useRef<HTMLDivElement>(null);
  const me = useRef<{x:number;y:number;dir:number;moving:boolean;emote?:Emote;emoteNonce?:string;emoteTo?:string;linkedin?:string}>({ x: place.spawn.x, y: place.spawn.y, dir: 1, moving: false });
  me.current = { x: walk.pos[0], y: walk.pos[1], dir: walk.dir, moving: walk.moving, emote:emote?.kind, emoteNonce:emote?.id, emoteTo:isNpc(emote?.to)?undefined:emote?.to, linkedin:validLinkedin(linkedin)?linkedin:undefined };
  useEffect(() => {
    setOthers([]); setMenuId(null);
    if (!shared) return;
    let alive = true, busy = false;
    let request: AbortController | null = null;
    let player = ''; try { player = localStorage.getItem('daylings-player') || ''; } catch { /* no storage */ }
    if (!player) return;
    const beat = async () => {
      if (busy || document.hidden) return;
      busy = true;
      request = new AbortController();
      try {
        const r = await fetch('/api/presence', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ player, place: place.id, ...me.current }), signal: request.signal });
        const d = await r.json();
        if (alive && r.ok && typeof d.you === 'string') setYou(d.you);
        if (alive) setOthers(r.ok && Array.isArray(d.others) ? d.others.filter((o: Visitor) => typeof o.id === 'string' && !isNpc(o.id) && typeof o.name === 'string' && Number.isFinite(o.x) && Number.isFinite(o.y)).slice(0, 24) : []);
      } catch { if (alive) setOthers([]); } finally { busy = false; }
    };
    const visibility = () => { if (document.hidden) { request?.abort(); setOthers([]); } else void beat(); };
    document.addEventListener('visibilitychange', visibility);
    void beat();
    const timer = window.setInterval(beat, 400);
    return () => { alive = false; request?.abort(); window.clearInterval(timer); document.removeEventListener('visibilitychange', visibility); };
  }, [place.id, shared]);
  // Targeted emote aimed at me: at most one reply bubble, above the sender, gone when their emote expires.
  const incoming = you ? others.find(o => o.emoteTo === you && EMOTES.some(e => e.kind === o.emote)) : undefined;
  useEffect(() => { if (dismissed && incoming?.id !== dismissed) setDismissed(null); }, [dismissed, incoming?.id]);
  // NPC hosts answer a targeted emote locally: same emote back after a beat, shown for ~3 s.
  const [npcEmote, setNpcEmote] = useState<{id:string;kind:Emote}|null>(null);
  const npcTimers = useRef<number[]>([]);
  useEffect(() => () => { npcTimers.current.forEach(t => window.clearTimeout(t)); }, []);
  useEffect(() => { if (!shared) { npcTimers.current.forEach(t => window.clearTimeout(t)); npcTimers.current = []; setNpcEmote(null); } }, [shared]);
  const visible = shared && place.id === NPC_PLACE ? [...NPCS.map(n => npcEmote?.id === n.id ? { ...n, emote: npcEmote.kind } : n), ...others] : others;
  const menuFor = menuId ? visible.find(o => o.id === menuId) : undefined;
  useEffect(() => {
    if (!menuId) return;
    const down = (e: PointerEvent) => { const t = e.target as Element | null; if (!t?.closest?.('.venue-social,.public-visitor')) setMenuId(null); };
    const key = (e: KeyboardEvent) => { if (e.key === 'Escape') setMenuId(null); };
    document.addEventListener('pointerdown', down); window.addEventListener('keydown', key);
    return () => { document.removeEventListener('pointerdown', down); window.removeEventListener('keydown', key); };
  }, [menuId]);
  const anchor = (o: Visitor, half: number) => {
    const m = svgRef.current?.getScreenCTM(), r = layerRef.current?.getBoundingClientRect();
    if (!m || !r) return null;
    const x = m.a * o.x + m.e - r.left, y = m.d * (o.y - place.avatarHeight - 22) + m.f - r.top;
    return { left: Math.min(Math.max(x, half), Math.max(half, r.width - half)), top: Math.max(y, 54) };
  };
  const send = (kind: Emote, to: string) => {
    setMenuId(null);
    if (!isNpc(to)) { onEmote?.(kind, to); return; }
    onEmote?.(kind);
    npcTimers.current.forEach(t => window.clearTimeout(t));
    npcTimers.current = [
      window.setTimeout(() => setNpcEmote({ id: to, kind }), 900),
      window.setTimeout(() => setNpcEmote(null), 3900),
    ];
  };
  const reply = incoming && incoming.id !== dismissed && incoming.id !== menuId ? incoming : undefined;
  const menuAt = menuFor ? anchor(menuFor, 118) : null, replyAt = reply ? anchor(reply, 96) : null;
  const frame = mood === 'celebrating' ? 6 : walk.moving ? 4 + tick % 2 : mood === 'talking' ? (audioLevel > .035 ? 3 : 0) : mood === 'listening' ? 2 : tick % 24 === 23 ? 1 : 0;
  const size = place.avatarHeight;
  const personal = !!avatarUrl && avatarUrl !== failedUrl;
  return <><svg ref={svgRef} className="public-place-art" data-place={place.id} onPointerDown={walk.onPointerDown} viewBox={`0 0 ${place.width} ${place.height}`} role="img" aria-label={`${place.name}, shared illustrated demo location`}>
    <image href={place.background} width={place.width} height={place.height}/>
    {[...visible].sort((a, b) => a.y - b.y).map(o => <g key={o.id} className="public-visitor" style={{ transform: `translate(${o.x}px, ${o.y}px)` }} role="button" tabIndex={0} aria-label={`Interact with ${o.name}`}
      onPointerDown={e => { e.stopPropagation(); setMenuId(id => id === o.id ? null : o.id); }}
      onKeyDown={e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); setMenuId(o.id); } }}>
      <rect x={-size * .32} y={-size - 20} width={size * .64} height={size + 24} fill="transparent"/>
      <ellipse rx={size * .29} ry={size * .042} fill="#49473c" opacity=".24"/>
      <g transform={o.dir < 0 ? 'scale(-1 1)' : undefined} className={o.moving ? 'public-visitor-walking' : undefined}>
        {o.avatarUrl
          ? <image href={o.avatarUrl} x={-size / 2} y={-size} width={size} height={size} preserveAspectRatio="xMidYMax meet" style={{ imageRendering: 'pixelated' }}/>
          : <svg x={-size / 2} y={-size} width={size} height={size} viewBox={`${(o.moving ? 4 + tick % 2 : isNpc(o.id) && tick % 24 === (o.id === 'npc-qj' ? 9 : 17) ? 1 : 0) * 112} 0 112 112`} overflow="hidden"><image href="/daylings/pip-frames.svg" width="896" height="112"/></svg>}
      </g>
      <g transform={`translate(0 ${-size - 8})`}>
        <rect x={-o.name.length * 3.6 - 6} y={-11} width={o.name.length * 7.2 + 12} height={15} fill="#fbefcf" stroke="#3a2e22" strokeWidth="2"/>
        <text textAnchor="middle" y="1" fontFamily="monospace" fontSize="11" fontWeight="700" fill="#3a2e22">{o.name}</text>
      </g>
      {o.emote&&EMOTES.some(e=>e.kind===o.emote)&&<EmoteBubble kind={o.emote} size={size}/>}
    </g>)}
    <g transform={`translate(${walk.pos[0]} ${walk.pos[1]})${flip ? ' scale(-1 1)' : ''}`}>
      <ellipse rx={size * .29} ry={size * .042} fill="#49473c" opacity=".24"/>
      <g className={`public-place-avatar public-place-mood-${mood}`}>
        {personal
          ? <image href={avatarUrl!} x={-size / 2} y={-size} width={size} height={size} preserveAspectRatio="xMidYMax meet" onError={() => setFailedUrl(avatarUrl!)}/>
          : <svg x={-size / 2} y={-size} width={size} height={size} viewBox={`${frame * 112} 0 112 112`} overflow="hidden">
              <image href="/daylings/pip-frames.svg" width="896" height="112"/>
            </svg>}
      </g>
    </g>
    {shared&&emote&&<g transform={`translate(${walk.pos[0]} ${walk.pos[1]})`}><EmoteBubble kind={emote.kind} size={size}/></g>}
  </svg>
  <div className="venue-social-layer" ref={layerRef}>
    {menuFor && menuAt && <div className="venue-social" role="menu" aria-label={`Interact with ${menuFor.name}`} style={menuAt}>
      {EMOTES.map(e => <button key={e.kind} type="button" role="menuitem" onClick={() => send(e.kind, menuFor.id)}><EmoteIcon kind={e.kind}/><span>{e.label}</span></button>)}
      {validLinkedin(menuFor.linkedin) && <button type="button" role="menuitem" title="Open LinkedIn profile" onClick={() => { openLinkedin(menuFor.linkedin); setMenuId(null); }}><LinkedinGlyph/><span>LinkedIn</span></button>}
    </div>}
    {reply && replyAt && <div className="venue-social venue-social-reply" role="group" aria-label={`${reply.name} sent you a ${reply.emote}`} style={replyAt}>
      <button type="button" onClick={() => { onEmote?.(reply.emote!, reply.id); setDismissed(reply.id); }}><EmoteIcon kind={reply.emote!}/><span>{EMOTES.find(e => e.kind === reply.emote)?.label} back</span></button>
      {reply.emote !== 'wave' && <button type="button" onClick={() => { onEmote?.('wave', reply.id); setDismissed(reply.id); }}><EmoteIcon kind="wave"/><span>Wave</span></button>}
      {validLinkedin(reply.linkedin) && <button type="button" title="Open LinkedIn profile" aria-label="Open LinkedIn profile" onClick={() => { openLinkedin(reply.linkedin); setDismissed(reply.id); }}><LinkedinGlyph/><span>LinkedIn</span></button>}
    </div>}
  </div></>;
}

/** Wrap the existing stage's contents; keep HUD, Live session and player state outside this component.
 *  Demo location is intentionally session-local and never grants rewards or requests GPS.
 */
export default function PublicPlaceTravel({ children, avatarUrl, mood, audioLevel }: Props) {
  const [places, setPlaces] = useState<SharedPlace[]>([]);
  const [currentId, setCurrentId] = useState<string | null>(null);
  const [shared, setShared] = useState(false);
  const [emote,setEmote]=useState<EmoteEvent|null>(null);
  useEffect(()=>{if(!emote)return;const t=window.setTimeout(()=>setEmote(null),2800);return()=>window.clearTimeout(t);},[emote]);
  useEffect(()=>{if(!shared)setEmote(null);},[shared,currentId]);
  const [linkedin, setLinkedin] = useState(() => { try { return localStorage.getItem('daylings-linkedin') || ''; } catch { return ''; } });
  const saveLinkedin = (v: string) => { setLinkedin(v); try { if (v) localStorage.setItem('daylings-linkedin', v); else localStorage.removeItem('daylings-linkedin'); } catch { /* no storage */ } };
  const [askJoin, setAskJoin] = useState(false);
  const [open, setOpen] = useState(false);
  const [status, setStatus] = useState<'idle' | 'loading' | 'ready' | 'error'>('idle');
  const place = places.find(p => p.id === currentId);
  async function explore() {
    setAskJoin(false);setOpen(true);
    if (status === 'ready' || status === 'loading') return;
    setStatus('loading');
    try {
      const res = await fetch('/daylings/places/catalog.json');
      if (!res.ok) throw new Error('Places unavailable');
      const data = await res.json() as { places: SharedPlace[] };
      if (!Array.isArray(data.places)) throw new Error('Invalid places');
      setPlaces(data.places);
      setStatus('ready');
    } catch { setStatus('error'); }
  }
  function home() { setEmote(null);setShared(false); setAskJoin(false); setCurrentId(null); setOpen(false); }
  function visit(id: string) { setEmote(null);setShared(false); setAskJoin(false); setCurrentId(id); setOpen(false); }
  useEffect(() => {
    if (!open&&!askJoin) return;
    const close = (e: KeyboardEvent) => { if (e.key === 'Escape') { setOpen(false);setAskJoin(false); } };
    window.addEventListener('keydown', close);
    return () => window.removeEventListener('keydown', close);
  }, [open,askJoin]);
  return <>
    {place ? <PublicPlaceScene key={place.id} place={place} avatarUrl={avatarUrl} mood={mood} audioLevel={audioLevel} shared={shared} emote={emote} linkedin={linkedin.trim()} onEmote={(kind,to)=>setEmote({kind,id:crypto.randomUUID(),to})}/> : children}
    <div className="public-place-controls">
      {place ? <>
        <button type="button" className="public-place-button" onClick={home} aria-label="Go back home" title="Go back home"><HomeIcon/><span>Home</span></button>
        <span className="public-place-tag" aria-live="polite">{place.name}<small>{shared?'Shared demo':'Solo visit'}</small></span>
        <button type="button" className="public-place-button" aria-pressed={shared} title="Shared venue presence" onClick={()=>{if(shared){setShared(false);setAskJoin(false);}else {setOpen(false);setAskJoin(v=>!v);}}}>{shared?'Leave group':'Join together'}</button>
        <button type="button" className="public-place-button" onClick={explore} aria-label="Explore places" title="Explore places"><ExploreIcon/></button>
      </> : <button type="button" className="public-place-button" onClick={explore} aria-expanded={open}><ExploreIcon/><span>Explore</span></button>}
      {place&&askJoin&&!shared&&<section className="public-place-picker" aria-label="Share virtual venue presence"><header><strong>Join together?</strong><button type="button" aria-label="Cancel joining" onClick={()=>setAskJoin(false)}>×</button></header><p>Other demo visitors can see your display name, avatar and in-game position. No GPS. Use a demo profile without private account data.</p><label className="venue-linkedin"><span>LinkedIn profile link (optional)</span><input type="url" inputMode="url" autoComplete="off" maxLength={160} placeholder="https://www.linkedin.com/in/your-name" value={linkedin} onChange={e=>saveLinkedin(e.target.value)} aria-invalid={!!linkedin.trim()&&!validLinkedin(linkedin.trim())}/>{!!linkedin.trim()&&!validLinkedin(linkedin.trim())&&<small>Not shared: use a link like https://www.linkedin.com/in/your-name</small>}</label><button type="button" className="public-place-option" onClick={()=>{setAskJoin(false);setShared(true);}}>Share my presence</button><button type="button" className="public-place-option" onClick={()=>setAskJoin(false)}>Stay solo</button></section>}
      {open && <section className="public-place-picker" aria-label="Choose a demo destination">
        <header><strong>Places</strong><button type="button" aria-label="Close places" onClick={() => setOpen(false)}>×</button></header>
        <p>Choose a shared scene. Demo travel only.</p>
        {status === 'loading' && <p role="status">Loading places…</p>}
        {status === 'error' && <button type="button" className="public-place-option" onClick={explore}>Retry loading places</button>}
        {status === 'ready' && places.length === 0 && <p>No places available.</p>}
        {places.map(p => <button type="button" key={p.id} className="public-place-option" onClick={() => visit(p.id)}>
          <img src={p.background} alt=""/><span><strong>{p.name}</strong><small>{p.description}</small></span><span aria-hidden="true">›</span>
        </button>)}
        {place && <button type="button" className="public-place-option" onClick={home}><HomeIcon/><span>Go back home</span></button>}
      </section>}
      {place&&shared&&!open&&!askJoin&&<div className="venue-emotes" aria-label="Shared venue emotes">{EMOTES.map(e=><button key={e.kind} type="button" title={e.label} aria-label={e.label} disabled={!!emote} onClick={()=>setEmote({kind:e.kind,id:crypto.randomUUID()})}><EmoteIcon kind={e.kind}/><span>{e.label}</span></button>)}</div>}
    </div>
  </>;
}
