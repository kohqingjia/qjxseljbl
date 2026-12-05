// Sign-up as character creation: name → focus → "let me see you" → drawing → reveal → into the room.
// Also home to the generated-avatar sprite/portrait and the "New player" menu item.
import { useEffect, useRef, useState, type FormEvent, type ReactNode } from 'react';
import { markAvatarBroken, useAvatarUrl, type Profile } from './playerStore';
import './onboarding.css';
import { signInAsPlayer, useGoogle } from './googleLink';

type Focus = 'study' | 'fitness' | 'social' | 'creative' | 'work' | 'rest';
type Step = 'name' | 'focus' | 'look' | 'drawing' | 'reveal';
type Shot = { photo: string; levels: string[] };
type Cam = 'starting' | 'live' | 'denied' | 'unavailable';

const FOCI: { key: Focus; label: string; room: string; icon: string }[] = [
  { key: 'study', label: 'Study', room: 'Study Nook', icon: 'M2 3h5v1h2V3h5v10H9v1H7v-1H2zM4 5v6h3V5zM9 5v6h3V5z' },
  { key: 'fitness', label: 'Fitness', room: 'Active Den', icon: 'M1 6h2V4h2v8H3v-2H1zM5 7h6v2H5zM11 4h2v2h2v4h-2v2h-2z' },
  { key: 'social', label: 'Friends', room: 'Cosy Lounge', icon: 'M3 3h4v1h2V3h4v1h1v4h-1v1h-1v1h-1v1h-1v1H9v1H7v-1H6v-1H5v-1H4V9H3V8H2V4h1z' },
  { key: 'creative', label: 'Creative', room: "Maker's Loft", icon: 'M11 2h2v1h1v2h-1v1h-1v1h-1v1h-1v1H9v1H8v1H7v1H5v1H2v-3h1v-2h1V9h1V8h1V7h1V6h1V5h1V4h1V3h1z' },
  { key: 'work', label: 'Work', room: "Builder's Studio", icon: 'M2 3h12v8H2zM4 5v4h8V5zM1 12h14v2H1z' },
  { key: 'rest', label: 'Rest', room: 'Garden Room', icon: 'M7 2h4v1H9v1H8v2H7v3h1v2h1v1h2v1h3v1h-1v1H7v-1H5v-1H4v-2H3V6h1V4h1V3h2z' },
];
const DRAWING_LINES = ['Gemini is drawing your full-body character…', 'Sketching your outline, pixel by pixel…', 'Choosing your colours…', 'Adding the tiny details…'];
const PLAYER_KEY = 'daylings-player';

const Pixel = ({ d, size = 16 }: { d: string; size?: number }) => <svg width={size} height={size} viewBox="0 0 16 16" shapeRendering="crispEdges" fill="currentColor" fillRule="evenodd" aria-hidden="true"><path d={d} /></svg>;
const errText = (e: unknown) => (e instanceof Error ? e.message : String(e));
const reducedMotion = () => typeof window !== 'undefined' && !!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

async function post<T>(path: string, body: unknown): Promise<T> {
  const res = await fetch(path, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
  const data = await res.json().catch(() => null);
  if (!res.ok || data === null) {
    const raw = data?.detail ?? data?.error;
    const msg = Array.isArray(raw) ? raw.map(r => (r && typeof r.msg === 'string' ? r.msg : JSON.stringify(r))).join('; ') : raw;
    throw new Error(typeof msg === 'string' ? msg : msg ? JSON.stringify(msg) : 'Request failed (' + res.status + ')');
  }
  return data as T;
}

function useTyped(text: string) {
  const [n, setN] = useState(0);
  useEffect(() => {
    if (reducedMotion()) { setN(text.length); return; }
    setN(0);
    let i = 0;
    const id = window.setInterval(() => { i += 1; setN(i); if (i >= text.length) window.clearInterval(id); }, 20);
    return () => window.clearInterval(id);
  }, [text]);
  return text.slice(0, n);
}

export default function Onboarding<S extends { profile?: Profile }>({ player, onDone, redrawState }: { player: string; onDone: (state: S) => void; redrawState?: S }) {
  const [step, setStep] = useState<Step>(redrawState?'look':'name');
  const google = useGoogle();
  const [name, setName] = useState(() => (google.account?.name || '').slice(0, 20));
  const [focus, setFocus] = useState<Focus | null>(null);
  const [mode, setMode] = useState<'camera' | 'describe' | 'gallery'>('gallery');
  const [look, setLook] = useState('');
  const [cam, setCam] = useState<Cam>('starting');
  const [camTry, setCamTry] = useState(0);
  const [shot, setShot] = useState<Shot | null>(null);
  const [uploading,setUploading]=useState(false);
  const [uploadShot,setUploadShot]=useState<Shot|null>(null);
  const uploadSeq=useRef(0);
  const uploadInput=useRef<HTMLInputElement>(null);
  const [error, setError] = useState('');
  const [drawError, setDrawError] = useState('');
  const [result, setResult] = useState<S | null>(redrawState??null);
  const [imgBroken, setImgBroken] = useState(false);
  const [lineIndex, setLineIndex] = useState(0);
  const [quick, setQuick] = useState(false);
  const created = useRef<S | null>(redrawState??null);
  const busy = useRef(false);
  const alive = useRef(true);
  const root = useRef<HTMLDivElement>(null);
  const video = useRef<HTMLVideoElement>(null);
  const stream = useRef<MediaStream | null>(null);
  const shutter = useRef<HTMLButtonElement>(null);

  useEffect(() => { alive.current = true; return () => { alive.current = false; }; }, []);

  // The game behind is a backdrop only while signing up.
  useEffect(() => {
    const others = Array.from(root.current?.parentElement?.children ?? []).filter(el => el !== root.current);
    others.forEach(el => el.setAttribute('inert', ''));
    return () => others.forEach(el => el.removeAttribute('inert'));
  }, []);

  function stopCamera() { stream.current?.getTracks().forEach(t => t.stop()); stream.current = null; if (video.current) video.current.srcObject = null; }
  const camOn = step === 'look' && mode === 'camera';
  useEffect(() => {
    if (!camOn) return;
    let cancelled = false;
    setCam('starting');
    if (!navigator.mediaDevices?.getUserMedia) { setCam('unavailable'); return; }
    navigator.mediaDevices.getUserMedia({ video: { facingMode: 'user' }, audio: false }).then(s => {
      if (cancelled) { s.getTracks().forEach(t => t.stop()); return; }
      stream.current = s;
      const v = video.current;
      if (v) { v.srcObject = s; void v.play().catch(() => { /* autoplay attribute covers it */ }); }
      setCam('live');
    }).catch((e: unknown) => {
      if (cancelled) return;
      const n = (e as { name?: string } | null)?.name;
      setCam(n === 'NotAllowedError' || n === 'SecurityError' ? 'denied' : 'unavailable');
    });
    return () => { cancelled = true; stopCamera(); };
  }, [camOn, camTry]);

  useEffect(() => { if (cam === 'live' && camOn) shutter.current?.focus(); }, [cam, camOn]);

  useEffect(() => {
    if (step !== 'drawing') return;
    setLineIndex(0);
    const id = window.setInterval(() => setLineIndex(i => Math.min(DRAWING_LINES.length - 1, i + 1)), 5000);
    return () => window.clearInterval(id);
  }, [step]);

  function back() {
    if (busy.current) return;
    uploadSeq.current++;setUploading(false);setUploadShot(null);
    setError('');
    if (redrawState && step==='look') { onDone(created.current??redrawState); return; }
    if (step === 'focus') setStep('name');
    else if (step === 'look') { if (mode !== 'gallery') setMode('gallery'); else if (!created.current) setStep('focus'); else setStep('reveal'); }
  }
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') back(); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  /** Creates the profile (first time) or redraws the avatar (after that). No source = no avatar, default character. */
  async function submit(source: { photo?: string; look?: string }, from: Step, as?: { name: string; focus: Focus }) {
    if (busy.current) return;
    const hasSource = !!(source.photo || source.look);
    if (created.current && !hasSource) { onDone(created.current); return; }
    busy.current = true;
    setError(''); setDrawError(''); setImgBroken(false); setQuick(!hasSource); setStep('drawing');
    try {
      if (!created.current) {
        const r = await post<{ state: S; avatarError?: string | null }>('/api/onboard', { player, name: (as?.name ?? name).trim(), focus: as?.focus ?? focus ?? 'study', ...source });
        if (!alive.current) return;
        created.current = r.state;
        if (!hasSource) { onDone(r.state); return; }
        setResult(r.state);
        setDrawError(r.avatarError || (r.state.profile?.avatarUrl ? '' : 'No drawing came back.'));
      } else {
        const r = await post<{ state: S }>('/api/avatar', { player, ...source });
        if (!alive.current) return;
        created.current = r.state;
        setResult(r.state);
        setDrawError(r.state.profile?.avatarUrl ? '' : 'No drawing came back.');
      }
      setStep('reveal');
    } catch (e) {
      if (!alive.current) return;
      if (created.current) { setResult(created.current); setDrawError(errText(e)); setStep('reveal'); }
      else { setError(errText(e)); setStep(from); }
    } finally { busy.current = false; }
  }

  function capture() {
    const v = video.current;
    if (!v || !v.videoWidth || !v.videoHeight) { setError('The camera is not ready yet. Give it a moment.'); return; }
    const scale = Math.min(1, 768 / Math.max(v.videoWidth, v.videoHeight));
    const w = Math.max(1, Math.round(v.videoWidth * scale)), h = Math.max(1, Math.round(v.videoHeight * scale));
    const canvas = document.createElement('canvas');
    canvas.width = w; canvas.height = h;
    const ctx = canvas.getContext('2d');
    if (!ctx) { setError('Could not take the photo on this device. Describe yourself instead.'); return; }
    ctx.drawImage(v, 0, 0, w, h);
    const photo = canvas.toDataURL('image/jpeg', 0.85);
    // Chunkier and chunkier copies for the "turning into pixels" wait; they never leave the browser.
    const levels = [40, 22, 12].map(n => {
      const c = document.createElement('canvas');
      c.width = n; c.height = Math.max(1, Math.round(n * h / w));
      c.getContext('2d')?.drawImage(canvas, 0, 0, c.width, c.height);
      return c.toDataURL('image/png');
    });
    setShot({ photo, levels });
    void submit({ photo }, 'look');
  }

  async function choosePhoto(file?:File) {
    if(!file||busy.current)return;
    const mine=++uploadSeq.current;
    setUploading(true);setUploadShot(null);setError('');
    try {
      if(!file.type.startsWith('image/')||file.size>20*1024*1024)throw new Error('Choose an image smaller than 20 MB.');
      const bitmap=await createImageBitmap(file);
      try {
        const scale=Math.min(1,1024/Math.max(bitmap.width,bitmap.height));
        const canvas=document.createElement('canvas');
        canvas.width=Math.max(1,Math.round(bitmap.width*scale));canvas.height=Math.max(1,Math.round(bitmap.height*scale));
        const ctx=canvas.getContext('2d');if(!ctx)throw new Error('Could not prepare this photo.');
        ctx.fillStyle='#fff';ctx.fillRect(0,0,canvas.width,canvas.height);ctx.drawImage(bitmap,0,0,canvas.width,canvas.height);
        const photo=canvas.toDataURL('image/jpeg',.85);
        const levels=[40,22,12].map(n=>{const c=document.createElement('canvas');c.width=n;c.height=Math.max(1,Math.round(n*canvas.height/canvas.width));c.getContext('2d')?.drawImage(canvas,0,0,c.width,c.height);return c.toDataURL('image/png');});
        if(alive.current&&mine===uploadSeq.current)setUploadShot({photo,levels});
      }finally{bitmap.close();}
    }catch(e){if(alive.current&&mine===uploadSeq.current)setError(errText(e));}
    finally{if(alive.current&&mine===uploadSeq.current)setUploading(false);}
  }
  function submitUpload(){if(!uploadShot||uploading||busy.current)return;setShot(uploadShot);void submit({photo:uploadShot.photo},'look');}

  function submitName(e: FormEvent) { e.preventDefault(); if (!name.trim()) return; setError(''); setStep('focus'); }
  function submitLook(e: FormEvent) { e.preventDefault(); if (!look.trim()) return; setShot(null); void submit({ look: look.trim() }, 'look'); }
  function retry() { setError(''); setMode(shot ? 'gallery' : 'describe'); setCamTry(n => n + 1); setStep('look'); }

  const avatarUrl = result?.profile?.avatarUrl;
  const drawn = step === 'reveal' && !!avatarUrl && !drawError && !imgBroken;
  const shownName = name.trim() || 'friend';
  const line =
    step === 'name' ? "Oh, hello! I'm Pip. What should I call you?"
    : step === 'focus' ? 'Lovely to meet you, ' + shownName + '. What matters most to you right now?'
    : step === 'look' ? (mode==='gallery'?'Choose a photo and Gemini will draw your full-body pixel character.':mode === 'describe' ? "Tell me what you look like and I'll draw from that." : created.current ? "Let's try once more. Let me see you." : 'Let me see you, so I can draw you into our world.')
    : step === 'drawing' ? (quick ? 'Opening the door to your room…' : DRAWING_LINES[lineIndex])
    : drawn ? 'There you are! Is that you?'
    : redrawState ? "The new drawing was not ready. Your previous character is kept." : "I couldn't draw you this time. You'll start as the default character.";
  const typedLine = useTyped(line);
  const stepNumber = step === 'name' ? 1 : step === 'focus' ? 2 : step === 'look' ? 3 : 4;
  const camTrouble = cam === 'denied' ? 'The camera is blocked for this page. Upload a photo, describe yourself, or skip.' : cam === 'unavailable' ? 'No camera could be opened on this device. Upload a photo, describe yourself, or skip.' : '';

  return <div className="ob" ref={root} role="dialog" aria-modal="true" aria-label={redrawState?"Redraw your character":"Create your character"}>
    <div className="ob-col">
      <ol className="ob-steps" aria-label={'Step ' + stepNumber + ' of 4'}>{[1, 2, 3, 4].map(n => <li key={n} className={n === stepNumber ? 'on' : n < stepNumber ? 'past' : ''} />)}</ol>

      <div className="panel ob-dialogue">
        <div className="portrait"><svg viewBox="0 0 80 80" aria-hidden="true"><image href="/daylings/pip-portrait.svg" width="80" height="80" /></svg></div>
        <div className="ob-say">
          <div className="nameplate">Pip</div>
          <p aria-hidden="true">{typedLine}{typedLine.length < line.length && <span className="caret" />}</p>
          <p className="sr-only" aria-live="polite">{line}</p>
        </div>
      </div>

      {error && <div className="inline-error ob-error" role="alert">{error}</div>}

      {step === 'name' && <form className="ob-body" onSubmit={submitName}>
        <label className="ob-label" htmlFor="ob-name">Your name</label>
        <input id="ob-name" className="field ob-input" autoFocus maxLength={20} autoComplete="given-name" autoCapitalize="words" enterKeyHint="next" value={name} onChange={e => setName(e.target.value)} />
        <div className="ob-actions">
          {google.clientId && !google.account && <button type="button" className="ob-google" onClick={() => { setError(''); signInAsPlayer().then(a => setName(n => n || a.name.slice(0, 20))).catch(e => setError(e instanceof Error ? e.message : 'Sign-in failed.')); }}>
            <svg viewBox="0 0 18 18" width="18" height="18" aria-hidden="true"><path fill="#4285F4" d="M17.6 9.2c0-.6-.1-1.2-.2-1.8H9v3.4h4.8a4.1 4.1 0 0 1-1.8 2.7v2.2h2.9c1.700-1.600 2.700-3.900 2.700-6.500z"/><path fill="#34A853" d="M9 18c2.400 0 4.500-.8 6-2.200l-2.900-2.200c-.8.500-1.800.9-3.100.9-2.300 0-4.300-1.600-5-3.700H1v2.300A9 9 0 0 0 9 18z"/><path fill="#FBBC05" d="M4 10.700a5.400 5.400 0 0 1 0-3.400V5H1a9 9 0 0 0 0 8z"/><path fill="#EA4335" d="M9 3.600c1.300 0 2.500.500 3.400 1.300L15 2.300A9 9 0 0 0 1 5l3 2.300C4.700 5.200 6.700 3.600 9 3.600z"/></svg>
            Sign in with Google</button>}
          {google.account && <p className="ob-signed">Signed in as {google.account.email}</p>}
          <button type="button" className="ob-link" onClick={() => void submit({}, 'name', { name: 'Friend', focus: 'study' })}>Skip for now</button>
          <button className="btn primary" disabled={!name.trim()}>Next</button>
        </div>
      </form>}

      {step === 'focus' && <div className="ob-body">
        <div className="ob-tiles">{FOCI.map((f, i) => <button key={f.key} className="ob-tile" autoFocus={focus ? focus === f.key : i === 0} aria-pressed={focus === f.key} onClick={() => { setFocus(f.key); setError(''); setStep('look'); }}>
          <Pixel d={f.icon} size={32} /><b>{f.label}</b><small>{f.room}</small>
        </button>)}</div>
        <div className="ob-actions"><button className="btn" onClick={back}>Back</button></div>
      </div>}

      {step === 'look' && mode === 'gallery' && <div className="ob-body">
        <input type="file" accept="image/*" hidden ref={uploadInput} onChange={e=>{const file=e.target.files?.[0];e.target.value='';void choosePhoto(file);}}/>
        <div className="ob-frame ob-gallery">
          {uploadShot?<img className="ob-upload-preview" src={uploadShot.photo} alt="Your selected reference photo"/>:<p className="ob-frame-note">{uploading?'Preparing your photo…':'Choose a selfie or a full-body photo. Gemini will draw the whole character, including legs and shoes.'}</p>}
          <i className="c1"/><i className="c2"/><i className="c3"/><i className="c4"/>
        </div>
        <div className="ob-upload-actions">
          <button type="button" className="btn" disabled={uploading} onClick={()=>uploadInput.current?.click()}>{uploadShot?'Choose another photo':'Upload your photo'}</button>
          <button type="button" className="btn primary" disabled={!uploadShot||uploading} onClick={submitUpload}>Draw me with Gemini</button>
        </div>
        <p className="ob-privacy">Your chosen photo is sent to Gemini only when you select Draw me. The original is not stored by Daylings.</p>
        <div className="ob-actions">
          <button className="btn" disabled={uploading} onClick={back}>{redrawState?'Cancel':'Back'}</button>
          <button className="btn" disabled={uploading} onClick={()=>{setError('');setMode('camera');}}>Use camera</button>
          <button className="btn" disabled={uploading} onClick={()=>{setError('');setMode('describe');}}>Describe myself</button>
          {!redrawState&&<button className="ob-link" disabled={uploading} onClick={()=>void submit({},'look')}>Skip</button>}
        </div>
      </div>}

      {step === 'look' && mode === 'camera' && <div className="ob-body">
        <div className="ob-frame">
          <video ref={video} className={cam === 'live' ? 'live' : ''} autoPlay playsInline muted aria-label="Camera preview" />
          {cam === 'starting' && <p className="ob-frame-note">Waking the camera…</p>}
          {camTrouble && <p className="ob-frame-note">{camTrouble}</p>}
          <i className="c1" /><i className="c2" /><i className="c3" /><i className="c4" />
        </div>
        {cam === 'live' || cam === 'starting'
          ? <button ref={shutter} className="ob-shutter" disabled={cam !== 'live'} aria-label="Take photo" onClick={capture}><span /></button>
          : <button className="btn" onClick={() => setCamTry(n => n + 1)}>Try the camera again</button>}
        <p className="ob-privacy">Your photo is used once to draw your character and is not saved.</p>
        <div className="ob-actions">
          <button className="btn" onClick={back}>Back</button>
          <button className="btn" autoFocus={!!camTrouble} onClick={() => { setError(''); setMode('describe'); }}>Describe yourself instead</button>
          <button className="ob-link" onClick={() => void submit({}, 'look')}>Skip</button>
        </div>
      </div>}

      {step === 'look' && mode === 'describe' && <form className="ob-body" onSubmit={submitLook}>
        <label className="ob-label" htmlFor="ob-look">What do you look like?</label>
        <input id="ob-look" className="field ob-input" autoFocus maxLength={160} placeholder="short black hair, glasses, green hoodie" value={look} onChange={e => setLook(e.target.value)} />
        <div className="ob-actions">
          <button type="button" className="btn" onClick={()=>{setError('');setMode('gallery');}}>Upload photo instead</button>
          <button type="button" className="ob-link" onClick={() => void submit({}, 'look')}>Skip</button>
          <button className="btn primary" disabled={!look.trim()}>Draw me</button>
        </div>
      </form>}

      {step === 'drawing' && <div className="ob-body">
        <div className={'ob-frame drawing' + (quick ? ' quick' : '') + (mode==='gallery'?' ob-unmirrored':'')}>
          {!quick && shot && <><img className="shot" src={shot.photo} alt="" />{shot.levels.map((src, i) => <img key={i} className={'px px' + i} src={src} alt="" />)}</>}
          {!quick && !shot && <p className="ob-frame-note quote">{look.trim()}</p>}
          {!quick && <><span className="ob-lines" /><span className="ob-scan" /></>}
          <i className="c1" /><i className="c2" /><i className="c3" /><i className="c4" />
        </div>
        <div className="ob-wait" role="status"><span /><span /><span /><b className="sr-only">Working</b></div>
      </div>}

      {step === 'reveal' && <div className="ob-body">
        <div className={'ob-frame reveal' + (drawn ? '' : ' plain')}>
          {drawn && avatarUrl
            ? <><img key={avatarUrl} className="ob-avatar" src={avatarUrl} alt="Your pixel character" onError={() => setImgBroken(true)} /><span className="ob-flash" /></>
            : <svg className="ob-default" viewBox="0 0 112 112" aria-label="The default character"><image href="/daylings/pip-frames.svg" width="896" height="112" /></svg>}
          <span className="ob-floor" />
        </div>
        {!drawn && (drawError || imgBroken) && <div className="inline-error ob-error" role="alert">{drawError || 'The drawing could not be loaded.'}</div>}
        <div className="ob-actions">
          <button className="btn" onClick={retry}>Try again</button>
          <button className="btn primary" autoFocus onClick={() => { if (result) onDone(result); }}>{drawn ? "That's me!" : 'Continue'}</button>
        </div>
      </div>}
    </div>
  </div>;
}

/** The generated avatar as the room character. Sits in the same 112×112 cell as the default sprite atlas. */
export function AvatarSprite({ url, mood, walking }: { url: string; mood: string; walking: boolean }) {
  return <g className={'avatar-sprite mood-' + mood + (walking ? ' walking' : '')}>
    <ellipse className="avatar-shadow" cx="56" cy="107" rx="21" ry="3" />
    <g className="avatar-body">
      <image href={url} x="30" y="5" width="52" height="102" preserveAspectRatio="xMidYMax meet" style={{ imageRendering: 'pixelated' }} onError={() => markAvatarBroken(url)} />
    </g>
  </g>;
}

/** Dialogue portrait: the top of the generated avatar, or whatever is passed in when there is none. */
export function AvatarPortrait({ children }: { children: ReactNode }) {
  const url = useAvatarUrl();
  if (!url) return <>{children}</>;
  return <img className="avatar-portrait" src={url} alt="" draggable={false} onError={() => markAvatarBroken(url)} />;
}

/** Menu item: switch this browser to a brand-new player (new id → onboarding). Confirms in place. */
export function NewPlayerMenuItem({ disabled }: { disabled?: boolean }) {
  const [ask, setAsk] = useState(false);
  const [error, setError] = useState('');
  function go() {
    try {
      localStorage.setItem(PLAYER_KEY, crypto.randomUUID());
      window.location.reload();
    } catch (e) { setError('Could not start a new player here: ' + errText(e)); }
  }
  if (!ask) return <button className="menu-item" disabled={disabled} onClick={() => setAsk(true)}>New player</button>;
  return <div className="menu-confirm">
    <p className="menu-ask">Start as a new player in this browser? The current room stays saved on the server, but this browser will no longer open it.</p>
    {error && <p className="menu-ask menu-error" role="alert">{error}</p>}
    <button className="menu-item danger" autoFocus onClick={go}>Yes, new player</button>
    <button className="menu-item" onClick={() => setAsk(false)}>Cancel</button>
  </div>;
}
