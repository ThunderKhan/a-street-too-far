import { useEffect, useId, useRef, useState, type ReactNode } from 'react';
import { beginCouchShift } from '../friend/CouchPanel';
import { ClueConsent } from './StreetTools';
import { nextTownURL, TOWN, LOCAL_STORAGE_KEY } from '../game/worldData';
import type { GameEngine } from '../game/engine';
import type { GameSnapshot } from '../game/gameTypes';

type Identity = { name: string; avatar: string };
type Seat = 'rider' | 'customer' | 'friend';
export const RIDERS = [
  { id: 'teal', name: 'Kingfisher', coat: '#327c79', skin: '#ac7154', ink: '#363c45' },
  { id: 'marigold', name: 'Marigold', coat: '#d78937', skin: '#815039', ink: '#2d3138' },
  { id: 'plum', name: 'Jamun', coat: '#9a687d', skin: '#bf8965', ink: '#332d38' },
];
const ID_KEY = 'astf.dispatch.identity.1';
function identity(): Identity {
  try {
    const v=JSON.parse(localStorage.getItem(ID_KEY)||'null');
    if(v && typeof v.name==='string' && RIDERS.some(r=>r.id===v.avatar)) return {name:v.name.slice(0,24),avatar:v.avatar};
  } catch { /* storage is optional */ }
  return { name:'', avatar:'teal' };
}
export function readIdentity() { return identity(); }
export function Portrait({ id, size=54 }: { id:string; size?:number }) {
  const i=Math.max(0,RIDERS.findIndex(r=>r.id===id));return <span className="ast-portrait-photo" aria-hidden="true" style={{'--portrait-pos':(i*50)+'%','--portrait-px':size+'px',backgroundColor:RIDERS[i].coat} as React.CSSProperties}/>;
}
export function DispatchDialog({label,close,children}:{label:string;close:()=>void;children:ReactNode}){
  const ref=useRef<HTMLDivElement>(null),closer=useRef(close);closer.current=close;
  useEffect(()=>{const prev=document.activeElement as HTMLElement|null; const box=ref.current;if(!box)return;
    const focusables=()=>Array.from(box.querySelectorAll<HTMLElement>('button:not([disabled]),a[href],input,select,textarea,[tabindex="0"]')).filter(e=>e.offsetParent!==null);
    (focusables()[0]||box).focus();const key=(e:KeyboardEvent)=>{if(e.key==='Escape'){e.preventDefault();e.stopPropagation();closer.current();}if(e.key==='Tab'){const a=focusables(); if(!a.length){e.preventDefault();return;} if(e.shiftKey && document.activeElement===a[0]){e.preventDefault();a[a.length-1].focus();}else if(!e.shiftKey&&document.activeElement===a[a.length-1]){e.preventDefault();a[0].focus();}}};
    box.addEventListener('keydown',key);return()=>{box.removeEventListener('keydown',key);prev?.focus();};
  },[]);
  return <div className="ast-veil" onPointerDown={e=>{if(e.target===e.currentTarget)close();}}><div ref={ref} tabIndex={-1} role="dialog" aria-modal="true" aria-label={label} className="ast-dialog"><div className="ast-dialog-rail"><span>DAAK / SHANTI NAGAR</span><button onClick={close} aria-label="Close dialog">Close ×</button></div>{children}</div></div>;
}
export function DispatchCover({engine,snapshot,settings,modes,friendRoom,prepare}:{prepare:()=>void;engine:GameEngine|null;snapshot:GameSnapshot|null;settings:ReactNode;modes:ReactNode;friendRoom?:ReactNode}){
  const [panel,setPanel]=useState<'crew'|'settings'|'modes'|'guide'|'credits'|null>(null);
  const [seat,setSeat]=useState<Seat>('rider'), [person,setPerson]=useState(identity),[friendKind,setFriendKind]=useState<'couch'|'challenge'>('couch');const formId=useId();
  const [queued,setQueued]=useState(false);
  const [savedCareer]=useState(()=>{try{return Number(JSON.parse(localStorage.getItem(LOCAL_STORAGE_KEY)||'{}').deliveries)>0}catch{return false}});
  const hasInvite = snapshot?snapshot.incomingChallenge!==null:!!new URLSearchParams(location.search).get('c');
  const openSettings=()=>{setPanel('settings');prepare()};
  const start=()=>{if(!engine){setQueued(true);prepare();return}const profile={...person,name:person.name.trim()||RIDERS.find(r=>r.id===person.avatar)!.name};try{localStorage.setItem(ID_KEY,JSON.stringify(profile))}catch{/* optional */}engine.setPlayerCharacter(profile);
    if(seat==='customer')engine.startCustomerShift();else if(seat==='friend'&&friendKind==='couch')beginCouchShift(engine);else if(seat==='friend'&&snapshot?.incomingChallenge)engine.startChallenge();else if(seat==='friend')engine.startShift('daily');else engine.startShift('career');};
  useEffect(()=>{if(queued&&engine){setQueued(false);start()}},[queued,engine]);
  const shell=useRef<HTMLElement>(null);
  const [spot,setSpot]=useState(0);
  useEffect(()=>{if(!navigator.getGamepads)return;let lastY=0,wasA=false,wasB=false;const timer=window.setInterval(()=>{if(document.hidden||!document.hasFocus())return;let pad:Gamepad|undefined;try{pad=Array.from(navigator.getGamepads()).find(p=>p?.connected) ?? undefined}catch{return}
    if(!pad)return;const y=pad.buttons[12]?.pressed?-1:pad.buttons[13]?.pressed?1:Math.abs(pad.axes[1]||0)>.62?Math.sign(pad.axes[1]):0;const a=!!pad.buttons[0]?.pressed,b=!!pad.buttons[1]?.pressed;const target=document.activeElement as HTMLElement|null;
    const container=shell.current?.querySelector<HTMLElement>('[role="dialog"]')||shell.current?.querySelector<HTMLElement>('.ast-title-options');if(!container)return;
    const items=Array.from(container.querySelectorAll<HTMLElement>('button:not(:disabled),input:not(:disabled),select:not(:disabled)')).filter(n=>n.offsetParent!==null);if(y&&y!==lastY&&items.length){const at=items.indexOf(target!);items[at<0?0:(at+y+items.length)%items.length].focus();}
    if(a&&!wasA && target?.matches('button,input[type="checkbox"]'))target.click();
    if(a&&!wasA && (!target||!container.contains(target)))items[0]?.focus();if(b&&!wasB && panel){setPanel(null);setQueued(false)}
    lastY=y;wasA=a;wasB=b;
  },80);return()=>clearInterval(timer)},[panel]);
  const menuButton=(id:number,label:string,run:()=>void,disabled=false,title?:string)=><button type="button" className={'ast-main-option'+(spot===id?' is-hot':'')} disabled={disabled} title={title} onPointerEnter={()=>!disabled&&setSpot(id)} onFocus={()=>setSpot(id)} onClick={run}><i aria-hidden="true">▸</i>{label}</button>;
  const tab=(key:Seat,label:string,desc:string)=><button type="button" className={'ast-seat'+(seat===key?' is-selected':'')} aria-pressed={seat===key} onClick={()=>{setSeat(key)}}><span>{label}</span><small>{desc}</small></button>;
  const change=(id:Seat)=>{setSeat(id);setFriendKind(hasInvite?'challenge':'couch');setPanel('crew');};
  return <main ref={shell} className="ast-cover ast-cinema" onPointerMove={e=>{if(e.pointerType==='mouse' && !window.matchMedia('(prefers-reduced-motion: reduce)').matches){shell.current?.style.setProperty('--street-dx',((e.clientX/innerWidth-.5)*5).toFixed(1)+'px');shell.current?.style.setProperty('--street-dy',((e.clientY/innerHeight-.5)*3).toFixed(1)+'px')}}}>
    <div className="ast-scene" aria-hidden="true"><div className="ast-still"/><div className="ast-window-light"/><div className="ast-lamp-bloom"/><div className="ast-rain"/><div className="ast-road-glint"/></div>
    <div className="ast-menu-rail"><header className="ast-menu-logo"><span className="ast-edition"><i aria-hidden="true"/> DAAK PRESENTS</span><h1>A Street<br/><em>Too Far<span>.</span></em></h1></header>
      <nav className="ast-title-options" aria-label="Main menu" onKeyDown={e=>{if(e.key!=='ArrowDown'&&e.key!=='ArrowUp')return;const buttons=Array.from(e.currentTarget.querySelectorAll<HTMLButtonElement>('button:not(:disabled)'));const i=buttons.indexOf(document.activeElement as HTMLButtonElement);e.preventDefault();buttons[(i+(e.key==='ArrowDown'?1:-1)+buttons.length)%buttons.length]?.focus()}}>
        {menuButton(0,hasInvite?'Open challenge':'Start shift',()=>change(hasInvite?'friend':'rider'))}
        {menuButton(1,'Continue',()=>{if(!engine){setSeat('rider');setPanel('crew');setQueued(true);prepare();return}const saved=identity();engine.setPlayerCharacter({...saved,name:saved.name||RIDERS.find(r=>r.id===saved.avatar)!.name});engine.startShift('career')},!(snapshot?snapshot.progress.deliveries>0:savedCareer),'Continue from your last completed career delivery')}
        {menuButton(2,'Settings',openSettings)}{menuButton(3,'Credits',()=>setPanel('credits'))}
      </nav>
      <footer className="ast-rail-foot"><span className="ast-rail-stamp">↗</span><span>SHANTI NAGAR<br/><small>FIELD RECORDINGS / 01</small></span></footer>
    </div><div className="ast-scene-caption" aria-hidden="true"><i/> Evening dispatch <span>·</span> {TOWN.label}</div>
    {panel && <DispatchDialog label={panel==='crew'?'Choose your role':panel==='guide'?'How to play':panel==='settings'?'Garage and settings':panel==='credits'?'Credits':'Shifts'} close={()=>{setPanel(null);setQueued(false)}}>
      {panel==='crew'&&<><div className="ast-kicker">DISPATCH COUNTER</div><h2>Choose a role.</h2><p className="ast-intro">Same neighbourhood. Choose which side of the delivery you're on.</p>
      <div className="ast-seats" aria-label="Play role">{tab('rider','The rider','Find the right door')}{tab('customer','The customer','Guide the rider')}{tab('friend','A friend','Share a delivery')}</div>
      {seat==='friend' && <div className="ast-friend-kind" role="group" aria-label="Friend play style"><button type="button" aria-pressed={friendKind==='couch'} onClick={()=>setFriendKind('couch')}>Share one keyboard</button><button type="button" aria-pressed={friendKind==='challenge'} onClick={()=>setFriendKind('challenge')}>Send a challenge</button></div>}
      <form onSubmit={e=>{e.preventDefault();start()}}><div className="ast-profile"><label htmlFor={formId}>Your street name<input id={formId} value={person.name} onChange={e=>setPerson({...person,name:e.target.value.slice(0,24)})} maxLength={24} placeholder={RIDERS.find(r=>r.id===person.avatar)?.name} autoComplete="off"/></label>
      <fieldset><legend>Character</legend><div className="ast-avatars">{RIDERS.map(r=><button key={r.id} type="button" title={r.name} aria-label={r.name+' character'} aria-pressed={person.avatar===r.id} onClick={()=>setPerson({...person,avatar:r.id})}><Portrait id={r.id} size={64}/><small>{r.name}</small></button>)}</div></fieldset></div>
      <p className="ast-role-note">{seat==='rider'?'Pick up the parcel. Ask the customer what they can see. The map will never give away the door.':seat==='customer'?'You know the house. Describe its landmarks and help an AI rider reach your gate.':friendKind==='couch'?'Two people, one screen. One rides while the other describes the neighbourhood and waves from the door.':snapshot?.incomingChallenge?'An invitation arrived. Take the same delivery and compare results.':'Ride the daily order, then send its receipt link. Your friend plays the same job on their own device, in their own time.'}</p>
      <ClueConsent/><button className="ast-play ast-dialog-play" type="submit" disabled={queued} aria-busy={queued}>{seat==='rider'?'Ride out':seat==='customer'?'Guide the rider':friendKind==='couch'?'Ride with a friend':snapshot?.incomingChallenge?'Accept challenge':'Ride daily challenge'} <span aria-hidden="true">→</span></button>{queued&&<p role="status" className="ast-role-note">Starting the 3D neighbourhood…</p>}</form>
      <div className="ast-secondary-links"><button type="button" onClick={()=>setPanel('guide')}>Controls &amp; guide</button><button type="button" onClick={()=>{setPanel('modes');prepare()}}>Other shifts &amp; districts</button></div>
      {seat==='friend' && friendRoom}</>}
      {panel==='guide'&&<><div className="ast-kicker">POCKET GUIDE / 03 STEPS</div><h2>Read the street.</h2><ol className="ast-guide"><li><b>Pick up the parcel.</b><span>Start at the depot. Use E, or tap Collect, by the counter.</span></li><li><b>Ask a better question.</b><span>Two gates can both be blue. Open the phone and ask what's parked outside or how many tanks are on the roof.</span></li><li><b>Find the right door.</b><span>Look for the same clues in the street. Stop by the gate and hand over the parcel.</span></li></ol><p className="ast-role-note">WASD or arrows to ride · Q phone · M map · E interact · Esc pause. On touchscreens, use the on-screen controls.</p><button className="ast-play ast-dialog-play" onClick={()=>change('rider')}>Choose your role →</button></>}
      {panel==='credits'&&<><div className="ast-kicker">FIELD NOTES / CREDITS</div><h2>A Street Too Far.</h2><p className="ast-intro">An independent browser game about the last few metres of a delivery in Shanti Nagar.</p><div className="ast-credits"><p><b>Built for</b> Larpathon</p><p><b>Game world</b> Original neighbourhood, procedural 3D scenery &amp; synthesized street audio</p><p><b>Illustration</b> Original AI-assisted title artwork</p><p><b>Technology</b> Three.js, React and TypeScript</p></div><button className="ast-textlink ast-paper-link" onClick={()=>setPanel('guide')}>Controls &amp; guide</button></>}
      {panel==='settings'&&<><div className="ast-kicker">DISPATCH / GARAGE</div><h2>Settings.</h2>{settings}</>}{panel==='modes'&&<>{modes}<div className="ast-variant"><small>Playing in {TOWN.label}</small><button type="button" onClick={()=>window.location.assign(nextTownURL())}>Shuffle streets ↗</button></div></>}
    </DispatchDialog>}
  </main>;
}
