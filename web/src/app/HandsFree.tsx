// Hands-free "Hey Dayling": while the toggle is on and no voice session is running, the browser's speech
// recognition listens for the wake phrase and then runs the same handler as the Talk button.
import { useEffect, useRef, useState } from 'react';
import './hands-free.css';

type Wake = EventTarget & { supported: boolean; active: boolean; start(): void; stop(): void };
type WakeConstructor = new (options: { onWake?: (heard: string) => void; lang?: string }) => Wake;
export type HandsFreeControl = { supported: boolean; enabled: boolean; listening: boolean; error: string; toggle(): void };

const KEY = 'daylings-handsfree';
const stored = () => { try { return localStorage.getItem(KEY) === '1'; } catch { return false; } };
const store = (on: boolean) => { try { localStorage.setItem(KEY, on ? '1' : '0'); } catch { /* private mode: the toggle still works for this visit */ } };

/** @param onWake same function the Talk button calls. @param sessionActive true while a voice session is connecting or open.
 *  @param ready false until Talk itself would work. @param onError optional: also surface errors in the app's own error banner. */
export function useHandsFree(onWake: () => void, sessionActive: boolean, ready: boolean, onError?: (message: string) => void): HandsFreeControl {
  const [ctor, setCtor] = useState<WakeConstructor | null>(null);
  const [supported, setSupported] = useState(false);
  const [enabled, setEnabled] = useState(stored);
  // Browsers only allow the microphone after a tap or key press in this page load.
  const [gesture, setGesture] = useState(false);
  const [listening, setListening] = useState(false);
  const [error, setError] = useState('');
  const [retry, setRetry] = useState(0);
  const wake = useRef<Wake | null>(null);
  const cb = useRef({ onWake, onError });
  cb.current = { onWake, onError };

  useEffect(() => {
    let alive = true;
    const path = '/voice/wake-word.js';
    import(/* @vite-ignore */ path).then(m => {
      if (!alive) return;
      const C = m.WakeWord as WakeConstructor;
      let ok = false;
      try { ok = !!new C({}).supported; } catch { ok = false; }
      setSupported(ok);
      if (ok) setCtor(() => C);
    }).catch(() => { /* no wake word: the toggle stays hidden and Talk still works */ });
    return () => { alive = false; wake.current?.stop(); wake.current = null; };
  }, []);

  useEffect(() => {
    if (gesture || !enabled) return;
    const arm = () => setGesture(true);
    window.addEventListener('pointerdown', arm, { once: true });
    window.addEventListener('keydown', arm, { once: true });
    return () => { window.removeEventListener('pointerdown', arm); window.removeEventListener('keydown', arm); };
  }, [gesture, enabled]);

  const want = !!ctor && enabled && gesture && ready && !sessionActive;
  useEffect(() => {
    if (!ctor) return;
    if (!want) { wake.current?.stop(); setListening(false); return; }
    let w = wake.current;
    if (!w) {
      const made = new ctor({
        onWake: () => {
          setListening(false);
          cb.current.onWake();
          // If Talk could not start (still loading, say), go back to listening.
          window.setTimeout(() => setRetry(n => n + 1), 2000);
        },
      });
      made.addEventListener('state', e => setListening((e as CustomEvent<string>).detail === 'listening'));
      made.addEventListener('error', e => {
        const message = (e as CustomEvent<{ message: string }>).detail?.message || 'Hands-free could not use the microphone.';
        setListening(false); setEnabled(false); store(false); setError(message); cb.current.onError?.(message);
      });
      wake.current = w = made;
    }
    if (!w.active) w.start();
    setListening(w.active);
  }, [ctor, want, retry]);

  function toggle() {
    const next = !enabled;
    setError(''); setGesture(true); setEnabled(next); store(next);
  }
  return { supported, enabled, listening, error, toggle };
}

/** Menu row. Renders nothing where the browser has no speech recognition. */
export function HandsFreeMenuItem({ control }: { control: HandsFreeControl }) {
  if (!control.supported) return null;
  return <>
    <button type="button" className="menu-item hf-item" role="switch" aria-checked={control.enabled} onClick={control.toggle}>
      <span>Hands-free: say "Hey Dayling"</span><span className={'hf-switch' + (control.enabled ? ' on' : '')} aria-hidden="true">{control.enabled ? 'On' : 'Off'}</span>
    </button>
    {control.error && <p className="hf-error" role="alert">{control.error}</p>}
  </>;
}

/** Small ear badge for the corner of the Talk button while the wake phrase is being listened for. */
export function HandsFreeEar({ control }: { control: HandsFreeControl }) {
  if (!control.supported || !control.listening) return null;
  return <span className="hf-ear" role="img" aria-label="Listening for Hey Dayling" title="Listening for Hey Dayling">
    <svg viewBox="0 0 16 16" width="18" height="18" shapeRendering="crispEdges" fill="currentColor" aria-hidden="true">
      <path d="M5 1h6v1h2v2h1v5h-1v2h-1v1h-1v2h-1v1H6v-1H5v-2h2v1h2v-2h1v-1h1V9h1V4h-1V3H5v1H4v4H2V4h1V2h2z" />
      <path d="M6 5h4v1h1v2h-1v1H9v1H7V8h2V7H7v1H6z" />
    </svg>
  </span>;
}
