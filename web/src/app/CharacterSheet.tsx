import { useEffect, useRef, useState } from 'react';
import './character-sheet.css';

export type Attribute = { key:string; name:string; points:number; level:number };
export type Achievement = {key:string;name:string;description:string;progress:number;goal:number;unlocked:boolean};
export type CharacterStats = { title:string; attributes:Attribute[]; totals:{xpEarned:number;questsDone:number;questsActive:number;memories:number;rooms:number;daysActive:number;effortPoints:number}; achievements:Achievement[];achievementsUnlocked:number };
type Sprite = {name:string;level:number;xp:number;xpToNext:number};
type Props={sprite:Sprite;stats?:CharacterStats;playerName?:string;avatarUrl?:string;onClose:()=>void;initialTab?:'profile'|'achievements'};

const art:Record<string,string>={
 intellect:'M2 3h5v2h2V3h5v11H9v2H7v-2H2zM4 5v7h3V5zM9 5v7h3V5z',
 career:'M5 1h6v4h4v10H1V5h4zM7 3v2h2V3zM3 7v2h10V7z',
 fitness:'M1 5h2V3h2v4h6V3h2v2h2v6h-2v2h-2V9H5v4H3v-2H1z',
 social:'M2 2h5v2h2V2h5v2h2v5h-2v2h-2v2h-2v2H6v-2H4v-2H2V9H0V4h2z',
 creativity:'M7 1h2v4h3v2h3v2h-3v2H9v4H7v-4H4V9H1V7h3V5h3z',
 wellbeing:'M12 1h2v2h1v5h-2v2h-2v2H9v2H3v2H1v-3h2v-3H2V5h2V3h3v2h3V3h2z',
 first_quest:'M2 3h12v2h-2v8H4V5H2zM6 7v2h2v2h2V9h2V7h-2v2H8V7z',
 first_memory:'M3 2h10v3h2v6h-2v3H3v-3H1V5h2zM5 5v6h6V5z',
 three_in_a_day:'M1 7h3V4h3V1h3v3h3v3h3v3h-3v3h-3v3H7v-3H4v-3H1z',
 big_one:'M0 6h2V3h3v4h6V3h3v3h2v4h-2v3h-3V9H5v4H2v-3H0z',
 collector:'M1 4h14v10H1zM3 2h10v2H3zM3 7v5h10V7zM7 6h2v4H7z',
 pixel_art:'M1 1h14v14H1zM3 3v10h10V3zM5 9h2V6h2v3h2v2H5z',
 new_place:'M2 1h12v14h-2V4H4v11H2zM6 5h5v9H6zM9 9h1v2H9z',
 level_3:'M7 0h2v5h4v2h3v2h-3v2H9v5H7v-5H3V9H0V7h3V5h4z',
 two_days:'M2 3h12v12H2zM4 1h2v4H4zM10 1h2v4h-2zM4 7v6h8V7z',
};
const colors:Record<string,string>={intellect:'#818cb5',career:'#a98dba',fitness:'#79a079',social:'#ce977f',creativity:'#d1ab60',wellbeing:'#83aeb4'};
function Glyph({id,size=25}:{id:string;size?:number}){return <svg width={size} height={size} viewBox="0 0 16 16" shapeRendering="crispEdges" fill="currentColor" fillRule="evenodd" aria-hidden="true"><path d={art[id]||art.creativity}/></svg>;}
function bar(value:number,max:number){return Math.max(0,Math.min(100,max>0?value/max*100:0));}
export function newlyUnlocked(previous?:CharacterStats,next?:CharacterStats):Achievement[]{
 if(!previous||!next)return [];
 const old=new Set(previous.achievements.filter(a=>a.unlocked).map(a=>a.key));
 return next.achievements.filter(a=>a.unlocked&&!old.has(a.key));
}
export function AchievementToast({achievements,onOpen,onClose}:{achievements:Achievement[];onOpen:()=>void;onClose:()=>void}){
 if(!achievements.length)return null;
 return <div className="cs-toast" role="status"><button className="cs-toast-main" onClick={onOpen}><span className="cs-medal"><Glyph id={achievements[0].key}/></span><span><small>Achievement unlocked</small><strong>{achievements[0].name}{achievements.length>1?' +'+(achievements.length-1):''}</strong></span></button><button className="cs-toast-close" onClick={onClose} aria-label="Dismiss achievement">×</button></div>;
}
export default function CharacterSheet({sprite,stats,playerName,avatarUrl,onClose,initialTab='profile'}:Props){
 const [tab,setTab]=useState(initialTab);
 const [failed,setFailed]=useState<string|null>(null);
 const root=useRef<HTMLElement>(null);
 const close=useRef<HTMLButtonElement>(null);
 useEffect(()=>{
  const previous=document.activeElement as HTMLElement|null;
  close.current?.focus();
  const trap=(e:KeyboardEvent)=>{
   if(e.key!=='Tab'||!root.current)return;
   const elements=Array.from(root.current.querySelectorAll<HTMLElement>('button:not([disabled]),a[href],input:not([disabled]),[tabindex="0"]'));
   if(!elements.length)return;
   if(e.shiftKey&&document.activeElement===elements[0]){e.preventDefault();elements[elements.length-1].focus();}
   else if(!e.shiftKey&&document.activeElement===elements[elements.length-1]){e.preventDefault();elements[0].focus();}
  };
  document.addEventListener('keydown',trap);
  return()=>{document.removeEventListener('keydown',trap);previous?.focus();};
 },[]);
 const personal=!!avatarUrl&&avatarUrl!==failed;
 const totals=stats?.totals;
 return <div className="cs-overlay" onClick={e=>{if(e.target===e.currentTarget)onClose();}}>
  <section ref={root} className="cs-window" role="dialog" aria-modal="true" aria-labelledby="cs-title">
   <header className="cs-header"><span className="cs-header-icon"><Glyph id="level_3"/></span><h2 id="cs-title">Character journal</h2><button ref={close} className="cs-close" aria-label="Close character journal" onClick={onClose}>×</button></header>
   <nav className="cs-tabs" aria-label="Character journal sections"><button aria-pressed={tab==='profile'} onClick={()=>setTab('profile')}>Character</button><button aria-pressed={tab==='achievements'} onClick={()=>setTab('achievements')}>Achievements {stats?<span>{stats.achievementsUnlocked}/{stats.achievements.length}</span>:null}</button></nav>
   <div className="cs-content">
   {tab==='profile'?<>
    <div className="cs-profile-grid">
     <div className="cs-player">
      <div className="cs-avatar-stage"><div className="cs-avatar-shadow"/>{personal?<img className="cs-avatar-personal" src={avatarUrl} alt={sprite.name} onError={()=>setFailed(avatarUrl!)}/>:<svg className="cs-avatar-default" viewBox="0 0 112 112" role="img" aria-label={sprite.name}><image href="/daylings/pip-frames.svg" width="896" height="112"/></svg>}</div>
      <div className="cs-player-info"><small>LEVEL {sprite.level}</small><h3>{sprite.name}</h3>{playerName&&<p>{playerName}'s Dayling</p>}<b className="cs-class">{stats?.title??'Adventurer'}</b><div className="cs-xp-line"><span>Experience</span><span>{sprite.xp}/{sprite.xpToNext}</span></div><div className="cs-bar" role="progressbar" aria-label="Level progress" aria-valuemin={0} aria-valuemax={Math.max(1,sprite.xpToNext)} aria-valuenow={Math.min(sprite.xp,sprite.xpToNext)}><i style={{width:bar(sprite.xp,sprite.xpToNext)+'%'}}/></div></div>
     </div>
     <div className="cs-attributes"><h3>Lifestyle attributes</h3><p>Grow through confirmed quests and memories.</p>{stats?.attributes.map(a=><div key={a.key} className="cs-attribute" style={{'--cs-accent':colors[a.key]||'#92a782'} as React.CSSProperties}><span className="cs-attribute-icon"><Glyph id={a.key} size={20}/></span><div className="cs-attribute-body"><div><strong>{a.name}</strong><small>Lv. {a.level}</small></div><div className="cs-bar" role="progressbar" aria-label={a.name+' progress to next attribute level'} aria-valuemin={0} aria-valuemax={5} aria-valuenow={a.points%5}><i style={{width:bar(a.points%5,5)+'%'}}/></div></div><span className="cs-points">{a.points}<small>pts</small></span></div>)}{!stats&&<p className="cs-empty">Character attributes are not available yet. Reopen after your world loads.</p>}</div>
    </div>
    {totals&&<section className="cs-totals"><h3>Adventure record</h3><div className="cs-total-grid">{[{name:'Total XP',n:totals.xpEarned},{name:'Quests done',n:totals.questsDone},{name:'Memories',n:totals.memories},{name:'Rooms',n:totals.rooms},{name:'Days active',n:totals.daysActive},{name:'Effort points',n:totals.effortPoints}].map(x=><div key={x.name}><strong>{x.n.toLocaleString()}</strong><small>{x.name}</small></div>)}</div></section>}
    <button className="cs-view-achievements" onClick={()=>setTab('achievements')}><Glyph id="collector" size={20}/><span>View achievements</span><b>›</b></button>
   </>:<section className="cs-achievements"><div className="cs-collection-title"><div><h3>Milestone collection</h3><p>Little things worth celebrating.</p></div>{stats&&<strong>{stats.achievementsUnlocked}/{stats.achievements.length}</strong>}</div>{stats?<div className="cs-achievement-grid">{stats.achievements.map(a=><article key={a.key} className={'cs-achievement '+(a.unlocked?'is-unlocked':'is-locked')}><span className="cs-medal"><Glyph id={a.key} size={30}/></span><div><h4>{a.name}</h4><p>{a.description}</p><div className="cs-ach-progress"><div className="cs-bar" role="progressbar" aria-label={a.name} aria-valuemin={0} aria-valuemax={Math.max(1,a.goal)} aria-valuenow={Math.min(a.progress,a.goal)}><i style={{width:bar(a.progress,a.goal)+'%'}}/></div><small>{a.progress}/{a.goal}</small></div><small className="cs-ach-status">{a.unlocked?'✓ Unlocked':'Not yet unlocked'}</small></div></article>)}</div>:<p className="cs-empty">Achievements are not available yet.</p>}</section>}
   </div>
   <footer className="cs-footer"><span>Progress from your real life</span><button onClick={onClose}>Back to world</button></footer>
  </section>
 </div>;
}
