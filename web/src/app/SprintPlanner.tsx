import { useEffect, useRef, useState } from 'react';
import { cohortProgress, elapsedSeconds, measuredVelocity, singaporeDay, type SprintQuest, type SprintHistoryRow } from './sprintMetrics';
import './sprint-planner.css';

type SprintState = { quests: SprintQuest[]; sprite?:{name:string}; profile?:{avatarUrl?:string} };
type Props<S extends SprintState> = {
 player:string; state:S; history?:SprintHistoryRow[];
 onState:(state:S)=>void; onClose:()=>void;
 onOpenQuests?:()=>void; onPlan?:()=>void;
};
type Focus = {id:string;questId:string;duration:number;elapsed:number;startedAt:number|null};
const timerKey=(player:string)=>'daylings-focus-v1:'+player;
function restore(player:string):Focus|null {
 try{const f=JSON.parse(localStorage.getItem(timerKey(player))||'null') as Focus|null;
  if(!f||typeof f.id!=='string'||typeof f.questId!=='string'||![900,1500,2700].includes(f.duration)||!Number.isFinite(f.elapsed)||f.elapsed<0||f.elapsed>f.duration||!(f.startedAt===null||Number.isFinite(f.startedAt)))return null;
  return f;
 }catch{return null;}
}
function minutes(n:number){const rounded=Math.round(n);return rounded>=60?Math.floor(rounded/60)+'h'+(rounded%60?' '+rounded%60+'m':''):rounded+'m';}
function prettyDate(iso:string){return new Date(iso+'T12:00:00Z').toLocaleDateString('en-GB',{day:'numeric',month:'short',timeZone:'UTC'});}
function timeLabel(seconds:number){const n=Math.max(0,Math.ceil(seconds));return String(Math.floor(n/60)).padStart(2,'0')+':'+String(n%60).padStart(2,'0');}
function Pixel({kind}:{kind:'scroll'|'clock'|'check'|'book'|'close'}){
 const paths={scroll:'M3 1h11v3h-2v9H3V9H1V3h2zM5 3v8h5V3zM6 5h3v1H6zM6 8h3v1H6z',clock:'M5 1h6v2h2v2h2v6h-2v2h-2v2H5v-2H3v-2H1V5h2V3h2zM5 3v2H3v6h2v2h6v-2h2V5h-2V3zM7 5h2v3h3v2H7z',check:'M1 7h3v3h3V7h3V4h3V2h2v4h-2v3h-3v3H7v2H4v-3H1z',book:'M1 2h6v2h2V2h6v12H9v2H7v-2H1zM3 4v8h4V4zM9 4v8h4V4z',close:'M2 2h3v3h2v2h2V5h2V2h3v3h-3v2H9v2h2v2h3v3h-3v-3H9V9H7v2H5v3H2v-3h3V9h2V7H5V5H2z'};
 return <svg width="20" height="20" viewBox="0 0 16 16" fill="currentColor" fillRule="evenodd" shapeRendering="crispEdges" aria-hidden="true"><path d={paths[kind]}/></svg>;
}
export default function SprintPlanner<S extends SprintState>({player,state,history=[],onState,onClose,onOpenQuests,onPlan}:Props<S>){
 const [tab,setTab]=useState<'plan'|'focus'|'velocity'>('plan');
 const [focus,setFocus]=useState<Focus|null>(()=>restore(player));
 const [clock,setClock]=useState(Date.now);
 const [chosen,setChosen]=useState('');
 const [duration,setDuration]=useState(25);
 const [capacity,setCapacity]=useState(6);
 const [saving,setSaving]=useState(false);
 const saveLock=useRef(false);
 const [notice,setNotice]=useState('');
 const [failedAvatar,setFailedAvatar]=useState('');
 const panel=useRef<HTMLElement>(null);
 const close=useRef<HTMLButtonElement>(null);
 const p=cohortProgress(state.quests,new Date(clock));
 const velocity=measuredVelocity(history,p.today);
 const active=state.quests.filter(q=>q.status==='active');
 const currentQuest=active.find(q=>q.id===chosen)||active[0];
 const timerQuest=state.quests.find(q=>q.id===focus?.questId);
 const used=focus?elapsedSeconds(focus,clock):0;
 const left=focus?focus.duration-used:0;
 const running=focus?.startedAt!==null&&!!focus&&left>0;
 const elapsedMinutes=Math.floor(used/60);
 const available=Math.max(0,capacity*60);
 const remaining=p.remainingMinutes+p.backlog.reduce((sum,q)=>sum+q.minutes,0);
 const avatar=state.profile?.avatarUrl;
 const showAvatar=avatar&&failedAvatar!==avatar;
 useEffect(()=>{const t=window.setInterval(()=>setClock(Date.now()),1000);return()=>window.clearInterval(t);},[]);
 useEffect(()=>{try{if(focus)localStorage.setItem(timerKey(player),JSON.stringify(focus));else localStorage.removeItem(timerKey(player));}catch{/* timer still works while mounted */}},[focus,player]);
 useEffect(()=>{if(focus&&focus.startedAt!==null&&left<=0)setFocus(f=>f?{...f,elapsed:f.duration,startedAt:null}:null);},[focus,left]);
 useEffect(()=>{const prev=document.activeElement as HTMLElement|null;close.current?.focus();return()=>prev?.focus();},[]);
 useEffect(()=>{
  const key=(e:KeyboardEvent)=>{
   if(e.key==='Escape'&&!saving){e.stopPropagation();onClose();return;}
   if(e.key!=='Tab'||!panel.current)return;
   const els=Array.from(panel.current.querySelectorAll<HTMLElement>('button:not([disabled]), input:not([disabled]), select:not([disabled]), a[href]'));
   if(!els.length)return;
   if(e.shiftKey&&document.activeElement===els[0]){e.preventDefault();els[els.length-1].focus();}
   else if(!e.shiftKey&&document.activeElement===els[els.length-1]){e.preventDefault();els[0].focus();}
  };
  window.addEventListener('keydown',key,true);return()=>window.removeEventListener('keydown',key,true);
 },[onClose,saving]);
 function begin(){
  if(!currentQuest||focus)return;
  const now=Date.now();setClock(now);setNotice('');setFocus({id:crypto.randomUUID(),questId:currentQuest.id,duration:duration*60,elapsed:0,startedAt:now});
 }
 function pause(){
  if(!focus)return;const now=Date.now();setClock(now);
  setFocus({...focus,elapsed:elapsedSeconds(focus,now),startedAt:null});
 }
 function resume(){
  if(!focus||left<=0)return;const now=Date.now();setClock(now);setFocus({...focus,startedAt:now});
 }
 async function logFocus(){
  if(!focus||saveLock.current)return;
  const seconds=elapsedSeconds(focus,Date.now());const mins=Math.floor(seconds/60);
  if(mins<1){setNotice('Focus for at least one minute before logging.');return;}
  setFocus({...focus,elapsed:seconds,startedAt:null});saveLock.current=true;setSaving(true);setNotice('');
  try{
   const summary=('Focused for '+mins+' minute'+(mins===1?'':'s')+(timerQuest?' on '+timerQuest.title:'')).slice(0,300);
   const response=await fetch('/api/activities/confirm',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({player,summary,category:timerQuest?.category||'other',questTitles:[],questIds:[],idempotencyKey:'focus:'+focus.id})});
   const data=await response.json().catch(()=>null);
   if(!response.ok||!data?.state)throw new Error(typeof data?.detail==='string'?data.detail:typeof data?.error==='string'?data.error:'Could not save focus time.');
   onState(data.state as S);setFocus(null);setNotice(data.duplicate?'That session was already logged.':'Saved '+mins+' focused minutes in your activity journal. Your quest is not automatically completed.');
  }catch(e){setNotice(e instanceof Error?e.message:'Could not save focus time. Try again.');}
  finally{saveLock.current=false;setSaving(false);}
 }
 const maxVelocity=Math.max(1,...velocity.rows.map(x=>x.completedPoints));
 return <div className="sp-overlay" onClick={e=>{if(e.target===e.currentTarget&&!saving)onClose();}}>
  <section className="sp-window" ref={panel} role="dialog" aria-modal="true" aria-labelledby="sp-heading">
   <header className="sp-head"><span className="sp-seal"><Pixel kind="scroll"/></span><div><h2 id="sp-heading">Sprint journal</h2><small>{prettyDate(p.start)} – {prettyDate(p.end)} · Weekly adventure</small></div><button ref={close} className="sp-close" aria-label="Close sprint journal" disabled={saving} onClick={onClose}><Pixel kind="close"/></button></header>
   <nav className="sp-tabs" aria-label="Sprint journal sections">{([{id:'plan',label:'This week'},{id:'focus',label:'Focus'},{id:'velocity',label:'Velocity'}] as const).map(t=><button key={t.id} aria-pressed={tab===t.id} disabled={saving} onClick={()=>setTab(t.id)}>{t.label}{t.id==='focus'&&focus?<span className="sp-live-dot"/>:null}</button>)}</nav>
   <div className="sp-content">
    {tab==='plan'?<>
     <section className="sp-paper"><div className="sp-section-head"><div><h3>Weekly quest scope</h3><p>Quests accepted this week · not a frozen sprint commitment</p></div><strong className="sp-percent">{p.percent}%</strong></div>
      <div className="sp-scope-track" role="img" aria-label={p.completed+' points complete, '+p.remaining+' active, '+p.dropped+' forfeited, '+p.scope+' accepted'}>{p.scope>0&&<><i style={{width:p.completed/p.scope*100+'%'}}/><i className="sp-active-fill" style={{width:p.remaining/p.scope*100+'%'}}/><i className="sp-forfeit-fill" style={{width:p.dropped/p.scope*100+'%'}}/></>}</div>
      <div className="sp-metrics">{[{n:p.scope,t:'Accepted SP'},{n:p.completed,t:'Complete SP'},{n:p.remaining,t:'Remaining SP'},{n:p.dropped,t:'Forfeited SP'}].map(x=><div key={x.t}><strong>{x.n}</strong><small>{x.t}</small></div>)}</div>
      <p className="sp-footnote">Story points measure relative effort; estimated minutes measure time. Older completed quests without a completion date cannot be used as historical velocity.</p>
     </section>
     <section className="sp-paper"><div className="sp-section-head"><div><h3>Capacity check</h3><p>Estimated time for all active quests, including carry-over.</p></div><Pixel kind="clock"/></div>
      <label className="sp-label">Time you can realistically spend <span>{capacity}h</span><input aria-label="Available hours this week" type="range" min="1" max="40" step="1" value={capacity} onChange={e=>setCapacity(Number(e.target.value))}/></label>
      <div className="sp-time-summary"><span>Estimated remaining <strong>{minutes(remaining)}</strong></span><span>{remaining>available?'Over budget':'Time left in budget'} <strong>{minutes(Math.abs(available-remaining))}</strong></span></div>
      <div className="sp-cap-track"><i style={{width:Math.min(100,remaining/available*100)+'%',background:remaining>available?'#b87556':'#779668'}}/></div>
      <p className="sp-footnote">Adjust your available time; this is a planning aid, not a quota. It is not saved to the server yet.</p>
     </section>
     <section className="sp-paper"><h3>Quest log</h3>{p.all.length?p.all.map(q=><div className="sp-quest" key={q.id}><span className={'sp-quest-status '+q.status}>{q.status==='done'?'✓':q.status==='forfeited'?'–':'!'}</span><div><b>{q.title}</b><small>{q.category} · {minutes(q.minutes)} · {q.status==='done'?'Complete':q.status==='forfeited'?'Forfeited':'In progress'}</small></div><b>{q.effort} SP</b></div>):<p className="sp-empty">No quests accepted this week. Start with a small, achievable plan.</p>}
      {p.backlog.length>0&&<><h4>Carry-over backlog</h4>{p.backlog.map(q=><div className="sp-quest" key={q.id}><span className="sp-quest-status active">!</span><div><b>{q.title}</b><small>{minutes(q.minutes)} · accepted {q.day||'earlier'}</small></div><b>{q.effort} SP</b></div>)}</>}
      <div className="sp-actions">{onOpenQuests&&<button className="sp-btn" onClick={onOpenQuests}>Open quests</button>}{onPlan&&<button className="sp-btn primary" onClick={onPlan}>Plan with {state.sprite?.name||'Dayling'}</button>}<button className="sp-btn primary" onClick={()=>setTab('focus')}>Co-work</button></div>
     </section>
    </>:tab==='focus'?<>
     <section className="sp-paper sp-focus"><div className="sp-focus-art">{showAvatar?<img src={avatar} onError={()=>setFailedAvatar(avatar!)} alt="Your Dayling"/>:<svg viewBox="0 0 112 112" role="img" aria-label="Your Dayling"><image href="/daylings/pip-frames.svg" width="896" height="112"/></svg>}</div>
      <h3>Study or work together</h3><p>Choose a quest and spend a little focused time with {state.sprite?.name||'your Dayling'}.</p>
      {focus?<><div className="sp-timer" role="timer" aria-label="Remaining focus time">{timeLabel(left)}</div><b>{timerQuest?.title||'Focus session'}</b><small>{left<=0?'Time is up — take a break.':running?'Focusing together':'Paused'} · {elapsedMinutes} min elapsed</small><div className="sp-cap-track"><i style={{width:Math.min(100,used/focus.duration*100)+'%'}}/></div><div className="sp-actions">{running?<button className="sp-btn" disabled={saving} onClick={pause}>Pause</button>:left>0?<button className="sp-btn" disabled={saving} onClick={resume}>Resume</button>:null}<button className="sp-btn primary" disabled={saving||used<60} onClick={()=>void logFocus()}>{saving?'Saving…':'Log focus time'}</button><button className="sp-btn" disabled={saving} onClick={()=>{if(running){pause();setNotice('Paused. Tap Discard to remove this session without saving.');}else{setFocus(null);setNotice('Session discarded.');}}}>{running?'End early':'Discard'}</button></div><p className="sp-footnote">Logging saves only the elapsed time in your activity text for now. No automatic quest completion or XP. Timer continues when you close this journal.</p></>:<><label className="sp-label">Quest<select value={currentQuest?.id||''} onChange={e=>setChosen(e.target.value)} disabled={!active.length}>{active.length?active.map(q=><option value={q.id} key={q.id}>{q.title}</option>):<option value="">No active quests</option>}</select></label><div className="sp-duration" aria-label="Focus duration">{[15,25,45].map(n=><button key={n} aria-pressed={n===duration} onClick={()=>setDuration(n)}>{n}m</button>)}</div><button className="sp-btn primary" disabled={!currentQuest} onClick={begin}>Start focus</button></>}
      {notice&&<p className="sp-notice" role="status">{notice}</p>}
     </section>
    </>:<>
     <section className="sp-paper"><h3>Weekly velocity</h3><p className="sp-footnote">Completed story points in each fully observed, closed week — not XP or estimated hours.</p>
      {velocity.rows.length?<>
       <div className="sp-velocity-number"><strong>{velocity.average}</strong><span>SP / week<br/>{velocity.rows.length} observed {velocity.rows.length===1?'week':'weeks'}</span></div>
       <div className="sp-velocity-chart">{velocity.rows.map(row=><div key={row.start}><b>{row.completedPoints}</b><div className="sp-chart-column"><i style={{height:row.completedPoints/maxVelocity*100+'%'}}/></div><small>{prettyDate(row.start)}</small></div>)}</div>
       {velocity.rows.length<3&&<p className="sp-footnote">Early sample. Gather at least three complete weeks before using this as a planning baseline.</p>}
      </>:<div className="sp-velocity-empty"><Pixel kind="book"/><b>Not enough measured history yet</b><p>We need actual quest completion dates and closed, observed sprint periods. Until then, use your current quest scope and time budget instead of an invented velocity.</p></div>}
     </section>
     <section className="sp-paper"><h3>Retrospective</h3><p>Reflect on what worked, what took longer than expected and what to change next week.</p><p className="sp-footnote">Gemini's evidence-based weekly retrospective and adaptive estimates require the pending server contract. No analysis is fabricated here.</p>{onPlan&&<button className="sp-btn primary" onClick={onPlan}>Talk through next week's plan</button>}</section>
    </>}
   </div>
   <footer className="sp-footer"><span>Small steps, steady progress.</span><button className="sp-btn" disabled={saving} onClick={onClose}>Back to world</button></footer>
  </section>
 </div>;
}
