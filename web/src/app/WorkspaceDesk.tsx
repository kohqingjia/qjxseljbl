import { useEffect, useRef, useState } from 'react';
import './workspace-desk.css';

/** UI adapter types only. Claude owns the authenticated API and maps its real responses to these.
 * Mount keyed by the verified account UID, never by a guest UUID. Nothing is persisted here. */
export type WorkspaceService = 'gmail'|'calendar';
export type WorkspaceConnection = {status:'unavailable'|'disconnected'|'connected'; accountLabel?:string; canDraft?:boolean};
export type WorkspaceMail = {id:string;sender:string;subject:string;snippet?:string;dateLabel?:string};
export type WorkspaceMessage = WorkspaceMail & {body:string};
export type WorkspaceEvent = {id:string;title:string;startLabel:string;endLabel?:string;location?:string};
export type WorkspaceDraft = {to:string;subject:string;body:string};
export type WorkspaceQuest = {title:string;category:string;effort:number;minutes:number;priority:'high'|'medium'|'low'};
export type WorkspaceSource = {kind:'message'|'event';id:string}|{kind:'agenda'};
type Props = {
 authenticated:boolean;
 connections:Record<WorkspaceService,WorkspaceConnection>;
 onClose:()=>void;
 onSignIn?:()=>void;
 onConnect?:(service:WorkspaceService)=>Promise<void>;
 onDisconnect?:(service:WorkspaceService)=>Promise<void>;
 loadInbox?:()=>Promise<WorkspaceMail[]>;
 loadMessage?:(id:string)=>Promise<WorkspaceMessage>;
 loadAgenda?:()=>Promise<WorkspaceEvent[]>;
 generateDraft?:(messageId:string,instruction:string)=>Promise<WorkspaceDraft>;
 saveDraft?:(messageId:string,draft:WorkspaceDraft)=>Promise<{id:string}>;
 proposeQuests?:(source:WorkspaceSource)=>Promise<WorkspaceQuest[]>;
 reviewQuests?:(quests:WorkspaceQuest[])=>void;
};

function MailIcon(){return <svg width="22" height="22" viewBox="0 0 16 16" fill="currentColor" fillRule="evenodd" shapeRendering="crispEdges" aria-hidden="true"><path d="M1 3h14v10H1zM3 5v1l5 3 5-3V5L8 8zM3 8v3h10V8l-5 3z"/></svg>}
function CalendarIcon(){return <svg width="22" height="22" viewBox="0 0 16 16" fill="currentColor" fillRule="evenodd" shapeRendering="crispEdges" aria-hidden="true"><path d="M1 3h3V1h2v2h4V1h2v2h3v12H1zM3 6v7h10V6zM5 8h2v2H5zM9 8h2v2H9z"/></svg>}

export default function WorkspaceDesk(props:Props){
 const {authenticated,connections,onClose}=props;
 const [tab,setTab]=useState<WorkspaceService>('gmail');
 const [inbox,setInbox]=useState<WorkspaceMail[]|null>(null);
 const [agenda,setAgenda]=useState<WorkspaceEvent[]|null>(null);
 const [message,setMessage]=useState<WorkspaceMessage|null>(null);
 const [event,setEvent]=useState<WorkspaceEvent|null>(null);
 const [draft,setDraft]=useState<WorkspaceDraft|null>(null);
 const [instruction,setInstruction]=useState('');
 const [proposals,setProposals]=useState<WorkspaceQuest[]>([]);
 const [savedId,setSavedId]=useState('');
 const [pending,setPending]=useState('');
 const [error,setError]=useState('');
 const [notice,setNotice]=useState('');
 const locked=useRef(false);
 const alive=useRef(true);
 const close=useRef<HTMLButtonElement>(null);
 const root=useRef<HTMLElement>(null);
 const current=connections[tab];
 const connected=authenticated&&current.status==='connected';

 useEffect(()=>{alive.current=true;const previous=document.activeElement as HTMLElement|null;close.current?.focus();return()=>{alive.current=false;previous?.focus();}},[]);
 useEffect(()=>{
  if(!authenticated||connections.gmail.status!=='connected'){setInbox(null);setMessage(null);setDraft(null);setInstruction('');setSavedId('');setProposals([]);}
 },[authenticated,connections.gmail.status]);
 useEffect(()=>{
  if(!authenticated||connections.calendar.status!=='connected'){setAgenda(null);setEvent(null);setProposals([]);}
 },[authenticated,connections.calendar.status]);
 useEffect(()=>{
  const handler=(e:KeyboardEvent)=>{
   if(e.key==='Escape'){e.stopPropagation();if(!locked.current)onClose();return;}
   if(e.key!=='Tab'||!root.current)return;
   const controls=Array.from(root.current.querySelectorAll<HTMLElement>('button:not([disabled]),input:not([disabled]),textarea:not([disabled]),a[href]'));
   if(e.shiftKey&&document.activeElement===controls[0]){e.preventDefault();controls[controls.length-1]?.focus();}
   else if(!e.shiftKey&&document.activeElement===controls[controls.length-1]){e.preventDefault();controls[0]?.focus();}
  };
  window.addEventListener('keydown',handler,true);return()=>window.removeEventListener('keydown',handler,true);
 },[onClose]);

 async function run<T>(label:string,action:()=>Promise<T>,done:(result:T)=>void){
  if(locked.current)return;
  locked.current=true;setPending(label);setError('');setNotice('');
  try{const result=await action();if(alive.current)done(result);}
  catch(e){if(alive.current)setError(e instanceof Error?e.message:'Could not complete this action.');}
  finally{locked.current=false;if(alive.current)setPending('');}
 }
 function clearDetail(){setMessage(null);setEvent(null);setDraft(null);setInstruction('');setSavedId('');setProposals([]);setNotice('');}
 function chooseTab(service:WorkspaceService){clearDetail();setTab(service);setError('');}
 function editDraft(patch:Partial<WorkspaceDraft>){setDraft(d=>d?{...d,...patch}:null);setSavedId('');setNotice('');}
 function requestPlan(source:WorkspaceSource){
  if(!props.proposeQuests||!connected)return;
  void run('Gemini is planning…',()=>props.proposeQuests!(source),rows=>{setProposals(rows);if(!rows.length)setNotice('No new quest proposed.');});
 }
 const busy=!!pending;
 return <div className="ws-overlay" onMouseDown={e=>{if(e.target===e.currentTarget&&!busy)onClose();}}>
  <section ref={root} className="ws-window" role="dialog" aria-modal="true" aria-labelledby="ws-title">
   <header className="ws-head"><span className="ws-seal"><MailIcon/></span><div><h2 id="ws-title">Workspace desk</h2><small>Your mail, schedule and next quests</small></div><button ref={close} className="ws-close" disabled={busy} onClick={onClose} aria-label="Close workspace desk">×</button></header>
   <nav className="ws-tabs" aria-label="Workspace services"><button aria-pressed={tab==='gmail'} disabled={busy} onClick={()=>chooseTab('gmail')}><MailIcon/> Mailbox</button><button aria-pressed={tab==='calendar'} disabled={busy} onClick={()=>chooseTab('calendar')}><CalendarIcon/> Calendar</button></nav>
   <div className="ws-content">
   {!authenticated?<section className="ws-empty"><span className="ws-seal"><MailIcon/></span><h3>Connect your own account</h3><p>Google services require verified sign-in. Guest players cannot access private mail or calendars.</p>{props.onSignIn&&<button className="ws-btn primary" onClick={props.onSignIn}>Sign in to Daylings</button>}</section>
   :!connected?<section className="ws-empty"><span className="ws-seal">{tab==='gmail'?<MailIcon/>:<CalendarIcon/>}</span><h3>{current.status==='unavailable'?'Connection not configured':tab==='gmail'?'Connect Gmail':'Connect Google Calendar'}</h3><p>{tab==='gmail'?'Read selected email and prepare drafts. Nothing is sent automatically.':'Read your schedule and plan quests around your commitments.'}</p>{current.status==='disconnected'&&props.onConnect?<button className="ws-btn primary" disabled={busy} onClick={()=>void run('Connecting…',()=>props.onConnect!(tab),()=>setNotice('Check the connection status.'))}>Connect {tab==='gmail'?'Gmail':'Calendar'}</button>:<small>This integration needs the secure Google authorization backend.</small>}</section>
   :<>
    <section className="ws-connection"><span><i/> Connected {current.accountLabel&&<small>{current.accountLabel}</small>}</span>{props.onDisconnect&&<button className="ws-btn" disabled={busy} onClick={()=>void run('Disconnecting…',()=>props.onDisconnect!(tab),()=>{clearDetail();if(tab==='gmail')setInbox(null);else setAgenda(null);})}>Disconnect</button>}</section>
    <div className="ws-main">
     <section className="ws-list">
      <div className="ws-section-title"><h3>{tab==='gmail'?'Recent mail':'Upcoming events'}</h3>{(tab==='gmail'?props.loadInbox:props.loadAgenda)&&<button className="ws-btn" disabled={busy} onClick={()=>{clearDetail();if(tab==='gmail')void run('Reading inbox…',props.loadInbox!,setInbox);else void run('Reading calendar…',props.loadAgenda!,setAgenda);}}>Refresh</button>}</div>
      {tab==='gmail'?<>{inbox===null?<p className="ws-hint">Choose Refresh to retrieve your inbox summaries.</p>:!inbox.length?<p className="ws-hint">No messages returned.</p>:inbox.map(m=><button key={m.id} className={'ws-row '+(message?.id===m.id?'selected':'')} disabled={busy||!props.loadMessage} onClick={()=>{clearDetail();void run('Opening email…',()=>props.loadMessage!(m.id),setMessage);}}><strong>{m.sender||'Unknown sender'}</strong><b>{m.subject||'(No subject)'}</b><small>{m.dateLabel}</small>{m.snippet&&<p>{m.snippet}</p>}</button>)}</>:<>{agenda===null?<p className="ws-hint">Choose Refresh to read your upcoming schedule.</p>:!agenda.length?<p className="ws-hint">No events returned.</p>:agenda.map(e=><button key={e.id} className={'ws-row '+(event?.id===e.id?'selected':'')} disabled={busy} onClick={()=>{clearDetail();setEvent(e);}}><strong>{e.startLabel}{e.endLabel?' – '+e.endLabel:''}</strong><b>{e.title}</b>{e.location&&<small>{e.location}</small>}</button>)}{agenda!==null&&props.proposeQuests&&<button className="ws-btn primary" disabled={busy} onClick={()=>requestPlan({kind:'agenda'})}>Plan around my agenda</button>}</>}
     </section>
     <section className="ws-detail">
      {tab==='gmail'&&message?<><h3>{message.subject||'(No subject)'}</h3><small>From: {message.sender} · {message.dateLabel}</small><div className="ws-message">{message.body}</div><div className="ws-actions">{props.proposeQuests&&<button className="ws-btn" disabled={busy} onClick={()=>requestPlan({kind:'message',id:message.id})}>Suggest quests</button>}{props.generateDraft&&<label className="ws-field">Reply instructions (optional)<textarea maxLength={500} value={instruction} disabled={busy} placeholder="Keep it friendly and concise…" onChange={e=>setInstruction(e.target.value)}/></label>}{props.generateDraft&&<button className="ws-btn primary" disabled={busy} onClick={()=>void run('Gemini is drafting…',()=>props.generateDraft!(message.id,instruction),d=>{setDraft(d);setSavedId('');})}>Draft reply with Gemini</button>}</div>
      {draft&&<div className="ws-draft"><h4>Review your draft</h4><label className="ws-field">To<input value={draft.to} disabled={busy||!!savedId} onChange={e=>editDraft({to:e.target.value})}/></label><label className="ws-field">Subject<input value={draft.subject} disabled={busy||!!savedId} onChange={e=>editDraft({subject:e.target.value})}/></label><label className="ws-field">Message<textarea rows={6} value={draft.body} disabled={busy||!!savedId} onChange={e=>editDraft({body:e.target.value})}/></label><p className="ws-hint">This saves an unsent draft. Send it yourself from Gmail after review.</p>{props.saveDraft&&current.canDraft?<button className="ws-btn primary" disabled={busy||!!savedId||!draft.to.trim()||!draft.body.trim()} onClick={()=>void run('Saving draft…',()=>props.saveDraft!(message.id,draft),d=>{setSavedId(d.id);setNotice('Saved to Gmail Drafts. Not sent.');})}>{savedId?'Saved to Drafts':'Save to Gmail Drafts'}</button>:<p className="ws-hint">Draft-save permission is not granted. You can still review and copy the text.</p>}{savedId&&<a href="https://mail.google.com/mail/u/0/#drafts" target="_blank" rel="noopener noreferrer">Open Gmail drafts</a>}</div>}
      </>:tab==='calendar'&&event?<><h3>{event.title}</h3><p>{event.startLabel}{event.endLabel?' – '+event.endLabel:''}</p>{event.location&&<p>Location: {event.location}</p>}{props.proposeQuests&&<button className="ws-btn primary" disabled={busy} onClick={()=>requestPlan({kind:'event',id:event.id})}>Suggest a quest</button>}<p className="ws-hint">Calendar events are commitments, not proof of completed activity.</p></>:<div className="ws-detail-empty">Select an email or event to review it with your Dayling.</div>}
      {proposals.length>0&&<div className="ws-draft"><h4>Suggested quests</h4>{proposals.map((q,i)=><div key={i} className="ws-proposal"><b>{q.title}</b><small>{q.category} · {q.effort} SP · {q.minutes} min</small></div>)}<p className="ws-hint">Nothing is added to your quest list until you review and confirm.</p>{props.reviewQuests&&<button className="ws-btn primary" disabled={busy} onClick={()=>props.reviewQuests!(proposals)}>Review in quest editor</button>}</div>}
     </section>
    </div>
   </>}
   {pending&&<p role="status" className="ws-notice">{pending}</p>}{notice&&<p role="status" className="ws-notice">{notice}</p>}{error&&<p role="alert" className="ws-error">{error}</p>}
   </div>
   <footer className="ws-footer"><span>Private by default · no automatic sends</span><button className="ws-btn" disabled={busy} onClick={onClose}>Back to world</button></footer>
  </section>
 </div>;
}
