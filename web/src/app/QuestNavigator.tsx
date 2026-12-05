import { useState } from 'react';
import './quest-navigator.css';

export type QuestLocation = {label?:string;address?:string;placeId?:string};
type Props = {location?:QuestLocation|null;disabled?:boolean;onDestinationChange?:(value:string)=>void};

/** The user chooses the destination. Maps handles origin/permission itself. */
export function questDirectionsUrl(destination:string,placeId?:string):string|null {
  const value=destination.trim();
  if(!value)return null;
  const params=new URLSearchParams({api:'1',destination:value});
  if(placeId?.trim())params.set('destination_place_id',placeId.trim());
  return 'https://www.google.com/maps/dir/?'+params.toString();
}
function labelOf(location?:QuestLocation|null){
  return [location?.label,location?.address].filter(Boolean).filter((v,i,a)=>a.indexOf(v)===i).join(', ');
}
function Pin(){return <svg viewBox="0 0 24 24" width="22" height="22" fill="currentColor" fillRule="evenodd" shapeRendering="crispEdges" aria-hidden="true"><path d="M8 2h8v2h3v3h2v8h-3v3h-3v3h-2v2h-2v-2H9v-3H6v-3H3V7h2V4h3zM9 7v6h6V7z"/></svg>;}
function Arrow(){return <svg viewBox="0 0 20 20" width="19" height="19" fill="currentColor" shapeRendering="crispEdges" aria-hidden="true"><path d="M10 2h8v8h-3V7h-2v2h-2v2H9v2H7v2H4v-3h2v-2h2V8h2V6h2V5h-2z"/></svg>;}
/**
 * Key this component by the selected quest ID so destination drafts do not leak
 * between quests. onDestinationChange can retain a draft across Accept (ID changes).
 * A draft is not a persisted or verified place until a backend contract supports it.
 */
export default function QuestNavigator({location,disabled=false,onDestinationChange}:Props){
 const [draft,setDraft]=useState<string|null>(null);
 const saved=labelOf(location);
 const destination=draft??saved;
 const placeId=draft===null||destination.trim()===saved.trim()?location?.placeId:undefined;
 const url=questDirectionsUrl(destination,placeId);
 return <section className="qn" aria-label="Quest Navigator">
   <div className="qn-head"><span className="qn-icon"><Pin/></span><div><h3>Quest navigator</h3><small>Real-world destination · Optional</small></div></div>
   <label className="qn-label">Where are you heading?<input type="text" autoComplete="off" maxLength={180} placeholder="Place name or address" value={destination} disabled={disabled} onChange={e=>{setDraft(e.target.value);onDestinationChange?.(e.target.value);}}/></label>
   <p className="qn-copy">{draft!==null?'Destination edit is temporary until saved by the quest board.':'Only navigate to a place you have confirmed.'}</p>
   {url&&!disabled?<a className="qn-action" href={url} target="_blank" rel="noopener noreferrer"><Arrow/> Navigate with Maps</a>:<button className="qn-action" disabled><Arrow/> Navigate with Maps</button>}
   <small className="qn-privacy">Maps handles directions. Travelling does not automatically complete a quest.</small>
 </section>;
}
