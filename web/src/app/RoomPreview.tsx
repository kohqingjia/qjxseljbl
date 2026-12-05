import { useEffect, useRef, useState } from 'react';
import { AvatarSprite } from './Onboarding';
import { RoomAmbience, WindowScene } from './WorldLayer';
import { useAvatarUrl } from './playerStore';
import { useWalk, tapFloor } from './useWalk';
import { HomeDecor, type HomeGrowth } from './LivingWorld';

const HOME_BOUNDS = { minX: 40, maxX: 640, minY: 205, maxY: 300 };

export type SpriteMood = 'idle' | 'listening' | 'talking' | 'celebrating';

// The 112px cells in the shared transparent atlas are reused in the game
// and asset workbench; the model audio meter controls the mouth frame.
function Pip({ mood, audioLevel, spot, keyWalking=false, keyDir=0 }: { mood: SpriteMood; audioLevel: number; spot: string; keyWalking?: boolean; keyDir?: number }) {
  const prevSpot=useRef(spot);
  const [autoWalking,setWalking]=useState(false);
  const [autoDirection,setDirection]=useState(1);
  const walking=autoWalking||keyWalking;
  const direction=keyDir||autoDirection;
  const [tick,setTick]=useState(0);
  const avatar=useAvatarUrl();
  useEffect(()=>{
    const timer=window.setInterval(()=>setTick(v=>(v+1)%60),180);
    return ()=>window.clearInterval(timer);
  },[]);
  useEffect(()=>{
    const from=prevSpot.current;prevSpot.current=spot;
    if(from===spot)return;
    setDirection(spotPosition(spot)[0]<spotPosition(from)[0]?-1:1);
    if(window.matchMedia('(prefers-reduced-motion: reduce)').matches)return;
    setWalking(true);
    const timer=window.setTimeout(()=>{setWalking(false);setDirection(1);},1100);
    return ()=>window.clearTimeout(timer);
  },[spot]);
  const frame=mood==='celebrating'?6:walking?4+tick%2:mood==='talking'?(audioLevel>.035?3:0):mood==='listening'?2:tick%24===23?1:0;
  return <g transform={direction<0?'translate(112 0) scale(-1 1)':undefined}>
    {avatar?<AvatarSprite url={avatar} mood={mood} walking={walking}/>:
    <svg width="112" height="112" viewBox={(frame*112)+' 0 112 112'} overflow="hidden">
      <image href="/daylings/pip-frames.svg" width="896" height="112" style={{imageRendering:'pixelated'}}/>
    </svg>}
  </g>;
}

export function spotPosition(spot: string): [number, number] {
  return spot === 'desk' ? [448, 235] : spot === 'bed' ? [180, 232] : spot === 'shelf' ? [408, 214] : [305, 246];
}

export default function RoomPreview({ mood, spot = 'room', audioLevel = 0, growth }: { mood: SpriteMood; spot?: string; audioLevel?: number; growth?: HomeGrowth }) {
  const walk = useWalk(spotPosition(spot), HOME_BOUNDS);
  const position = walk.pos;
  return <svg className="room-art lw-walkable" onPointerDown={e=>tapFloor(e,walk,279,59,108)} viewBox="0 0 720 440" preserveAspectRatio="xMidYMid meet" role="img" aria-label="Pip, a human chibi adventurer in a cosy pixel-art room with a sunny window, desk, books, plants and a memory shelf">
    <defs>
      <pattern id="wall" width="40" height="40" patternUnits="userSpaceOnUse"><rect width="40" height="40" fill="#cad7ba"/><path d="M0 0H40M0 0V40" stroke="#b4c3a4" strokeWidth="1" opacity=".42"/><rect x="20" y="19" width="2" height="2" fill="#abbf9a" opacity=".5"/></pattern>
      <pattern id="floor" width="84" height="30" patternUnits="userSpaceOnUse"><rect width="84" height="30" fill="#dfbd91"/><path d="M0 29H84M42 0V29" stroke="#c49c71" strokeWidth="2" opacity=".65"/><path d="M7 9H28M54 19H75" stroke="#eed2ac" strokeWidth="3" opacity=".7"/></pattern>
      <clipPath id="window-clip"><rect x="70" y="62" width="174" height="119"/></clipPath>
    </defs>
    <rect width="720" height="440" fill="#f0e6cc"/>
    <rect x="21" y="22" width="678" height="258" rx="4" fill="url(#wall)"/>
    <path d="M21 264H699V280H21Z" fill="#a3b48f"/>
    <path d="M21 278H699L720 440H0Z" fill="url(#floor)"/>
    <path d="M21 22H699V34H21Z" fill="#e3ead6"/>
    <path d="M21 34H30V264H21ZM690 34H699V264H690Z" fill="#b1c09f"/>
    {/* Sunny window */}
    <g shapeRendering="crispEdges">
      <rect x="54" y="48" width="205" height="150" fill="#667e60" opacity=".22"/>
      <rect x="59" y="44" width="196" height="148" fill="#745b42"/>
      <rect x="64" y="49" width="186" height="137" fill="#f4ddb0"/>
      <g clipPath="url(#window-clip)">
        <WindowScene/>
      </g>
      <rect x="151" y="56" width="8" height="128" fill="#f7e5c0"/>
      <rect x="70" y="116" width="174" height="8" fill="#f7e5c0"/>
      <rect x="49" y="187" width="215" height="10" fill="#8e6c4c"/><rect x="49" y="187" width="215" height="4" fill="#d4aa76"/>
      <path d="M49 49H78V89H70V150H57V108H49Z M237 49H266V108H258V150H245V89H237Z" fill="#f5e7c6"/>
      <path d="M58 52H65V132H58ZM249 52H256V132H249Z" fill="#e5cc9d"/>
      <rect x="47" y="40" width="219" height="5" fill="#806548"/>
    </g>
    {/* Framed botanical */}
    <g shapeRendering="crispEdges">
      <rect x="312" y="63" width="62" height="78" fill="#879d7c" opacity=".3"/>
      <rect x="306" y="57" width="62" height="78" fill="#8d6b4b"/><rect x="311" y="62" width="52" height="68" fill="#fbefcf"/>
      <path d="M335 118V81H340V118ZM335 96H326V88H335ZM340 103H351V95H340ZM335 112H324V103H335Z" fill="#7f9d6c"/>
      <rect x="322" y="118" width="29" height="4" fill="#d0b184"/>
    </g>
    {/* Memory shelf */}
    <g shapeRendering="crispEdges">
      <rect x="432" y="112" width="222" height="9" fill="#76563e" opacity=".2"/>
      <rect x="425" y="105" width="230" height="10" fill="#936b4b"/><rect x="425" y="103" width="230" height="5" fill="#c99966"/>
      <path d="M440 113V127H448V113ZM633 113V127H641V113Z" fill="#8c694a"/>
      <rect x="441" y="76" width="15" height="27" fill="#8c9e72"/><rect x="457" y="69" width="15" height="34" fill="#ca966c"/><rect x="474" y="80" width="12" height="23" fill="#f1d08c"/>
      <rect x="442" y="81" width="13" height="3" fill="#e2e5b5"/><rect x="458" y="74" width="13" height="3" fill="#e6bd8f"/>
    </g>
    {/* Bed */}
    <g shapeRendering="crispEdges">
      <path d="M41 242H216V328H41Z" fill="#a7805c" opacity=".23"/>
      <rect x="44" y="216" width="24" height="111" fill="#916c4a"/><rect x="48" y="211" width="16" height="9" fill="#ce9d6b"/>
      <rect x="59" y="230" width="157" height="75" fill="#805c42"/><rect x="65" y="236" width="146" height="58" fill="#fff0d2"/>
      <rect x="71" y="243" width="44" height="38" fill="#e2d6bb"/><rect x="74" y="241" width="41" height="34" fill="#faf1dd"/>
      <rect x="116" y="236" width="95" height="62" fill="#91ad88"/><path d="M116 244H211V250H116ZM116 270H211V276H116Z" fill="#b9cba7"/>
      <path d="M140 236H145V298H140ZM183 236H188V298H183Z" fill="#779971" opacity=".7"/>
      <rect x="59" y="299" width="157" height="11" fill="#b68a60"/><rect x="67" y="310" width="9" height="17" fill="#805c42"/><rect x="199" y="310" width="9" height="17" fill="#805c42"/>
    </g>
    {/* Desk, laptop and stool */}
    <g shapeRendering="crispEdges">
      <rect x="487" y="247" width="184" height="11" fill="#7d5a41" opacity=".25"/>
      <rect x="491" y="212" width="167" height="13" fill="#986c48"/><rect x="487" y="207" width="175" height="10" fill="#d2a372"/>
      <rect x="495" y="225" width="11" height="80" fill="#916b4d"/><rect x="641" y="225" width="11" height="80" fill="#916b4d"/>
      <rect x="506" y="227" width="135" height="8" fill="#b98a62"/>
      <rect x="533" y="157" width="73" height="45" fill="#546b59"/><rect x="538" y="162" width="63" height="35" fill="#b8d5cc"/>
      <rect x="543" y="167" width="21" height="4" fill="#f1ecd2"/><path d="M543 176H590V180H543ZM543 186H578V190H543Z" fill="#779f96"/>
      <path d="M530 201H609V207H530Z" fill="#7b9181"/>
      <rect x="616" y="189" width="18" height="18" fill="#edcf91"/><rect x="634" y="193" width="6" height="9" fill="#d5a665"/><rect x="619" y="192" width="12" height="3" fill="#9a724a"/>
      <path d="M506 181H522V186H506ZM511 186H517V207H511Z" fill="#efc56f"/><rect x="503" y="174" width="23" height="7" fill="#e3ad50"/>
      <rect x="552" y="272" width="52" height="13" fill="#9c7755"/><rect x="548" y="268" width="60" height="10" fill="#d5ab7f"/>
      <rect x="555" y="285" width="8" height="34" fill="#8d694d"/><rect x="592" y="285" width="8" height="34" fill="#8d694d"/>
    </g>
    {/* Rug and plant */}
    <g shapeRendering="crispEdges">
      <path d="M255 326H466L486 341V402H232V341Z" fill="#a8735e" opacity=".16"/>
      <path d="M262 317H454L476 337V391H240V337Z" fill="#bd866f"/>
      <path d="M268 324H448L468 342V383H248V342Z" fill="#e2b69b"/>
      <path d="M277 331H439L460 348V376H256V348Z" fill="#f0cfb3"/>
      <path d="M280 353H436V358H280ZM307 366H409V371H307Z" fill="#d7a38b"/>
      <path d="M242 390V400H248V390ZM260 390V400H266V390ZM450 390V400H456V390ZM468 390V400H474V390Z" fill="#d6a48b"/>
      <rect x="666" y="302" width="25" height="8" fill="#9d7759"/><path d="M662 278H695V304H688V314H669V304H662Z" fill="#bb8060"/>
      <rect x="668" y="283" width="21" height="23" fill="#d9986f"/>
      <path d="M677 280V238H682V280ZM677 263H662V251H653V239H670V250H677ZM682 257H695V247H704V233H690V246H682ZM677 243H670V226H679V215H688V233H682V243Z" fill="#628f63"/>
      <path d="M661 240H667V249H661ZM690 236H696V245H690Z" fill="#91b77e"/>
    </g>
    {growth&&<HomeDecor {...growth}/>}
    <RoomAmbience/>
    {walk.target&&<ellipse className="lw-walk-marker" cx={walk.target[0]+59} cy={walk.target[1]+108} rx="15" ry="6" fill="none" stroke="#536e50" strokeWidth="2"/>}
    <g className="sprite-position" style={{transform: `translate(${position[0] - 14}px, ${position[1] - 31}px) scale(1.3)`, transition: walk.manual ? 'none' : undefined}}><Pip mood={mood} audioLevel={audioLevel} spot={spot} keyWalking={walk.moving} keyDir={walk.manual ? walk.dir : 0}/></g>
    <g opacity=".9" fill="#f8e6b2"><rect x="270" y="219" width="4" height="4"/><rect x="283" y="231" width="3" height="3"/><rect x="414" y="195" width="4" height="4"/></g>
  </svg>;
}
