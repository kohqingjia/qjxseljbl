import { useEffect, useRef, useState } from 'react';
import './quest-board.css';

export type QuestCategory = 'study'|'work'|'fitness'|'social'|'food'|'rest'|'chores'|'creative'|'other';
export type QuestReward = { xp:number; attribute:{key:string;name:string;points:number}; extras:{kind:string;label:string}[] };
export type BoardQuest = {id:string;title:string;category:QuestCategory;effort:number;minutes:number;priority:'high'|'medium'|'low';status:'available'|'active'|'done'|'forfeited';day:string;rewardXp:number;note?:string;rewards?:QuestReward;location?:{label?:string;address?:string;placeId?:string}};
export type BoardData = {available:BoardQuest[];inProgress:BoardQuest[];completed:BoardQuest[];forfeited:BoardQuest[]};
type Tab = 'available'|'inProgress'|'completed';
type Props = {board:BoardData;busy:boolean;error:string;name:string;portraitUrl?:string;onClose:()=>void;onSuggest:()=>Promise<void>;onAccept:(q:BoardQuest)=>Promise<string|undefined>;onForfeit:(q:BoardQuest)=>Promise<boolean>;onFinish:(q:BoardQuest)=>void};
const tabs:{key:Tab;label:string}[]=[{key:'available',label:'Available'},{key:'inProgress',label:'In progress'},{key:'completed',label:'Completed'}];
const categoryLabels:Record<QuestCategory,string>={study:'Study',work:'Work',fitness:'Fitness',social:'Social',food:'Food',rest:'Rest',chores:'Chores',creative:'Creative',other:'Everyday'};
const art:Record<QuestCategory,string>={
 study:'M2 3h6v2h2V3h6v12h-6v2H8v-2H2zM4 5v8h4V5zM10 5v8h4V5z',
 work:'M6 2h6v3h5v11H1V5h5zM8 3v2h2V3zM3 7v2h12V7z',
 fitness:'M1 5h3v-2h2v5h6V3h2v2h3v8h-3v2h-2v-5H6v5H4v-2H1z',
 social:'M2 2h5v2h4V2h5v7h-2v2h-2v2h-2v2H8v-2H6v-2H4V9H2z',
 food:'M2 8h14v3h-2v3H4v-3H2zM5 2h2v4H5zM9 1h2v5H9zM13 3h2v3h-2z',
 rest:'M10 1H7v2H4v3H2v6h2v3h4v2h6v-2h3v-3h-5V9H9V5h1z',
 chores:'M2 9h14l-2 7H4zM7 1h4v2h2v6h-2V5H7v4H5V3h2z',
 creative:'M2 4h3V2h8v2h3v8h-3v4H4v-3H2zM4 6h2v2H4zM8 4h2v2H8zM12 6h2v2h-2zM5 10h2v2H5zM10 10h3v3h-3z',
 other:'M8 1h2v5h3v2h4v2h-4v3h-3v4H8v-4H5v-3H1V8h4V6h3z'
};
function Glyph({category}:{category:QuestCategory}){return <svg viewBox="0 0 18 18" width="18" height="18" shapeRendering="crispEdges" fill="currentColor" fillRule="evenodd" aria-hidden="true"><path d={art[category]||art.other}/></svg>}
function duration(n:number){return n>=60?Math.floor(n/60)+'h'+(n%60?' '+n%60+'m':''):n+' min'}
function destination(q:BoardQuest){return [q.location?.label,q.location?.address].filter(Boolean).filter((x,i,a)=>a.indexOf(x)===i).join(', ')}
export default function QuestBoard({board,busy,error,name,portraitUrl,onClose,onSuggest,onAccept,onForfeit,onFinish}:Props){
 const [tab,setTab]=useState<Tab>(board.inProgress.length?'inProgress':'available');
 const [selected,setSelected]=useState<string|null>(null);
 const [query,setQuery]=useState('');
 const [mobileDetail,setMobileDetail]=useState(false);
 const [destinations,setDestinations]=useState<Record<string,string>>({});
 const [forfeitCheck,setForfeitCheck]=useState<string|null>(null);
 const tried=useRef(false);
 const closeButton=useRef<HTMLButtonElement>(null);
 const items=board[tab];
 const filtered=items.filter(q=>[q.title,q.category,q.note,destination(q),destinations[q.id]].some(t=>t?.toLowerCase().includes(query.toLowerCase().trim())));
 const quest=filtered.find(q=>q.id===selected)??filtered[0];
 const qid=quest?.id;
 const location=quest?(destinations[quest.id]??destination(quest)):'';
 const mapsUrl=location.trim()?('https://www.google.com/maps/dir/?'+new URLSearchParams({api:'1',destination:location.trim()}).toString()):'';
 useEffect(()=>{closeButton.current?.focus();},[]);
 useEffect(()=>{if(tab==='available'&&!board.available.length&&!busy&&!tried.current){tried.current=true;void onSuggest();}},[tab,board.available.length,busy,onSuggest]);
 useEffect(()=>{setForfeitCheck(null);},[qid,tab]);
 const switchTab=(t:Tab)=>{setTab(t);setSelected(null);setMobileDetail(false);setForfeitCheck(null);};
 async function accept(q:BoardQuest){const id=await onAccept(q);if(!id)return;if(destinations[q.id]!==undefined)setDestinations(prev=>({...prev,[id]:prev[q.id]}));setTab('inProgress');setQuery('');setSelected(id);setMobileDetail(true);}
 const groups=(Object.keys(categoryLabels) as QuestCategory[]).map(category=>({category,items:filtered.filter(q=>q.category===category)})).filter(g=>g.items.length);
 return <div className="qb-overlay" onMouseDown={e=>{if(e.target===e.currentTarget&&!busy)onClose();}}>
  <section className={'qb-window '+(mobileDetail&&quest?'qb-detail-open':'')} role="dialog" aria-modal="true" aria-labelledby="qb-heading">
   <header className="qb-top"><div className="qb-title"><span className="qb-emblem">!</span><div><h2 id="qb-heading">Quest journal</h2><small>Your adventures await.</small></div></div><button className="qb-close" ref={closeButton} aria-label="Close quest journal" disabled={busy} onClick={onClose}>×</button></header>
   <div className="qb-main">
    <div className="qb-list">
     <div className="qb-tabs" aria-label="Quest status">{tabs.map(t=><button key={t.key} className={tab===t.key?'chosen':''} aria-pressed={tab===t.key} disabled={busy} onClick={()=>switchTab(t.key)}>{t.label}<span>{board[t.key].length}</span></button>)}</div>
     <label className="qb-search"><span aria-hidden="true">⌕</span><input type="search" placeholder="Search quests..." aria-label="Search quests" value={query} onChange={e=>setQuery(e.target.value)}/></label>
     <div className="qb-rows">
      {groups.map(g=><section key={g.category}><h3><Glyph category={g.category}/>{categoryLabels[g.category]} <span>{g.items.length}</span></h3>{g.items.map(q=><button key={q.id} className={'qb-row '+(qid===q.id?'selected':'')} aria-pressed={qid===q.id} onClick={()=>{setSelected(q.id);setMobileDetail(true);}}><span className={'qb-marker '+(q.status==='done'?'complete':'')}>{q.status==='done'?'✓':q.status==='active'?'◆':'!'}</span><span className="qb-row-title">{q.title}<small>{duration(q.minutes)} · {q.effort} SP</small></span><span className="qb-xp">+{q.rewards?.xp??q.rewardXp}</span></button>)}</section>)}
      {!filtered.length&&<div className="qb-empty"><b>{busy&&tab==='available'?'Writing new quests…':query?'No matching quests':tab==='available'?'A fresh page':tab==='inProgress'?'No active quests':'No completed quests yet'}</b><p>{query?'Try another search.':tab==='available'?'Ask '+name+' for new adventures.':tab==='inProgress'?'Accept a quest from Available or talk to '+name+'.':'Finish a real-life quest to fill this journal.'}</p></div>}
     </div>
     <footer className="qb-list-footer">{tab==='available'?<button className="qb-button qb-primary" disabled={busy} onClick={()=>{tried.current=true;void onSuggest();}}>{busy?'Please wait…':'✦ New quests'}</button>:<span>{items.length} {items.length===1?'quest':'quests'}{tab==='completed'&&board.forfeited.length?' · '+board.forfeited.length+' forfeited':''}</span>}</footer>
    </div>
    <div className="qb-detail">
     {quest?<><button className="qb-back" onClick={()=>setMobileDetail(false)}>← All quests</button>
      <div className="qb-quest-banner"><div><span className="qb-kicker">{categoryLabels[quest.category]} quest · {tab==='available'?'Available':tab==='completed'?'Completed':'In progress'}</span><h3>{quest.title}</h3><div className="qb-meta"><span>{quest.effort} SP</span><span>{duration(quest.minutes)}</span><span>{quest.priority} priority</span></div></div><div className="qb-giver"><img src={portraitUrl||'/daylings/pip-portrait.svg'} alt="Quest giver"/><small>{name}</small></div></div>
      <div className="qb-detail-scroll">
       {error&&<div className="qb-error" role="alert">{error}</div>}
       <section className="qb-section"><h4>Quest objective</h4><p>{quest.note||quest.title}</p></section>
       <section className="qb-section"><h4>Rewards <small>{tab==='completed'?'Quest reward':'On completion'}</small></h4><div className="qb-rewards"><div className="qb-reward"><span className="qb-coin">XP</span><div><strong>+{quest.rewards?.xp??quest.rewardXp}</strong><small>Experience</small></div></div>{quest.rewards?.attribute&&<div className="qb-reward"><span className="qb-attribute"><Glyph category={quest.category}/></span><div><strong>+{quest.rewards.attribute.points}</strong><small>{quest.rewards.attribute.name}</small></div></div>}</div>{tab!=='completed'&&quest.rewards?.extras?.map((extra,i)=><div className="qb-extra" key={i}><span aria-hidden="true">{extra.kind==='room'?'◇':'✦'}</span>{extra.label}</div>)}</section>
       {tab!=='completed'&&<section className="qb-section qb-navigation"><h4>Quest navigator <small>Optional</small></h4><label htmlFor="qb-destination">Real-world destination</label><input id="qb-destination" value={location} placeholder="Place name or address" maxLength={180} onChange={e=>setDestinations(p=>({...p,[quest.id]:e.target.value}))}/><p className="qb-hint">Add your destination to open directions. Edits stay in this quest journal session for now.</p>{mapsUrl?<a className="qb-button qb-map" href={mapsUrl} target="_blank" rel="noopener noreferrer">↗ Navigate with Maps</a>:<button className="qb-button qb-map" disabled>Navigate with Maps</button>}</section>}
      </div>
      <footer className="qb-detail-footer">{tab==='available'?<button className="qb-button qb-primary" disabled={busy} onClick={()=>void accept(quest)}>Accept quest</button>:tab==='inProgress'?forfeitCheck===quest.id?<><span>Forfeit with no penalty?</span><button className="qb-button" disabled={busy} onClick={()=>setForfeitCheck(null)}>Keep quest</button><button className="qb-button qb-danger" disabled={busy} onClick={async()=>{if(await onForfeit(quest)){setForfeitCheck(null);setSelected(null);setMobileDetail(false);}}}>Forfeit</button></>:<><button className="qb-button qb-danger" disabled={busy} onClick={()=>setForfeitCheck(quest.id)}>Forfeit</button><button className="qb-button qb-primary" disabled={busy} onClick={()=>onFinish(quest)}>Finish quest</button></>:<span className="qb-done">✓ QUEST COMPLETE</span>}</footer>
     </>:<div className="qb-empty qb-detail-empty"><span className="qb-emblem">!</span><b>Choose your next adventure</b><p>Select a quest to see its objectives, rewards and destination.</p>{error&&<div className="qb-error" role="alert">{error}</div>}</div>}
    </div>
   </div>
  </section>
 </div>
}
