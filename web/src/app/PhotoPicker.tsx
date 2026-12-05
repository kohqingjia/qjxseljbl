import { useEffect, useRef, useState } from 'react';
import './photo-picker.css';

async function shrink(file: File, max = 1024): Promise<string> {
  if(file.size>20*1024*1024)throw new Error('Choose a photo smaller than 20 MB.');
  const bitmap = await createImageBitmap(file);
  try{
    const scale = Math.min(1, max / Math.max(bitmap.width, bitmap.height));
    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1,Math.round(bitmap.width * scale));
    canvas.height = Math.max(1,Math.round(bitmap.height * scale));
    const context=canvas.getContext('2d');if(!context)throw new Error('Could not read this photo.');
    context.fillStyle='#fff';context.fillRect(0,0,canvas.width,canvas.height);
    context.drawImage(bitmap,0,0,canvas.width,canvas.height);
    return canvas.toDataURL('image/jpeg',0.82);
  }finally{bitmap.close?.();}
}
export type PhotoDraft={summary:string;category:string;memoryTitle:string;candidateQuestIds:string[];confidence:string};
type Props={disabled?:boolean;onChange:(dataUrl:string|null)=>void;player?:string;onDraft?:(draft:PhotoDraft)=>void;first?:boolean};
export default function PhotoPicker({disabled,onChange,player,onDraft,first}:Props){
 const camera=useRef<HTMLInputElement>(null),gallery=useRef<HTMLInputElement>(null),firstButton=useRef<HTMLButtonElement>(null);
 const request=useRef<AbortController|null>(null),seq=useRef(0),latest=useRef({onChange,onDraft});
 latest.current={onChange,onDraft};
 const [photo,setPhoto]=useState<string|null>(null),[reading,setReading]=useState(false),[preparing,setPreparing]=useState(false),[error,setError]=useState(''),[confidence,setConfidence]=useState('');
 useEffect(()=>{if(first)firstButton.current?.focus();return()=>{seq.current++;request.current?.abort();};},[]);
 async function read(){
  if(!player||!latest.current.onDraft||!photo||reading||disabled)return;
  const mine=++seq.current;request.current?.abort();const controller=new AbortController();request.current=controller;
  setReading(true);setError('');setConfidence('');
  try{
   const res=await fetch('/api/activities/analyze-photo',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({player,photo}),signal:controller.signal});
   const data=await res.json().catch(()=>null);
   if(mine!==seq.current)return;
   if(!res.ok||!data||typeof data.summary!=='string')throw new Error(typeof data?.error==='string'?data.error:typeof data?.detail==='string'?data.detail:'Could not analyze the photo.');
   latest.current.onDraft?.({summary:data.summary,category:String(data.category||'other'),memoryTitle:String(data.memoryTitle||''),candidateQuestIds:Array.isArray(data.candidateQuestIds)?data.candidateQuestIds.filter((id:unknown)=>typeof id==='string'):[],confidence:String(data.confidence||'unknown')});
   setConfidence(String(data.confidence||'unknown'));
  }catch(e){if(mine===seq.current)setError(e instanceof Error?e.message:'Could not analyze the photo.');}
  finally{if(mine===seq.current)setReading(false);}
 }
 async function pick(file?:File){
  if(!file||disabled)return;
  const mine=++seq.current;request.current?.abort();setError('');setReading(false);setPreparing(true);setConfidence('');
  try{
   if(!file.type.startsWith('image/'))throw new Error('Please choose an image.');
   const url=await shrink(file);
   if(mine!==seq.current)return;
   setPhoto(url);latest.current.onChange(url);
  }catch(e){if(mine===seq.current)setError(e instanceof Error?e.message:'That photo could not be read. Try another one.');}
  finally{if(mine===seq.current)setPreparing(false);}
 }
 function clear(){seq.current++;request.current?.abort();setPhoto(null);setReading(false);setPreparing(false);setConfidence('');setError('');latest.current.onChange(null);if(camera.current)camera.current.value='';if(gallery.current)gallery.current.value='';}
 return <div className="photo-picker lw-photo-picker">
  <input ref={camera} type="file" accept="image/*" capture="environment" hidden disabled={disabled} onChange={e=>{const file=e.target.files?.[0];e.target.value='';void pick(file);}}/>
  <input ref={gallery} type="file" accept="image/*" hidden disabled={disabled} onChange={e=>{const file=e.target.files?.[0];e.target.value='';void pick(file);}}/>
  {photo?<div className="photo-picked"><img src={photo} alt="Photo selected for your journal"/><div><b>{reading?'Pip is looking at your photo…':'Photo ready'}</b><small>{confidence?'Gemini suggestion · '+confidence+' confidence. Review and edit before saving.':'Choose whether to analyze it, or keep a manually described memory.'}</small></div><button type="button" className="btn" disabled={disabled} onClick={clear}>Remove</button></div>:null}
  <div className="lw-photo-actions"><button ref={firstButton} type="button" className="btn photo-add" disabled={disabled||preparing||reading} onClick={()=>camera.current?.click()}>{photo?'Retake':'Take photo'}</button><button type="button" className="btn" disabled={disabled||preparing||reading} onClick={()=>gallery.current?.click()}>Gallery</button>{photo&&player&&onDraft&&<button type="button" className="btn primary" disabled={disabled||reading||preparing} onClick={()=>void read()}>{reading?'Analyzing…':confidence?'Analyze again':'Analyze with Gemini'}</button>}</div>
  <small className="lw-photo-disclosure">Photos stay in this page until you choose Analyze or confirm a memory with a photo. Analysis and souvenir creation send the selected image to Gemini. Review suggestions; a photo alone does not finish a quest. Avoid sensitive photos and photos of people without permission.</small>
  {preparing&&<p role="status">Preparing photo…</p>}{error&&<p className="photo-error" role="alert">{error}</p>}
 </div>;
}
