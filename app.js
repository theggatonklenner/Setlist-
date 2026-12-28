import {STAGES,SETS,MIDNIGHT,OPEN,CLOSE,fmt} from './sets.js';
const $=q=>document.querySelector(q),$$=q=>document.querySelectorAll(q);
const esc=t=>String(t).replace(/[&<>"']/g,c=>'&#'+c.charCodeAt(0)+';');
const clean=n=>String(n).replace(/[~!\p{C}]/gu,'').trim().slice(0,20);
const store=(k,v)=>{try{if(v===undefined)return JSON.parse(localStorage.getItem(k)||'null');localStorage.setItem(k,JSON.stringify(v))}catch{return null}};
const range=x=>fmt(x.s)+'–'+fmt(x.e),byId=i=>SETS.find(s=>s.id===i),over=(a,b)=>Math.min(a.e,b.e)-Math.max(a.s,b.s);
const y=m=>`calc(var(--h)*${(m-OPEN)/60})`,clock=()=>(Date.now()-MIDNIGHT)/6e4,plural=(n,w)=>`${n} ${w}${n===1?'':'s'}`;
const COL=['#1a1512','#2b5a4c','#2b4a7a','#7a4a12','#5b3a6b','#4a545c'];

let picks=new Set((store('dgxxl-picks')||[]).filter(byId)),keep=new Set(store('dgxxl-keep')||[]),lead=store('dgxxl-lead')||10;
let {me,friends}=store('dgxxl-crew')||{me:{id:Math.random().toString(36).slice(2,8).padEnd(6,'0'),name:''},friends:[]};
let live=[],hour=OPEN+240,stage=-1,undo,timer,told=new Set;
const saveCrew=()=>store('dgxxl-crew',{me,friends});saveCrew();
const mask=ids=>SETS.reduce((n,s,i)=>ids.has(s.id)?n+2**i:n,0),unmask=v=>SETS.filter((_,i)=>Math.floor(v/2**i)%2).map(s=>s.id);
const sorted=ids=>SETS.filter(s=>ids.has(s.id)).sort((a,b)=>a.s-b.s||a.e-b.e),mine=()=>sorted(picks);
const everyone=()=>[...live,...friends.filter(f=>!live.some(l=>l.pid===f.id))],going=id=>everyone().filter(f=>f.picks.includes(id));
const badge=(n,c)=>`<span class="av" style="background:${c}">${esc([...n][0].toUpperCase())}</span>`;
const av=f=>badge(f.name,COL[Math.max(0,everyone().findIndex(e=>e.id===f.id))%6]);
const stack=w=>w.length?`<span class="who">${w.slice(0,w.length>3?2:3).map(av).join('')}${w.length>3?`<span class="av" style="background:#6b6058">+${w.length-2}</span>`:''}</span>`:'';

/* Toast and sheet */
function say(t,label,fn){const b=$('#toast button');$('#toast span').textContent=t;b.hidden=!fn;b.textContent=label||'';b.onclick=()=>{$('#toast').hidden=true;fn()};$('#toast').hidden=true;void $('#toast').offsetWidth;$('#toast').hidden=false;clearTimeout(timer);timer=setTimeout(()=>$('#toast').hidden=true,5000)}
const dlg=$('#dlg');let onAct={};
function sheet(title,body,acts){dlg.querySelector('h2').textContent=title;dlg.querySelector('ol').innerHTML=body;onAct=acts;
  dlg.querySelector(':scope>.act').innerHTML=Object.keys(acts).map((k,i)=>`<button${i?'':' class="go"'}>${k}</button>`).join('');if(!dlg.open)dlg.showModal();dlg.scrollTop=0}
dlg.querySelector(':scope>.act').onclick=e=>{const f=onAct[e.target.textContent];if(f&&f()!==false)dlg.close()};
dlg.onclick=e=>{if(e.target===dlg)dlg.close()};
dlg.addEventListener('keydown',e=>{if(e.key==='Enter'&&e.target.matches('input')){e.preventDefault();dlg.querySelector(':scope>.act button').click()}});
const row=(s,x='')=>`<button class="it g${s.g} ${x}" data-set="${s.id}"><time>${fmt(s.s)}<small>to ${fmt(s.e)}pm</small></time><div><b>${s.name}</b>${STAGES[s.g]}</div>${stack(going(s.id))}</button>`;
const planList=ids=>sorted(ids).map(s=>`<li>${row(s)}</li>`).join('')||'<li>No sets picked yet.</li>';
function details(id){const s=byId(id),w=going(id),q=encodeURIComponent(s.name);
  sheet(s.name,`<li class="g${s.g}"><p class="big">${STAGES[s.g]}, ${range(s)}pm</p>${s.note?`<p>${s.note}</p>`:''}</li>${w.length?`<li class="ppl">${w.map(f=>`<span>${av(f)}${esc(f.name)}</span>`).join('')}</li>`:''}<li class="act"><a href="https://open.spotify.com/search/${q}" target="_blank" rel="noopener">Find on Spotify</a><a href="https://www.youtube.com/results?search_query=${q}" target="_blank" rel="noopener">Find on YouTube</a></li>`,
    {[picks.has(id)?'Remove from my plan':'Add to my plan']:()=>toggle(id),Close:()=>{}})}
document.addEventListener('click',e=>{const b=e.target.closest('[data-set]');if(b)details(b.dataset.set)});

/* Picks */
const app=window.app={esc,clean,say,sheet,av,STAGES,send,dlg:()=>dlg,planList:v=>planList(new Set(unmask(v))),
  get name(){return me.name},get pid(){return me.id},get mask(){return mask(picks)},get lead(){return lead},
  setName(n){me.name=clean(n);$('#name').value=me.name;saveCrew();drawCrew()},setMask(v){picks=new Set(unmask(v));store('dgxxl-picks',[...picks]);draw()},
  setLive(l){live=l.map(m=>({...m,name:clean(m.name)||'Friend',picks:unmask(m.mask)}));draw();return live}};
const change=()=>{store('dgxxl-picks',[...picks]);draw();app.onchange?.()};
function setPicks(p,msg){const old=picks;picks=p;change();say(msg,'Undo',()=>{picks=old;change()})}
function toggle(id){const s=byId(id),p=new Set(picks);if(p.delete(id))return setPicks(p,`${s.name} removed`);
  p.add(id);picks=p;change();const c=mine().filter(o=>o!==s&&over(o,s)>0);say(c.length?`Clashes with ${c.map(x=>x.name).join(', ')}`:`${s.name} added`,'Details',()=>details(id))}

/* Line-up */
$('#stages .cols').innerHTML='<button data-g="-1">All</button>'+STAGES.map((n,g)=>`<button class="g${g}" data-g="${g}">${n}</button>`).join('');
$('#stages').onclick=e=>{if(e.target.dataset.g){const g=+e.target.dataset.g;stage=g===stage?-1:g;draw();scrollTo(0,0)}};
$('#grid').innerHTML=[...Array(9)].map((_,i)=>`<div class="hr" style="top:${y(OPEN+i*60)}">${i+2}</div>`).join('')
+'<div class="cols"><span></span>'+STAGES.map((n,g)=>`<div class="g${g}">`+SETS.filter(s=>s.g===g).map(s=>`<button class="set${s.big?' big':''}" data-id="${s.id}" style="top:${y(s.s)};height:calc(var(--h)*${(s.e-s.s)/60} - 4px)"><span>${range(s)}</span><b>${s.name}</b>${s.note?`<i>${s.note}</i>`:''}</button>`).join('')+'</div>').join('')+'</div><div id="now" hidden></div>';
$('#grid').onclick=e=>{const b=e.target.closest('.set');if(b)toggle(b.dataset.id)};
$('#one').onclick=e=>{const i=e.target.closest('.tog')?.dataset.id;if(i)toggle(i)};

/* Drawing */
function draw(){const m=mine(),bad=s=>m.some(o=>o!==s&&over(o,s)>0);
  $('#stages').classList.toggle('all',stage<0);$$('#stages button').forEach(b=>b.setAttribute('aria-pressed',+b.dataset.g===stage));$('#grid').hidden=stage>=0;$('#one').hidden=stage<0;
  $$('.set').forEach(b=>{const s=byId(b.dataset.id),on=picks.has(s.id),c=on&&bad(s),w=going(s.id);b.querySelector('.who')?.remove();b.insertAdjacentHTML('beforeend',stack(w));
    b.setAttribute('aria-pressed',on);b.classList.toggle('bad',c);b.setAttribute('aria-label',`${s.name}, ${STAGES[s.g]}, ${range(s)}pm${c?', clashes with another pick':''}${w.length?', also picked by '+w.map(f=>f.name).join(', '):''}`)});
  if(stage>=0)$('#one').innerHTML=SETS.filter(s=>s.g===stage).map(s=>{const on=picks.has(s.id);return `<div class="li g${s.g}${on?' on':''}"><button class="inf" data-set="${s.id}"><b>${s.name}</b><span>${range(s)}pm${s.note?', '+s.note:''}</span>${stack(going(s.id))}</button><button class="tog" data-id="${s.id}" aria-pressed="${on}" aria-label="${on?'Remove':'Add'} ${s.name}">${on?'✓':'+'}</button></div>`}).join('');
  const em=$('#t-plan em');em.hidden=!m.length;em.textContent=m.length;$('#planacts').hidden=!m.length;
  const t=clock();let html='',end=0;
  m.forEach((s,i)=>{if(i&&s.s-end>0)html+=`<p class="gap">${s.s-end>=60?plural(Math.floor((s.s-end)/60),'hour')+((s.s-end)%60?` ${(s.s-end)%60} min`:''):s.s-end+' min'} free</p>`;
    m.slice(0,i).filter(p=>over(p,s)>0).forEach(p=>{const k=p.id+'|'+s.id;if(!keep.has(k))html+=`<div class="clash"><b>Clash for ${over(p,s)} min</b>${p.name} and ${s.name}<div class="act"><button data-drop="${s.id}">Keep ${p.name}</button><button data-drop="${p.id}">Keep ${s.name}</button><button data-both="${k}">Do both</button></div></div>`});
    html+=row(s,t>=s.e?'past':t>=s.s?'on':'');end=Math.max(end,s.e)});
  $('#order').innerHTML=html||'<div class="empty"><h2>Build your day</h2><p>Pick the sets you want to see and they line up here in order, with clashes sorted.</p><button class="go" id="pickgo">Choose sets</button></div>';
  drawCrew();tick()}
$('#order').onclick=e=>{const{drop,both}=e.target.dataset;if(e.target.id==='pickgo')show('times');if(drop){const p=new Set(picks);p.delete(drop);setPicks(p,`${byId(drop).name} removed`)}if(both){keep.add(both);store('dgxxl-keep',[...keep]);draw()}};
function tick(){const m=clock(),on=m>=OPEN&&m<CLOSE,d=Math.ceil(-m/1440),my=mine(),cur=my.filter(s=>s.s<=m&&s.e>m),nx=my.find(s=>s.s>m);
  let k='DG XXL Sydney',b,u=my.length?`You start at ${fmt(my[0].s)}pm with ${my[0].name}, ${STAGES[my[0].g]}`:'Sydney Showground, first sets at 2pm',bar,num;
  if(m<0){b=d===1?'Tomorrow':d;num=d>1}
  else if(m<OPEN){const l=Math.ceil(OPEN-m);b=l>=60?`${Math.floor(l/60)} hr ${l%60} min`:`${l} min`;k='First sets in'}
  else if(!on)b='That\'s a wrap',u='Hope it was a good one.';
  else if(cur.length){k='On now';b=cur.map(s=>s.name).join(' / ');u=cur.map(s=>STAGES[s.g]).join(' / ')+(nx?`. Next: ${nx.name}, ${fmt(nx.s)}pm, ${STAGES[nx.g]}`:'');bar=(m-cur[0].s)/(cur[0].e-cur[0].s)}
  else if(nx){k=`Next, in ${Math.ceil(nx.s-m)} min`;b=nx.name;u=`${STAGES[nx.g]}, ${range(nx)}pm`}
  else b=my.length?'You\'re done':'On now',u=my.length?'No more picks tonight.':'Pick a set to see what\'s next.';
  $('#kick').textContent=k;$('#big').textContent=b;$('#big').className=num?'num':'';if(num)$('#big').insertAdjacentHTML('beforeend','<small>days to go</small>');$('#sub').textContent=u;$('#bar').hidden=!bar;$('#bar i').style.width=(bar||0)*100+'%';
  $('#now').hidden=!on;if(on)$('#now').style.top=y(m);
  my.filter(s=>s.s>m&&s.s-m<=lead&&!told.has(s.id)).forEach(s=>{told.add(s.id);say(`${s.name} in ${Math.ceil(s.s-m)} min, ${STAGES[s.g]}`);navigator.vibrate?.(200)});return on}

/* Crew page */
function drawCrew(){const left=$('#hrs').scrollLeft;
  $('#hrs').innerHTML=[...Array(18)].map((_,i)=>OPEN+i*30).map(t=>`<button data-t="${t}" aria-pressed="${t===hour}">${fmt(t)}pm</button>`).join('');$('#hrs').scrollLeft=left;
  const self={name:me.name||'You',self:1,picks:[...picks]},all=[self,...everyone()],face=p=>p.self?badge(p.name,'#b8210e'):av(p),chip=p=>`<span>${face(p)}${esc(p.name)}</span>`;
  const at=(p,s)=>s&&p.picks.includes(s.id),on=STAGES.map((_,g)=>SETS.find(s=>s.g===g&&s.s<=hour&&s.e>hour));
  $('#where').innerHTML=STAGES.map((n,g)=>{const s=on[g],w=all.filter(p=>at(p,s));return `<div class="stage g${g}"><b>${n}</b><p>${s?s.name:'Nothing on'}</p>${w.length?`<div class="ppl">${w.map(chip).join('')}</div>`:''}</div>`}).join('')
    +(w=>w.length?`<div class="stage"><p>Free</p><div class="ppl">${w.map(chip).join('')}</div></div>`:'')(all.filter(p=>!on.some(s=>at(p,s))));
  const top=SETS.map(s=>({s,w:all.filter(p=>at(p,s))})).filter(x=>x.w.length>1).sort((a,b)=>b.w.length-a.w.length||a.s.s-b.s.s).slice(0,5);
  $('#favs').hidden=!top.length;$('#favs div').innerHTML=top.map(({s,w})=>`<button class="fav g${s.g}" data-set="${s.id}"><span><b>${s.name}</b><small>${range(s)}pm, ${STAGES[s.g]}</small></span><span class="who">${w.slice(0,4).map(face).join('')}${w.length>4?`<span class="av" style="background:#6b6058">+${w.length-4}</span>`:''}</span></button>`).join('');
  $('#friends').innerHTML=friends.map((f,i)=>`<div class="fr">${av(f)}<button class="nm" data-view="${i}">${esc(f.name)}, ${plural(f.picks.length,'set')}</button><button class="rm" data-unf="${i}" aria-label="Remove ${esc(f.name)}">×</button></div>`).join('')}
$('#hrs').onclick=e=>{if(e.target.dataset.t){hour=+e.target.dataset.t;drawCrew()}};
$('#friends').onclick=e=>{const{view,unf}=e.target.dataset;if(view)sheet(`${friends[view].name}'s plan`,planList(new Set(friends[view].picks)),{Close:()=>{}});
  if(unf){const old=[...friends];friends.splice(unf,1);saveCrew();draw();say('Friend removed','Undo',()=>{friends=old;saveCrew();draw()})}};

/* Plan links. One bit per set, in SETS order. */
const pack=(p,ids)=>[encodeURIComponent(p.name||'Friend'),p.id,mask(ids).toString(36)].join('~');
const unpack=t=>{const m=String(t).match(/#plan=([^\s#]+)/);if(!m)return[];
  return m[1].split('!').slice(0,30).flatMap(x=>{try{const[n,id,b]=x.split('~'),v=parseInt(b,36);if(!/^[a-z0-9]{6}$/.test(id)||!(v>=0&&v<2**SETS.length))return[];return[{id,name:clean(decodeURIComponent(n))||'Friend',picks:unmask(v)}]}catch{return[]}})};
const add=ps=>{ps.forEach(p=>{const i=friends.findIndex(f=>f.id===p.id);i<0?friends.push(p):friends[i]=p});saveCrew();draw();show('crew');say(ps.length>1?`${ps.length} plans added`:`${ps[0].name}'s plan added`)};
function receive(text){const got=unpack(text),ps=got.filter(p=>p.id!==me.id);if(!got.length)return false;if(!ps.length){say('That is your own plan');return true}
  if(ps.length===1)sheet(`${ps[0].name}'s plan`,planList(new Set(ps[0].picks)),{[friends.some(f=>f.id===ps[0].id)?'Update their plan':'Add their plan']:()=>add(ps),'Not now':()=>{}});
  else sheet(`${ps.length} plans shared with you`,ps.map(p=>`<li>${esc(p.name)}, ${plural(p.picks.length,'set')}</li>`).join(''),{'Add all':()=>add(ps),'Not now':()=>{}});return true}
$('#pform').onsubmit=e=>{e.preventDefault();const v=$('#paste').value,j=v.match(/#join=([A-Z0-9]{8})/);if(j&&app.join){$('#paste').value='';return app.join(j[1])}receive(v)?$('#paste').value='':say('That is not a plan link')};
function fromUrl(){const h=location.hash,j=h.match(/^#join=([A-Z0-9]{8})$/),drop=()=>history.replaceState(null,'',location.pathname);
  if(j){drop();show('crew');app.join?app.join(j[1]):app.pendingJoin=j[1]}
  else if(h.startsWith('#plan=')){const ok=receive(location.href);drop();if(!ok)say('That plan link is broken. Ask for a new one.')}
  else if(/^#(plan|times|crew|you)$/.test(h)){show(h.slice(1));drop()}}

/* Sharing */
function save(f){const a=document.createElement('a');a.href=URL.createObjectURL(f);a.download=f.name;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),6e4)}
async function send(data,text){if(navigator.share&&(!data.files||navigator.canShare?.(data)))try{return await navigator.share(data)}catch(e){if(e.name==='AbortError')return}
  if(data.files){save(data.files[0]);return say('Picture saved')}try{await navigator.clipboard.writeText(text);say('Link copied')}catch{say('Sharing was blocked on this phone')}}
function ready(){if(!picks.size){show('times');say('Pick some sets first');return}if(!me.name){show('you');$('#name').focus();say('Add your name, then share');return}return true}
function share(){if(!ready())return;const url=location.origin+location.pathname+'#plan='+pack(me,picks);send({title:'DG XXL plan',text:`${me.name}'s plan for DG XXL Sydney`,url},url)}
function picture(){if(!ready())return;const W=1080,H=1920,c=document.createElement('canvas');c.width=W;c.height=H;const x=c.getContext('2d');
  const T=(t,l,y,z,f,col,max)=>{do x.font=f?`600 ${z}px "Barlow Condensed",sans-serif`:`500 ${z}px Barlow,sans-serif`;while(x.measureText(t).width>max&&(z-=1)>12);x.fillStyle=col;x.fillText(t,l,y)};
  const R=(col,l,t,w,h)=>{x.fillStyle=col;x.fillRect(l,t,w,h)};
  R('#f3efe6',0,0,W,H);R('#d42a14',0,0,W,250);x.fillStyle='#f3efe6';for(let i=0;i<=27;i++){x.beginPath();x.arc(i*40+20,250,12,0,7);x.fill()}
  T(`${me.name}'s plan`,50,140,112,1,'#fff5ea',980);T('DG XXL Sydney, Saturday 16 January',50,200,36,0,'#fff5ea',980);
  const top=390,hh=166,cw=314,L=g=>92+g*(cw+8);R('#1a1512',50,290,980,3);R('#1a1512',50,364,980,3);STAGES.forEach((n,g)=>T(n,L(g)+14,342,42,1,'#1a1512',cw-20));
  for(let i=0;i<9;i++)T(String(i+2),50,top+i*hh+38,42,1,'#1a1512',40);
  SETS.forEach(s=>{const on=picks.has(s.id),yy=top+(s.s-OPEN)/60*hh,h=(s.e-s.s)/60*hh-8;R(on?'#d42a14':'#d9d0c2',L(s.g),yy,cw,h);if(!on)R('#fffdf8',L(s.g)+2,yy+2,cw-4,h-4);T(range(s),L(s.g)+16,yy+38,27,0,on?'#fff5ea':'#6b6058',cw-32);T(s.name,L(s.g)+16,yy+84,46,1,on?'#fff5ea':'#1a1512',cw-32)});
  c.toBlob(b=>send({files:[new File([b],'dgxxl-plan.png',{type:'image/png'})]}),'image/png')}
function calendar(){if(!picks.size){show('times');return say('Pick some sets first')}
  const z=m=>new Date(MIDNIGHT+m*6e4).toISOString().replace(/[-:]|\.\d+/g,''),q=t=>t.replace(/[\\,;]/g,'\\$&');
  const ics=['BEGIN:VCALENDAR','VERSION:2.0','PRODID:-//DG XXL set planner//EN','CALSCALE:GREGORIAN',...mine().flatMap(s=>['BEGIN:VEVENT',`UID:dgxxl-${s.id}@setlist`,`DTSTAMP:${z(0)}`,`DTSTART:${z(s.s)}`,`DTEND:${z(s.e)}`,`SUMMARY:${q(s.name+' at '+STAGES[s.g])}`,`LOCATION:${q(STAGES[s.g]+', Sydney Showground')}`,'BEGIN:VALARM','ACTION:DISPLAY',`DESCRIPTION:${q(s.name+' soon')}`,`TRIGGER:-PT${lead}M`,'END:VALARM','END:VEVENT']),'END:VCALENDAR',''].join('\r\n');
  save(new File([ics],'dgxxl-sets.ics',{type:'text/calendar'}));say('Open the file to add your sets')}
$$('[data-share]').forEach(b=>b.onclick=share);$$('[data-pic]').forEach(b=>b.onclick=picture);$('#cal1').onclick=$('#cal2').onclick=calendar;
$('#clear').onclick=()=>setPicks(new Set,'All picks cleared');

/* You page */
$('#name').value=me.name;$('#name').oninput=e=>{me.name=clean(e.target.value);saveCrew();drawCrew();app.onchange?.()};
const drawLead=()=>$('#lead').innerHTML=[5,10,15,30].map(n=>`<button data-l="${n}" aria-pressed="${n===lead}">${n} min</button>`).join('');drawLead();
$('#lead').onclick=e=>{if(e.target.dataset.l){lead=+e.target.dataset.l;store('dgxxl-lead',lead);drawLead();app.onlead?.()}};
const PACK=['Ticket saved on your phone','Photo ID (18+ event)','Earplugs','Charged phone and power bank','Bank card','Trip home sorted'];let packed=store('dgxxl-pack')||[];
$('#pack').innerHTML=PACK.map((p,i)=>`<label><input type="checkbox" data-p="${i}"${packed.includes(i)?' checked':''}><span>${p}</span></label>`).join('');
$('#pack').onchange=()=>store('dgxxl-pack',[...$$('#pack :checked')].map(c=>+c.dataset.p));
$('#install').hidden=matchMedia('(display-mode: standalone)').matches||!!navigator.standalone;
let ask;addEventListener('beforeinstallprompt',e=>{e.preventDefault();ask=e;$('#inst').hidden=false});$('#inst').onclick=()=>ask?.prompt();

function show(v){for(const k of['plan','times','crew','you']){$('#'+k).hidden=k!==v;k===v?$('#t-'+k).setAttribute('aria-current','page'):$('#t-'+k).removeAttribute('aria-current')}scrollTo(0,0);if(v==='crew'){const b=$('#hrs [aria-pressed=true]');$('#hrs').scrollLeft=b.offsetLeft-$('#hrs').offsetLeft-120}if(v==='times'&&stage<0&&!$('#now').hidden)$('#now').scrollIntoView({block:'center'})}
app.show=show;for(const k of['plan','times','crew','you'])$('#t-'+k).onclick=()=>show(k);
{const m=clock();if(m>=OPEN&&m<CLOSE)hour=Math.floor(m/30)*30}
draw();show('plan');addEventListener('hashchange',fromUrl);fromUrl();setInterval(()=>draw(),30000);document.addEventListener('visibilitychange',()=>document.hidden||draw());
if('serviceWorker'in navigator){const had=navigator.serviceWorker.controller,t=Date.now();navigator.serviceWorker.register('sw.js');navigator.serviceWorker.addEventListener('controllerchange',()=>had&&Date.now()-t<1e4&&!dlg.open&&location.reload())}
