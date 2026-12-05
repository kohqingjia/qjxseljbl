import { useEffect, useRef, useState, useSyncExternalStore, type ReactNode } from 'react';
import './furniture.css';

// Unlockable furniture for the home room. The server owns the catalogue and the unlock rules and sends
// them on the game state as `home`; this file owns the pixel art, the Decorate panel and a tiny store
// so the room can draw what is placed without any new props.

export type Slot = 'bed' | 'rug' | 'chair' | 'wall' | 'plant' | 'lamp' | 'desk';
export type HomeItem = { id: string; name: string; slot: Slot; unlocked: boolean; placed: boolean; unlockLabel: string };
export type HomeSummary = { items: HomeItem[]; placed: Partial<Record<Slot, string>> };

let home: HomeSummary | null = null;
const subs = new Set<() => void>();
const subscribe = (fn: () => void) => { subs.add(fn); return () => { subs.delete(fn); }; };
function setHome(next: HomeSummary | null) { if (next === home) return; home = next; subs.forEach(fn => fn()); }
function useHome() { return useSyncExternalStore(subscribe, () => home); }

/** App renders this once with the game state; it keeps the room's furniture in step with the server. */
export function HomeSync({ state }: { state: { playerId: string; home?: HomeSummary } }) {
  const next = state.home ?? null;
  useEffect(() => { setHome(next); }, [next]);
  return null;
}

// ---- Art: flat chunky pixels in the room's own palette, drawn in room coordinates (720×440) ----

function Bed({ cover, children }: { cover: string; children?: ReactNode }) {
  return <g>
    <rect x="44" y="216" width="24" height="111" fill="#916c4a" /><rect x="48" y="211" width="16" height="9" fill="#ce9d6b" />
    <rect x="59" y="230" width="157" height="75" fill="#805c42" /><rect x="65" y="236" width="146" height="58" fill="#fff0d2" />
    <rect x="71" y="243" width="44" height="38" fill="#e2d6bb" /><rect x="74" y="241" width="41" height="34" fill="#faf1dd" />
    <rect x="116" y="236" width="95" height="62" fill={cover} />
    {children}
    <rect x="59" y="299" width="157" height="11" fill="#b68a60" /><rect x="67" y="310" width="9" height="17" fill="#805c42" /><rect x="199" y="310" width="9" height="17" fill="#805c42" />
  </g>;
}

function Rug({ edge, band, field, line, children }: { edge: string; band: string; field: string; line: string; children?: ReactNode }) {
  return <g>
    <path d="M262 317H454L476 337V391H240V337Z" fill={edge} />
    <path d="M268 324H448L468 342V383H248V342Z" fill={band} />
    <path d="M277 331H439L460 348V376H256V348Z" fill={field} />
    <path d="M242 390V400H248V390ZM260 390V400H266V390ZM450 390V400H456V390ZM468 390V400H474V390Z" fill={line} />
    {children}
  </g>;
}

const SUNSET = ['#f0c27a', '#d9785a', '#e9a06c'];
const STARS: [number, number, number][] = [[124, 244, 4], [150, 262, 3], [136, 282, 4], [166, 246, 3], [176, 276, 4], [198, 262, 3], [160, 288, 3], [202, 286, 3]];

const ART: Record<string, { box: [number, number, number, number]; art: ReactNode }> = {
  bed_sunset: { box: [36, 205, 188, 128], art: <Bed cover="#e9a06c">
    {[0, 1, 2, 3, 4].map(c => [0, 1, 2].map(r => <rect key={c + '-' + r} x={116 + c * 19} y={236 + r * 21} width="19" height={r === 2 ? 20 : 21} fill={SUNSET[(c + r) % 3]} />))}
    <path d="M116 256H211V258H116ZM116 277H211V279H116ZM134 236H136V298H134ZM153 236H155V298H153ZM172 236H174V298H172ZM191 236H193V298H191Z" fill="#b9634a" opacity=".55" />
  </Bed> },
  bed_starry: { box: [36, 205, 188, 128], art: <Bed cover="#4d5f8a">
    <rect x="116" y="236" width="95" height="8" fill="#7d90b8" /><rect x="116" y="244" width="95" height="3" fill="#3c4b70" />
    {STARS.map(([x, y, s], i) => <rect key={i} x={x} y={y + 6} width={s} height={s} fill="#f1d08c" />)}
    <path d="M186 254H196V258H200V268H196V272H186V268H192V258H186Z" fill="#f8e6b2" />
  </Bed> },
  rug_meadow: { box: [228, 310, 260, 96], art: <Rug edge="#5f8a5f" band="#91b77e" field="#d5e3b4" line="#7f9d6c">
    <path d="M280 353H436V358H280Z" fill="#a9c690" />
    <path d="M300 340H306V346H300ZM352 366H358V372H352ZM410 340H416V346H410Z" fill="#f1d08c" />
    <path d="M326 364H332V370H326ZM380 338H386V344H380ZM432 364H438V370H432ZM274 364H280V370H274Z" fill="#e2a583" />
  </Rug> },
  rug_honey: { box: [228, 310, 260, 96], art: <Rug edge="#b98a3e" band="#e9b23c" field="#f8e6b2" line="#d5a665">
    <path d="M270 338H446L452 343H264ZM258 350H458V356H258ZM256 364H460V370H256Z" fill="#efc56f" />
    <path d="M258 357H458V359H258Z" fill="#d5a665" />
  </Rug> },
  lamp_paper: { box: [600, 296, 92, 126], art: <g>
    <rect x="628" y="412" width="34" height="5" fill="#7d5a41" opacity=".25" />
    <rect x="632" y="406" width="26" height="7" fill="#805c42" /><rect x="636" y="403" width="18" height="4" fill="#b68a60" />
    <rect x="643" y="336" width="4" height="68" fill="#916c4a" />
    <path d="M634 304H656V310H662V338H628V310H634Z" fill="#f1d08c" />
    <rect x="628" y="332" width="34" height="6" fill="#e3ad50" /><rect x="634" y="304" width="22" height="4" fill="#e3ad50" />
    <rect x="636" y="312" width="6" height="18" fill="#f8e6b2" />
    <path d="M644 310H646V332H644ZM652 310H654V332H652Z" fill="#e9c27a" />
  </g> },
  chair_cushion: { box: [528, 224, 100, 100], art: <g>
    <rect x="552" y="232" width="52" height="40" fill="#8d694d" /><rect x="552" y="232" width="52" height="4" fill="#b98a62" />
    <rect x="557" y="239" width="42" height="26" fill="#d98a6a" /><rect x="557" y="239" width="42" height="5" fill="#e9a98b" />
    <path d="M569 250H573V254H569ZM583 250H587V254H583Z" fill="#b9634a" />
    <rect x="552" y="272" width="52" height="13" fill="#9c7755" /><rect x="548" y="268" width="60" height="10" fill="#d98a6a" /><rect x="548" y="268" width="60" height="3" fill="#e9a98b" />
    <rect x="555" y="285" width="8" height="34" fill="#8d694d" /><rect x="592" y="285" width="8" height="34" fill="#8d694d" />
  </g> },
  wall_frame: { box: [388, 126, 100, 56], art: <g>
    <rect x="409" y="138" width="64" height="42" fill="#879d7c" opacity=".3" />
    <rect x="404" y="133" width="64" height="42" fill="#8d6b4b" /><rect x="408" y="137" width="56" height="34" fill="#fbefcf" />
    <rect x="411" y="140" width="50" height="28" fill="#b8d5cc" />
    <rect x="446" y="143" width="8" height="6" fill="#f1d08c" />
    <path d="M411 168V158H421V152H433V158H441V154H451V160H461V168Z" fill="#8c9e72" />
    <path d="M421 152H433V155H421ZM441 154H451V157H441Z" fill="#b9cba7" />
  </g> },
  wall_map: { box: [388, 126, 100, 56], art: <g>
    <rect x="403" y="138" width="84" height="42" fill="#879d7c" opacity=".3" />
    <rect x="398" y="133" width="84" height="42" fill="#f1d08c" />
    <path d="M398 133H482V136H398ZM398 172H482V175H398Z" fill="#d0b184" />
    <path d="M406 141H424V147H432V157H418V163H406ZM446 144H470V154H464V166H452V158H446Z" fill="#8c9e72" />
    <path d="M410 145H420V148H410ZM450 148H462V151H450Z" fill="#b9cba7" />
    <path d="M428 163H432V165H428ZM436 165H440V167H436ZM444 165H448V167H444Z" fill="#a8553a" />
    <path d="M454 158H456V160H454ZM458 158H460V160H458ZM456 160H458V162H456ZM454 162H456V164H454ZM458 162H460V164H458Z" fill="#a8553a" />
    <path d="M400 135H404V139H400ZM476 135H480V139H476Z" fill="#a8553a" />
  </g> },
  plant_fern: { box: [8, 296, 84, 126], art: <g>
    <rect x="30" y="412" width="38" height="5" fill="#7d5a41" opacity=".25" />
    <rect x="35" y="406" width="26" height="8" fill="#9d7759" />
    <path d="M28 374H68V404H60V412H36V404H28Z" fill="#bb8060" /><rect x="34" y="380" width="28" height="24" fill="#d9986f" />
    <path d="M45 376V330H51V376ZM45 356H30V344H20V330H38V342H45ZM51 350H64V338H74V322H58V336H51ZM45 334H38V314H48V302H58V322H51V334Z" fill="#628f63" />
    <path d="M45 370H32V362H45ZM51 366H66V358H51Z" fill="#628f63" />
    <path d="M28 332H34V342H28ZM60 326H66V336H60ZM48 306H54V316H48Z" fill="#91b77e" />
  </g> },
  desk_keepsakes: { box: [592, 164, 72, 48], art: <g>
    <rect x="612" y="199" width="32" height="8" fill="#ca966c" /><rect x="612" y="199" width="32" height="2" fill="#e6bd8f" />
    <rect x="614" y="191" width="28" height="8" fill="#8c9e72" /><rect x="614" y="191" width="28" height="2" fill="#e2e5b5" />
    <rect x="616" y="187" width="24" height="4" fill="#9a724a" />
    <rect x="625" y="183" width="6" height="4" fill="#e3ad50" />
    <path d="M620 171H636V179H632V183H624V179H620Z" fill="#efc56f" />
    <path d="M616 172H620V178H616ZM636 172H640V178H636Z" fill="#e3ad50" /><rect x="623" y="173" width="3" height="5" fill="#f8e6b2" />
  </g> },
};

const SLOT_ORDER: Slot[] = ['bed', 'rug', 'chair', 'desk', 'lamp', 'plant', 'wall'];
const SLOT_NAMES: Record<Slot, string> = { bed: 'Bed', rug: 'Rug', chair: 'Chair', desk: 'Desk top', lamp: 'Lamp', plant: 'Plant', wall: 'Wall' };

/** The placed pieces, drawn inside the home room's SVG. Back-to-front so the floor pieces sit in front. */
export function FurnitureLayer() {
  const placed = useHome()?.placed;
  if (!placed) return null;
  const order: Slot[] = ['wall', 'bed', 'desk', 'chair', 'rug', 'plant', 'lamp'];
  return <g className="furniture-layer" shapeRendering="crispEdges" pointerEvents="none">
    {order.map(slot => { const id = placed[slot]; return id && ART[id] ? <g key={slot}>{ART[id].art}</g> : null; })}
  </g>;
}

function Preview({ id }: { id: string }) {
  const piece = ART[id];
  return <span className="fu-art">{piece && <svg viewBox={piece.box.join(' ')} preserveAspectRatio="xMidYMid meet" shapeRendering="crispEdges" aria-hidden="true">{piece.art}</svg>}</span>;
}

const px = (d: string) => <svg className="fu-glyph" width="16" height="16" viewBox="0 0 16 16" shapeRendering="crispEdges" aria-hidden="true"><path d={d} fill="currentColor" /></svg>;
const LOCK = 'M5 2H11V4H13V7H11V4H5V7H3V4H5ZM2 7H14V15H2ZM7 9V13H9V9Z';
const CLOSE = 'M3 3H5V5H3ZM5 5H7V7H5ZM7 7H9V9H7ZM9 9H11V11H9ZM11 11H13V13H11ZM11 3H13V5H11ZM9 5H11V7H9ZM5 9H7V11H5ZM3 11H5V13H3Z';

export function FurniturePanel({ player, onState, onClose }: { player: string; onState: (state: unknown) => void; onClose: () => void }) {
  const summary = useHome();
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState('');
  const closeRef = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    closeRef.current?.focus();
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') { e.stopPropagation(); onClose(); } };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  async function place(slot: Slot, itemId: string | null, key: string) {
    if (busy) return;
    setBusy(key); setError('');
    try {
      const res = await fetch('/api/home/place', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ player, slot, itemId }) });
      const data = await res.json().catch(() => null);
      if (!res.ok || !data?.state) {
        const msg = data?.detail ?? data?.error;
        throw new Error(typeof msg === 'string' ? msg : 'Could not change the room (' + res.status + '). Try again.');
      }
      setHome(data.state.home ?? null);
      onState(data.state);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not change the room. Try again.');
    } finally { setBusy(null); }
  }

  const items = summary?.items ?? [];
  const unlocked = items.filter(i => i.unlocked).length;
  return <div className="cs-overlay" onClick={onClose}>
    <section className="cs-window fu-window" role="dialog" aria-modal="true" aria-labelledby="fu-heading" onClick={e => e.stopPropagation()}>
      <header className="cs-titlebar">
        <h2 id="fu-heading">Decorate home</h2>
        <button ref={closeRef} className="cs-close" aria-label="Close" onClick={onClose}><span className="cs-icon">{px(CLOSE)}</span></button>
      </header>
      <div className="cs-body fu-body">
        <p className="fu-intro">{items.length ? unlocked + ' of ' + items.length + ' pieces unlocked. New ones arrive as you finish quests, keep memories and level up.' : 'The furniture catalogue has not arrived yet. Close this and try again in a moment.'}</p>
        {error && <p className="fu-error" role="alert">{error}</p>}
        {SLOT_ORDER.map(slot => {
          const group = items.filter(i => i.slot === slot);
          if (!group.length) return null;
          return <section key={slot} className="fu-group" aria-labelledby={'fu-slot-' + slot}>
            <h3 id={'fu-slot-' + slot}>{SLOT_NAMES[slot]}</h3>
            <ul className="fu-list">
              {group.map(item => <li key={item.id} className={'fu-item' + (item.placed ? ' placed' : '') + (item.unlocked ? '' : ' locked')}>
                <Preview id={item.id} />
                <span className="fu-text">
                  <b>{item.name}</b>
                  <span className="fu-status">{item.placed ? 'In your room' : item.unlocked ? 'Unlocked' : 'Locked'}</span>
                </span>
                {item.unlocked
                  ? <button className={'btn fu-btn' + (item.placed ? '' : ' primary')} disabled={busy !== null} aria-label={(item.placed ? 'Remove ' : 'Place ') + item.name} onClick={() => void place(slot, item.placed ? null : item.id, item.id)}>{busy === item.id ? 'Saving…' : item.placed ? 'Remove' : 'Place'}</button>
                  : <span className="fu-lock">{px(LOCK)}<span>{item.unlockLabel}</span></span>}
              </li>)}
            </ul>
          </section>;
        })}
      </div>
    </section>
  </div>;
}
