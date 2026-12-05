import { useEffect, useState, type FormEvent } from 'react';
import RoomPreview, { type SpriteMood } from './RoomPreview';

type Quest = { id: string; title: string; category: string; points: number; minutes: number; done: boolean };
type Memory = { id: string; title: string; description: string };
type IconName = 'room' | 'quest' | 'memory' | 'mic' | 'spark' | 'plus' | 'check' | 'arrow' | 'close' | 'leaf' | 'clock' | 'moon';
const initialQuests: Quest[] = [
  {id:'q1',title:'Finish my assignment',category:'Study',points:5,minutes:120,done:false},
  {id:'q2',title:'Go to the gym',category:'Movement',points:3,minutes:60,done:false},
  {id:'q3',title:'Dinner with friends',category:'Social',points:1,minutes:90,done:false},
];
const startingXP = 60;
const xpPerPoint = 10;
const memoryXP = 20;

function Icon({name,size=20}:{name:IconName;size?:number}) {
  const paths: Record<IconName, React.ReactNode> = {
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
function estimate(title:string,index:number): Quest {
  const study = /assign|study|exam|code|project|work/i.test(title);
  const movement = /gym|run|walk|sport|exercise/i.test(title);
  const social = /dinner|friend|lunch|meet/i.test(title);
  return {id:'preview-'+index+'-'+Date.now(),title:title.trim(),category:study?'Study':movement?'Movement':social?'Social':'Everyday',points:study?5:movement?3:social?1:2,minutes:study?120:movement?60:social?90:30,done:false};
}
function duration(n:number) { return n>=60 ? (Math.floor(n/60)+'h'+(n%60?' '+n%60+'m':'')) : n+'m'; }

export default function App() {
  const [quests,setQuests] = useState<Quest[]>(initialQuests);
  const [memories,setMemories] = useState<Memory[]>([]);
  const [mood,setMood] = useState<SpriteMood>('idle');
  const [panel,setPanel] = useState<'live'|'memory'|null>(null);
  const [draft,setDraft] = useState('Finish my assignment, go to the gym, and have dinner with friends');
  const [proposal,setProposal] = useState<Quest[]|null>(null);
  const [memoryTitle,setMemoryTitle] = useState('');
  const [memoryNote,setMemoryNote] = useState('');
  const [message,setMessage] = useState('A little progress is still progress. What adventure shall we go on today?');
  const [active,setActive] = useState<'room'|'quests'|'memories'>('room');
  const [celebrateCount,setCelebrateCount] = useState(0);
  const xp = startingXP + quests.filter(q=>q.done).reduce((sum,q)=>sum+q.points*xpPerPoint,0)+memories.length*memoryXP;
  const level = 1+Math.floor(xp/100);
  const completed = quests.filter(q=>q.done).length;
  const points = quests.reduce((sum,q)=>sum+q.points,0);
  const earned = quests.filter(q=>q.done).reduce((sum,q)=>sum+q.points,0);
  const minutes = quests.reduce((sum,q)=>sum+q.minutes,0);
  const date = new Intl.DateTimeFormat('en',{weekday:'long',month:'long',day:'numeric'}).format(new Date());

  useEffect(()=>{
    if (mood !== 'celebrating') return;
    const timeout = window.setTimeout(()=>setMood('idle'),2500);
    return ()=>window.clearTimeout(timeout);
  },[mood,celebrateCount]);
  useEffect(()=>{
    if (!panel) return;
    const close = (e:KeyboardEvent)=>{if(e.key==='Escape'){setPanel(null);setMood('idle');}};
    window.addEventListener('keydown',close);
    return ()=>window.removeEventListener('keydown',close);
  },[panel]);

  function go(section:'room'|'quests'|'memories') {
    setActive(section);
    document.getElementById(section)?.scrollIntoView({behavior:'smooth',block:'start'});
  }
  function celebrate(text:string) { setMessage(text);setMood('celebrating');setCelebrateCount(x=>x+1); }
  function openLive() { setProposal(null);setPanel('live');setMood('listening'); }
  function closePanel() { setPanel(null);setMood('idle'); }
  function toggleQuest(q:Quest) {
    setQuests(prev=>prev.map(item=>item.id===q.id?{...item,done:!item.done}:item));
    if (!q.done) celebrate('You did it! +'+q.points*xpPerPoint+' XP. Look at us growing!');
    else setMessage('No worries. We can come back to this quest later.');
  }
  function createProposal(e:FormEvent) {
    e.preventDefault();
    const titles=draft.split(/[,;\n]+|\s+and\s+/i).map(s=>s.trim().replace(/^and\s+/i,'').replace(/^I need to\s+/i,'')).filter(Boolean).slice(0,6);
    if (!titles.length) return;
    setProposal(titles.map((t,i)=>estimate(t.charAt(0).toUpperCase()+t.slice(1),i)));
    setMood('talking');
  }
  function confirmProposal() {
    if (!proposal) return;
    setQuests(prev=>[...prev.filter(q=>q.done),...proposal]);setPanel(null);
    celebrate('Our adventure is planned! Let’s take it one little quest at a time.');
  }
  function saveMemory(e:FormEvent) {
    e.preventDefault();const title=memoryTitle.trim();
    if (!title) return;
    if (memories.some(m=>m.title.toLowerCase()===title.toLowerCase())) return;
    setMemories(prev=>[{id:String(Date.now()),title,description:memoryNote.trim()||'A little moment worth keeping.'},...prev]);
    setMemoryTitle('');setMemoryNote('');setPanel(null);
    celebrate('A new memory for our shelf! +20 XP for living a little.');
  }

  return <div className="app">
    <aside className="sidebar">
      <button className="brand" onClick={()=>go('room')} aria-label="Daylings home">
        <span className="brand-icon"><Icon name="leaf" size={25}/></span>
        <span>daylings<span className="brand-period">.</span><small>YOUR LITTLE WORLD</small></span>
      </button>
      <div className="sidebar-content">
        <p className="nav-label">PLAY & GROW</p>
        <nav aria-label="Main navigation">
          {([{id:'room',label:'My room',icon:'room'},{id:'quests',label:'Daily quests',icon:'quest'},{id:'memories',label:'Memories',icon:'memory'}] as const).map(n=><button key={n.id} onClick={()=>go(n.id)} className={'nav-item '+(active===n.id?'active':'')} aria-current={active===n.id?'page':undefined}><Icon name={n.icon}/>{n.label}<span className="nav-dot"/></button>)}
        </nav>
        <div className="side-note"><span className="tiny-spark"><Icon name="spark" size={16}/></span><p>Small days.<br/>Big little adventures.</p><small>Make room for the things that matter.</small></div>
      </div>
      <div className="sidebar-footer"><span className="preview-dot"/><div><b>Design preview</b><small>Local mock data · no AI calls</small></div></div>
    </aside>

    <main className="main-content">
      <header className="topbar"><div><div className="overline"><Icon name="leaf" size={14}/> A NEW LITTLE DAY</div><h1>Good to see you, adventurer.</h1><p>{date} <span className="separator">·</span> Let's grow something good today.</p></div><div className="top-level"><span className="level-icon"><Icon name="spark" size={22}/></span><div><small>YOUR DAYLING</small><strong>Level {level}</strong></div><span className="level-xp">{xp%100}/100 XP</span></div></header>

      <div className="dashboard-grid">
        <section id="room" className="room-section" aria-labelledby="room-heading">
          <div className="section-heading"><div><div className="eyebrow">01 / YOUR WORLD</div><h2 id="room-heading">Home sweet home.</h2></div><span className="soft-tag"><span className="sun-dot"/> Daytime</span></div>
          <div className="room-card">
            <div className="room-scene">
              <RoomPreview mood={mood} memoryCount={memories.length}/>
              <div className="room-label"><span className="room-label-dot"/> Mochi's room</div>
              <div className="room-level">LV. {level}</div>
              <div className="room-progress"><span style={{width:(xp%100)+'%'}}/></div>
            </div>
            <div className="room-dialogue">
              <div className="avatar"><svg viewBox="0 0 32 32" aria-hidden="true" shapeRendering="crispEdges"><path d="M4 5h6v5h12V5h6v16h-4v6H8v-6H4z" fill="#9a674a"/><path d="M6 7h4v6h12V7h4v13h-4v5H10v-5H6z" fill="#e6a36d"/><path d="M9 19h14v6H9z" fill="#fff0cf"/><path d="M10 14h3v3h-3zm9 0h3v3h-3zM15 20h2v2h-2z" fill="#44382c"/></svg></div>
              <div className="speech"><div className="speech-name">MOCHI <span>· {mood==='celebrating'?'Celebrating!':'Your little companion'}</span></div><p aria-live="polite">{message}</p></div>
            </div>
            <div className="room-actions"><button className="primary-button" onClick={openLive}><Icon name="mic" size={19}/> Talk to Mochi <span className="button-tag">PREVIEW</span></button><button className="secondary-button" onClick={()=>{setMemoryTitle('');setMemoryNote('');setPanel('memory');}}><Icon name="plus" size={19}/> Log a moment</button></div>
          </div>
          <div className="below-room"><span><Icon name="spark" size={16}/> Your real life is the adventure.</span><span>Every little thing counts.</span></div>
        </section>

        <section id="quests" className="quest-section" aria-labelledby="quest-heading">
          <div className="section-heading"><div><div className="eyebrow">02 / TODAY</div><h2 id="quest-heading">Daily quests.</h2></div><button className="icon-button" title="Plan quests" aria-label="Plan quests" onClick={openLive}><Icon name="plus"/></button></div>
          <div className="quest-card">
            <div className="quest-progress"><div><span className="eyebrow">YOUR DAILY SPRINT</span><strong>{completed}<span>/{quests.length}</span></strong><small>quests completed</small></div><span className="progress-medal"><Icon name="leaf" size={29}/></span></div>
            <div className="bar-track"><span style={{width:quests.length?(completed/quests.length*100)+'%':'0%'}}/></div>
            <div className="sprint-meta"><span>{earned}/{points} story points</span><span><Icon name="clock" size={13}/> {duration(minutes)} estimated</span></div>
            <div className="task-list">{quests.map(q=><div className={'task '+(q.done?'done':'')} key={q.id}>
              <button className="task-check" aria-label={(q.done?'Undo ':'Complete ')+q.title} aria-pressed={q.done} onClick={()=>toggleQuest(q)}>{q.done?<Icon name="check" size={18}/>:<span/>}</button>
              <div className="task-copy"><strong>{q.title}</strong><small><span className={'category-dot '+q.category.toLowerCase()}/>{q.category} · {duration(q.minutes)}</small></div>
              <div className="task-points"><b>{q.points}</b><small>SP</small></div>
            </div>)}</div>
            <button className="text-button" onClick={openLive}><Icon name="spark" size={16}/> Plan with Mochi <Icon name="arrow" size={16}/></button>
          </div>
          <div className="tip-card"><div className="tip-icon"><Icon name="moon" size={22}/></div><div><strong>Rest is part of the quest.</strong><p>Your world grows with experiences, not just completed tasks.</p></div></div>
        </section>
      </div>

      <section id="memories" className="memories-section" aria-labelledby="memory-heading">
        <div className="section-heading"><div><div className="eyebrow">03 / LITTLE TREASURES</div><h2 id="memory-heading">Memory shelf.</h2><p>Moments from your world, kept in ours.</p></div><button className="secondary-button small" onClick={()=>setPanel('memory')}><Icon name="plus" size={16}/> Add memory</button></div>
        <div className="memory-grid">{memories.length?memories.map(m=><article className="memory-card" key={m.id}><span className="memory-art"><Icon name="spark" size={28}/></span><div><h3>{m.title}</h3><p>{m.description}</p><small>Standard preview collectible · +{memoryXP} XP</small></div></article>):<div className="memory-empty"><span className="memory-art"><Icon name="memory" size={28}/></span><div><h3>A shelf full of possibilities.</h3><p>Log a meal, an adventure or a moment worth remembering.</p></div><button className="text-button" onClick={()=>setPanel('memory')}>Make a memory <Icon name="arrow" size={16}/></button></div>}</div>
      </section>
      <footer>Made for little moments. <span>DAYLINGS / PREVIEW BUILD</span></footer>
    </main>

    {panel&&<div className="modal-backdrop" onClick={closePanel}><section className="modal" role="dialog" aria-modal="true" aria-labelledby="modal-heading" onClick={e=>e.stopPropagation()}>
      <button className="icon-button modal-close" aria-label="Close dialog" onClick={closePanel}><Icon name="close"/></button>
      {panel==='live'?<>
        <div className="modal-icon"><Icon name="mic" size={29}/></div><div className="eyebrow">GEMINI 4 LIVE · INTEGRATION PENDING</div><h2 id="modal-heading">What's our adventure?</h2><p className="modal-intro">In the live version, Mochi will listen and reply in its own voice. For now, try the local text-based preview.</p>
        <form onSubmit={createProposal}><label htmlFor="standup">What would you like to do today?</label><textarea id="standup" value={draft} onChange={e=>{setDraft(e.target.value);setProposal(null);setMood('listening');}} rows={3} required autoFocus/><button className="primary-button full" type="submit"><Icon name="spark" size={18}/> Preview today's plan</button></form>
        {proposal&&<div className="proposal"><div className="eyebrow">LOCAL SAMPLE ESTIMATES</div>{proposal.map(q=><div className="proposal-row" key={q.id}><span>{q.title}</span><small>{duration(q.minutes)} · {q.points} SP</small></div>)}<button className="secondary-button full" onClick={confirmProposal}>Confirm these quests <Icon name="check" size={17}/></button></div>}
      </>:<>
        <div className="modal-icon"><Icon name="memory" size={28}/></div><div className="eyebrow">A LITTLE LIFE MOMENT</div><h2 id="modal-heading">Keep this memory.</h2><p className="modal-intro">Everyday experiences deserve a place in your little world.</p>
        <form onSubmit={saveMemory}><label htmlFor="memory-title">What happened?</label><input id="memory-title" value={memoryTitle} onChange={e=>setMemoryTitle(e.target.value)} required placeholder="Dinner with friends" autoFocus/><label htmlFor="memory-note">A little detail (optional)</label><textarea id="memory-note" value={memoryNote} onChange={e=>setMemoryNote(e.target.value)} rows={3} placeholder="The ramen was amazing."/><p className="modal-note">+20 XP · local preview only. Photo souvenirs will connect to the real memory flow later.</p><button className="primary-button full" disabled={memories.some(m=>m.title.toLowerCase()===memoryTitle.trim().toLowerCase())} type="submit">Save to my shelf <Icon name="spark" size={18}/></button></form>
      </>}
    </section></div>}
  </div>;
}
