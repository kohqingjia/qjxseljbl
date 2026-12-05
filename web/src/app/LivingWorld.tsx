import {useState, useEffect} from 'react';
import './living-world.css';

type Attribute={key:string;name:string;points:number;level:number};
export type HomeGrowth={level:number;theme?:string;attributes?:Attribute[];memoryCount?:number};
const ink='#594a3b',sage='#91ad88',wood='#b88c63',cream='#f8e8c6',gold='#e9b23c';
type PetRoam={x:number;y:number;flip:boolean;moving:boolean;dur:number};
// Pet origin is its top-left; feet sit ~(26,24) below it, so these bounds keep the feet inside x 90-630, y 345-415.
function usePetRoam():PetRoam{
 const [s,setS]=useState<PetRoam>({x:430,y:367,flip:false,moving:false,dur:0});
 useEffect(()=>{
  if(typeof window==='undefined'||window.matchMedia?.('(prefers-reduced-motion: reduce)').matches)return;
  let x=430,y=367,flip=false,t:ReturnType<typeof setTimeout>;
  const walk=()=>{
   const nx=Math.round(64+Math.random()*540),ny=Math.round(321+Math.random()*70);
   const dur=Math.max(.4,Math.hypot(nx-x,ny-y)/35);
   if(nx!==x)flip=nx<x;
   x=nx;y=ny;
   setS({x,y,flip,moving:true,dur});
   t=setTimeout(()=>{setS({x,y,flip,moving:false,dur:0});t=setTimeout(walk,1000+Math.random()*3000);},dur*1000);
  };
  t=setTimeout(walk,1000+Math.random()*3000);
  return ()=>clearTimeout(t);
 },[]);
 return s;
}
export function HomeDecor({level,theme='study_nook',attributes=[],memoryCount=0}:HomeGrowth){
 const pet=[...attributes].filter(a=>a.level>=2).sort((a,b)=>b.points-a.points)[0];
 const roam=usePetRoam();
 return <g aria-hidden="true" pointerEvents="none" shapeRendering="crispEdges">
  {/* Keep the left floor corner clear of the seven furniture slots and portal row. */}
  <g transform="translate(102 49)"><rect x="-79" y="-5" width="18" height="44" fill="#8d6b4b"/><rect x="-76" y="-2" width="12" height="38" fill="#f4e6c6"/><path d="M-73 29V12H-70V29M-73 17H-77V13H-73M-70 24H-65V20H-70" fill="#789870"/></g>
  <g transform="translate(122 341)">
   {theme==='study_nook'?<><rect x="0" y="12" width="48" height="46" fill={ink}/><rect x="4" y="15" width="40" height="18" fill={wood}/><rect x="4" y="36" width="40" height="18" fill={wood}/>{[0,1,2,3].map((i)=><rect key={i} x={7+i*9} y="18" width="7" height="15" fill={['#879aaf','#b98b73','#e3c68c',sage][i]}/>)}<rect x="8" y="39" width="29" height="4" fill={cream}/></>:theme==='active_den'?<><rect x="2" y="38" width="56" height="16" fill="#638b83"/><rect x="5" y="40" width="50" height="11" fill="#97b6a8"/><path d="M7 15h9v6h20v-6h9v18h-9v-6H16v6H7z" fill={ink}/><rect x="9" y="18" width="5" height="12" fill="#91acb4"/><rect x="38" y="18" width="5" height="12" fill="#91acb4"/></>:theme==='cosy_lounge'?<><path d="M4 29h5V18h9v-6h23v7h9v13h6v20H0V32h4z" fill={ink}/><path d="M5 34h7V22h10v-6h15v8h9v12h5v11H5z" fill="#c98975"/><path d="M10 39h36v5H10z" fill="#e2aa8e"/></>:theme==='makers_loft'?<><path d="M12 1h3v44h-4v11H7V45z M37 1h4v44h5v11h-4V46H37z M23 38h5v20h-5z" fill={wood}/><rect x="5" y="5" width="45" height="34" fill={ink}/><rect x="8" y="8" width="39" height="28" fill={cream}/><path d="M11 32V22l10-8 11 13 10-5v10z" fill={sage}/><rect x="36" y="11" width="7" height="7" fill={gold}/></>:theme==='builders_studio'?<><rect x="0" y="23" width="55" height="33" fill={ink}/><rect x="3" y="26" width="49" height="27" fill="#9daaa0"/><rect x="6" y="29" width="19" height="4" fill={cream}/><rect x="7" y="37" width="43" height="4" fill={wood}/><rect x="18" y="9" width="24" height="14" fill="#596e75"/><rect x="21" y="12" width="18" height="8" fill="#add0c6"/></>:theme==='garden_room'?<>{[0,1].map(i=><g key={i} transform={'translate('+(i*29)+' '+(i?8:0)+')'}><path d="M12 32V5h4v27M12 15H3V7h9zM16 22h9V12h-9z" fill="#749867"/><path d="M3 30h23v14h-4v7H7v-7H3z" fill="#b78365"/><rect x="6" y="32" width="17" height="3" fill="#d8aa80"/></g>)}</>:null}
  </g>
  {level>=2&&<g className="lw-fairy">{Array.from({length:9},(_,i)=><g key={i} transform={'translate('+(278+i*17)+' '+(40+Math.round(Math.sin(i/8*Math.PI)*12))+')'}><rect width="5" height="6" fill={i%2?cream:gold}/><rect x="1" y="1" width="3" height="3" fill="#fff6b4"/></g>)}<path d="M280 38Q346 67 419 38" fill="none" stroke="#927651" strokeWidth="2"/></g>}
  {level>=3&&<g transform="translate(385 57)"><rect width="34" height="44" fill={ink}/><rect x="3" y="3" width="28" height="38" fill={cream}/><path d="M6 33V21l7-7 7 9 8-10v20z" fill={sage}/><rect x="23" y="7" width="5" height="5" fill={gold}/></g>}
  {level>=4&&<g transform="translate(198 353)"><rect x="0" y="0" width="23" height="25" fill="#8baba0" opacity=".65"/><rect y="20" width="23" height="5" fill={wood}/><path d="M10 21V6h3v15M10 12H4V8h6zM13 16h6v-5h-6z" fill="#5d9265"/><rect x="2" y="2" width="3" height="18" fill="#dce8d9"/></g>}
  {memoryCount>=5&&<g transform="translate(382 100)"><rect width="33" height="4" fill={wood}/><rect x="3" y="5" width="27" height="16" fill={ink}/><rect x="6" y="8" width="21" height="10" fill="#e8c16b"/><text x="16.5" y="16" fontSize="8" fill={ink} textAnchor="middle">5+</text></g>}
  <g style={{transform:'translate('+roam.x+'px,'+roam.y+'px)',transition:roam.dur?'transform '+roam.dur+'s linear':'none'}}><ellipse cx="25" cy="22" rx="24" ry="5" fill="#655441" opacity=".23"/><g transform={roam.flip?'translate(52 0) scale(-1 1)':undefined}><g className={roam.moving?'lw-pet lw-pet-walk':'lw-pet'}><Pet kind={pet?pet.key:'fitness'}/></g></g></g>
 </g>;
}
function Pet({kind}:{kind:string}){
 const color=kind==='intellect'?'#ad987d':kind==='fitness'?'#dcaa78':kind==='social'?'#e6c49c':kind==='creativity'?'#91b680':kind==='career'?'#a5b7ad':'#baa38b';
 return <g>
 {kind==='intellect'?<path d="M8 3h8v5h18V3h8v30H8z" fill={ink}/>:kind==='creativity'?<path d="M5 15h5V6h12v5h12V6h12v9h5v17H5z" fill={ink}/>:<path d="M4 15h7V5h9v9h12V5h9v10h7v17H4z" fill={ink}/>}
 <path d="M8 16h36v12h-5v5H13v-5H8z" fill={color}/>{kind==='intellect'&&<><rect x="11" y="12" width="14" height="12" fill={cream}/><rect x="27" y="12" width="14" height="12" fill={cream}/></>}
 <rect x="16" y="17" width="4" height="5" fill={ink}/><rect x="32" y="17" width="4" height="5" fill={ink}/><rect x="24" y="24" width="5" height="3" fill="#91644b"/>
 {kind==='social'&&<><rect x="8" y="16" width="8" height="9" fill="#b77c5c"/><rect x="37" y="27" width="6" height="5" fill="#848a86"/></>}
 {kind==='creativity'&&<path d="M16 4h18v4H16zM13 8h25v4H13z" fill="#b66f62"/>}
 </g>;
}
type HotspotProps={disabled?:boolean;onFocus:()=>void;onJournal:()=>void;onReflect:()=>void;onMail:()=>void;onCamera:()=>void};
export function HomeHotspots({disabled,onFocus,onJournal,onReflect,onMail,onCamera}:HotspotProps){
 const spots=[{x:571,y:179,label:'Focus',title:'Laptop — co-working focus',action:onFocus,glyph:'▶'},{x:470,y:96,label:'Journal',title:'Shelf — memory journal',action:onJournal,glyph:'▤'},{x:124,y:264,label:'Reflect',title:'Bed — reflect on today',action:onReflect,glyph:'☾'},{x:632,y:232,label:'Mail',title:'Desk — mailbox and calendar',action:onMail,glyph:'✉'}];
 return <div className="lw-hotspots" aria-label="Interactive room objects">{spots.map(p=><button key={p.label} type="button" className="lw-hotspot" style={{left:p.x/7.2+'%',top:p.y/4.4+'%'}} aria-label={p.title} title={p.title} disabled={disabled} onClick={p.action}><span aria-hidden="true">{p.glyph}</span><b>{p.label}</b></button>)}</div>;
}
export function FocusEncounter({effort,progress,running,finished}:{effort:number;progress:number;running:boolean;finished:boolean}){
 const remaining=Math.max(0,Math.min(100,Math.round(100*(1-progress))));
 return <div className={'lw-encounter'+(running?' active':'')+(finished?' clear':'')} role="img" aria-label={finished?'Focus challenge completed':'Focus challenge: '+remaining+' percent remaining'}>
 <svg viewBox="0 0 100 74" width="110" shapeRendering="crispEdges" aria-hidden="true">
 <ellipse cx="50" cy="65" rx="36" ry="5" fill="#536744" opacity=".22"/>
 <g className="lw-slime"><path d="M24 12h10V6h32v6h10v12h10v12h8v22H6V36h8V24h10z" fill="#455e46"/><path d="M27 17h11v-6h24v6h11v12h9v11h7v13H11V40h8V29h8z" fill={finished?'#dfbd69':'#a6bf85'}/><path d="M26 20h14v7H26zM21 32h8v5h-8z" fill="#dce5b8"/><rect x="33" y="34" width="8" height="10" fill="#455e46"/><rect x="61" y="34" width="8" height="10" fill="#455e46"/><path d={finished?'M43 45h15v3h-3v3h-9v-3h-3z':'M45 47h11v4H45z'} fill="#455e46"/></g>
 {running&&<g className="lw-spark" fill="#e9b23c"><path d="M10 8h4v8h8v4h-8v8h-4v-8H2v-4h8z"/><path d="M88 4h3v6h6v3h-6v6h-3v-6h-6v-3h6z"/></g>}
 </svg><strong>{finished?'Focus challenge cleared':'Tangled-task slime · '+effort+' EP'}</strong><div className="lw-hp"><i style={{width:remaining+'%'}}/></div><small>{finished?'Log your time, then confirm the quest separately.':'Focus HP '+remaining+'% · based on timer progress'}</small></div>;
}
export function RewardChest({xp,stamp}:{xp:number;stamp:number}){
 const [visible,setVisible]=useState(false);
 useEffect(()=>{setVisible(true);const t=window.setTimeout(()=>setVisible(false),2200);return()=>window.clearTimeout(t);},[stamp]);
 if(!visible||xp<=0)return null;
 return <div className="lw-chest" role="status" aria-label={'Quest reward: '+xp+' XP'}><svg viewBox="0 0 96 70" width="90" shapeRendering="crispEdges" aria-hidden="true"><g className="lw-chest-art"><path d="M13 19h70v39H13z" fill={ink}/><path d="M17 33h62v21H17z" fill="#b88151"/><path d="M17 23h62v10H17z" fill="#e6bc75"/><path d="M17 39h62v5H17z" fill="#81583c"/><path d="M26 33h5v21h-5zM65 33h5v21h-5z" fill={gold}/><rect x="43" y="34" width="11" height="13" fill="#f4d183"/><rect x="47" y="37" width="3" height="7" fill={ink}/></g><g className="lw-spark" fill={gold}><path d="M7 9h3v6h6v3h-6v6H7v-6H1v-3h6zM82 1h4v7h7v4h-7v7h-4v-7h-7V8h7zM44 2h3v5h5v3h-5v5h-3v-5h-5V7h5z"/></g></svg><b>+{xp} XP</b><small>Quest reward</small></div>;
}
