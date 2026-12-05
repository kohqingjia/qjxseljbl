import { useEffect, useRef, useState, type FormEvent } from 'react';
import RoomPreview, { spotPosition, type SpriteMood } from './RoomPreview';
import QuestBoard from './QuestBoard';
import PhotoPicker from './PhotoPicker';
import SprintPlanner from './SprintPlanner';
import BuddyList from './BuddyList';
import Workspace from './Workspace';
import { initGoogle } from './googleLink';
import { GoogleMenuItem } from './Workspace';
import CharacterSheet, { AchievementToast, type SheetTab } from './CharacterSheet';
import PublicPlaceTravel from './PublicPlaceTravel';
import { FurniturePanel, HomeSync, type HomeSummary } from './Furniture';
import { HomeHotspots, RewardChest, type HomeGrowth } from './LivingWorld';
import Onboarding, { AvatarPortrait, NewPlayerMenuItem } from './Onboarding';
import { WorldClock, WorldSync } from './WorldLayer';
import type { Profile, World } from './playerStore';
import { RoomStage, RoomPortals, noteRoomOffer } from './Rooms';
import { useHandsFree, HandsFreeMenuItem, HandsFreeEar } from './HandsFree';
import './chat-peek.css';

type Category = 'study'|'work'|'fitness'|'social'|'food'|'rest'|'chores'|'creative'|'other';
type Priority = 'high'|'medium'|'low';
type DraftQuest = { title:string; category:Category; effort:number; minutes:number; priority:Priority };
type Quest = DraftQuest & { id:string; status:'active'|'done'; day:string; rewardXp:number };
type Memory = { id:string; title:string; category:Category; note:string; date:string; questIds:string[]; souvenir:{kind:string;emoji:string;label:string;imageUrl?:string} };
type GameState = {playerId:string;sprite:{name:string;level:number;xp:number;xpToNext:number;mood:string;spot:string};quests:Quest[];memories:Memory[];profile?:Profile;world?:World; sprint?:import('./sprintMetrics').SprintSummary;home?:HomeSummary;stats?:{attributes?:HomeGrowth['attributes']}};
type Activity = {summary:string;category:Category;questIds:string[];questTitles:string[];memoryTitle:string};
type Preview = {kind:'quests';quests:DraftQuest[]} | {kind:'activity';activity:Activity};
type VoiceState = 'idle'|'connecting'|'listening'|'speaking'|'closed';
type VoiceConfig = {systemInstruction:string;tools:unknown[];voiceName?:string;spriteName:string};
type VoiceSession = EventTarget & { start():Promise<void>;stop():void;setMuted(value:boolean):void;sendText(text:string):void;ready:boolean };
type VoiceConstructor = new (options:VoiceConfig & {onToolCall:(name:string,args:Record<string,unknown>)=>Promise<Record<string,string>>})=>VoiceSession;
type Reward = {xp:number;completedQuests:Quest[];memory:Memory|null;levelBefore:number;levelAfter:number;levelUp:boolean};
type Suggestion = {suggestion:string;reason:string;model:string|null};
const categories:Category[]=['study','work','fitness','social','food','rest','chores','creative','other'];
const efforts=[1,2,3,5,8];
const player=(()=>{try{const k='daylings-player';let id=localStorage.getItem(k);if(!id){id=crypto.randomUUID();localStorage.setItem(k,id);}return id;}catch{return crypto.randomUUID();}})();
const query='?player='+encodeURIComponent(player);
const blankState:GameState={playerId:player,sprite:{name:'Pip',level:1,xp:0,xpToNext:60,mood:'curious',spot:'bed'},quests:[],memories:[]};
const norm=(s:string)=>s.toLowerCase().replace(/[^a-z0-9]+/g,' ').trim();
function category(v:unknown):Category{return categories.includes(v as Category)?v as Category:'other';}
function bounded(v:unknown,min:number,max:number,fallback:number){const n=Number(v);return Number.isFinite(n)?Math.max(min,Math.min(max,Math.round(n))):fallback;}
function asQuest(x:unknown):DraftQuest{const q=(x&&typeof x==='object'?x:{}) as Record<string,unknown>;return {title:String(q.title??'').slice(0,80),category:category(q.category),effort:efforts.includes(Number(q.effort))?Number(q.effort):2,minutes:bounded(q.minutes,5,600,30),priority:q.priority==='high'||q.priority==='low'?q.priority:'medium'};}
function duration(n:number){return n>=60?Math.floor(n/60)+'h'+(n%60?' '+n%60+'m':''):n+'m';}
async function api<T>(path:string,body?:unknown):Promise<T>{const res=await fetch(path,body===undefined?undefined:{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)});const data=await res.json().catch(()=>null);if(!res.ok||data===null){const msg=data?.detail??data?.error;throw new Error(typeof msg==='string'?msg:msg?JSON.stringify(msg):'Request failed ('+res.status+')');}return data as T;}
const errText=(e:unknown)=>e instanceof Error?e.message:String(e);
const reducedMotion=()=>typeof window!=='undefined'&&window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
// Types text out a character at a time. Streamed text that extends the previous text keeps typing from where it was.
function useTypewriter(text:string){
  const [n,setN]=useState(text.length);const nRef=useRef(text.length);const prev=useRef(text);
  useEffect(()=>{
    const old=prev.current;prev.current=text;
    if(reducedMotion()){nRef.current=text.length;setN(text.length);return;}
    if(!(old&&text.startsWith(old))){nRef.current=0;setN(0);}
    const id=setInterval(()=>{if(nRef.current>=text.length){clearInterval(id);return;}nRef.current=Math.min(text.length,nRef.current+(text.length-nRef.current>80?3:1));setN(nRef.current);},22);
    return()=>clearInterval(id);
  },[text]);
  return text.slice(0,n);
}
// Counts a number up to its target; a new resetKey (a new level) restarts the count from zero.
function useTickUp(target:number,resetKey:number){
  const [value,setValue]=useState(target);const ref=useRef(target);const key=useRef(resetKey);
  useEffect(()=>{
    let from=ref.current;if(key.current!==resetKey){from=0;key.current=resetKey;}
    const finish=()=>{ref.current=target;setValue(target);};
    if(from===target||reducedMotion()){finish();return;}
    const t0=performance.now();let raf=0;
    const step=(t:number)=>{const p=Math.min(1,(t-t0)/700);const v=Math.round(from+(target-from)*(1-Math.pow(1-p,3)));ref.current=v;setValue(v);if(p<1)raf=requestAnimationFrame(step);};
    raf=requestAnimationFrame(step);const safety=setTimeout(finish,900);
    return()=>{cancelAnimationFrame(raf);clearTimeout(safety);};
  },[target,resetKey]);
  return value;
}
const Pixel=({d,size=16}:{d:string;size?:number})=><svg width={size} height={size} viewBox="0 0 16 16" shapeRendering="crispEdges" fill="currentColor" fillRule="evenodd" aria-hidden="true"><path d={d}/></svg>;
const GEAR='M6 1h4v2h2v1h1v2h2v4h-2v2h-1v1h-2v2H6v-2H4v-1H3v-2H1V6h2V4h1V3h2zM6 6v4h4V6z';
const MIC='M6 1h4v8H6zM4 7h1v3h6V7h1v4H9v2h2v1H5v-1h2v-2H4z';
const CROSS='M3 4h1V3h1v1h1v1h1v1h2V5h1V4h1V3h1v1h1v1h-1v1h-1v1h-1v2h1v1h1v1h1v1h-1v1h-1v-1h-1v-1h-1v-1H7v1H6v1H5v1H4v1H3v-1H2v-1h1v-1h1v-1h1V7H4V6H3V5H2V4z';
const TICK='M12 3h2v2h-1v2h-1v2h-1v2h-1v2H7v-2H5V9H3V7h2v2h2V9h1V7h1V5h1V4h2z';
function Portrait(){return <svg viewBox="0 0 80 80" aria-hidden="true"><image href="/daylings/pip-portrait.svg" width="80" height="80"/></svg>;}
const LIST='M2 3h2v2H2zM6 3h8v2H6zM2 7h2v2H2zM6 7h8v2H6zM2 11h2v2H2zM6 11h8v2H6z';
const GEM='M4 3h8v1h2v3h-1v2h-1v2h-1v2H9v1H7v-1H6v-2H5V9H4V7H3V4h1z';
const PERSON='M6 1h4v1h1v4h-1v1H6V6H5V2h1zM3 9h10v1h1v5H2v-5h1z';
const PLUS='M7 3h2v4h4v2H9v4H7V9H3V7h4z';
const SHELF_SLOTS=[496,523,550,577,604];

export default function App(){
 const [state,setState]=useState<GameState>(blankState);
 const stateRef=useRef(state);
 const [loaded,setLoaded]=useState(false);
 const [voiceConfig,setVoiceConfig]=useState<VoiceConfig|null>(null);
 const ctor=useRef<VoiceConstructor|null>(null);
 const session=useRef<VoiceSession|null>(null);
 const [voiceState,setVoiceState]=useState<VoiceState>('idle');
 const [muted,setMuted]=useState(false);
 const [modelLevel,setModelLevel]=useState(0);
 const [micLevel,setMicLevel]=useState(0);
 const [message,setMessage]=useState('A little progress is still progress. What adventure shall we go on today?');
 const [userText,setUserText]=useState('');
 const [typed,setTyped]=useState('');
 const [preview,setPreview]=useState<Preview|null>(null);
 const [error,setError]=useState('');
 const [busy,setBusy]=useState(false);
 const busyRef=useRef(false);
 const [reward,setReward]=useState<Reward|null>(null);
 const [celebrating,setCelebrating]=useState(false);
 const [suggestion,setSuggestion]=useState<Suggestion|null>(null);
 const [suggesting,setSuggesting]=useState(false);
 const suggestionSeq=useRef(0);
 const [menuOpen,setMenuOpen]=useState(false);
 const [confirmReset,setConfirmReset]=useState(false);
 const [trackerOpen,setTrackerOpen]=useState(true);
 const [boardOpen,setBoardOpen]=useState(false);
 const [sprintOpen,setSprintOpen]=useState<false|'plan'|'focus'|'velocity'>(false);
 const [deskOpen,setDeskOpen]=useState(false);
 useEffect(()=>{void initGoogle();},[]);
 const memoryPhoto=useRef<string|null>(null);
 const [sheetTab,setSheetTab]=useState<SheetTab|null>(null);
 const [decorOpen,setDecorOpen]=useState(false);
 const [avatarRedrawOpen,setAvatarRedrawOpen]=useState(false);
 const [newFurniture,setNewFurniture]=useState<string[]>([]);
 const [cameraFirst,setCameraFirst]=useState(false);
 const [buddyOpen,setBuddyOpen]=useState(false);
 const [openMemory,setOpenMemory]=useState<string|null>(null);
 const [shelfZoom,setShelfZoom]=useState(false);
 useEffect(()=>{if(!shelfZoom)return;const k=(e:KeyboardEvent)=>{if(e.key==='Escape'&&!document.querySelector('.memory-card'))setShelfZoom(false);};window.addEventListener('keydown',k);return()=>window.removeEventListener('keydown',k);},[shelfZoom]);
 // At home the camera pushes in on the shelf first; in any other scene the shelf is just a pop-up.
 function openShelf(){const id=memories[memories.length-1]?.id;if(!id)return;const away=!!document.querySelector('.room-scene,.public-place-art');if(away){setOpenMemory(id);return;}setShelfZoom(z=>!z);}
 // Any memory still showing the plain emoji (for example ones that came from calendar quests) gets its own Gemini-drawn trophy, a few per visit.
 const drawn=useRef(new Set<string>());const drawing=useRef(false);const [,setTrophyTick]=useState(0);
 useEffect(()=>{if(!loaded||drawing.current||drawn.current.size>=4)return;const m=[...memories].reverse().find(x=>!x.souvenir?.imageUrl&&!drawn.current.has(x.id));if(!m)return;drawn.current.add(m.id);drawing.current=true;void makeSouvenir(m.id).finally(()=>{window.setTimeout(()=>{drawing.current=false;setTrophyTick(t=>t+1);},20000);});});
 const [freshMemory,setFreshMemory]=useState<string|null>(null);
 const [brokenArt,setBrokenArt]=useState<Record<string,boolean>>({});
 const [fx,setFx]=useState<{key:number;xp:number;level:number|null}|null>(null);
 const worldSeq=useRef(0);
 const [toast,setToast]=useState<{key:number;memoryId:string;xp:number}|null>(null);
 const connected=voiceState==='listening'||voiceState==='speaking';
 const running=connected||voiceState==='connecting';
 const {sprite,quests,memories}=state;
 const today=new Date(Date.now()+8*3600000).toISOString().slice(0,10);
 const daily=quests.filter(q=>(q.status as string)!=='forfeited'&&(q.day===today||q.status==='active'));
 const displayQuests=daily;
 const completed=displayQuests.filter(q=>q.status==='done').length;
 const mood:SpriteMood=celebrating?'celebrating':voiceState==='speaking'?'talking':voiceState==='listening'?'listening':'idle';
 function applyState(next:GameState){const old=stateRef.current; if(old.playerId===next.playerId&&old.home&&next.home){const unlocked=new Set(old.home.items.filter(i=>i.unlocked).map(i=>i.id));const newly=next.home.items.filter(i=>i.unlocked&&!unlocked.has(i.id));if(newly.length)setNewFurniture(names=>[...new Set([...names,...newly.map(i=>i.name)])]);} stateRef.current=next;setState(next);}
 async function refreshConfig(){try{const cfg=await api<VoiceConfig>('/api/live-config'+query);setVoiceConfig(cfg);}catch(e){setError(errText(e));}}
 async function load(){setError('');try{const next=await api<GameState>('/api/state'+query);applyState(next);setLoaded(true);await refreshConfig();}catch(e){setError(errText(e));}}
 useEffect(()=>{let alive=true;const path='/voice/live-client.js';import(/* @vite-ignore */ path).then(m=>{if(alive){ctor.current=m.LiveSession;void load();}}).catch(e=>{if(alive)setError('Voice module could not load: '+errText(e));});return()=>{alive=false;session.current?.stop();session.current=null;};},[]);
 useEffect(()=>{if(!celebrating)return;const t=setTimeout(()=>setCelebrating(false),2500);return()=>clearTimeout(t);},[celebrating,reward]);
 useEffect(()=>{if(!toast)return;const t=setTimeout(()=>setToast(null),9000);return()=>clearTimeout(t);},[toast]);
 useEffect(()=>{if(!fx)return;const t=setTimeout(()=>setFx(null),2600);return()=>clearTimeout(t);},[fx]);
 useEffect(()=>{const onKey=(e:KeyboardEvent)=>{if(e.key!=='Escape')return;if(preview)cancel();else if(openMemory)setOpenMemory(null);else if(menuOpen){setMenuOpen(false);setConfirmReset(false);}};window.addEventListener('keydown',onKey);return()=>window.removeEventListener('keydown',onKey);});
 function stopVoice(){const s=session.current;session.current=null;s?.stop();setVoiceState('closed');setMuted(false);setModelLevel(0);setMicLevel(0);void refreshConfig();}
 function startVoice(){
   if(!ctor.current||!voiceConfig||!loaded){setError('Still connecting to your world. Try again shortly.');return;}
   session.current?.stop();
   setError('');setVoiceState('connecting');setMuted(false);setMessage('Opening our little conversation…');setUserText('');setCelebrating(false);setFx(null);
   let s:VoiceSession;
   try{s=new ctor.current({...voiceConfig,onToolCall:async(name,args)=>{
      if(session.current!==s)return {status:'dismissed',note:'Session closed.'};
      if(busyRef.current)return {status:'busy',note:'Player is confirming a card.'};
      if(name==='propose_quests'&&Array.isArray(args.quests)){
        const draft=args.quests.map(asQuest).filter(q=>q.title.trim()).slice(0,8);
        if(!draft.length)return {status:'error',note:'No valid quests'};
        setPreview({kind:'quests',quests:draft});
      }else if(name==='log_activity'){
        const rawTitles=Array.isArray(args.completed_quest_titles)?args.completed_quest_titles.map(String).map(t=>t.trim().slice(0,80)).filter(Boolean):[];
        const titles=rawTitles.map(norm).filter(Boolean);
        const matches=stateRef.current.quests.filter(q=>q.status==='active'&&titles.some(t=>t===norm(q.title)||norm(q.title).includes(t)||t.includes(norm(q.title)))).map(q=>q.id);
        setPreview({kind:'activity',activity:{summary:String(args.summary??'').slice(0,300),category:category(args.category),questIds:matches,questTitles:rawTitles,memoryTitle:String(args.memory_title??'').slice(0,60)}});
      }else return {status:'error',note:'Unknown tool'};
      return {status:'shown_to_player',note:'Waiting for the player to confirm on screen.'};
   }});}catch(e){setError(errText(e));setVoiceState('closed');return;}
   session.current=s;
   let roleBuffers={user:'',model:''};let lastRole='';
   const current=()=>session.current===s;
   s.addEventListener('state',ev=>{if(!current())return;const v=(ev as CustomEvent<VoiceState>).detail;setVoiceState(v);if(v==='closed'){session.current=null;setMuted(false);setMicLevel(0);setModelLevel(0);void refreshConfig();}});
   s.addEventListener('ready',()=>{if(current())s.sendText('[The player has opened the room. Greet them and ask about their day.]');});
   s.addEventListener('level',ev=>{if(!current())return;const d=(ev as CustomEvent<{mic:number;model:number}>).detail;setModelLevel(d.model);setMicLevel(d.mic);});
   s.addEventListener('transcript',ev=>{if(!current())return;const d=(ev as CustomEvent<{role:'user'|'model';text:string;finished:boolean}>).detail;if(d.role==='user'&&d.text.startsWith('['))return;if(lastRole!==d.role){roleBuffers[d.role]='';lastRole=d.role;}roleBuffers[d.role]+=d.text;if(d.role==='model')setMessage(roleBuffers.model);else setUserText(roleBuffers.user);if(d.finished){roleBuffers[d.role]='';lastRole='';}});
   s.addEventListener('error',ev=>{if(current())setError((ev as CustomEvent<{message:string}>).detail.message);});
   void s.start().catch(e=>{if(current()){setError(errText(e));stopVoice();}});
 }
 function sendTyped(e:FormEvent){e.preventDefault();if(!typed.trim()||!session.current?.ready)return;session.current.sendText(typed.trim());setTyped('');}
 function cancel(){if(busyRef.current)return;memoryPhoto.current=null;setCameraFirst(false);setPreview(null);session.current?.sendText('[The player dismissed the card.]');}
 function manualActivity(q?:Quest,photoFirst=false){if(busyRef.current)return;memoryPhoto.current=null;setCameraFirst(photoFirst);setPreview({kind:'activity',activity:{summary:q?'Completed '+q.title:'',category:q?.category??'other',questIds:q?[q.id]:[],questTitles:[],memoryTitle:''}});}
 async function confirm(e:FormEvent){
   e.preventDefault();if(!preview||busyRef.current||!loaded)return;
   if(preview.kind==='quests'&&preview.quests.some(q=>!q.title.trim())){setError('Give every quest a title.');return;}
   if(preview.kind==='activity'&&!preview.activity.summary.trim()){setError('Tell us what happened.');return;}
   busyRef.current=true;setBusy(true);setError('');
   try{
     if(preview.kind==='quests'){
       const result=await api<{state:GameState;added:Quest[]}>('/api/quests/confirm',{player,quests:preview.quests.map(q=>({...q,title:q.title.trim()}))});
       applyState(result.state);setPreview(null);setMessage(result.added.length?'Our adventure is planned! One little quest at a time.':'Those quests are already on your list.');
       session.current?.sendText('[The player confirmed the quests. '+result.added.length+' added.]');
     }else{
       const a=preview.activity;
       const selectedPhoto=memoryPhoto.current??undefined;
       // Titles from the voice tool go to the server, except ones matching a quest the player unticked on the page.
       const unticked=stateRef.current.quests.filter(q=>q.status==='active'&&!a.questIds.includes(q.id)).map(q=>norm(q.title));
       const questTitles=a.questTitles.filter(t=>{const n=norm(t);return n&&!unticked.some(u=>u===n||u.includes(n)||n.includes(u));});
       const result=await api<{state:GameState;reward:Reward|null;duplicate:boolean}>('/api/activities/confirm',{player,summary:a.summary.trim(),category:a.category,questTitles,questIds:a.questIds,memoryTitle:a.memoryTitle.trim()||undefined});
       applyState(result.state);memoryPhoto.current=null;setCameraFirst(false);setPreview(null);noteRoomOffer(result);
       if(result.duplicate){setMessage('That moment is already logged. No extra XP was awarded.');session.current?.sendText('[The activity was already logged. No additional reward.]');}
       else if(result.reward)playReward(result.reward,selectedPhoto);
     }
     void refreshConfig();
   }catch(e){setError(errText(e));}finally{busyRef.current=false;setBusy(false);}
 }
 function playReward(r:Reward,photo?:string){setReward(r);setCelebrating(r.xp>0);setFx({key:Date.now(),xp:r.xp,level:r.levelUp?r.levelAfter:null});if(r.memory){setToast({key:Date.now(),memoryId:r.memory.id,xp:r.xp});setFreshMemory(r.memory.id);void makeSouvenir(r.memory.id,photo);}setMessage(r.levelUp?'We levelled up! Look at our little world growing.':r.memory?'A new memory for our shelf!':'Another little adventure complete.');session.current?.sendText('[The player confirmed. Reward: '+r.xp+' XP, level '+r.levelAfter+(r.memory?', new memory '+JSON.stringify(r.memory.title):'')+'.]');void tomorrow();}
 async function tomorrow(){const n=++suggestionSeq.current;setSuggestion(null);setSuggesting(true);try{const s=await api<Suggestion>('/api/suggestion'+query);if(n===suggestionSeq.current)setSuggestion(s);}catch(e){if(n===suggestionSeq.current)setError(errText(e));}finally{if(n===suggestionSeq.current)setSuggesting(false);}}
 async function makeSouvenir(id:string,photo?:string){const w=worldSeq.current;try{const r=await api<{memory:Memory}>('/api/memories/'+encodeURIComponent(id)+'/souvenir',{player,photo});const made=r.memory?.souvenir;if(w!==worldSeq.current||!made?.imageUrl)return;const cur=stateRef.current;applyState({...cur,memories:cur.memories.map(m=>m.id===id?{...m,souvenir:made}:m)});}catch{/* the emoji souvenir stays */}}
 async function reset(){if(busyRef.current)return;setMenuOpen(false);setConfirmReset(false);stopVoice();busyRef.current=true;setBusy(true);setError('');try{worldSeq.current++;memoryPhoto.current=null;setCameraFirst(false);applyState(await api<GameState>('/api/reset'+query+'&seed=demo',{}));setNewFurniture([]);setReward(null);setFx(null);setToast(null);setOpenMemory(null);setFreshMemory(null);setBrokenArt({});setCelebrating(false);setPreview(null);setSuggestion(null);suggestionSeq.current++;setSuggesting(false);setMessage('A fresh little adventure awaits.');await refreshConfig();}catch(e){setError(errText(e));}finally{busyRef.current=false;setBusy(false);}}
 function patchQuest(i:number,patch:Partial<DraftQuest>){setPreview(p=>p?.kind==='quests'?{...p,quests:p.quests.map((q,j)=>j===i?{...q,...patch}:q)}:p);}
 function patchActivity(patch:Partial<Activity>){setPreview(p=>p?.kind==='activity'?{...p,activity:{...p.activity,...patch}}:p);}
 const handsFree=useHandsFree(startVoice,running,loaded&&!!voiceConfig,setError);
 const shownLine=useTypewriter(message);
 const [chatMin,setChatMin]=useState(false);
 useEffect(()=>{const f=()=>setChatMin(true);window.addEventListener('daylings-walk',f);return()=>window.removeEventListener('daylings-walk',f);},[]);
 useEffect(()=>{setChatMin(false);},[message,voiceState]);
 const shownXp=useTickUp(sprite.xp,sprite.level);
 const xpFill=Math.min(1,shownXp/Math.max(1,sprite.xpToNext));
 const shelf=memories.slice(-SHELF_SLOTS.length);
 const memoryIndex=openMemory?memories.findIndex(m=>m.id===openMemory):-1;
 const memoryCard=memoryIndex>=0?memories[memoryIndex]:null;
 const pipAt=spotPosition(sprite.spot);
 const toastMemory=toast?memories.find(m=>m.id===toast.memoryId)??null:null;
 const stateLabel=celebrating?'celebrating':voiceState==='connecting'?'waking up':voiceState==='speaking'?'speaking':voiceState==='listening'?(muted?'mic muted':'listening'):'';
 const art=(m:Memory,big=false)=>m.souvenir.imageUrl&&!brokenArt[m.id]
   ?<img key={m.souvenir.imageUrl} className="souvenir-img" src={m.souvenir.imageUrl} alt="" draggable={false} onError={()=>setBrokenArt(b=>({...b,[m.id]:true}))}/>
   :<span className={big?'souvenir-emoji big':'souvenir-emoji'} aria-hidden="true">{m.souvenir.emoji}</span>;
 return <div className="game">
  {shelfZoom&&<div className="shelf-bar"><span>Pick a trophy to open its memory</span><button type="button" className="btn small" onClick={()=>setShelfZoom(false)}>Back to room</button></div>}
  <div className={'stage'+(shelfZoom?' shelf-zoom':'')}><RoomStage player={player} state={state} onState={s=>{applyState(s);void refreshConfig();}} mood={mood} audioLevel={modelLevel}><PublicPlaceTravel avatarUrl={state.profile?.avatarUrl} mood={mood} audioLevel={modelLevel}>
   <RoomPreview mood={mood} spot={sprite.spot} audioLevel={modelLevel} growth={{level:sprite.level,theme:state.profile?.homeTheme?.key,attributes:state.stats?.attributes,memoryCount:memories.length}}/>
   <HomeHotspots disabled={!loaded||busy||!!preview} onFocus={()=>setSprintOpen('focus')} onJournal={()=>setSheetTab('journal')} onReflect={()=>setSprintOpen('velocity')} onMail={()=>setDeskOpen(true)} onCamera={()=>manualActivity(undefined,true)}/>
   {shelf.map((m,i)=><button key={m.id} className={'souvenir'+(m.id===freshMemory?' drop':'')} style={{left:SHELF_SLOTS[i]/7.2+'%'}} aria-label={'Memory: '+m.title} title={m.title} onClick={()=>setOpenMemory(m.id)}>{art(m)}</button>)}
   {(suggesting||suggestion)&&<div className="thought" role="status" style={{left:(pipAt[0]+48)/7.2+'%',top:(pipAt[1]-34)/4.4+'%'}}>
     {suggesting?<p className="thought-dots">…</p>:<><p><b>Tomorrow:</b> {suggestion?.suggestion}</p>{suggestion?.reason&&<small>{suggestion.reason}</small>}</>}
     <button className="thought-close" aria-label="Dismiss thought" onClick={()=>{suggestionSeq.current++;setSuggesting(false);setSuggestion(null);}}><Pixel d={CROSS} size={12}/></button>
   </div>}
   <RoomPortals state={state}/>
  </PublicPlaceTravel></RoomStage>{fx&&fx.xp>0&&<RewardChest key={fx.key} xp={fx.xp} stamp={fx.key}/>}</div>

  <WorldSync world={state.world} profile={state.profile}/>
  <div className="hud hud-tl panel">
   <button className="level-badge" aria-label={'Level '+sprite.level+'. Open character sheet'} aria-haspopup="dialog" disabled={!loaded} onClick={()=>setSheetTab('character')}><small>LV</small><b>{sprite.level}</b></button>
   <div className="xp">
    <div className="xp-name">{state.profile?.name||sprite.name}</div>
    <div className="xp-bar" role="progressbar" aria-label="Level XP" aria-valuenow={sprite.xp} aria-valuemax={sprite.xpToNext} aria-valuemin={0}><span style={{transform:'scaleX('+xpFill+')'}}/></div>
    <div className="xp-num">{shownXp}/{sprite.xpToNext} XP</div>
   </div>
   {fx&&fx.xp>0&&<div key={fx.key} className="xp-gain" role="status">+{fx.xp} XP</div>}
   <WorldClock/>
   {loaded&&state.sprint&&<button className="sprint-chip" onClick={()=>setSprintOpen('plan')} aria-label="Open weekly adventure">Adventure {state.sprint.completedPoints}/{state.sprint.committedPoints??state.sprint.scopePoints} EP</button>}
  </div>

  <div className="hud hud-tr">
   <section className="panel tracker" aria-label="Quests">
    <button className="tracker-head" aria-expanded={trackerOpen} onClick={()=>setTrackerOpen(o=>!o)}><span>Quests</span><span>{completed}/{displayQuests.length} {trackerOpen?'−':'+'}</span></button>
    {trackerOpen&&<>{displayQuests.length?<ul className="tracker-list">{displayQuests.map(q=><li key={q.id} className={q.status==='done'?'done':''}>
      <button className="tick" disabled={q.status==='done'||busy||!loaded} aria-label={q.status==='done'?'Completed '+q.title:'Log completion: '+q.title} onClick={()=>manualActivity(q)}>{q.status==='done'&&<Pixel d={TICK} size={12}/>}</button>
      <span className="q-title" title={q.title+' · '+q.category+' · '+duration(q.minutes)+' · '+q.priority}>{q.title}</span>
      {q.status==='done'?<span className="stamp">DONE</span>:<span className="q-xp">+{q.rewardXp}</span>}</li>)}</ul>
      :<p className="tracker-empty">No quests yet. Tell {sprite.name} your plans.</p>}
     <button className="tracker-plan" disabled={!loaded} onClick={()=>setBoardOpen(true)}>Open quest board</button>
     <button className="tracker-plan" disabled={!loaded||!voiceConfig} onClick={()=>running?session.current?.sendText('Help me plan today.'):startVoice()}>Plan with {sprite.name}</button></>}
   </section>
  </div>

  <div className="hud hud-top">
   {error&&!preview&&<div className="panel hud-error" role="alert"><span>{error}</span><button className="btn small" onClick={()=>{setError('');if(!loaded)void load();}}>{loaded?'Dismiss':'Retry'}</button></div>}
   {toastMemory&&toast&&<button key={toast.key} className="panel unlock" onClick={()=>{setOpenMemory(toastMemory.id);setToast(null);}}><span className="unlock-art">{art(toastMemory,true)}</span><span className="unlock-text"><small>Collectible unlocked</small><b>{toastMemory.title}</b><i>+{toast.xp} XP</i></span></button>}
   <AchievementToast state={state} onOpen={()=>setSheetTab('achievements')}/>
   {newFurniture.length>0&&<button className="panel lw-furniture-alert" disabled={busy||!!preview} onClick={()=>{setNewFurniture([]);setDecorOpen(true);}}><span aria-hidden="true">✦</span><span><b>New furniture unlocked!</b><small>{newFurniture.join(", ")} · Decorate →</small></span></button>}
  </div>
  {fx?.level&&<div key={fx.key} className="level-banner" role="status"><span>LEVEL {fx.level}</span></div>}

  <div className="hud hud-bottom" hidden={chatMin}>
   <div className={'panel dialogue'+(chatMin?' min':'')} onClick={()=>setChatMin(false)} title={chatMin?'Show what '+sprite.name+' said':undefined}>
    <button className="lw-chat-toggle" type="button" aria-label={chatMin?"Expand dialogue":"Minimise dialogue"} onClick={e=>{e.stopPropagation();setChatMin(v=>!v);}}>{chatMin?"＋":"−"}</button>
    <div className="portrait"><AvatarPortrait><Portrait/></AvatarPortrait></div>
    <div className="dialogue-body">
     <div className="nameplate">{state.profile?.name||sprite.name}{stateLabel&&<span> · {stateLabel}</span>}</div>
     {running&&userText&&<div className="you-line">You: {userText}</div>}
     <div className="line"><p aria-hidden="true">{shownLine}{shownLine.length<message.length&&<span className="caret"/>}</p></div>
     <p className="sr-only" aria-live="polite">{message}</p>
     {running&&<form className="typed-row" onSubmit={sendTyped}><input className="field" aria-label={'Type to '+sprite.name} placeholder="Or type instead…" value={typed} onChange={e=>setTyped(e.target.value)} disabled={!connected}/><button className="btn small" disabled={!connected||!typed.trim()}>Send</button></form>}
    </div>
   </div>
  </div>

  <nav className="dock" aria-label="Game controls">
   <button className="dock-btn" aria-expanded={boardOpen} disabled={!loaded} onClick={()=>setBoardOpen(true)}><Pixel d={LIST} size={24}/><span>Quests</span></button>
   <button className="dock-btn" disabled={!loaded} aria-haspopup="dialog" onClick={()=>setSheetTab('character')}><Pixel d={PERSON} size={24}/><span>Stats</span></button>
   <button className="dock-btn" disabled={!memories.length} onClick={openShelf}><Pixel d={GEM} size={24}/><span>Shelf</span></button>
   {running&&<button className="dock-btn mini" disabled={!connected} aria-pressed={muted} onClick={()=>{session.current?.setMuted(!muted);setMuted(!muted);}}><span>{muted?'Unmute':'Mute'}</span></button>}
   <div className="talk-stack">
    {chatMin&&<button type="button" className="talk-peek" aria-label={"Show what "+sprite.name+" said"} title="Expand dialogue" onClick={()=>setChatMin(false)}><AvatarPortrait><Portrait/></AvatarPortrait></button>}
   {!running?<button className="talk" disabled={!loaded||!voiceConfig} onClick={startVoice}><Pixel d={MIC} size={34}/><span>Talk</span><HandsFreeEar control={handsFree}/></button>
   :<div className={'talk live '+voiceState} role="status"><span>{voiceState==='connecting'?'Waking…':voiceState==='speaking'?'Speaking':muted?'Muted':'Listening'}</span><span className="meter"><span style={{transform:'scaleX('+Math.min(1,(voiceState==='speaking'?modelLevel:muted?0:micLevel)*3.5)+')'}}/></span></div>}
   </div>
   {running&&<button className="dock-btn mini danger" onClick={stopVoice}><span>End</span></button>}
   <button className="dock-btn" disabled={!loaded||busy} onClick={()=>manualActivity()}><Pixel d={PLUS} size={24}/><span>Log</span></button>
   <div className="menu-wrap">
    <button className="dock-btn" aria-label="Menu" aria-expanded={menuOpen} onClick={()=>{setMenuOpen(o=>!o);setConfirmReset(false);}}><Pixel d={GEAR} size={24}/><span>Menu</span></button>
    {menuOpen&&<div className="panel menu">
     {!confirmReset?<>
      <button className="menu-item" disabled={!loaded||busy} onClick={()=>{setMenuOpen(false);manualActivity();}}>Log a moment</button>
      <button className="menu-item" disabled={!loaded||busy} onClick={()=>{setMenuOpen(false);manualActivity(undefined,true);}}>Camera check-in</button>
      <button className="menu-item" disabled={!loaded} onClick={()=>{setMenuOpen(false);setSheetTab('character');}}>Character</button>
      <button className="menu-item" disabled={!loaded||busy||!state.profile?.onboarded} onClick={()=>{setMenuOpen(false);setAvatarRedrawOpen(true);}}>Redraw character with Gemini</button>
      <button className="menu-item" disabled={!loaded} onClick={()=>{setMenuOpen(false);setNewFurniture([]);setDecorOpen(true);}}>Decorate home{newFurniture.length>0?" ✦":""}</button>
      <button className="menu-item" disabled={!loaded||busy} onClick={()=>{setMenuOpen(false);setBuddyOpen(true);}}>Buddy List</button>
      <button className="menu-item" disabled={!loaded} onClick={()=>{setMenuOpen(false);setSprintOpen('plan');}}>Weekly Adventure</button>
      <button className="menu-item" disabled={!loaded} onClick={()=>{setMenuOpen(false);setDeskOpen(true);}}>Mailbox and calendar</button>
      <GoogleMenuItem/>
      <HandsFreeMenuItem control={handsFree}/>
      <a className="menu-item" href="/daylings/assets.html" target="_blank" rel="noopener noreferrer" style={{display:"block",textDecoration:"none"}}>Assets ↗</a>
      <button className="menu-item" disabled={!loaded||busy} onClick={()=>setConfirmReset(true)}>Reset demo</button>
      <NewPlayerMenuItem disabled={busy}/>
     </>:<>
      <p className="menu-ask">Reset the room, quests and memories?</p>
      <button className="menu-item danger" disabled={busy} onClick={()=>void reset()}>Yes, reset</button>
      <button className="menu-item" onClick={()=>setConfirmReset(false)}>Keep playing</button>
     </>}
    </div>}
   </div>
  </nav>

  {boardOpen&&<QuestBoard player={player} state={state} onState={s=>{applyState(s);void refreshConfig();}} onFinished={(r:{state:GameState;reward:Reward|null;duplicate:boolean})=>{applyState(r.state);setBoardOpen(false);noteRoomOffer(r);if(r.reward)playReward(r.reward);void refreshConfig();}} onClose={()=>setBoardOpen(false)}/>}

  {deskOpen&&<Workspace player={player} onClose={()=>setDeskOpen(false)} onError={setError} onReview={qs=>{setDeskOpen(false);setPreview({kind:'quests',quests:qs.map(q=>({title:q.title,category:category(q.category),effort:q.effort,minutes:q.minutes,priority:q.priority}))});}}/>}
  {sprintOpen&&<SprintPlanner player={player} state={state} initialTab={sprintOpen} onState={s=>{applyState(s);void refreshConfig();}} onClose={()=>setSprintOpen(false)} onOpenQuests={()=>{setSprintOpen(false);setBoardOpen(true);}} onPlan={()=>{setSprintOpen(false);if(running)session.current?.sendText('Help me plan my week.');else startVoice();}}/>}
  {sheetTab&&<CharacterSheet state={state} initialTab={sheetTab} onClose={()=>setSheetTab(null)}/>}
  {buddyOpen&&<BuddyList key={player} player={player} level={sprite.level} onClose={()=>setBuddyOpen(false)}/>}
  <HomeSync state={state}/>{decorOpen&&<FurniturePanel player={player} onState={s=>applyState(s as GameState)} onClose={()=>setDecorOpen(false)}/>}

  {memoryCard&&<div className="overlay" onClick={()=>setOpenMemory(null)}><section className="panel memory-card" role="dialog" aria-modal="true" aria-labelledby="memory-heading" onClick={e=>e.stopPropagation()}>
   <button className="icon-btn close" autoFocus aria-label="Close" onClick={()=>setOpenMemory(null)}><Pixel d={CROSS}/></button>
   <div className="memory-art">{art(memoryCard,true)}</div>
   <h2 id="memory-heading">{memoryCard.title}</h2>
   {memoryCard.note&&<p>{memoryCard.note}</p>}
   <small>{memoryCard.date} · {memoryCard.souvenir.label}</small>
   {memories.length>1&&<div className="pager"><button className="btn small" disabled={memoryIndex<=0} onClick={()=>setOpenMemory(memories[memoryIndex-1].id)}>Older</button><span>{memoryIndex+1}/{memories.length}</span><button className="btn small" disabled={memoryIndex>=memories.length-1} onClick={()=>setOpenMemory(memories[memoryIndex+1].id)}>Newer</button></div>}
  </section></div>}

  {preview&&<div className="overlay" onClick={cancel}><section className={'sheet '+(preview.kind==='quests'?'scroll':'journal')} role="dialog" aria-modal="true" aria-labelledby="sheet-heading" onClick={e=>e.stopPropagation()}>
   <button className="icon-btn close" disabled={busy} onClick={cancel} aria-label="Close"><Pixel d={CROSS}/></button>
   <h2 id="sheet-heading">{preview.kind==='quests'?'Quest scroll':'Journal page'}</h2>
   <p className="sheet-intro">{preview.kind==='quests'?'Change anything you like, then accept.':'Tick what you finished. Name the memory to keep a souvenir.'}</p>
   {error&&<div className="inline-error" role="alert">{error}</div>}
   <form onSubmit={confirm}>{preview.kind==='quests'?<div className="sheet-body">{preview.quests.map((q,i)=><div key={i} className="proposal-edit"><label className="wide">Quest<input className="field" required maxLength={80} autoFocus={i===0} value={q.title} disabled={busy} onChange={e=>patchQuest(i,{title:e.target.value})}/></label><label>Category<select className="field" value={q.category} disabled={busy} onChange={e=>patchQuest(i,{category:category(e.target.value)})}>{categories.map(c=><option key={c}>{c}</option>)}</select></label><label>Effort (EP)<select className="field" value={q.effort} disabled={busy} onChange={e=>patchQuest(i,{effort:Number(e.target.value)})}>{efforts.map(n=><option key={n}>{n}</option>)}</select></label><label>Minutes<input className="field" required type="number" min={5} max={600} value={q.minutes} disabled={busy} onChange={e=>patchQuest(i,{minutes:Number(e.target.value)})}/></label><label>Priority<select className="field" value={q.priority} disabled={busy} onChange={e=>patchQuest(i,{priority:e.target.value as Priority})}><option>high</option><option>medium</option><option>low</option></select></label></div>)}</div>
   :<div className="sheet-body journal-fields">
    <PhotoPicker first={cameraFirst} disabled={busy} player={player} onChange={p=>{memoryPhoto.current=p;}} onDraft={d=>patchActivity({summary:preview.activity.summary.trim()?preview.activity.summary:d.summary,category:category(d.category),memoryTitle:preview.activity.memoryTitle.trim()?preview.activity.memoryTitle:d.memoryTitle,questIds:[...new Set([...preview.activity.questIds,...d.candidateQuestIds])]})}/>
    <label htmlFor="activity">What happened?</label><textarea id="activity" className="field" required maxLength={300} rows={3} autoFocus={!cameraFirst} disabled={busy} value={preview.activity.summary} onChange={e=>patchActivity({summary:e.target.value})}/>
    <label htmlFor="category">Category</label><select id="category" className="field" value={preview.activity.category} disabled={busy} onChange={e=>patchActivity({category:category(e.target.value)})}>{categories.map(c=><option key={c}>{c}</option>)}</select>
    {quests.some(q=>q.status==='active')&&<span className="label">Quests finished</span>}
    {quests.filter(q=>q.status==='active').map(q=><label key={q.id} className="quest-match"><input type="checkbox" disabled={busy} checked={preview.activity.questIds.includes(q.id)} onChange={e=>patchActivity({questIds:e.target.checked?[...preview.activity.questIds,q.id]:preview.activity.questIds.filter(id=>id!==q.id)})}/>{q.title}</label>)}
    <label htmlFor="memory-title">Memory title (optional)</label><input id="memory-title" className="field" maxLength={60} value={preview.activity.memoryTitle} disabled={busy} onChange={e=>patchActivity({memoryTitle:e.target.value})} placeholder="Ramen night"/>

   </div>}
   <div className="sheet-actions"><button type="button" className="btn" disabled={busy} onClick={cancel}>Not now</button><button className="btn primary" disabled={busy||!loaded} type="submit">{busy?'Saving…':preview.kind==='quests'?'Accept quests':'Keep this memory'}</button></div></form>
  </section></div>}

  {loaded&&state.profile?.onboarded&&avatarRedrawOpen&&<Onboarding player={player} redrawState={state} onDone={(next:GameState)=>{applyState(next);setAvatarRedrawOpen(false);void refreshConfig();}}/>}
  {loaded&&!state.profile?.onboarded&&<Onboarding player={player} onDone={(next:GameState)=>{applyState(next);setMessage('Welcome home'+(next.profile?.name?', '+next.profile.name:'')+'! What adventure shall we go on today?');void refreshConfig();}}/>}
 </div>;
}
