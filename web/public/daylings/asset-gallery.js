const $ = id => document.getElementById(id);
const names = ['Idle','Blink','Listening','Mouth open','Walk A','Walk B','Celebrate','Sleep'];
const sequences = {idle:[0,0,0,0,1,0],walk:[4,5],talk:[0,3,3,0],listen:[2],celebrate:[0,6,6,0],sleep:[7]};
let frame=0, timer=null, cursor=0;
const buttons=[];
function showFrame(i){
  frame=i; $('active-frame').style.backgroundPosition=-(168*i)+'px 0';
  $('active-frame').setAttribute('aria-label','Pip — '+names[i]);
  $('frame-caption').textContent='Frame '+i+' — '+names[i];
  buttons.forEach((b,j)=>b.setAttribute('aria-pressed',String(j===i)));
}
function stop(){if(timer!==null)clearInterval(timer);timer=null;$('play').textContent='Play';$('play').setAttribute('aria-pressed','false');}
function tick(){const seq=sequences[$('animation').value];showFrame(seq[cursor++%seq.length]);}
names.forEach((name,i)=>{
 const button=document.createElement('button');button.className='frame-button';button.type='button';button.setAttribute('aria-label','Frame '+i+' '+name);
 const art=document.createElement('span');art.className='sprite-frame';art.style.backgroundPosition=-(56*i)+'px 0';art.setAttribute('aria-hidden','true');
 const label=document.createElement('span');label.textContent=name;button.append(art,label);
 button.addEventListener('click',()=>{stop();showFrame(i);});buttons.push(button);$('frames').append(button);
});
showFrame(0);
$('animation').addEventListener('change',()=>{stop();cursor=0;tick();});
$('play').addEventListener('click',()=>{if(timer!==null){stop();return;}cursor=0;tick();timer=setInterval(tick,$('animation').value==='idle'?450:180);$('play').textContent='Pause';$('play').setAttribute('aria-pressed','true');});
document.addEventListener('visibilitychange',()=>{if(document.hidden)stop();});

const roomPath='/daylings/room-reference.svg';
const fallback=[{name:'pip-frames.svg',path:'/daylings/pip-frames.svg',source:'public',type:'image'},{name:'room-reference.svg',path:roomPath,source:'public',type:'image'}];
const cropViews=[['window','Sunny window'],['wall-art','Botanical picture'],['memory-shelf','Memory shelf'],['bed','Bed'],['desk','Desk & laptop'],['rug','Rug'],['plant','Potted plant']].map(([id,name])=>({name,path:roomPath+'#'+id,type:'image',source:'Room reference crop',category:'furniture',crop:true}));
let assets=[],active='all',requestId=0;
function group(a){
 if(a.category)return a.category;
 const n=(a.name+' '+a.path).toLowerCase();
 if(/sprite|pip-frames|character|avatar|walkcycle|portrait/.test(n))return 'characters';
 if(/furniture|decor|tile|chair|desk|plant|bed|shelf|rug|table/.test(n))return 'furniture';
 if(/room|realm|background|landscape|world/.test(n))return 'rooms';
 if(/souvenir|collectible|memory/.test(n))return 'memories';
 return 'media';
}
function sameOrigin(path){
 if(typeof path!=='string'||!path.startsWith('/')||path.startsWith('//'))return null;
 try{const u=new URL(path,location.origin);return u.origin===location.origin?u:null;}catch{return null;}
}
function element(tag,className,value){const el=document.createElement(tag);if(className)el.className=className;if(value!==undefined)el.textContent=value;return el;}
function link(label,path,download=false){const a=element('a','',label);const u=sameOrigin(path);if(!u)return null;a.href=u.href;if(download)a.download='';else{a.target='_blank';a.rel='noopener';}return a;}
function renderCard(a,index){
 const card=element('article','asset-card'), art=element('div','art-preview'), info=element('div','asset-info');
 const path=sameOrigin(a.path);
 if(a.type==='image'&&path){const img=element('img');img.src=path.href;img.alt=a.name;img.loading='lazy';img.addEventListener('error',()=>art.replaceChildren(element('span','muted','Preview unavailable')));art.append(img);}
 else if((a.type==='audio'||a.type==='video')&&path){const media=element(a.type);media.controls=true;media.preload='none';media.src=path.href;art.append(media);}
 else if(a.type==='font'&&path){const sample=element('span','font-preview','Aa · 123');art.append(sample);if('FontFace'in window){const font=new FontFace('GalleryFont'+index,'url('+JSON.stringify(path.href)+')');font.load().then(f=>{document.fonts.add(f);sample.style.fontFamily=f.family;}).catch(()=>{});}}
 else art.append(element('span','emoji',a.emoji||'—'));
 info.append(element('span','asset-type',a.source+' · '+a.type),element('h3','',a.name));
 if(a.path)info.append(element('span','asset-path',a.path));
 if(a.note)info.append(element('p','muted',a.note));
 if(path){const actions=element('div','asset-actions');const open=link('Open ↗',a.path);if(open)actions.append(open);if(!a.crop){const download=link('Download',a.path,true);if(download)actions.append(download);}info.append(actions);}
 card.append(art,info);return card;
}
function render(){
 const search=$('search').value.trim().toLowerCase();
 const matches=assets.filter(a=>(active==='all'||group(a)===active)&&(a.name+' '+(a.path||'')+' '+(a.source||'')).toLowerCase().includes(search));
 const cards=matches.map(renderCard);
 $('assets').replaceChildren(...(cards.length?cards:[element('div','empty','No assets match this filter.')]));
 $('status').textContent=matches.length+' shown · '+assets.length+' available entries'+loadNote;
}
let loadNote='';
async function load(){
 const request=++requestId;$('refresh').disabled=true;$('status').textContent='Refreshing asset catalog…';
 let files=[],memories=[],notes=[];
 try{
   const res=await fetch('./asset-catalog.json',{cache:'no-store'});if(!res.ok)throw Error();
   const data=await res.json();if(!Array.isArray(data.items))throw Error();
   files=data.items.filter(a=>a&&typeof a.name==='string'&&sameOrigin(a.path)&&['image','audio','video','font'].includes(a.type));
 }catch{files=fallback;notes.push('build catalog unavailable; showing known assets');}
 try{
   const player=localStorage.getItem('daylings-player');
   if(player){
     const response=await fetch('/api/state?player='+encodeURIComponent(player),{cache:'no-store'});
     if(!response.ok)throw Error();
     const state=await response.json();
     memories=(Array.isArray(state.memories)?state.memories:[]).map(m=>({
       name:String(m.title||'Memory'),path:sameOrigin(m.souvenir?.imageUrl)?.pathname ? m.souvenir.imageUrl : null,
       emoji:m.souvenir?.emoji||'★',category:'memories',type:m.souvenir?.imageUrl?'image':'collectible',
       source:'Your memory',note:m.souvenir?.label||'Standard collectible'
     }));
   }
 }catch{notes.push('personal souvenirs unavailable');}
 if(request!==requestId)return;
 const hasRoom=files.some(a=>a.path===roomPath);
 assets=[...files,...(hasRoom?cropViews:[]),...memories];loadNote=notes.length?' · '+notes.join('; '):'';
 $('refresh').disabled=false;render();
}
$('tabs').addEventListener('click',e=>{const button=e.target.closest('button[data-filter]');if(!button)return;active=button.dataset.filter;for(const b of $('tabs').querySelectorAll('button'))b.setAttribute('aria-pressed',String(b===button));render();});
$('search').addEventListener('input',render);$('refresh').addEventListener('click',load);
void load();
