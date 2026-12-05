import { useEffect, useState, type ReactNode } from 'react';
import './public-place-travel.css';
import { useWalk, tapFloor } from './useWalk';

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

export function PublicPlaceScene({ place, avatarUrl, mood = 'idle', audioLevel = 0 }: {
  place: SharedPlace;
  avatarUrl?: string | null;
  mood?: Props['mood'];
  audioLevel?: number;
}) {
  const [tick, setTick] = useState(0);
  const [failedUrl, setFailedUrl] = useState<string | null>(null);
  useEffect(() => {
    const timer = window.setInterval(() => setTick(t => (t + 1) % 60), 180);
    return () => window.clearInterval(timer);
  }, []);
  const walk = useWalk([place.spawn.x, place.spawn.y], { minX: place.width * .08, maxX: place.width * .92, minY: place.height * .68, maxY: place.height * .9 });
  const flip = walk.manual && walk.dir < 0;
  const frame = mood === 'celebrating' ? 6 : walk.moving ? 4 + tick % 2 : mood === 'talking' ? (audioLevel > .035 ? 3 : 0) : mood === 'listening' ? 2 : tick % 24 === 23 ? 1 : 0;
  const size = place.avatarHeight;
  const personal = !!avatarUrl && avatarUrl !== failedUrl;
  return <svg className="public-place-art lw-walkable" onPointerDown={e=>tapFloor(e,walk,place.height*.68)} viewBox={`0 0 ${place.width} ${place.height}`} role="img" aria-label={`${place.name}, shared illustrated demo location`}>
    <image href={place.background} width={place.width} height={place.height}/>
    {walk.target&&<ellipse className="lw-walk-marker" cx={walk.target[0]} cy={walk.target[1]} rx="15" ry="6" fill="none" stroke="#536e50" strokeWidth="2"/>}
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
  </svg>;
}

/** Wrap the existing stage's contents; keep HUD, Live session and player state outside this component.
 *  Demo location is intentionally session-local and never grants rewards or requests GPS.
 */
export default function PublicPlaceTravel({ children, avatarUrl, mood, audioLevel }: Props) {
  const [places, setPlaces] = useState<SharedPlace[]>([]);
  const [currentId, setCurrentId] = useState<string | null>(null);
  const [open, setOpen] = useState(false);
  const [status, setStatus] = useState<'idle' | 'loading' | 'ready' | 'error'>('idle');
  const place = places.find(p => p.id === currentId);
  async function explore() {
    setOpen(true);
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
  function home() { setCurrentId(null); setOpen(false); }
  function visit(id: string) { setCurrentId(id); setOpen(false); }
  useEffect(() => {
    if (!open) return;
    const close = (e: KeyboardEvent) => { if (e.key === 'Escape') setOpen(false); };
    window.addEventListener('keydown', close);
    return () => window.removeEventListener('keydown', close);
  }, [open]);
  return <>
    {place ? <PublicPlaceScene place={place} avatarUrl={avatarUrl} mood={mood} audioLevel={audioLevel}/> : children}
    <div className="public-place-controls">
      {place ? <>
        <button type="button" className="public-place-button" onClick={home} aria-label="Go back home" title="Go back home"><HomeIcon/><span>Home</span></button>
        <span className="public-place-tag" aria-live="polite">{place.name}<small>Demo travel</small></span>
        <button type="button" className="public-place-button" onClick={explore} aria-label="Explore places" title="Explore places"><ExploreIcon/></button>
      </> : <button type="button" className="public-place-button" onClick={explore} aria-expanded={open}><ExploreIcon/><span>Explore</span></button>}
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
    </div>
  </>;
}
