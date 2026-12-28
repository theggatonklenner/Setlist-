// Live crews and accounts. Source for ../sync.js, built with: npm run build
import config from './firebase-config.js';
import {startPush,ping,pushOn} from './push.js';
import * as be from './backend.js';
import qrcode from 'qrcode-generator';
const app=window.app,$=q=>document.querySelector(q),{esc,say,STAGES}=app;
const PLACES=[...STAGES,'Bar','Food'],ABC='ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const ls=(k,v)=>{try{if(v===undefined)return localStorage.getItem(k);v===null?localStorage.removeItem(k):localStorage.setItem(k,v)}catch{return null}};
let dev=ls('dgxxl-dev');if(!dev){dev=Math.random().toString(36).slice(2,12);ls('dgxxl-dev',dev)}
let user=null,codes=[],crews={},stops={},stopUser,timer,members=[],authBusy=false;
const pretty=c=>c.slice(0,4)+'-'+c.slice(4),tidy=s=>{s=String(s);return(s.match(/#join=([A-Z0-9]{8})/)?.[1]||s).toUpperCase().replace(/[^A-Z0-9]/g,'')};
const ME={
  'auth/email-already-in-use':'That email already has an account. Sign in instead.','auth/invalid-email':'That email does not look right.',
  'auth/weak-password':'Use at least 6 characters for the password.','auth/invalid-credential':'Wrong email or password.','auth/wrong-password':'Wrong email or password.','auth/user-not-found':'Wrong email or password.',
  'auth/too-many-requests':'Too many tries. Wait a few minutes.','auth/network-request-failed':'No connection. Try again with reception.','auth/missing-password':'Enter your password.','permission-denied':'The server refused that.','unavailable':'No connection. Try again with reception.'};
const why=e=>ME[e.code]||e.friendly||'Something went wrong. Try again.';
const fail=t=>Object.assign(new Error(t),{friendly:t});
const online=()=>{if(!navigator.onLine)throw fail('No connection. Try again with reception.')};

// A sheet whose main button runs an async job and stays open, showing the reason, if the job fails.
function form(title,body,label,job,extra={}){let busy;
  app.sheet(title,`<li>${body}<p class="err" role="alert"></p></li>`,{[label]:()=>{if(busy)return false;busy=1;const d=app.dlg(),b=d.querySelector('.act button'),v={};
    d.querySelectorAll('input').forEach(i=>v[i.name]=i.value.trim());b.disabled=true;d.querySelector('.err').textContent='';
    (async()=>{online();return job(v)})().then(done=>{if(done!==false)d.close()},e=>{const p=d.querySelector('.err');if(p)p.textContent=why(e)}).finally(()=>{busy=0;b.disabled=false});return false},...extra,Cancel:()=>{}});
  app.dlg().querySelector('input')?.focus()}
const field=(n,label,at='')=>`<label for="f-${n}">${label}</label><input id="f-${n}" name="${n}" ${at}>`;
const nameField=()=>app.name?'':field('me','Your name','maxlength="20" autocomplete="given-name"')+'<br><br>';
const useName=v=>{if(v.me)app.setName(v.me);if(!app.name)throw fail('Add your name first.')};

const userDoc=()=>({name:app.name,picks:app.mask,crews:codes,dev});
const memberDoc=()=>({name:app.name||'Friend',picks:app.mask,pid:app.pid});
const saveUser=()=>{ls('dgxxl-synced',String(app.mask));return be.set('users/'+user.uid,userDoc())};
function push(){if(!user)return;saveUser().catch(()=>{});
  codes.forEach(c=>be.update(`crews/${c}/members/${user.uid}`,{name:app.name||'Friend',picks:app.mask}).catch(()=>{}))}
app.onchange=()=>{clearTimeout(timer);timer=setTimeout(push,700);app.pushSync?.()};
addEventListener('pagehide',()=>{if(timer){clearTimeout(timer);push()}});

function setCodes(l){codes=[...new Set(l)];
  for(const c in stops)if(!codes.includes(c)){stops[c].forEach(f=>f());delete stops[c];delete crews[c]}
  codes.forEach(c=>{if(stops[c])return;crews[c]={members:[]};
    const lost=()=>{if(!codes.includes(c))return;const n=crews[c]?.name;setCodes(codes.filter(x=>x!==c));saveUser().catch(()=>{});say(n?`You are no longer in ${n}`:'A crew is no longer available')};
    stops[c]=[be.watch('crews/'+c,d=>{if(d){Object.assign(crews[c],d);render()}},()=>{}),
      be.watchAll(`crews/${c}/members`,m=>{crews[c].members=m;render()},e=>e.code==='permission-denied'&&lost())]});
  render()}
function render(){
  const seen=new Map;codes.forEach(c=>crews[c].members.forEach(m=>{if(m.id!==user?.uid)seen.set(m.id,{id:m.id,pid:m.pid,name:m.name,mask:Number(m.picks)||0,at:m.at,t:be.millis(m.atTime)})}));
  members=app.setLive([...seen.values()].sort((a,b)=>a.id<b.id?-1:1));
  const where=m=>{const mins=Math.round((Date.now()-m.t)/6e4);return m.t&&PLACES[m.at]&&mins<60?`At ${PLACES[m.at]}, ${mins<1?'just now':mins+' min ago'}`:`${m.picks.length} set${m.picks.length===1?'':'s'}`};
  $('#crews').innerHTML=codes.map(c=>{const k=crews[c],own=k.owner===user?.uid;return `<div class="crewbox"><h3>${esc(k.name||'Loading')}</h3>
<p>Code ${pretty(c)}</p>${k.meet?`<p class="meet">Meet at: ${esc(k.meet)}</p>`:''}
${k.members.filter(m=>m.id!==user?.uid).map(m=>members.find(x=>x.id===m.id)).filter(Boolean).map(m=>`<div class="mem">${app.av(m)}<button data-mem="${esc(m.id)}" data-c="${c}">${esc(m.name)} <small>${where(m)}</small></button></div>`).join('')||'<p>Only you so far. Invite your friends.</p>'}
<div class="act"><button class="go" data-do="invite" data-c="${c}">Invite</button><button data-do="meet" data-c="${c}">Meeting spot</button><button data-do="leave" data-c="${c}">${own&&k.members.length<2?'Delete':'Leave'}</button>${pushOn()&&k.members.length>1?`<button data-do="lost" data-c="${c}">Find me</button>`:''}</div></div>`}).join('');
  $('#nocrew').hidden=!!codes.length;here()}
function here(){const m=(Date.now()-Date.UTC(2027,0,15,13))/6e4;$('#here').hidden=!(codes.length&&m>780&&m<1410);
  const mine=codes.flatMap(c=>crews[c].members).find(x=>x.id===user?.uid);
  $('#here .act').innerHTML=PLACES.map((p,i)=>`<button data-at="${i}"${mine?.at===i?' class="go"':''}>${p}</button>`).join('')}
setInterval(render,60000);

const link=c=>location.origin+location.pathname+'#join='+c;
function invite(c){const q=qrcode(0,'M');q.addData(link(c));q.make();
  app.sheet('Invite to '+crews[c].name,`<li><div class="qr">${q.createSvgTag({cellSize:4,margin:0,scalable:true})}</div><p class="code">${pretty(c)}</p><p>Friends can scan this, open the link, or type the code in the Crew tab.</p></li>`,
    {'Send link':()=>{app.send({title:'Join my crew',text:`Join ${crews[c].name} for DG XXL Sydney. Code ${pretty(c)}`,url:link(c)},link(c))},Close:()=>{}})}
const guest=async()=>user||=await be.anon();
async function enter(c){if(codes.length>=10)throw fail('You can be in up to 10 crews.');await be.set(`crews/${c}/members/${user.uid}`,memberDoc());setCodes([...codes,c]);await saveUser()}
$('#newcrew').onclick=()=>form('Start a crew',nameField()+field('n','Crew name','maxlength="24" placeholder="Something your friends will know"'),'Start crew',async v=>{
  useName(v);const n=v.n.trim().slice(0,24);if(!n)throw fail('Give the crew a name.');if(codes.length>=10)throw fail('You can be in up to 10 crews.');await guest();
  const c=[...crypto.getRandomValues(new Uint8Array(8))].map(b=>ABC[b%ABC.length]).join('');
  await be.setAll([['crews/'+c,{name:n,owner:user.uid,meet:''}],[`crews/${c}/members/${user.uid}`,memberDoc()]]);
  setCodes([...codes,c]);Object.assign(crews[c],{name:n,owner:user.uid,meet:''});await saveUser();render();invite(c);return false});
const joinForm=()=>form('Join a crew',field('c','Crew code','autocapitalize="characters" autocomplete="off" placeholder="ABCD-EFGH"'),'Next',async v=>{const c=tidy(v.c);if(c.length!==8)throw fail('Codes have 8 letters and numbers.');await join(c,1);return false});
$('#joincrew').onclick=joinForm;
async function join(c,inForm){try{online();
    if(codes.includes(c)){app.dlg().close();return say('You are already in that crew')}
    await guest();const k=await be.get('crews/'+c);if(!k)throw fail('No crew has that code. Check it with your friend.');
    form(`Join ${k.name}`,nameField()+`<p>People in this crew will see your name and the sets you pick.</p>${navigator.standalone===false?`<p>Using the app from your home screen? Open it there and enter ${pretty(c)}.</p>`:''}`,'Join crew',async v=>{useName(v);await enter(c);ping([c],'join');say('You are in '+k.name)});
  }catch(e){if(inForm)throw e;say(why(e))}}
app.join=c=>join(c);

$('#crews').onclick=e=>{const b=e.target.closest('button');if(!b)return;const c=b.dataset.c,k=crews[c];
  if(b.dataset.mem){const m=members.find(x=>x.id===b.dataset.mem);if(!m)return;const acts={Close:()=>{}};
    if(k.owner===user.uid)acts['Remove from crew']=()=>{be.del(`crews/${c}/members/${m.id}`).then(()=>say('Removed'),e=>say(why(e)))};
    return app.sheet(m.name+"'s plan",app.planList(m.mask),acts)}
  if(b.dataset.do==='invite')invite(c);
  if(b.dataset.do==='meet')form('Meeting spot',field('m','Where should everyone meet?',`maxlength="80" value="${esc(k.meet||'')}"`),'Save',async v=>{await be.update('crews/'+c,{meet:v.m.slice(0,80)});if(v.m)ping([c],'meet')});
  if(b.dataset.do==='lost')app.sheet('Ask your crew to find you','<li>Everyone in the crew with alerts on gets a notification asking them to message or call you.</li>',{'Send alert':()=>{ping([c],'lost').then(n=>say(n?'Your crew has been alerted':'Could not reach anyone. Call or message them.'))},Cancel:()=>{}});
  if(b.dataset.do==='leave'){const last=k.owner===user.uid&&k.members.length<2;
    form((last?'Delete ':'Leave ')+k.name,`<p>${last?'This removes the crew and its code for good.':'They will stop seeing your sets. You can rejoin with the code.'}</p>`,last?'Delete crew':'Leave crew',async()=>{
      setCodes(codes.filter(x=>x!==c));await be.del(`crews/${c}/members/${user.uid}`);if(last)await be.del('crews/'+c);await saveUser()})}};
$('#here .act').onclick=e=>{const i=e.target.dataset.at;if(i===undefined)return;
  codes.forEach(c=>be.update(`crews/${c}/members/${user.uid}`,{at:+i,atTime:be.now()}).catch(()=>{}));ping(codes,'here',+i);say(navigator.onLine?'Your crew can see you are at '+PLACES[i]:'Will send when you have reception')};

// Account
const creds=field('e','Email','type="email" autocomplete="email"')+'<br><br>';
function account(){const el=$('#acct');
  el.innerHTML=user?.email?`<p>Signed in as ${esc(user.email)}. Your picks and crews follow you to any phone.</p><div class="act"><button data-a="out">Sign out</button><button data-a="del">Delete account</button></div>`
    :`<p>Optional. An account keeps your picks and crews if you change or lose your phone.</p><div class="act"><button class="go" data-a="up">Create account</button><button data-a="in">Sign in</button></div>`}
$('#acct').onclick=e=>{const a=e.target.dataset.a;
  if(a==='up')form('Create account',creds+field('p','Password','type="password" autocomplete="new-password" minlength="6"'),'Create account',async v=>{user=await be.signUp(v.e,v.p);await saveUser();account();if(!stopUser)begin();say('Account created')});
  if(a==='in')form('Sign in',creds+field('p','Password','type="password" autocomplete="current-password"'),'Sign in',async v=>{
    const carry=[...codes],local=app.mask;authBusy=true;
    try{const next=await be.signIn(v.e,v.p,async()=>{const old=user;if(old&&!old.email){setCodes([]);for(const c of carry)await be.del(`crews/${c}/members/${old.uid}`).catch(()=>{});await be.del('users/'+old.uid).catch(()=>{})}});
      end();user=next;const d=await be.get('users/'+user.uid);if(d?.name)app.setName(d.name);
      // Bitwise OR joins this phone's picks with the account's, so signing in never drops a pick.
      if(d)app.setMask(local|d.picks);
      const all=[...new Set([...(d?.crews||[]),...carry])].slice(0,10);
      for(const c of carry)if(all.includes(c)&&!d?.crews?.includes(c))await be.set(`crews/${c}/members/${user.uid}`,memberDoc()).catch(()=>{});
      setCodes(all);push();begin();account();say('Signed in')}
    finally{authBusy=false}},
    {'Forgot password':()=>{const m=app.dlg().querySelector('#f-e').value.trim(),p=app.dlg().querySelector('.err');if(!m)p.textContent='Type your email first.';else be.reset(m).then(()=>p.textContent='If that email has an account, a reset link is on its way.',e=>p.textContent=why(e));return false}});
  if(a==='out')form('Sign out','<p>Your picks stay on this phone. Your crews come back when you sign in again.</p>','Sign out',async()=>{clearTimeout(timer);end();setCodes([]);ls('dgxxl-synced',null);await be.out();user=null;account()});
  if(a==='del')form('Delete account','<p>This deletes your account and takes you out of every crew. It cannot be undone.</p>'+field('p','Password','type="password" autocomplete="current-password"'),'Delete for good',async v=>{
    await be.recheck(v.p);clearTimeout(timer);end();const l=[...codes];const solo=l.filter(c=>crews[c].owner===user.uid&&crews[c].members.length<2);setCodes([]);
    for(const c of l){await be.del(`crews/${c}/members/${user.uid}`);if(solo.includes(c))await be.del('crews/'+c)}
    await be.del('users/'+user.uid);await be.removeUser();user=null;account();say('Account deleted')})};

function end(){stopUser?.();stopUser=null}
// Follow this person's own record, so a second phone on the same account stays in step.
function begin(){end();let first=true;stopUser=be.watch('users/'+user.uid,(d,meta)=>{if(!d||meta.hasPendingWrites)return;
  const unsent=ls('dgxxl-synced')!==String(app.mask);
  if(first&&!meta.fromCache){first=false;if(unsent)push()}
  if(d.dev!==dev&&!unsent&&d.picks!==app.mask){app.setMask(d.picks);ls('dgxxl-synced',String(d.picks))}
  if(d.dev!==dev||!codes.length)if(d.crews.join()!==codes.join())setCodes(d.crews)},()=>{})}

if(config){be.start(config);startPush({guest});app.redraw=render;$('#live-crew').hidden=$('#account').hidden=false;account();render();
  be.onUser(async u=>{if(authBusy||user)return;user=u;account();if(u){begin();app.pushSync?.()}
    if(app.pendingJoin){const c=app.pendingJoin;app.pendingJoin=null;setTimeout(()=>join(c),u?600:0)}})}
else{app.join=()=>say('Live crews are not switched on yet');if(app.pendingJoin)app.join()}
