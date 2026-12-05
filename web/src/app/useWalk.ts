import { useEffect, useRef, useState, type PointerEvent } from 'react';

const KEYS: Record<string, [number, number]> = {
 ArrowLeft:[-1,0],a:[-1,0],A:[-1,0],ArrowRight:[1,0],d:[1,0],D:[1,0],
 ArrowUp:[0,-1],w:[0,-1],W:[0,-1],ArrowDown:[0,1],s:[0,1],S:[0,1]
};
export type Bounds = {minX:number;maxX:number;minY:number;maxY:number};
type Point=[number,number];
function busy(){
 const el=document.activeElement as HTMLElement|null;
 return !!(el&&(el.tagName==='INPUT'||el.tagName==='TEXTAREA'||el.tagName==='SELECT'||el.isContentEditable))||!!document.querySelector('[role="dialog"],[aria-modal="true"]');
}
function clamp(p:Point,b:Bounds):Point{return [Math.max(b.minX,Math.min(b.maxX,p[0])),Math.max(b.minY,Math.min(b.maxY,p[1]))];}

/** Bounded, interruptible keyboard and point-to-point floor movement. No physics/collision engine. */
export function useWalk(home:Point,bounds:Bounds,speed=150){
 const [pos,setPos]=useState<Point>(home),[moving,setMoving]=useState(false),[dir,setDir]=useState(1),[manual,setManual]=useState(false),[target,setTarget]=useState<Point|null>(null);
 const position=useRef<Point>(home),goal=useRef<Point|null>(null),held=useRef(new Set<string>()),kick=useRef<()=>void>(()=>{});
 const movingRef=useRef(false);
 function movingTo(value:boolean){if(movingRef.current!==value){movingRef.current=value;setMoving(value);}}
 useEffect(()=>{goal.current=null;held.current.clear();setTarget(null);position.current=home;setPos(home);setManual(false);movingTo(false);},[home[0],home[1]]);
 useEffect(()=>{
  let raf=0,last=0;
  const clearGoal=()=>{goal.current=null;setTarget(null);};
  const wake=()=>{if(!raf){last=0;raf=requestAnimationFrame(step);}};
  kick.current=wake;
  function step(t:number){
   const dt=last?Math.min(.05,(t-last)/1000):.016;last=t;
   if(busy()){held.current.clear();clearGoal();}
   let dx=0,dy=0;
   held.current.forEach(k=>{dx+=KEYS[k][0];dy+=KEYS[k][1];});
   dx=Math.sign(dx);dy=Math.sign(dy);
   const [x,y]=position.current;
   let next:Point=[x,y];
   if(dx||dy){
    const n=dx&&dy?Math.SQRT1_2:1;
    next=clamp([x+dx*n*speed*dt,y+dy*n*speed*.7*dt],bounds);
   }else if(goal.current){
    const gx=goal.current[0]-x,gy=(goal.current[1]-y)/.7,dist=Math.hypot(gx,gy);
    const travel=speed*dt;
    if(dist<=travel){next=goal.current;clearGoal();}
    else next=clamp([x+gx/dist*travel,y+gy/dist*travel*.7],bounds);
   }
   const changed=next[0]!==x||next[1]!==y;
   if(changed){position.current=next;setPos(next);setManual(true);if(Math.abs(next[0]-x)>.01)setDir(next[0]>x?1:-1);}
   movingTo(changed&&(!!goal.current||!!held.current.size));
   raf=held.current.size||goal.current?requestAnimationFrame(step):0;
   if(!raf)movingTo(false);
  }
  const down=(e:KeyboardEvent)=>{
   if(!KEYS[e.key]||e.metaKey||e.ctrlKey||e.altKey||busy())return;
   e.preventDefault();clearGoal();held.current.add(e.key);wake();
  };
  const up=(e:KeyboardEvent)=>{held.current.delete(e.key);};
  const clear=()=>{held.current.clear();clearGoal();movingTo(false);};
  window.addEventListener('keydown',down);window.addEventListener('keyup',up);window.addEventListener('blur',clear);
  return()=>{window.removeEventListener('keydown',down);window.removeEventListener('keyup',up);window.removeEventListener('blur',clear);cancelAnimationFrame(raf);kick.current=()=>{};};
 },[bounds.minX,bounds.maxX,bounds.minY,bounds.maxY,speed]);
 function moveTo(point:Point){
  if(busy()||!point.every(Number.isFinite))return;
  const p=clamp(point,bounds);held.current.clear();setManual(true);
  if(window.matchMedia('(prefers-reduced-motion: reduce)').matches){goal.current=null;setTarget(null);position.current=p;setPos(p);movingTo(false);return;}
  goal.current=p;setTarget(p);kick.current();
 }
 return {pos,moving,dir,manual,target,moveTo};
}

/** Convert pointer coordinates to scene units. Ignore the wall and non-primary gestures.
 * Offsets describe the actual sprite foot anchor relative to the movement coordinates. */
export function tapFloor(e:PointerEvent<SVGSVGElement>,walk:ReturnType<typeof useWalk>,minFloorY:number,offsetX=0,offsetY=0){
 if(!e.isPrimary||e.button!==0)return;
 const svg=e.currentTarget,ctm=svg.getScreenCTM();if(!ctm)return;
 try{
  const p=svg.createSVGPoint();p.x=e.clientX;p.y=e.clientY;
  const world=p.matrixTransform(ctm.inverse());
  if(world.y<minFloorY||world.y>svg.viewBox.baseVal.height||world.x<0||world.x>svg.viewBox.baseVal.width)return;
  walk.moveTo([world.x-offsetX,world.y-offsetY]);
 }catch{/* A temporarily hidden stage has no invertible screen matrix. */}
}
