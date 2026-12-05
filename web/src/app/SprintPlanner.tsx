import { useEffect, useRef, useState } from 'react';
import { cohortProgress, elapsedSeconds, type SprintQuest, type SprintSummary, type SprintRetro } from './sprintMetrics';
import './sprint-planner.css';
import { FocusEncounter } from './LivingWorld';

type SprintState = { quests: SprintQuest[]; sprite?:{name:string}; profile?:{avatarUrl?:string}; sprint?:SprintSummary };
type Props<S extends SprintState> = {
 player:string; state:S;
 onState:(state:S)=>void; onClose:()=>void;
 onOpenQuests?:()=>void; onPlan?:()=>void; initialTab?:'plan'|'focus'|'velocity';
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
export default function SprintPlanner<S extends SprintState>({player,state,onState,onClose,onOpenQuests,onPlan,initialTab='plan'}:Props<S>){
 const [tab,setTab]=useState<'plan'|'focus'|'velocity'>(initialTab);
 const [focus,setFocus]=useState<Focus|null>(()=>restore(player));
 const [clock,setClock]=useState(Date.now);
 const [chosen,setChosen]=useState('');
 const [duration,setDuration]=useState(25);
 const [capacity,setCapacity]=useState((state.sprint?.budgetMinutes??360)/60);
 const [goal,setGoal]=useState(state.sprint?.goal??'');
 const [retro,setRetro]=useState<{retro:SprintRetro;model:string}|null>(null);
 const [saving,setSaving]=useState(false);
 const saveLock=useRef(false);
 const [notice,setNotice]=useState('');
 const [failedAvatar,setFailedAvatar]=useState('');
 const panel=useRef<HTMLElement>(null);
 const close=useRef<HTMLButtonElement>(null);
 const cohort=cohortProgress(state.quests,new Date(clock));
 const sprint=state.sprint;
 const p=sprint?{...cohort,start:sprint.start,end:sprint.end,today:sprint.today,scope:sprint.scopePoints,completed:sprint.completedPoints,remaining:sprint.remainingPoints,percent:sprint.percent,remainingMinutes:sprint.remainingMinutes,all:state.quests.filter(q=>sprint.completedQuestIds.includes(q.id)||(sprint.activeQuestIds.includes(q.id)&&!sprint.carryOverQuestIds.includes(q.id))),backlog:state.quests.filter(q=>sprint.carryOverQuestIds.includes(q.id))}:cohort;
 const velocity=sprint?.velocity??null;
 const history=sprint?.history?.slice(-4)??[];
 const active=state.quests.filter(q=>q.status==='active');
 const currentQuest=active.find(q=>q.id===chosen)||active[0];
 const timerQuest=state.quests.find(q=>q.id===focus?.questId);
 const used=focus?elapsedSeconds(focus,clock):0;
 const left=focus?focus.duration-used:0;
 const running=focus?.startedAt!==null&&!!focus&&left>0;
 const elapsedMinutes=Math.floor(used/60);
 const available=Math.max(0,capacity*60);
 const remaining=sprint?.remainingMinutes??(p.remainingMinutes+p.backlog.reduce((sum,q)=>sum+q.minutes,0));
 const commitment=sprint?.committedPoints??p.scope;
 const actualActive=active.reduce((sum,q)=>sum+q.effort,0);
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
 async function post<T>(url:string,body:Record<string,unknown>):Promise<T>{
  const response=await fetch(url,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({player,...body})});
  const data=await response.json().catch(()=>null);
  if(!response.ok||!data)throw new Error(typeof data?.detail==='string'?data.detail:typeof data?.error==='string'?data.error:'Could not save. Try again.');
  return data as T;
 }
 async function commit(){
  if(saveLock.current||!sprint)return;
  saveLock.current=true;setSaving(true);setNotice('');
  try{const data=await post<{state:S}>('/api/sprint/commit',{goal:goal.trim(),budgetMinutes:Math.round(capacity*60)});onState(data.state);setRetro(null);setNotice('Your weekly adventure plan is saved.');}
  catch(e){setNotice(e instanceof Error?e.message:'Could not save your adventure plan.');}
  finally{saveLock.current=false;setSaving(false);}
 }
 async function getRetro(){
  if(saveLock.current||!sprint)return;
  saveLock.current=true;setSaving(true);setNotice('');
  try{setRetro(await post<{retro:SprintRetro;model:string}>('/api/sprint/retro',{}));}
  catch(e){setNotice(e instanceof Error?e.message:'Could not create your reflection.');}
  finally{saveLock.current=false;setSaving(false);}
 }
 async function logFocus(){
  if(!focus||saveLock.current||!timerQuest)return;
  const seconds=elapsedSeconds(focus,Date.now());const mins=Math.floor(seconds/60);
  if(mins<1){setNotice('Focus for at least one minute before logging.');return;}
  setFocus({...focus,elapsed:seconds,startedAt:null});saveLock.current=true;setSaving(true);setNotice('');
  try{
   const data=await post<{state:S}>('/api/quests/time',{questId:focus.questId,minutes:mins});
   onState(data.state);setFocus(null);setRetro(null);setNotice('Saved '+mins+' focused minutes on your quest. No automatic completion or XP.');
  }catch(e){setNotice(e instanceof Error?e.message:'Could not save focus time.');}
  finally{saveLock.current=false;setSaving(false);}
 }
 const maxVelocity=Math.max(1,...history.map(x=>x.completedPoints),...history.map(x=>x.committedPoints));
 const maxDay=Math.max(1,...(sprint?.days??[]).map(x=>x.completedPoints));
 return <div className="sp-overlay" onClick={e=>{if(e.target===e.currentTarget&&!saving)onClose();}}>
  <section className="sp-window" ref={panel} role="dialog" aria-modal="true" aria-labelledby="sp-heading">
   <header className="sp-head"><span className="sp-seal"><Pixel kind="scroll"/></span><div><h2 id="sp-heading">Weekly Adventure</h2><small>{prettyDate(p.start)} – {prettyDate(p.end)} · Your adventure journal</small></div><button ref={close} className="sp-close" aria-label="Close weekly adventure" disabled={saving} onClick={onClose}><Pixel kind="close"/></button></header>
   <nav className="sp-tabs" aria-label="Weekly Adventure sections">{([{id:'plan',label:'This week'},{id:'focus',label:'Co-op Focus'},{id:'velocity',label:'Quest Pace'}] as const).map(t=><button key={t.id} aria-pressed={tab===t.id} disabled={saving} onClick={()=>setTab(t.id)}>{t.label}{t.id==='focus'&&focus?<span className="sp-live-dot"/>:null}</button>)}</nav>
   <div className="sp-content">
    {tab==='plan'?<>
     <section className="sp-paper"><div className="sp-section-head"><div><h3>{sprint?.committed?'Adventure plan':'This week's quests'}</h3><p>{sprint?sprint.committed?'Adventure plan · '+sprint.daysLeft+' day(s) left':'Planned so far · save when ready':'Accepted quests · waiting for progress data'}</p></div><strong className="sp-percent">{p.percent}%</strong></div>
      <div className="sp-scope-track" role="img" aria-label={p.completed+' effort points complete of '+commitment}><i style={{width:(commitment?Math.min(100,p.completed/commitment*100):0)+'%'}}/></div>
      <div className="sp-metrics">{[{n:commitment,t:sprint?.committed?'Planned EP':'Planned EP'},{n:p.completed,t:'Completed EP'},{n:actualActive,t:'Open EP'},{n:p.remaining,t:'EP to goal'}].map(x=><div key={x.t}><strong>{x.n}</strong><small>{x.t}</small></div>)}</div>
      <p className="sp-footnote">Effort points (EP) measure quest difficulty, not hours or XP. Current quest load: {p.scope} EP. {sprint?.committed?'New quests can change your workload. Update the plan when you want to revise your goal.':'Save an adventure plan to set your weekly target.'} Older quests without completion dates are excluded from measured weekly results.</p>{sprint&&<div className="sp-days" aria-label="Completed effort points by day">{sprint.days.map(d=><div key={d.date} className={d.future?'future':''}><b>{d.future?'–':d.completedPoints}</b><div><i style={{height:(!d.future?d.completedPoints/maxDay*100:0)+'%'}}/></div><small>{new Date(d.date+'T12:00:00Z').toLocaleDateString('en-GB',{weekday:'short',timeZone:'UTC'})}</small></div>)}</div>}
     </section>
     <section className="sp-paper"><div className="sp-section-head"><div><h3>Time budget</h3><p>Estimated time for all active quests, including carry-over.</p></div><Pixel kind="clock"/></div>
      <label className="sp-label">Adventure goal<input className="sp-goal" maxLength={120} placeholder="What matters this week?" value={goal} disabled={saving} onChange={e=>setGoal(e.target.value)}/></label><label className="sp-label">Time you can realistically spend <span>{capacity}h</span><input aria-label="Available hours this week" type="range" min="0" max="100" step="0.5" value={capacity} disabled={saving} onChange={e=>setCapacity(Number(e.target.value))}/></label>
      <div className="sp-time-summary"><span>Estimated remaining <strong>{minutes(remaining)}</strong></span><span>{remaining>available?'Over budget':'Time left in budget'} <strong>{minutes(Math.abs(available-remaining))}</strong></span></div>
      <div className="sp-cap-track"><i style={{width:available?Math.min(100,remaining/available*100):remaining?100:0+'%',background:remaining>available?'#b87556':'#779668'}}/></div>
      <p className="sp-footnote">Estimated open-quest duration compared with your full weekly budget (not measured remaining availability). {sprint?.committed?'Saved budget: '+(sprint.budgetMinutes===null?'not set':minutes(sprint.budgetMinutes))+'. ':''}This is a planning aid, not a quota.</p><div className="sp-actions"><button className="sp-btn primary" disabled={saving||!sprint||(!active.length&&!p.completed)} onClick={()=>void commit()}>{saving?'Saving…':sprint?.committed?'Update adventure plan':'Save adventure plan'}</button></div>
     </section>
     <section className="sp-paper"><h3>Quest log</h3>{p.all.length?p.all.map(q=><div className="sp-quest" key={q.id}><span className={'sp-quest-status '+q.status}>{q.status==='done'?'✓':q.status==='forfeited'?'–':'!'}</span><div><b>{q.title}</b><small>{q.category} · {minutes(q.minutes)} estimated{q.actualMinutes!=null?' · '+minutes(q.actualMinutes)+' logged':''} · {q.status==='done'?'Complete':q.status==='forfeited'?'Forfeited':'In progress'}</small></div><b>{q.effort} EP</b></div>):<p className="sp-empty">No quests accepted this week. Start with a small, achievable plan.</p>}
      {p.backlog.length>0&&<><h4>Carry-over quests</h4>{p.backlog.map(q=><div className="sp-quest" key={q.id}><span className="sp-quest-status active">!</span><div><b>{q.title}</b><small>{minutes(q.minutes)} · accepted {q.day||'earlier'}</small></div><b>{q.effort} EP</b></div>)}</>}
      <div className="sp-actions">{onOpenQuests&&<button className="sp-btn" onClick={onOpenQuests}>Open quests</button>}{onPlan&&<button className="sp-btn primary" onClick={onPlan}>Plan with {state.sprite?.name||'Dayling'}</button>}<button className="sp-btn primary" onClick={()=>setTab('focus')}>Co-op Focus</button></div>
     </section>
    </>:tab==='focus'?<>
     <section className="sp-paper sp-focus"><div className="sp-focus-art">{showAvatar?<img src={avatar} onError={()=>setFailedAvatar(avatar!)} alt="Your Dayling"/>:<svg viewBox="0 0 112 112" role="img" aria-label="Your Dayling"><image href="/daylings/pip-frames.svg" width="896" height="112"/></svg>}</div>
      <h3>Study or work together</h3><p>Choose a quest and spend a little focused time with {state.sprite?.name||'your Dayling'}.</p>
      {focus?<>{timerQuest&&timerQuest.effort>=5&&<FocusEncounter effort={timerQuest.effort} progress={used/focus.duration} running={running} finished={left<=0}/>}<div className="sp-timer" role="timer" aria-label="Remaining focus time">{timeLabel(left)}</div><b>{timerQuest?.title||'Co-op Focus'}</b><small>{left<=0?'Time is up — take a break.':running?'Focusing together':'Paused'} · {elapsedMinutes} min elapsed</small><div className="sp-cap-track"><i style={{width:Math.min(100,used/focus.duration*100)+'%'}}/></div><div className="sp-actions">{running?<button className="sp-btn" disabled={saving} onClick={pause}>Pause</button>:left>0?<button className="sp-btn" disabled={saving} onClick={resume}>Resume</button>:null}<button className="sp-btn primary" disabled={saving||used<60||!timerQuest} onClick={()=>void logFocus()}>{saving?'Saving…':'Log focus time'}</button><button className="sp-btn" disabled={saving} onClick={()=>{if(running){pause();setNotice('Paused. Tap Discard to remove this session without saving.');}else{setFocus(null);setNotice('Session discarded.');}}}>{running?'End early':'Discard'}</button></div><p className="sp-footnote">Confirmed minutes are saved to your quest and inform future estimates. No automatic completion or XP. Timer continues when you close this journal.</p></>:<><label className="sp-label">Quest<select value={currentQuest?.id||''} onChange={e=>setChosen(e.target.value)} disabled={!active.length}>{active.length?active.map(q=><option value={q.id} key={q.id}>{q.title}</option>):<option value="">No active quests</option>}</select></label><div className="sp-duration" aria-label="Focus duration">{[15,25,45].map(n=><button key={n} aria-pressed={n===duration} onClick={()=>setDuration(n)}>{n}m</button>)}</div>{currentQuest&&currentQuest.effort>=5&&<p className="sp-footnote">A high-effort quest starts a cozy focus encounter. Defeat the slime with your focus timer; confirm real work separately.</p>}<button className="sp-btn primary" disabled={!currentQuest||!sprint} onClick={begin}>Start focus</button></>}
      
     </section>
    </>:<>
     <section className="sp-paper"><h3>Quest Pace</h3><p className="sp-footnote">Average effort points completed per finished week with an adventure plan — not XP or hours.</p>
      {velocity?<div className="sp-velocity-number"><strong>{velocity.pointsPerWeek}</strong><span>SP / week<br/>{velocity.sprintsObserved} planned weeks</span></div>:<div className="sp-velocity-empty"><Pixel kind="book"/><b>Find your own pace</b><p>{'Quest Pace appears after two finished weeks with a saved adventure plan.'}</p></div>}
      {history.length>0&&<><div className="sp-velocity-chart" aria-label="Weekly plan and completed effort points">{history.map(row=><div key={row.id}><b>{row.completedPoints}/{row.committedPoints}</b><div className="sp-chart-pair"><i style={{height:row.committedPoints/maxVelocity*100+'%'}}/><i style={{height:row.completedPoints/maxVelocity*100+'%'}}/></div><small>{prettyDate(row.start)}</small></div>)}</div><p className="sp-footnote">Gold: planned EP · Green: completed EP. Latest planned weeks only.</p></>}
     </section>
     <section className="sp-paper"><h3>Effort insights</h3>{sprint?.estimateAccuracy?<><div className="sp-time-summary"><span>Estimated<strong>{minutes(sprint.estimateAccuracy.estimatedMinutes)}</strong></span><span>Logged actual<strong>{minutes(sprint.estimateAccuracy.actualMinutes)}</strong></span></div><p>{sprint.estimateAccuracy.samples} timed completed quests{typeof sprint.estimateAccuracy.ratio==='number'?' · Actual / estimate: '+sprint.estimateAccuracy.ratio.toFixed(2)+'×':''}</p><p className="sp-footnote">Logged minutes are user-confirmed and may not include all work. Use them as a calibration aid.</p></>:<p>Record time on three completed quests to compare estimates against logged duration.</p>}<p>This week's logged focus/actual time: <b>{minutes(sprint?.focusMinutes??0)}</b></p></section>
     <section className="sp-paper"><h3>Campfire Reflection</h3><p>Reflect on your real adventures with Gemini and plan a manageable week ahead.</p><div className="sp-actions"><button className="sp-btn primary" disabled={saving||!sprint} onClick={()=>void getRetro()}>{saving?'Thinking…':retro?'Refresh reflection':'Reflect with Gemini'}</button></div>{retro&&<div className="sp-retro"><small>Gemini · {retro.model} · Based on your progress when generated</small><p>{retro.retro.summary}</p><h4>Plan your next adventure</h4><p>{retro.retro.workloadAdjustment}</p><h4>Refine your estimates</h4><p>{retro.retro.estimateAdjustment}</p><h4>Next goal</h4><p>{retro.retro.nextGoal}</p><b>{retro.retro.suggestedPoints} suggested EP for next week</b><p className="sp-footnote">Suggestion only — not a saved plan or measured Quest Pace.</p></div>}{onPlan&&<div className="sp-actions"><button className="sp-btn" onClick={onPlan}>Plan with your Dayling</button></div>}</section>
    </>}
    {notice&&<p className="sp-notice" role="status">{notice}</p>}
   </div>
   <footer className="sp-footer"><span>Small steps, steady progress.</span><button className="sp-btn" disabled={saving} onClick={onClose}>Back to world</button></footer>
  </section>
 </div>;
}
