import { useEffect, useRef, useState } from 'react';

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
export function useWalk(home: [number, number], bounds: Bounds, speed = 150) {
  const [pos, setPos] = useState<[number, number]>(home);
  const [moving, setMoving] = useState(false);
  const [dir, setDir] = useState(1);
  const [manual, setManual] = useState(false);
  const held = useRef(new Set<string>());
  const posRef = useRef(pos);
  posRef.current = pos;

  useEffect(() => { setPos(home); setManual(false); }, [home[0], home[1]]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    let raf = 0, last = 0, wasMoving = false;
    const down = (e: KeyboardEvent) => {
      if (!KEYS[e.key] || e.metaKey || e.ctrlKey || e.altKey || busy()) return;
      e.preventDefault();
      held.current.add(e.key);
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
      const go = dx !== 0 || dy !== 0;
      if (go) {
        const n = dx && dy ? Math.SQRT1_2 : 1;
        const [x, y] = posRef.current;
        const next: [number, number] = [
          Math.max(bounds.minX, Math.min(bounds.maxX, x + dx * n * speed * dt)),
          Math.max(bounds.minY, Math.min(bounds.maxY, y + dy * n * speed * 0.7 * dt)),
        ];
        posRef.current = next;
        setPos(next); setManual(true);
        if (dx) setDir(dx);
      }
      if (go !== wasMoving) { wasMoving = go; setMoving(go); }
      raf = held.current.size ? requestAnimationFrame(step) : 0;
      if (!raf && wasMoving) { wasMoving = false; setMoving(false); }
    };
    window.addEventListener('keydown', down);
    window.addEventListener('keyup', up);
    window.addEventListener('blur', clear);
    return () => { window.removeEventListener('keydown', down); window.removeEventListener('keyup', up); window.removeEventListener('blur', clear); cancelAnimationFrame(raf); };
  }, [bounds.minX, bounds.maxX, bounds.minY, bounds.maxY, speed]);

  return { pos, moving, dir, manual };
}
