/** Personal sprint calculations. Quest.day is the acceptance/creation date, not completion. */
export type SprintQuest = {id:string;title:string;category:string;effort:number;minutes:number;status:string;day:string;completedAt?:string|null;actualMinutes?:number|null};
export type SprintHistoryRow = {start:string;end:string;completedPoints:number;observed:boolean};
const dateOnly=(s:string)=>/^\d{4}-\d{2}-\d{2}$/.test(s)?s:'';
export function singaporeDay(now=new Date()):string {return new Date(now.getTime()+8*60*60*1000).toISOString().slice(0,10);}
export function weekWindow(now=new Date()){
 const day=singaporeDay(now);
 const start=new Date(day+'T00:00:00Z');start.setUTCDate(start.getUTCDate()-((start.getUTCDay()+6)%7));
 const end=new Date(start);end.setUTCDate(end.getUTCDate()+6);
 return {start:start.toISOString().slice(0,10),end:end.toISOString().slice(0,10),today:day};
}
export function cohortProgress(quests:SprintQuest[],now=new Date()){
 const week=weekWindow(now);
 const all=quests.filter(q=>dateOnly(q.day)&&q.day>=week.start&&q.day<=week.end&&['active','done','forfeited'].includes(q.status));
 const sum=(rows:SprintQuest[])=>rows.reduce((n,q)=>n+Math.max(0,q.effort||0),0);
 const active=all.filter(q=>q.status==='active'),done=all.filter(q=>q.status==='done'),forfeited=all.filter(q=>q.status==='forfeited');
 const scope=sum(all),completed=sum(done),remaining=sum(active),dropped=sum(forfeited);
 const backlog=quests.filter(q=>q.status==='active'&&!all.some(a=>a.id===q.id));
 return {...week,all,active,done,forfeited,backlog,scope,completed,remaining,dropped,percent:scope?Math.round(completed/scope*100):0,remainingMinutes:active.reduce((n,q)=>n+Math.max(0,q.minutes||0),0)};
}
/** Only fully observed CLOSED weeks supplied by a verified backend qualify as velocity history. */
export function measuredVelocity(history:SprintHistoryRow[],today:string){
 const rows=history.filter(r=>r.observed&&dateOnly(r.start)&&dateOnly(r.end)&&r.end<today&&Number.isFinite(r.completedPoints)&&r.completedPoints>=0)
  .sort((a,b)=>b.end.localeCompare(a.end)).filter((r,i,a)=>a.findIndex(x=>x.start===r.start)===i).slice(0,4).reverse();
 return {rows,average:rows.length?Math.round(rows.reduce((n,r)=>n+r.completedPoints,0)/rows.length*10)/10:null};
}
export function elapsedSeconds(session:{elapsed:number;startedAt:number|null;duration:number},now:number){
 return Math.max(0,Math.min(session.duration,session.elapsed+(session.startedAt===null?0:Math.max(0,(now-session.startedAt)/1000))));
}

/** Server-owned contract in AGENTS.md -> Weekly sprint. */
export type SprintSummary = {
 id:string; start:string; end:string; today:string; daysLeft:number;
 committed:boolean; goal:string|null; budgetMinutes:number|null; committedAt:string|null;
 committedPoints:number|null; scopePoints:number; completedPoints:number; remainingPoints:number; percent:number;
 remainingMinutes:number; plannedMinutes:number; focusMinutes:number;
 activeQuestIds:string[]; completedQuestIds:string[]; carryOverQuestIds:string[];
 days:{date:string;completedPoints:number;future:boolean}[];
 estimateAccuracy:{samples:number;estimatedMinutes:number;actualMinutes:number;ratio:number|null}|null;
 history:{id:string;start:string;end:string;goal:string|null;committedPoints:number;completedPoints:number}[];
 velocity:{pointsPerWeek:number;sprintsObserved:number}|null; velocityNote:string|null;
};
export type SprintRetro = {summary:string;workloadAdjustment:string;estimateAdjustment:string;nextGoal:string;suggestedPoints:number};
