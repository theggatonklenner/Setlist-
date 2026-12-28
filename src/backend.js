// Everything that talks to Firebase. sync.js only uses these functions.
import {initializeApp,deleteApp} from 'firebase/app';
import {getAuth,onAuthStateChanged,signInAnonymously,signInWithEmailAndPassword,createUserWithEmailAndPassword,linkWithCredential,EmailAuthProvider,signOut,sendPasswordResetEmail,reauthenticateWithCredential,deleteUser} from 'firebase/auth';
import {initializeFirestore,persistentLocalCache,persistentMultipleTabManager,doc,collection,getDoc,onSnapshot,setDoc,updateDoc,deleteDoc,writeBatch,serverTimestamp} from 'firebase/firestore';
let auth,db,cfg;
export function start(config){cfg=config;const app=initializeApp(config);auth=getAuth(app);
  db=initializeFirestore(app,{localCache:persistentLocalCache({tabManager:persistentMultipleTabManager()})})}
const u=x=>x&&{uid:x.uid,email:x.email};
export const onUser=cb=>onAuthStateChanged(auth,x=>cb(u(x)));
export const user=()=>u(auth.currentUser);
export const anon=async()=>u((await signInAnonymously(auth)).user);
export async function signUp(email,pw){
  const r=auth.currentUser?await linkWithCredential(auth.currentUser,EmailAuthProvider.credential(email,pw)):await createUserWithEmailAndPassword(auth,email,pw);return u(r.user)}
// Checks the password on a throwaway connection first, so a guest is only tidied up once sign-in is sure to work.
export async function signIn(email,pw,before){const t=initializeApp(cfg,'check');
  try{await signInWithEmailAndPassword(getAuth(t),email,pw)}finally{await deleteApp(t)}
  await before();return u((await signInWithEmailAndPassword(auth,email,pw)).user)}
export const out=()=>signOut(auth);
export const reset=email=>sendPasswordResetEmail(auth,email);
export const recheck=pw=>reauthenticateWithCredential(auth.currentUser,EmailAuthProvider.credential(auth.currentUser.email,pw));
export const removeUser=()=>deleteUser(auth.currentUser);
export const get=async p=>(await getDoc(doc(db,p))).data();
export const set=(p,d)=>setDoc(doc(db,p),d);
export const update=(p,d)=>updateDoc(doc(db,p),d);
export const del=p=>deleteDoc(doc(db,p));
export const setAll=list=>{const b=writeBatch(db);list.forEach(([p,d])=>b.set(doc(db,p),d));return b.commit()};
export const watch=(p,cb,err)=>onSnapshot(doc(db,p),{includeMetadataChanges:true},s=>cb(s.data(),s.metadata),err);
export const watchAll=(p,cb,err)=>onSnapshot(collection(db,p),s=>cb(s.docs.map(d=>({id:d.id,...d.data({serverTimestamps:'estimate'})}))),err);
export const now=()=>serverTimestamp();
export const millis=t=>t?.toMillis?.()||0;
export const token=()=>auth.currentUser?.getIdToken();
