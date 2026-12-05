import { useEffect, useRef, useState, type FormEvent, type ReactNode } from 'react';
import RoomPreview, { type SpriteMood } from './RoomPreview';
import { compressPhoto } from './photo';

type Category = 'study'|'work'|'fitness'|'social'|'food'|'rest'|'chores'|'creative'|'other';
type Priority = 'high'|'medium'|'low';
type DraftQuest = { title:string; category:Category; effort:number; minutes:number; priority:Priority };
type Quest = DraftQuest & { id:string; status:'active'|'done'; day:string; rewardXp:number };
type Memory = { id:string; title:string; category:Category; note:string; date:string; questIds:string[]; souvenir:{kind:string;emoji:string;label:string;imageUrl?:string} };
type TimelineEntry = {at:string;kind:'plan'|'activity';text:string;xp?:number};
type GameState = {playerId:string;sprite:{name:string;level:number;xp:number;xpToNext:number;mood:string;spot:string};quests:Quest[];memories:Memory[];timeline?:TimelineEntry[]};
type Activity = {summary:string;category:Category;questIds:string[];memoryTitle:string;photo?:string};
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
type IconName = 'room' | 'quest' | 'memory' | 'mic' | 'spark' | 'plus' | 'check' | 'arrow' | 'close' | 'leaf' | 'clock' | 'moon';
function Icon({name,size=20}:{name:IconName;size?:number}) {
  const paths: Record<IconName, ReactNode> = {
    room:<><path d="m3 11 9-8 9 8v9H3z"/><path d="M9 20v-7h6v7"/></>,
    quest:<><rect x="5" y="4" width="14" height="17" rx="2"/><path d="M9 4V2h6v2M9 10h6M9 15h6"/></>,
    memory:<><rect x="3" y="4" width="18" height="16" rx="2"/><path d="m4 17 5-5 4 4 3-3 5 5"/><circle cx="15" cy="9" r="1.5"/></>,
    mic:<><rect x="9" y="3" width="6" height="12" rx="3"/><path d="M5 11v1a7 7 0 0 0 14 0v-1M12 19v3M9 22h6"/></>,
    spark:<><path d="m12 2 2.5 7.5L22 12l-7.5 2.5L12 22l-2.5-7.5L2 12l7.5-2.5z"/></>,
    plus:<path d="M12 5v14M5 12h14"/>,
    check:<path d="m5 12 4 4L19 6"/>,
    arrow:<path d="M5 12h14m-6-6 6 6-6 6"/>,
    close:<path d="m6 6 12 12M18 6 6 18"/>,
    leaf:<><path d="M4 19C2 7 11 3 21 3c0 12-5 19-17 16z"/><path d="M4 19 15 9"/></>,
    clock:<><circle cx="12" cy="12" r="9"/><path d="M12 7v5l4 2"/></>,
    moon:<path d="M20 15A9 9 0 0 1 9 4a9 9 0 1 0 11 11z"/>,
  };
  return <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{paths[name]}</svg>;
}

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
 const [active,setActive]=useState<'room'|'quests'|'memories'>('room');
 const [photoBusy,setPhotoBusy]=useState(false);
 const photoSeq=useRef(0);
 const [memoryJobs,setMemoryJobs]=useState<Record<string,'drawing'|'failed'>>({});
 const memoryJobsRef=useRef(new Set<string>());
 const generationEpoch=useRef(0);
 const [memorySearch,setMemorySearch]=useState('');
 const [selectedMemory,setSelectedMemory]=useState<string|null>(null);
 const detailMemory=state.memories.find(m=>m.id===selectedMemory);
 const [focus,setFocus]=useState<{questId:string;started:number;end:number}|null>(null);
 const [focusClock,setFocusClock]=useState(Date.now());
 const [focusMinutes,setFocusMinutes]=useState(25);
 const [focusSelection,setFocusSelection]=useState('');
 const focusQuest=state.quests.find(q=>q.id===focus?.questId);
 const focusRemaining=focus?Math.max(0,Math.ceil((focus.end-focusClock)/1000)):0;
 const focusDone=!!focus&&focusRemaining===0;
 useEffect(()=>{if(!focus)return;const t=window.setInterval(()=>setFocusClock(Date.now()),1000);return()=>window.clearInterval(t);},[focus]);
 const filteredMemories=state.memories.filter(m=>(m.title+' '+m.note+' '+m.category).toLowerCase().includes(memorySearch.trim().toLowerCase()));
 const categoryStats=categories.map(c=>({category:c,quests:state.quests.filter(q=>q.category===c&&q.status==='done').length,memories:state.memories.filter(m=>m.category===c).length})).filter(c=>c.quests+c.memories>0);
 const history=[...(state.timeline??[])].reverse();
 const connected=voiceState==='listening'||voiceState==='speaking';
 const running=connected||voiceState==='connecting';
 const {sprite,quests,memories}=state;
 const today=new Date(Date.now()+8*3600000).toISOString().slice(0,10);
 const daily=quests.filter(q=>q.day===today||q.status==='active');
 const displayQuests=daily;
 const completed=displayQuests.filter(q=>q.status==='done').length;
 const points=displayQuests.reduce((s,q)=>s+q.effort,0),earned=displayQuests.filter(q=>q.status==='done').reduce((s,q)=>s+q.effort,0),minutes=displayQuests.reduce((s,q)=>s+q.minutes,0);
 const mood:SpriteMood=celebrating?'celebrating':voiceState==='speaking'?'talking':voiceState==='listening'?'listening':'idle';
 const date=new Intl.DateTimeFormat('en',{weekday:'long',month:'long',day:'numeric',timeZone:'Asia/Singapore'}).format(new Date());
 function applyState(next:GameState){stateRef.current=next;setState(next);}
 async function refreshConfig(){try{const cfg=await api<VoiceConfig>('/api/live-config'+query);setVoiceConfig(cfg);}catch(e){setError(errText(e));}}
 async function load(){setError('');try{const next=await api<GameState>('/api/state'+query);applyState(next);setLoaded(true);await refreshConfig();}catch(e){setError(errText(e));}}
 useEffect(()=>{let alive=true;const path='/voice/live-client.js';import(/* @vite-ignore */ path).then(m=>{if(alive){ctor.current=m.LiveSession;void load();}}).catch(e=>{if(alive)setError('Voice module could not load: '+errText(e));});return()=>{alive=false;session.current?.stop();session.current=null;};},[]);
 useEffect(()=>{if(!celebrating)return;const t=setTimeout(()=>setCelebrating(false),2500);return()=>clearTimeout(t);},[celebrating,reward]);
 function clearPhoto(){photoSeq.current++;setPhotoBusy(false);}
 async function choosePhoto(file?:File){
   if(!file)return;const n=++photoSeq.current;setPhotoBusy(true);setError('');
   try{const photo=await compressPhoto(file);if(n===photoSeq.current)patchActivity({photo});}
   catch(e){if(n===photoSeq.current)setError(errText(e));}
   finally{if(n===photoSeq.current)setPhotoBusy(false);}
 }
 async function generateSouvenir(memory:Memory,photo?:string){
   if(memoryJobsRef.current.has(memory.id))return;
   const epoch=generationEpoch.current;
   memoryJobsRef.current.add(memory.id);
   setMemoryJobs(p=>({...p,[memory.id]:'drawing'}));
   try{
     const result=await api<{state:GameState;memory:Memory}>('/api/memories/'+encodeURIComponent(memory.id)+'/souvenir',{player,...(photo?{photo}:{})});
     if(epoch!==generationEpoch.current)return;
     const current=stateRef.current;
     applyState({...current,memories:current.memories.map(m=>m.id===memory.id?result.memory:m)});
     setMemoryJobs(p=>{const next={...p};delete next[memory.id];return next;});
   }catch(e){if(epoch===generationEpoch.current)setMemoryJobs(p=>({...p,[memory.id]:'failed'}));}
   finally{if(epoch===generationEpoch.current)memoryJobsRef.current.delete(memory.id);}
 }
 function finishFocus(){
   if(!focus)return;
   const q=stateRef.current.quests.find(q=>q.id===focus.questId);
   const spent=Math.max(1,Math.round((Math.min(Date.now(),focus.end)-focus.started)/60000));
   setFocus(null);
   clearPhoto();
   setPreview({kind:'activity',activity:{summary:'Focused for '+spent+' minutes'+(q?' on '+q.title:''),category:q?.category??'study',questIds:[],memoryTitle:''}});
 }
 function go(section:'room'|'quests'|'memories'){setActive(section);document.getElementById(section)?.scrollIntoView({behavior:'smooth',block:'start'});}
 function stopVoice(){const s=session.current;session.current=null;s?.stop();setVoiceState('closed');setMuted(false);setModelLevel(0);setMicLevel(0);void refreshConfig();}
 function startVoice(){
   if(!ctor.current||!voiceConfig||!loaded){setError('Still connecting to your world. Try again shortly.');return;}
   session.current?.stop();
   setError('');setVoiceState('connecting');setMuted(false);setMessage('Opening our little conversation…');setUserText('');
   let s:VoiceSession;
   try{s=new ctor.current({...voiceConfig,onToolCall:async(name,args)=>{
      if(session.current!==s)return {status:'dismissed',note:'Session closed.'};
      if(busyRef.current)return {status:'busy',note:'Player is confirming a card.'};
      if(name==='propose_quests'&&Array.isArray(args.quests)){
        const draft=args.quests.map(asQuest).filter(q=>q.title.trim()).slice(0,8);
        if(!draft.length)return {status:'error',note:'No valid quests'};
        clearPhoto();setPreview({kind:'quests',quests:draft});
      }else if(name==='log_activity'){
        const titles=Array.isArray(args.completed_quest_titles)?args.completed_quest_titles.map(String).map(norm).filter(Boolean):[];
        const matches=stateRef.current.quests.filter(q=>q.status==='active'&&titles.some(t=>t===norm(q.title)||norm(q.title).includes(t)||t.includes(norm(q.title)))).map(q=>q.id);
        clearPhoto();setPreview({kind:'activity',activity:{summary:String(args.summary??'').slice(0,300),category:category(args.category),questIds:matches,memoryTitle:String(args.memory_title??'').slice(0,60)}});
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
 function cancel(){if(busyRef.current)return;clearPhoto();setPreview(null);session.current?.sendText('[The player dismissed the card.]');}
 function manualActivity(q?:Quest){clearPhoto();setPreview({kind:'activity',activity:{summary:q?'Completed '+q.title:'',category:q?.category??'other',questIds:q?[q.id]:[],memoryTitle:''}});}
 async function confirm(e:FormEvent){
   e.preventDefault();if(!preview||busyRef.current||!loaded||photoBusy)return;
   if(preview.kind==='quests'&&preview.quests.some(q=>!q.title.trim())){setError('Give every quest a title.');return;}
   if(preview.kind==='activity'&&!preview.activity.summary.trim()){setError('Tell us what happened.');return;}
   if(preview.kind==='activity'&&preview.activity.photo&&!preview.activity.memoryTitle.trim()){setError('Give your photo memory a title.');return;}
   busyRef.current=true;setBusy(true);setError('');
   try{
     if(preview.kind==='quests'){
       const result=await api<{state:GameState;added:Quest[]}>('/api/quests/confirm',{player,quests:preview.quests.map(q=>({...q,title:q.title.trim()}))});
       applyState(result.state);setPreview(null);setMessage(result.added.length?'Our adventure is planned! One little quest at a time.':'Those quests are already on your list.');
       session.current?.sendText('[The player confirmed the quests. '+result.added.length+' added.]');
     }else{
       const a=preview.activity;
       const result=await api<{state:GameState;reward:Reward|null;duplicate:boolean}>('/api/activities/confirm',{player,summary:a.summary.trim(),category:a.category,questTitles:[],questIds:a.questIds,memoryTitle:a.memoryTitle.trim()||undefined});
       applyState(result.state);setPreview(null);
       if(result.duplicate){setMessage('That moment is already logged. No extra XP was awarded.');session.current?.sendText('[The activity was already logged. No additional reward.]');}
       else if(result.reward){const r=result.reward;setReward(r);setCelebrating(r.xp>0);setMessage(r.levelUp?'We levelled up! Look at our little world growing.':r.memory?'A new memory for our shelf!':'Another little adventure complete.');session.current?.sendText('[The player confirmed. Reward: '+r.xp+' XP, level '+r.levelAfter+(r.memory?', new memory '+JSON.stringify(r.memory.title):'')+'.]');if(r.memory)void generateSouvenir(r.memory,a.photo);void tomorrow();}
     }
     void refreshConfig();
   }catch(e){setError(errText(e));}finally{busyRef.current=false;setBusy(false);}
 }
 async function tomorrow(){const n=++suggestionSeq.current;setSuggestion(null);setSuggesting(true);try{const s=await api<Suggestion>('/api/suggestion'+query);if(n===suggestionSeq.current)setSuggestion(s);}catch(e){if(n===suggestionSeq.current)setError(errText(e));}finally{if(n===suggestionSeq.current)setSuggesting(false);}}
 async function reset(seed=false){if(busyRef.current||!window.confirm(seed?'Replace this world with a seeded demo?':'Reset this demo world, quests and memories?'))return;generationEpoch.current++;memoryJobsRef.current.clear();setMemoryJobs({});clearPhoto();setFocus(null);setSelectedMemory(null);stopVoice();busyRef.current=true;setBusy(true);setError('');try{applyState(await api<GameState>('/api/reset'+query+(seed?'&seed=demo':''),{}));setReward(null);setCelebrating(false);setPreview(null);setSuggestion(null);suggestionSeq.current++;setSuggesting(false);setMessage('A fresh little adventure awaits.');await refreshConfig();}catch(e){setError(errText(e));}finally{busyRef.current=false;setBusy(false);}}
 function patchQuest(i:number,patch:Partial<DraftQuest>){setPreview(p=>p?.kind==='quests'?{...p,quests:p.quests.map((q,j)=>j===i?{...q,...patch}:q)}:p);}
 function patchActivity(patch:Partial<Activity>){setPreview(p=>p?.kind==='activity'?{...p,activity:{...p.activity,...patch}}:p);}
 return <div className="app">
 <aside className="sidebar"><button className="brand" onClick={()=>go('room')} aria-label="Daylings home"><span className="brand-icon"><Icon name="leaf" size={25}/></span><span>daylings<span className="brand-period">.</span><small>YOUR LITTLE WORLD</small></span></button>
 <div className="sidebar-content"><p className="nav-label">PLAY & GROW</p><nav aria-label="Main navigation">{([{id:'room',label:'My room',icon:'room'},{id:'quests',label:'Daily quests',icon:'quest'},{id:'memories',label:'Memories',icon:'memory'}] as const).map(n=><button key={n.id} onClick={()=>go(n.id)} className={'nav-item '+(active===n.id?'active':'')} aria-label={n.label}><Icon name={n.icon}/>{n.label}<span className="nav-dot"/></button>)}</nav><div className="side-note"><span className="tiny-spark"><Icon name="spark" size={16}/></span><p>Small days.<br/>Big little adventures.</p><small>Make room for the things that matter.</small></div></div>
 <div className="sidebar-footer"><span className={'preview-dot '+(loaded?'connected':'')}/><div><b>{loaded?'Your world is ready':'Connecting'}</b><small>Gemini 4 Live companion</small></div></div></aside>
 <main className="main-content">
 <header className="topbar"><div><div className="overline"><Icon name="leaf" size={14}/> A NEW LITTLE DAY</div><h1>Good to see you, adventurer.</h1><p>{date} <span className="separator">·</span> Let's grow something good today.</p></div><div className="top-level"><span className="level-icon"><Icon name="spark" size={22}/></span><div><small>YOUR DAYLING</small><strong>Level {sprite.level}</strong></div><span className="level-xp">{sprite.xp}/{sprite.xpToNext} XP</span></div></header>
 {error&&<div className="status-banner" role="alert"><span>{error}</span><button onClick={()=>{setError('');if(!loaded)void load();}}>Dismiss{!loaded?' / retry':''}</button></div>}
 <div className="dashboard-grid"><section id="room" className="room-section"><div className="section-heading"><div><div className="eyebrow">01 / YOUR WORLD</div><h2>Home sweet home.</h2></div><span className="soft-tag"><span className="sun-dot"/> Daytime</span></div>
 <div className="room-card"><div className="room-scene"><RoomPreview mood={mood} memoryCount={memories.length} spot={focus?'desk':sprite.spot} audioLevel={modelLevel} level={sprite.level} souvenirImage={[...memories].reverse().find(m=>m.souvenir.imageUrl)?.souvenir.imageUrl}/><div className="room-label"><span className="room-label-dot"/> {sprite.name}'s room</div><div className="room-level">LV. {sprite.level}</div><div className="room-progress" role="progressbar" aria-label="Level XP" aria-valuenow={sprite.xp} aria-valuemax={sprite.xpToNext} aria-valuemin={0}><span style={{width:Math.min(100,sprite.xp/Math.max(1,sprite.xpToNext)*100)+'%'}}/></div></div>
 <div className="room-dialogue"><div className="avatar"><svg viewBox="0 0 32 32" shapeRendering="crispEdges" aria-hidden="true"><path d="M4 5h6v5h12V5h6v16h-4v6H8v-6H4z" fill="#9a674a"/><path d="M6 7h4v6h12V7h4v13h-4v5H10v-5H6z" fill="#e6a36d"/><path d="M9 19h14v6H9z" fill="#fff0cf"/><path d="M10 14h3v3h-3zm9 0h3v3h-3zM15 20h2v2h-2z" fill="#44382c"/></svg></div><div className="speech"><div className="speech-name">{sprite.name.toUpperCase()} <span>· {celebrating?'Celebrating!':voiceState==='speaking'?'Speaking':voiceState==='listening'?'Listening':'Your little companion'}</span></div><p aria-live="polite">{message}</p></div></div>
 {reward&&<div className="reward-banner" role="status">✦ +{reward.xp} XP {reward.levelUp?' · Level '+reward.levelAfter+' unlocked!':''}{reward.memory?' · '+reward.memory.title:''}</div>}
 <div className="room-actions">{!running?<button className="primary-button" disabled={!loaded||!voiceConfig} onClick={startVoice}><Icon name="mic" size={19}/> Talk to {sprite.name}</button>:<button className="primary-button" onClick={stopVoice}><Icon name="close" size={19}/> End conversation</button>}<button className="secondary-button" disabled={!loaded||busy} onClick={()=>manualActivity()}><Icon name="plus" size={19}/> Log a moment</button></div>
 {running&&<div className="voice-panel"><div className={'voice-status '+voiceState}><span className="voice-orb"/>{voiceState==='connecting'?'Connecting to Gemini Live…':voiceState==='speaking'?sprite.name+' is speaking':muted?'Microphone muted':'Listening to you'}<div className="voice-meter"><span style={{width:Math.min(100,(voiceState==='speaking'?modelLevel:micLevel)*350)+'%'}}/></div></div><div className="voice-controls"><button className="secondary-button small" disabled={!connected} onClick={()=>{session.current?.setMuted(!muted);setMuted(!muted);}}>{muted?'Unmute mic':'Mute mic'}</button><button className="secondary-button small stop" onClick={stopVoice}>Stop</button></div><form className="typed-row" onSubmit={sendTyped}><input className="typed-input" aria-label="Type to your Dayling" placeholder="Or type a little message…" value={typed} onChange={e=>setTyped(e.target.value)} disabled={!connected}/><button className="secondary-button small" disabled={!connected||!typed.trim()}>Send</button></form>{userText&&<div className="transcript">You: {userText}</div>}</div>}</div>
 <div className="below-room"><span><Icon name="spark" size={16}/> Your real life is the adventure.</span><span>Every little thing counts.</span></div></section>
 <section id="quests"><div className="section-heading"><div><div className="eyebrow">02 / TODAY</div><h2>Daily quests.</h2></div><button className="icon-button" disabled={!loaded||!voiceConfig} title="Plan quests" aria-label="Plan quests" onClick={()=>{if(!running)startVoice();else session.current?.sendText('Help me plan my quests for today.');}}><Icon name="plus"/></button></div>
 <div className="quest-card"><div className="quest-progress"><div><span className="eyebrow">YOUR DAILY SPRINT</span><strong>{completed}<span>/{displayQuests.length}</span></strong><small>quests completed</small></div><span className="progress-medal"><Icon name="leaf" size={29}/></span></div><div className="bar-track"><span style={{width:displayQuests.length?completed/displayQuests.length*100+'%':'0%'}}/></div><div className="sprint-meta"><span>{earned}/{points} story points</span><span><Icon name="clock" size={13}/> {duration(minutes)} estimated</span></div>
 <div className="task-list">{displayQuests.length?displayQuests.map(q=><div className={'task '+(q.status==='done'?'done':'')} key={q.id}><button className="task-check" disabled={q.status==='done'||busy} aria-label={q.status==='done'?'Completed '+q.title:'Log completion: '+q.title} onClick={()=>manualActivity(q)}>{q.status==='done'?<Icon name="check" size={18}/>:<span/>}</button><div className="task-copy"><strong>{q.title}</strong><small><span className={'category-dot '+q.category}/>{q.category} · {duration(q.minutes)} · {q.priority}</small></div><div className="task-points"><b>{q.effort}</b><small>SP</small></div></div>):<p className="empty-quests">No quests yet. Tell {sprite.name} what you're planning today.</p>}</div><button className="text-button" disabled={!loaded||!voiceConfig} onClick={()=>running?session.current?.sendText('Help me plan today.'):startVoice()}><Icon name="spark" size={16}/> Plan with {sprite.name} <Icon name="arrow" size={16}/></button></div>
 <div className="focus-card"><div className="eyebrow">CO-WORK WITH {sprite.name.toUpperCase()}</div>{focus?<><strong className="focus-time">{String(Math.floor(focusRemaining/60)).padStart(2,'0')}:{String(focusRemaining%60).padStart(2,'0')}</strong><p>{focusDone?'Time for a little break.':focusQuest?.title??'Focus session'} · {focusDone?'Session finished':sprite.name+' is working beside you.'}</p><div className="voice-controls"><button className="primary-button" onClick={finishFocus}>Log focus time</button><button className="secondary-button small" onClick={()=>setFocus(null)}>End</button></div></>:<><p>Pick a quest and spend a little focused time together.</p><div className="focus-setup"><select aria-label="Choose focus quest" value={focusSelection||quests.find(q=>q.status==='active')?.id||''} onChange={e=>setFocusSelection(e.target.value)}>{quests.filter(q=>q.status==='active').map(q=><option key={q.id} value={q.id}>{q.title}</option>)}</select><select aria-label="Focus duration" value={focusMinutes} onChange={e=>setFocusMinutes(Number(e.target.value))}><option value={15}>15 min</option><option value={25}>25 min</option><option value={45}>45 min</option></select><button className="secondary-button small" disabled={!quests.some(q=>q.status==='active')} onClick={()=>{const q=quests.find(q=>q.status==='active'&&q.id===focusSelection)||quests.find(q=>q.status==='active');if(q){const now=Date.now();setFocusClock(now);setFocus({questId:q.id,started:now,end:now+focusMinutes*60000});}}}><Icon name="clock" size={15}/> Start focus</button></div></>}</div>
 <div className="tip-card"><div className="tip-icon"><Icon name="moon" size={22}/></div><div><strong>Rest is part of the quest.</strong><p>Your world grows with experiences, not just completed tasks.</p></div></div>
 {(suggesting||suggestion)&&<div className="suggestion-card"><div className="eyebrow">A LITTLE PLAN FOR TOMORROW</div>{suggesting?<p>Thinking about your day…</p>:<><strong>{suggestion?.suggestion}</strong><small>{suggestion?.reason}</small><small>{suggestion?.model?'Suggested by Gemini':'General fallback suggestion'}</small></>}</div>}</section></div>
 <section id="memories" className="memories-section"><div className="section-heading"><div><div className="eyebrow">03 / LITTLE TREASURES</div><h2>Memory shelf.</h2><p>Moments from your world, kept in ours.</p></div><button className="secondary-button small" disabled={!loaded||busy} onClick={()=>manualActivity()}><Icon name="plus" size={16}/> Add memory</button></div>
 {memories.length>0&&<input className="memory-search" aria-label="Search your memories" placeholder="Find a little moment…" value={memorySearch} onChange={e=>setMemorySearch(e.target.value)}/>}
 <div className="memory-grid">{filteredMemories.length?[...filteredMemories].reverse().map(m=><article className="memory-card" key={m.id}><button className="memory-art souvenir-art" aria-label={'Open '+m.title} onClick={()=>setSelectedMemory(m.id)}>{m.souvenir.imageUrl?<img src={m.souvenir.imageUrl} alt="Pixel-art souvenir"/>:m.souvenir.emoji}</button><div className="memory-copy"><h3><button className="memory-title-button" onClick={()=>setSelectedMemory(m.id)}>{m.title}</button></h3><p>{m.note}</p><small>{m.date} · {memoryJobs[m.id]==='drawing'?'Drawing your souvenir…':m.souvenir.label}</small>{memoryJobs[m.id]==='failed'&&<small className="souvenir-error">Image unavailable. Your memory is safe.</small>}{!m.souvenir.imageUrl&&memoryJobs[m.id]!=='drawing'&&<button className="text-button souvenir-retry" disabled={busy} onClick={()=>void generateSouvenir(m)}>{memoryJobs[m.id]==='failed'?'Try again':'Make pixel art'} <Icon name="spark" size={13}/></button>}</div></article>):<div className="memory-empty"><span className="memory-art"><Icon name="memory" size={28}/></span><div><h3>{memories.length?'No matching memories.':'A shelf full of possibilities.'}</h3><p>{memories.length?'Try a different search.':'Log a meal, an adventure or a moment worth remembering.'}</p></div>{!memories.length&&<button className="text-button" disabled={!loaded||busy} onClick={()=>manualActivity()}>Make a memory <Icon name="arrow" size={16}/></button>}</div>}</div>
 </section>
 <section className="memories-section life-journal"><div className="section-heading"><div><div className="eyebrow">04 / THE JOURNEY</div><h2>Your little adventures.</h2><p>Real moments, real progress — a record of how you've spent your days.</p></div></div>
 <div className="journal-columns"><div className="quest-card"><h3>Life in balance</h3><p className="journal-caption">Confirmed quests and saved memories, by category.</p>{categoryStats.length?categoryStats.map(c=><div className="stat-row" key={c.category}><span>{c.category}</span><div className="stat-track"><span style={{width:Math.min(100,(c.quests+c.memories)/Math.max(1,...categoryStats.map(x=>x.quests+x.memories))*100)+'%'}}/></div><small>{c.quests}Q · {c.memories}M</small></div>):<p className="journal-caption">Your story is just beginning.</p>}</div>
 <div className="quest-card"><h3>Recent adventures</h3>{history.length?history.slice(0,10).map((t,i)=><div className="history-row" key={i}><span className="history-dot"><Icon name={t.kind==='plan'?'quest':'spark'} size={14}/></span><div><strong>{t.text}</strong><small>{t.at}</small></div>{typeof t.xp==='number'&&<b>+{t.xp} XP</b>}</div>):<p className="journal-caption">Your confirmed plans and activities appear here.</p>}</div></div></section>
 <footer>Made for little moments. <span className="footer-actions"><button className="reset-button" disabled={!loaded||busy} onClick={()=>void reset(true)}>Seed demo</button><button className="reset-button" disabled={!loaded||busy} onClick={()=>void reset()}>Reset world</button></span><span>DAYLINGS / GEMINI LIVE</span></footer></main>
 {preview&&<div className="modal-backdrop" onClick={cancel}><section className="modal" role="dialog" aria-modal="true" aria-labelledby="modal-heading" onClick={e=>e.stopPropagation()}><button className="icon-button modal-close" disabled={busy} onClick={cancel} aria-label="Close"><Icon name="close"/></button><div className="modal-icon"><Icon name={preview.kind==='quests'?'quest':'memory'} size={29}/></div><div className="eyebrow">YOUR CHOICE · CONFIRM BEFORE SAVING</div><h2 id="modal-heading">{preview.kind==='quests'?'Plan our adventure.':'Keep this moment.'}</h2><p className="modal-intro">{preview.kind==='quests'?'Adjust the quests, effort and estimated time before saving your plan.':'Review your activity. Choose any quests you finished and a memory title if you want a souvenir.'}</p>
 {error&&<div className="inline-error" role="alert">{error}</div>}
 <form onSubmit={confirm}>{preview.kind==='quests'?<div>{preview.quests.map((q,i)=><div key={i} className="proposal-edit"><label className="wide">Quest<input required maxLength={80} value={q.title} disabled={busy} onChange={e=>patchQuest(i,{title:e.target.value})}/></label><label>Category<select value={q.category} disabled={busy} onChange={e=>patchQuest(i,{category:category(e.target.value)})}>{categories.map(c=><option key={c}>{c}</option>)}</select></label><label>Effort<select value={q.effort} disabled={busy} onChange={e=>patchQuest(i,{effort:Number(e.target.value)})}>{efforts.map(n=><option key={n}>{n}</option>)}</select></label><label>Minutes<input required type="number" min={5} max={600} value={q.minutes} disabled={busy} onChange={e=>patchQuest(i,{minutes:Number(e.target.value)})}/></label><label>Priority<select value={q.priority} disabled={busy} onChange={e=>patchQuest(i,{priority:e.target.value as Priority})}><option>high</option><option>medium</option><option>low</option></select></label></div>)}</div>:<>
 <label htmlFor="activity">What happened?</label><textarea id="activity" required maxLength={300} rows={3} disabled={busy} value={preview.activity.summary} onChange={e=>patchActivity({summary:e.target.value})}/><label htmlFor="category">Category</label><select id="category" value={preview.activity.category} disabled={busy} onChange={e=>patchActivity({category:category(e.target.value)})}>{categories.map(c=><option key={c}>{c}</option>)}</select><label>Completed quests</label>{quests.filter(q=>q.status==='active').map(q=><label key={q.id} className="quest-match"><input type="checkbox" disabled={busy} checked={preview.activity.questIds.includes(q.id)} onChange={e=>patchActivity({questIds:e.target.checked?[...preview.activity.questIds,q.id]:preview.activity.questIds.filter(id=>id!==q.id)})}/>{q.title}</label>)}<label htmlFor="memory-title">Memory title (optional)</label><input id="memory-title" maxLength={60} value={preview.activity.memoryTitle} disabled={busy} onChange={e=>patchActivity({memoryTitle:e.target.value})} placeholder="Ramen night"/><div className="photo-box"><label htmlFor="memory-photo">Attach a photo (optional)</label><input id="memory-photo" type="file" accept="image/*" disabled={busy||photoBusy} onChange={e=>{void choosePhoto(e.target.files?.[0]);e.target.value='';}}/>{photoBusy&&<small>Preparing photo…</small>}{preview.activity.photo&&<div className="photo-preview"><img src={preview.activity.photo} alt="Selected memory photo"/><button type="button" className="secondary-button small" disabled={busy} onClick={()=>{clearPhoto();patchActivity({photo:undefined});}}>Remove photo</button></div>}<small>Used to create your personal pixel-art souvenir after you confirm. Add a memory title to save it. Only share photos you have permission to use.</small></div><p className="modal-note">A named memory unlocks a souvenir. Your photo is used for artwork, not proof of completion. Rewards are calculated by the game server.</p></>}
 <div className="confirmation-actions"><button type="button" className="secondary-button" disabled={busy} onClick={cancel}>Cancel</button><button className="primary-button" disabled={busy||!loaded||photoBusy} type="submit">{busy?'Saving…':preview.kind==='quests'?'Confirm quests':'Confirm moment'} <Icon name="check" size={17}/></button></div></form></section></div>}{detailMemory&&!preview&&<div className="modal-backdrop" onClick={()=>setSelectedMemory(null)}><section className="modal memory-detail" role="dialog" aria-modal="true" aria-label="Memory details" onClick={e=>e.stopPropagation()}><button className="icon-button modal-close" onClick={()=>setSelectedMemory(null)} aria-label="Close"><Icon name="close"/></button><div className="eyebrow">YOUR LITTLE TREASURE</div><div className="detail-art">{detailMemory.souvenir.imageUrl?<img src={detailMemory.souvenir.imageUrl} alt="Generated pixel-art souvenir"/>:detailMemory.souvenir.emoji}</div><h2>{detailMemory.title}</h2><p className="modal-intro">{detailMemory.date} · {detailMemory.category}</p><p>{detailMemory.note}</p><small className="journal-caption">{memoryJobs[detailMemory.id]==="drawing"?"Pip is drawing your souvenir…":detailMemory.souvenir.label}</small>{!detailMemory.souvenir.imageUrl&&memoryJobs[detailMemory.id]!=="drawing"&&<button className="primary-button" onClick={()=>void generateSouvenir(detailMemory)}>Make pixel art <Icon name="spark" size={16}/></button>}</section></div>}</div>;
}
