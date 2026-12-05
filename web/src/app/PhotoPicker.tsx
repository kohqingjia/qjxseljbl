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

export default function PhotoPicker({ disabled, onChange }: { disabled?: boolean; onChange: (dataUrl: string | null) => void }) {
  const input = useRef<HTMLInputElement>(null);
  const [photo, setPhoto] = useState<string | null>(null);
  const [error, setError] = useState('');
  useEffect(() => { onChange(null); /* a fresh journal page starts without a photo */ }, []); // eslint-disable-line react-hooks/exhaustive-deps

  async function pick(file?: File) {
    setError('');
    if (!file) return;
    if (!/^image\/(jpeg|png|webp|heic|heif)$/.test(file.type) && !file.type.startsWith('image/')) { setError('Please choose a photo.'); return; }
    try { const url = await shrink(file); setPhoto(url); onChange(url); }
    catch { setError('That photo could not be read. Try another one.'); }
  }
  function clear() { setPhoto(null); onChange(null); if (input.current) input.current.value = ''; }

  return <div className="photo-picker">
    <input ref={input} type="file" accept="image/*" capture="environment" hidden disabled={disabled} onChange={e => void pick(e.target.files?.[0])} />
    {photo
      ? <div className="photo-picked">
          <img src={photo} alt="Your photo for this memory" />
          <div><b>Photo added</b><small>Pip will draw the souvenir from it. The photo itself is not saved.</small></div>
          <button type="button" className="btn" disabled={disabled} onClick={clear}>Remove</button>
        </div>
      : <button type="button" className="btn photo-add" disabled={disabled} onClick={() => input.current?.click()}>
          <svg viewBox="0 0 16 16" width="18" height="18" fill="currentColor" shapeRendering="crispEdges" aria-hidden="true"><path d="M5 2h6v2h3v10H2V4h3zM6 7v4h4V7z" fillRule="evenodd"/></svg>
          Add a photo for the souvenir
        </button>}
    {error && <p className="photo-error" role="alert">{error}</p>}
  </div>;
}
