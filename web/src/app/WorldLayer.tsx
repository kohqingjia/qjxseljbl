// Living window, room lighting and HUD clock, driven by /api/world (also state.world).
import { useEffect } from 'react';
import { isWorld, setStore, useStore, useWorld, type Profile, type World } from './playerStore';
import './world.css';

/** Mount once in App. Mirrors state.world / state.profile into the shared store and polls /api/world each minute. */
export function WorldSync({ world, profile }: { world?: World | null; profile?: Profile | null }) {
  useEffect(() => { if (isWorld(world)) setStore({ world }); }, [world]);
  useEffect(() => { setStore({ profile: profile ?? null }); }, [profile]);
  useEffect(() => {
    let alive = true;
    const pull = () => {
      if (document.hidden) return;
      fetch('/api/world').then(r => (r.ok ? r.json() : null)).then(w => { if (alive && isWorld(w)) setStore({ world: w }); }).catch(() => { /* keep the last known sky */ });
    };
    pull();
    const id = window.setInterval(pull, 60000);
    document.addEventListener('visibilitychange', pull);
    return () => { alive = false; window.clearInterval(id); document.removeEventListener('visibilitychange', pull); };
  }, []);
  const shown = useWorld();
  const home = profile?.homeTheme?.key;
  useEffect(() => {
    const d = document.documentElement.dataset;
    if (shown) { d.phase = shown.phase; d.weather = shown.weather.kind; }
    if (home) d.home = home; else delete d.home;
  }, [shown?.phase, shown?.weather.kind, home]);
  return null;
}

/** HUD chip: "12:06 · Light drizzle · 30°" plus the home room's name. Hangs under the level panel. */
export function WorldClock() {
  const world = useWorld();
  const { profile } = useStore();
  const home = profile?.onboarded ? profile.homeTheme?.name : undefined;
  if (!world && !home) return null;
  const temp = world && Number.isFinite(world.weather.tempC) ? Math.round(world.weather.tempC) + '°' : '';
  return <div className="world-clock panel">
    {world && <div className="world-line" aria-label={'Time ' + world.time + ', ' + world.weather.label + (temp ? ', ' + temp + ' Celsius' : '')}>
      <b>{world.time}</b><span> · {world.weather.label}</span>{temp && <span> · {temp}</span>}
    </div>}
    {home && <div className="room-label">{home}</div>}
  </div>;
}

// Window pane in room coordinates (matches #window-clip in RoomPreview).
const X = 70, Y = 62, W = 174, H = 119;
const STARS: [number, number][] = [[84, 72], [103, 96], [121, 70], [137, 88], [168, 104], [176, 68], [229, 100], [236, 74], [95, 118], [214, 122]];
function streaks(n: number, len: number) {
  // Two stacked tiles of the same pattern, so sliding down by one pane height loops seamlessly.
  const out: [number, number][] = [];
  for (let i = 0; i < n; i++) { const x = X + ((i * 47 + 13) % W); const y = Y - H + ((i * 71 + 29) % H); out.push([x, y], [x, y + H]); }
  return out.map(([x, y], i) => <rect key={i} x={x} y={y} width="1" height={len} />);
}

/** Drawn inside the window's clip group in RoomPreview: sky by phase, weather by kind. SVG + CSS only. */
export function WindowScene() {
  const world = useWorld();
  const phase = world?.phase ?? 'day';
  const kind = world?.weather.kind ?? 'clear';
  const wet = kind === 'drizzle' || kind === 'rain' || kind === 'storm';
  const overcast = wet || kind === 'cloudy' || kind === 'fog';
  const night = phase === 'night';
  const low = phase === 'dawn' || phase === 'dusk';
  return <g className={'win win-' + phase + ' win-' + kind + (overcast ? ' win-overcast' : '')}>
    <rect className="sky-1" x={X} y={Y} width={W} height={H} />
    <rect className="sky-2" x={X} y={Y + 34} width={W} height={H - 34} />
    <rect className="sky-3" x={X} y={Y + 62} width={W} height={H - 62} />
    <rect className="sky-4" x={X} y={Y + 82} width={W} height={H - 82} />
    {night && !overcast && <g className="stars">{STARS.map(([x, y], i) => <rect key={i} className={'star s' + (i % 3)} x={x} y={y} width={i % 4 ? 2 : 3} height={i % 4 ? 2 : 3} />)}</g>}
    {night && kind !== 'fog' && <g className="moon"><rect x="196" y="72" width="22" height="22" /><rect className="moon-bite" x="204" y="68" width="20" height="18" /></g>}
    {!night && !overcast && <rect className="sun" x={low ? 180 : 194} y={low ? 112 : 70} width="27" height="27" />}
    <g className="clouds">
      <path d="M74 87H93V82H114V87H127V96H74Z M151 105H166V99H190V105H201V114H151Z" />
      {overcast && <path d="M110 74H132V68H160V74H176V84H110Z M186 82H204V76H232V82H250V92H186Z M60 104H84V98H108V104H120V113H60Z" />}
    </g>
    <path className="hill-far" d="M70 150H91V137H115V128H139V144H168V133H194V146H220V135H244V181H70Z" />
    <path className="hill-near" d="M70 164H103V152H128V159H153V146H180V160H210V151H244V181H70Z" />
    {overcast && <rect className="haze" x={X} y={Y} width={W} height={H} />}
    {kind === 'fog' && <g className="fog-bands"><rect x="40" y="96" width="150" height="9" /><rect x="120" y="126" width="170" height="11" /><rect x="50" y="154" width="140" height="10" /></g>}
    {wet && <g className="rain">{streaks(kind === 'drizzle' ? 12 : kind === 'rain' ? 34 : 46, kind === 'drizzle' ? 4 : 7)}</g>}
    {(kind === 'rain' || kind === 'storm') && <g className="droplets"><rect x="88" y="78" width="2" height="4" /><rect x="132" y="134" width="2" height="4" /><rect x="176" y="92" width="2" height="4" /><rect x="214" y="140" width="2" height="4" /><rect x="110" y="160" width="2" height="3" /><rect x="228" y="72" width="2" height="3" /></g>}
    {kind === 'storm' && <rect className="flash" x={X} y={Y} width={W} height={H} />}
  </g>;
}

/** Drawn over the furniture, under the character: time-of-day tint, and the desk lamp's glow at night. */
export function RoomAmbience() {
  const world = useWorld();
  const phase = world?.phase ?? 'day';
  if (phase === 'day') return null;
  return <g className={'ambience amb-' + phase} shapeRendering="crispEdges" pointerEvents="none">
    <rect className="amb-tint" width="720" height="440" />
    {phase === 'night' && <g className="lamp-glow">
      <path d="M494 181H534V190H546V207H482V190H494Z" />
      <path d="M500 181H528V188H536V207H492V188H500Z" />
      <rect x="505" y="181" width="18" height="5" />
    </g>}
  </g>;
}
