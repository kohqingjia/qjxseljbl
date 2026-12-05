import { useEffect, useRef, useState, type PointerEvent as ReactPointerEvent } from 'react';

// Arrow keys / WASD move the character around the floor. Keys are ignored while the player is
// typing or a panel is open, so text fields and dialogs keep working normally.
const KEYS: Record<string, [number, number]> = {
  ArrowLeft: [-1, 0], a: [-1, 0], A: [-1, 0],
  ArrowRight: [1, 0], d: [1, 0], D: [1, 0],
  ArrowUp: [0, -1], w: [0, -1], W: [0, -1],
  ArrowDown: [0, 1], s: [0, 1], S: [0, 1],
};
export type Bounds = { minX: number; maxX: number; minY: number; maxY: number };

function busy(): boolean {
  const el = document.activeElement as HTMLElement | null;
  if (el && (el.tagName === 'INPUT' || el.tagName === 'TEXTAREA' || el.tagName === 'SELECT' || el.isContentEditable)) return true;
  return !!document.querySelector('[role="dialog"],[aria-modal="true"]');
}

/** `home` is where the game wants the character; walking moves away from it until `home` changes. */
export function useWalk(home: [number, number], bounds: Bounds, speed = 150, feet: [number, number] = [0, 0]) {
  const [pos, setPos] = useState<[number, number]>(home);
  const [moving, setMoving] = useState(false);
  const [dir, setDir] = useState(1);
  const [manual, setManual] = useState(false);
  const held = useRef(new Set<string>());
  const target = useRef<[number, number] | null>(null);
  const kick = useRef<() => void>(() => {});
  const posRef = useRef(pos);
  posRef.current = pos;

  useEffect(() => { target.current = null; setPos(home); setManual(false); }, [home[0], home[1]]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    let raf = 0, last = 0, wasMoving = false;
    const down = (e: KeyboardEvent) => {
      if (!KEYS[e.key] || e.metaKey || e.ctrlKey || e.altKey || busy()) return;
      e.preventDefault();
      held.current.add(e.key);
      target.current = null;
      if (!raf) { last = 0; raf = requestAnimationFrame(step); }
    };
    const up = (e: KeyboardEvent) => { held.current.delete(e.key); };
    const clear = () => held.current.clear();
    const step = (t: number) => {
      const dt = last ? Math.min(0.05, (t - last) / 1000) : 0.016;
      last = t;
      let dx = 0, dy = 0;
      if (!busy()) held.current.forEach(k => { dx += KEYS[k][0]; dy += KEYS[k][1]; }); else held.current.clear();
      dx = Math.sign(dx); dy = Math.sign(dy);
      let n = dx && dy ? Math.SQRT1_2 : 1;
      const [x, y] = posRef.current;
      const tgt = target.current;
      if (!dx && !dy && tgt) {
        const tx = tgt[0] - x, ty = (tgt[1] - y) / 0.7, dist = Math.hypot(tx, ty);
        if (dist < 3) target.current = null; else { dx = tx / dist; dy = ty / dist; n = Math.min(1, dist / (speed * dt)); }
      }
      const go = dx !== 0 || dy !== 0;
      if (go) {
        const next: [number, number] = [
          Math.max(bounds.minX, Math.min(bounds.maxX, x + dx * n * speed * dt)),
          Math.max(bounds.minY, Math.min(bounds.maxY, y + dy * n * speed * 0.7 * dt)),
        ];
        posRef.current = next;
        setPos(next); setManual(true);
        if (Math.abs(dx) > 0.15) setDir(Math.sign(dx));
        const p = posRef.current, stuck = tgt && Math.abs(p[0] - x) < 0.01 && Math.abs(p[1] - y) < 0.01;
        if (stuck) target.current = null;
      }
      if (go !== wasMoving) { wasMoving = go; setMoving(go); if (go) window.dispatchEvent(new CustomEvent('daylings-walk')); }
      raf = held.current.size || target.current ? requestAnimationFrame(step) : 0;
      if (!raf && wasMoving) { wasMoving = false; setMoving(false); }
    };
    kick.current = () => { if (!raf) { last = 0; raf = requestAnimationFrame(step); } };
    window.addEventListener('keydown', down);
    window.addEventListener('keyup', up);
    window.addEventListener('blur', clear);
    return () => { window.removeEventListener('keydown', down); window.removeEventListener('keyup', up); window.removeEventListener('blur', clear); cancelAnimationFrame(raf); };
  }, [bounds.minX, bounds.maxX, bounds.minY, bounds.maxY, speed]);

  /** Put on the scene's <svg>: tap or click the floor to walk there. */
  const onPointerDown = (e: ReactPointerEvent<SVGSVGElement>) => {
    if (e.button !== 0 || busy()) return;
    const svg = e.currentTarget, m = svg.getScreenCTM();
    if (!m) return;
    const pt = svg.createSVGPoint(); pt.x = e.clientX; pt.y = e.clientY;
    const at = pt.matrixTransform(m.inverse());
    target.current = [Math.max(bounds.minX, Math.min(bounds.maxX, at.x - feet[0])), Math.max(bounds.minY, Math.min(bounds.maxY, at.y - feet[1]))];
    kick.current();
  };
  return { pos, moving, dir, manual, onPointerDown };
}
