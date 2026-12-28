// Phone alerts. The sender in worker/ does the sending; this registers the phone and passes crew events on.
import {PUSH} from './firebase-config.js';
import * as be from './backend.js';
const app=window.app,$=q=>document.querySelector(q);
const get=()=>{try{return JSON.parse(localStorage.getItem('dgxxl-push'))||{}}catch{return{}}},put=v=>{try{localStorage.setItem('dgxxl-push',JSON.stringify(v))}catch{}};
export const pushOn=()=>!!PUSH&&!!get().on;
const call=async(path,b)=>{const r=await fetch(PUSH+path,{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({...b,token:await be.token()})});if(!r.ok)throw new Error(r.status);return r.json()};
const bytes=s=>Uint8Array.from(atob(s.replace(/-/g,'+').replace(/_/g,'/')),c=>c.charCodeAt(0));
const msg=t=>$('#pmsg').textContent=t;let timer,guest;
const current=async()=>(await navigator.serviceWorker.ready).pushManager.getSubscription();
async function register(){const reg=await navigator.serviceWorker.ready;let sub=await reg.pushManager.getSubscription();
  if(!sub){const{key}=await(await fetch(PUSH+'/key')).json();sub=await reg.pushManager.subscribe({userVisibleOnly:true,applicationServerKey:bytes(key)})}
  const g=get();await call('/sub',{sub:sub.toJSON(),picks:g.sets?app.mask:0,lead:app.lead,crew:!!g.crew})}
function draw(){const g=get();$('#p-on').checked=!!(g.on&&g.sets);$('#p-crew').checked=!!(g.on&&g.crew);$('#ptest').hidden=!g.on;app.redraw?.()}
async function flip(key,want){const old=get();try{
    if(want){if(!('PushManager'in window)||!('Notification'in window)){draw();return msg(/iP(hone|ad)/.test(navigator.userAgent)&&!navigator.standalone?'On iPhone, add the app to your home screen first, then turn this on there.':'This browser cannot show alerts. Use calendar reminders instead.')}
      if(await Notification.requestPermission()!=='granted'){draw();return msg('Notifications are blocked. Allow them for this app in your phone settings.')}
      await guest()}
    const g={...old,[key]:want};g.on=!!(g.sets||g.crew);put(g);
    if(g.on)await register();else{const s=await current();if(s){await call('/unsub',{endpoint:s.endpoint}).catch(()=>{});await s.unsubscribe()}}
    msg(want?'Alerts are on for this phone.':'')}catch{put(old);msg('Could not reach the alert service. Try again with reception.')}draw()}
export function startPush(o){guest=o.guest;if(!PUSH)return;$('#pushbox').hidden=false;draw();
  $('#p-on').onchange=e=>flip('sets',e.target.checked);$('#p-crew').onchange=e=>flip('crew',e.target.checked);
  $('#ptest').onclick=()=>call('/test',{}).then(()=>msg('Sent. It should arrive in a few seconds.'),()=>msg('That did not send. Try again with reception.'));
  app.pushSync=app.onlead=()=>{if(!pushOn())return;clearTimeout(timer);timer=setTimeout(()=>register().catch(()=>{}),1500)}}
export const ping=(crews,kind,at)=>PUSH?Promise.all(crews.map(crew=>call('/ping',{crew,kind,at}).then(r=>r.sent,()=>0))).then(l=>l.reduce((a,b)=>a+b,0)):Promise.resolve(0);
