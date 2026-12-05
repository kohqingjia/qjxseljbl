import { useEffect, useRef, useState } from 'react';
import './photo-picker.css';

// Optional photo for a memory. It is shrunk in the browser, sent once so Gemini can draw the
// pixel souvenir from it, and is not stored by the server.
async function shrink(file: File, max = 1024): Promise<string> {
  const bitmap = await createImageBitmap(file);
  const scale = Math.min(1, max / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(bitmap.width * scale);
  canvas.height = Math.round(bitmap.height * scale);
  canvas.getContext('2d')!.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  bitmap.close?.();
  return canvas.toDataURL('image/jpeg', 0.82);
}

export type PhotoDraft = { summary: string; category: string; memoryTitle: string; candidateQuestIds: string[]; confidence: string };

export default function PhotoPicker({ disabled, onChange, player, onDraft }: { disabled?: boolean; onChange: (dataUrl: string | null) => void; player?: string; onDraft?: (draft: PhotoDraft) => void }) {
  const [reading, setReading] = useState(false);
  const seq = useRef(0);
  async function read(url: string) {
    if (!player || !onDraft) return;
    const mine = ++seq.current;
    setReading(true);
    try {
      const res = await fetch('/api/activities/analyze-photo', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ player, photo: url }) });
      const data = await res.json();
      if (mine !== seq.current) return;
      if (!res.ok) throw new Error(data.error || data.detail || 'Could not read the photo.');
      onDraft(data as PhotoDraft);
    } catch (e) { if (mine === seq.current) setError(e instanceof Error ? e.message : 'Could not read the photo.'); }
    finally { if (mine === seq.current) setReading(false); }
  }
  const input = useRef<HTMLInputElement>(null);
  const [photo, setPhoto] = useState<string | null>(null);
  const [error, setError] = useState('');
  useEffect(() => { onChange(null); /* a fresh journal page starts without a photo */ }, []); // eslint-disable-line react-hooks/exhaustive-deps

  async function pick(file?: File) {
    setError('');
    if (!file) return;
    if (!/^image\/(jpeg|png|webp|heic|heif)$/.test(file.type) && !file.type.startsWith('image/')) { setError('Please choose a photo.'); return; }
    try { const url = await shrink(file); setPhoto(url); onChange(url); void read(url); }
    catch { setError('That photo could not be read. Try another one.'); }
  }
  function clear() { seq.current++; setReading(false); setPhoto(null); onChange(null); if (input.current) input.current.value = ''; }

  return <div className="photo-picker">
    <input ref={input} type="file" accept="image/*" capture="environment" hidden disabled={disabled} onChange={e => void pick(e.target.files?.[0])} />
    {photo
      ? <div className="photo-picked">
          <img src={photo} alt="Your photo for this memory" />
          <div><b>{reading ? 'Pip is looking at your photo…' : 'Photo added'}</b><small>{reading ? 'Filling in the page for you. You can edit everything.' : 'Pip will draw the souvenir from it. The photo itself is not saved.'}</small></div>
          <button type="button" className="btn" disabled={disabled} onClick={clear}>Remove</button>
        </div>
      : <button type="button" className="btn photo-add" disabled={disabled} onClick={() => input.current?.click()}>
          <svg viewBox="0 0 16 16" width="18" height="18" fill="currentColor" shapeRendering="crispEdges" aria-hidden="true"><path d="M5 2h6v2h3v10H2V4h3zM6 7v4h4V7z" fillRule="evenodd"/></svg>
          Snap or add a photo
        </button>}
    {error && <p className="photo-error" role="alert">{error}</p>}
  </div>;
}
