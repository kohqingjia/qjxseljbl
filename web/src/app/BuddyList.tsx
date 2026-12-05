import { useEffect, useRef, useState, type FormEvent } from 'react';
import './buddy-list.css';

const STATUSES = [
  ['private', 'Keep private'], ['available', 'Available'], ['studying', 'Studying'],
  ['working', 'Working'], ['focus', 'Co-op Focus'], ['exploring', 'Exploring'],
  ['resting', 'Resting'], ['busy', 'Busy'],
] as const;
type Status = typeof STATUSES[number][0];
type Pending = { code: string; name: string };
type Buddy = Pending & { level: number; status: Status; sharedAt: string };
type BuddyState = { me: Buddy; friends: Buddy[]; incoming: Pending[]; outgoing: Pending[] };
type Props = { player: string; level: number; onClose: () => void };
const storageKey = (player: string) => 'daylings-buddy-v1:' + player;
const label = (s: Status) => STATUSES.find(x => x[0] === s)?.[1] ?? 'Not shared';
const formattedCode = (code: string) => code.match(/.{1,8}/g)?.join('-').toUpperCase() ?? code;
const tokenPattern = /^[a-f0-9]{64}$/;
function readToken(player: string) {
  try { const token = localStorage.getItem(storageKey(player)) ?? ''; return tokenPattern.test(token) ? token : ''; }
  catch { return ''; }
}
function makeToken(player: string) {
  const token = Array.from(crypto.getRandomValues(new Uint8Array(32)), n => n.toString(16).padStart(2, '0')).join('');
  localStorage.setItem(storageKey(player), token);
  return token;
}
class RequestError extends Error {
  constructor(message: string, readonly status: number) { super(message); }
}
async function api(token: string, path = '', body?: unknown): Promise<BuddyState> {
  if (!tokenPattern.test(token)) throw new Error('Create a buddy profile first.');
  const abort = new AbortController();
  const timeout = window.setTimeout(() => abort.abort(), 20000);
  try {
    const response = await fetch('/api/buddies' + path, {
      method: body === undefined ? 'GET' : 'POST',
      headers: { Authorization: 'Bearer ' + token, ...(body === undefined ? {} : { 'Content-Type': 'application/json' }) },
      body: body === undefined ? undefined : JSON.stringify(body), cache: 'no-store', signal: abort.signal,
    });
    const data = await response.json().catch(() => null);
    if (!response.ok) throw new RequestError(typeof data?.detail === 'string' ? data.detail : 'Buddy List is unavailable. Try again.', response.status);
    if (!data?.me || !Array.isArray(data.friends) || !Array.isArray(data.incoming) || !Array.isArray(data.outgoing)) throw new Error('Buddy List is not available in this build.');
    return data as BuddyState;
  } finally { window.clearTimeout(timeout); }
}
function PixelFriends() {
  return <svg viewBox="0 0 16 16" width="22" height="22" fill="currentColor" shapeRendering="crispEdges" aria-hidden="true"><path d="M3 1h4v1h1v5H2V2h1zM10 2h4v5H9V3h1zM2 8h6v1h1v6H0v-5h2zM10 8h4v2h2v5h-6z"/></svg>;
}
function timeLabel(value: string) {
  const date = new Date(value);
  if (!Number.isFinite(date.getTime())) return 'Time not available';
  return 'Shared ' + date.toLocaleString(undefined, { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' });
}
function FriendIcon({ name }: { name: string }) {
  return <span className="bd-icon" aria-hidden="true">{Array.from(name.trim())[0]?.toUpperCase() ?? 'D'}</span>;
}

export default function BuddyList({ player, level, onClose }: Props) {
  const token = useRef(readToken(player));
  const alive = useRef(false), locked = useRef(false), current = useRef<BuddyState | null>(null);
  const root = useRef<HTMLElement>(null), close = useRef<HTMLButtonElement>(null), codeBox = useRef<HTMLInputElement>(null);
  const [data, setData] = useState<BuddyState | null>(null);
  const [loading, setLoading] = useState(!!token.current);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [name, setName] = useState('');
  const [status, setStatus] = useState<Status>('private');
  const [consent, setConsent] = useState(false);
  const [friendCode, setFriendCode] = useState('');
  const [tab, setTab] = useState<'friends' | 'requests' | 'profile'>('friends');
  const [removeCode, setRemoveCode] = useState<string | null>(null);
  function apply(next: BuddyState, first = false) {
    if (!alive.current) return;
    current.current = next; setData(next);
    if (first) { setName(next.me.name); setStatus(next.me.status); }
  }
  async function refresh(initial = false) {
    if (locked.current || !token.current) return;
    locked.current = true;
    if (initial) setLoading(true);
    try { apply(await api(token.current), initial || !current.current); if (alive.current) setError(''); }
    catch (e) {
      if (!alive.current) return;
      if (e instanceof RequestError && e.status === 404) { current.current = null; setData(null); }
      else setError(e instanceof Error ? e.message : 'Could not load your Buddy List.');
    } finally {
      locked.current = false;
      if (alive.current) setLoading(false);
    }
  }
  useEffect(() => {
    alive.current = true;
    const opener = document.activeElement as HTMLElement | null;
    close.current?.focus();
    if (token.current) void refresh(true);
    const poll = window.setInterval(() => { if (!document.hidden && current.current) void refresh(); }, 15000);
    return () => { alive.current = false; window.clearInterval(poll); opener?.focus(); };
  }, []);
  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if (e.key === 'Escape') { e.stopPropagation(); if (!locked.current) onClose(); return; }
      if (e.key !== 'Tab' || !root.current) return;
      const items = Array.from(root.current.querySelectorAll<HTMLElement>('button:not([disabled]),input:not([disabled]),select:not([disabled])')).filter(el => el.offsetParent !== null);
      if (e.shiftKey && document.activeElement === items[0]) { e.preventDefault(); items[items.length - 1]?.focus(); }
      else if (!e.shiftKey && document.activeElement === items[items.length - 1]) { e.preventDefault(); items[0]?.focus(); }
    };
    window.addEventListener('keydown', key, true);
    return () => window.removeEventListener('keydown', key, true);
  }, [onClose]);
  async function run(path: string, body: unknown, message: string, first = false) {
    if (locked.current) return;
    locked.current = true; setBusy(true); setError(''); setNotice('');
    try {
      if (!token.current) token.current = makeToken(player);
      const next = await api(token.current, path, body);
      apply(next, first);
      if (alive.current) { setNotice(message); setRemoveCode(null); if (path === '/request') setFriendCode(''); }
    } catch (e) {
      if (alive.current) setError(e instanceof Error ? e.message : 'Could not complete this action.');
    } finally { locked.current = false; if (alive.current) setBusy(false); }
  }
  function publish(e: FormEvent) {
    e.preventDefault();
    if (!name.trim() || (!data && !consent)) return;
    void run(data ? '/profile' : '/register', { name: name.trim(), level, status },
      data ? 'Your shared profile is updated.' : 'Your friend code is ready!', !data);
  }
  async function copyCode() {
    if (!data) return;
    try { await navigator.clipboard.writeText(formattedCode(data.me.code)); setNotice('Friend code copied. Share it only with people you want to invite.'); }
    catch { codeBox.current?.select(); setNotice('Select and copy your friend code.'); }
  }
  const pending = (data?.incoming.length ?? 0) + (data?.outgoing.length ?? 0);
  return <div className="bd-overlay" onMouseDown={e => { if (e.target === e.currentTarget && !busy) onClose(); }}>
    <section ref={root} className="bd-window" role="dialog" aria-modal="true" aria-labelledby="bd-heading">
      <header className="bd-head"><span className="bd-seal"><PixelFriends/></span><div><h2 id="bd-heading">Buddy List</h2><small>Little adventures are better together.</small></div><button ref={close} className="bd-close" aria-label="Close buddy list" disabled={busy} onClick={onClose}>×</button></header>
      {data && <nav className="bd-tabs" aria-label="Buddy List sections">{([{ id:'friends', label:'Buddies' },{ id:'requests', label:'Requests' },{ id:'profile', label:'My card' }] as const).map(t => <button key={t.id} disabled={busy} aria-pressed={tab === t.id} onClick={() => { setTab(t.id); setRemoveCode(null); }}>{t.label}{t.id === 'requests' && pending > 0 ? ' (' + pending + ')' : ''}</button>)}</nav>}
      <div className="bd-content">
        {error && <p className="bd-error" role="alert">{error}</p>}
        {notice && <p className="bd-notice" role="status">{notice}</p>}
        {loading ? <div className="bd-empty" role="status">Opening your Buddy List…</div> : !data ? <form className="bd-paper bd-create" onSubmit={publish}>
          <h3>Make your buddy card</h3><p>Choose a nickname. Accepted friends can see your shared level and the activity status you choose.</p>
          <label className="bd-field">Nickname<input required maxLength={24} value={name} placeholder="Adventurer" disabled={busy} onChange={e => setName(e.target.value)}/></label>
          <div className="bd-level">Your current game level: <strong>Lv. {level}</strong></div>
          <label className="bd-field">Activity status<select value={status} disabled={busy} onChange={e => setStatus(e.target.value as Status)}>{STATUSES.map(([key,title]) => <option key={key} value={key}>{title}</option>)}</select></label>
          <label className="bd-consent"><input type="checkbox" checked={consent} disabled={busy} onChange={e => setConsent(e.target.checked)}/><span>I want to share this buddy card with people whose requests I accept.</span></label>
          <button className="bd-btn primary" disabled={busy || !name.trim() || !consent}>{busy ? 'Creating…' : 'Create my buddy card'}</button>
          {error && token.current && <button type="button" className="bd-btn" disabled={busy} onClick={() => void refresh(true)}>Retry loading profile</button>}
          <small>This demo card belongs to this browser profile. Clearing browser storage loses access. No email, private quests, or location is shared.</small>
        </form> : <>
          {tab === 'friends' && <>
            <section className="bd-paper">
              <div className="bd-section-head"><h3>My buddies ({data.friends.length})</h3><button className="bd-btn" disabled={busy} onClick={() => void refresh()}>Refresh</button></div>
              {!data.friends.length ? <div className="bd-empty"><PixelFriends/><b>Your party starts here</b><p>Swap friend codes and accept a request to see each other's buddy cards.</p></div> : data.friends.map(friend => <article className="bd-friend" key={friend.code}>
                <FriendIcon name={friend.name}/><div className="bd-friend-text"><strong>{friend.name}</strong><span>{friend.status === 'private' ? 'Activity private' : label(friend.status)}</span><small>{timeLabel(friend.sharedAt)}</small></div><span className="bd-level-tag">Lv. {friend.level}</span>
                {removeCode === friend.code ? <div className="bd-confirm"><button className="bd-btn danger" disabled={busy} onClick={() => void run('/remove', { code: friend.code }, 'Buddy removed.')}>Remove</button><button className="bd-btn" disabled={busy} onClick={() => setRemoveCode(null)}>Keep</button></div> : <button className="bd-btn bd-remove" disabled={busy} aria-label={'Remove ' + friend.name} onClick={() => setRemoveCode(friend.code)}>×</button>}
              </article>)}
              <p className="bd-note">Levels and activities are shared snapshots, not live tracking.</p>
            </section>
            <section className="bd-paper"><h3>Invite a buddy</h3><form className="bd-invite" onSubmit={e => { e.preventDefault(); if (friendCode.trim()) void run('/request', { code: friendCode.trim() }, 'Friend request sent.'); }}>
              <label className="bd-field">Their friend code<input maxLength={48} value={friendCode} placeholder="Paste friend code" autoComplete="off" disabled={busy} onChange={e => setFriendCode(e.target.value)}/></label>
              <button className="bd-btn primary" disabled={busy || !friendCode.trim()}>Send request</button>
            </form><button className="bd-btn" disabled={busy} onClick={() => setTab('profile')}>Show my friend code</button></section>
          </>}
          {tab === 'requests' && <>
            <section className="bd-paper"><div className="bd-section-head"><h3>Incoming requests ({data.incoming.length})</h3><button className="bd-btn" disabled={busy} onClick={() => void refresh()}>Refresh</button></div>
              {data.incoming.length ? data.incoming.map(b => <article className="bd-friend" key={b.code}><FriendIcon name={b.name}/><div className="bd-friend-text"><strong>{b.name}</strong><small>Wants to be your buddy</small></div><div className="bd-confirm"><button className="bd-btn primary" disabled={busy} onClick={() => void run('/respond', { code:b.code, accept:true }, 'A new buddy joined your party!')}>Accept</button><button className="bd-btn" disabled={busy} onClick={() => void run('/respond', { code:b.code, accept:false }, 'Request declined.')}>Decline</button></div></article>) : <p className="bd-note">No incoming invitations.</p>}
            </section>
            <section className="bd-paper"><h3>Sent requests ({data.outgoing.length})</h3>{data.outgoing.length ? data.outgoing.map(b => <article className="bd-friend" key={b.code}><FriendIcon name={b.name}/><div className="bd-friend-text"><strong>{b.name}</strong><small>Awaiting acceptance</small></div><button className="bd-btn" disabled={busy} onClick={() => void run('/remove', {code:b.code}, 'Invitation cancelled.')}>Cancel</button></article>) : <p className="bd-note">No outgoing invitations.</p>}</section>
          </>}
          {tab === 'profile' && <>
            <section className="bd-paper"><h3>Your friend code</h3><div className="bd-code"><input ref={codeBox} aria-label="Your friend code" readOnly value={formattedCode(data.me.code)} onFocus={e => e.target.select()}/><button className="bd-btn primary" onClick={() => void copyCode()}>Copy</button></div><p className="bd-note">Give this invitation code to a friend. They still need your approval before seeing your profile.</p></section>
            <form className="bd-paper bd-create" onSubmit={publish}><h3>My shared buddy card</h3><label className="bd-field">Nickname<input required maxLength={24} value={name} disabled={busy} onChange={e => setName(e.target.value)}/></label><label className="bd-field">Activity status<select value={status} disabled={busy} onChange={e => setStatus(e.target.value as Status)}>{STATUSES.map(([key,title]) => <option key={key} value={key}>{title}</option>)}</select></label><div className="bd-level">Current Lv. {level} · Last shared Lv. {data.me.level}</div><button className="bd-btn primary" disabled={busy || !name.trim()}>{busy ? 'Saving…' : 'Share current level and status'}</button><small>{timeLabel(data.me.sharedAt)}. Only accepted buddies see these details. Select Keep private to hide your activity.</small></form>
          </>}
        </>}
      </div>
      <footer className="bd-footer"><span>Private by default · no GPS</span><button className="bd-btn" disabled={busy} onClick={onClose}>Back to world</button></footer>
    </section>
  </div>;
}
