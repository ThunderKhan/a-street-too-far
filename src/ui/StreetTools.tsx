import { useEffect, useRef, useState } from 'react';
import type { GameEngine } from '../game/engine';
import { liveCluesEnabled, setLiveCluesEnabled } from '../game/roleAI';
export function ClueConsent(){
  const [on,setOn]=useState(()=>liveCluesEnabled());
  if(location.protocol==="file:")return <p className="ast-role-note">Offline edition · Local clues</p>;
  return <label className="ast-live-choice"><input type="checkbox" checked={on} onChange={e=>{const next=e.currentTarget.checked;setLiveCluesEnabled(next);setOn(next);}}/><span><b>Enable live AI clues</b><small>{on?'Only describe things in the game. Your clues may be sent to the configured AI service.':'Off by default. Local directions work without a connection.'}</small></span></label>;
}
const views=[['third','Chase'],['first','First'],['bird','Overhead']] as const;
export function StreetTools({engine}:{engine:GameEngine}){
  const role=engine.roleView();
  return <div className="ast-toolbar" role="group" aria-label="Camera and pause controls"><span className="ast-cam-label">VIEW</span>{views.map(([id,label])=><button key={id} type="button" onClick={()=>engine.setCameraView(id)} aria-label={id==='first'?'First-person camera':id==='third'?'Third-person chase camera':'Overhead camera'} aria-pressed={role.camera===id} title={id==='first'?'First person':id==='third'?'Third person':'Overhead'}>{label}</button>)}<button className="ast-pause" onClick={()=>engine.pauseGame()} aria-label="Pause game">Ⅱ</button></div>;
}
export function CustomerConsole({engine,pending}:{engine:GameEngine;pending:boolean}){
  const role=engine.roleView(),[clue,setClue]=useState(''),[folded,fold]=useState(false),[last,setLast]=useState('');const input=useRef<HTMLInputElement>(null),stage=role.stage;
  useEffect(()=>{if(stage==='delivered')fold(false)},[stage]);
  const send=(msg:string)=>{const s=msg.trim();if(!s||pending)return;engine.sendCustomerClue(s);setLast(s);setClue('');input.current?.blur()};
  return <section className="ast-role-console" aria-label="Customer dispatch"><div className="ast-console-head"><span className="ast-console-label">CUSTOMER / {role.name || 'RESIDENT'}</span><button type="button" className="ast-fold" aria-expanded={!folded} onClick={()=>fold(!folded)}>{folded?'Open clues':'Hide clues'}</button></div>
    <h2>{stage==='delivered'?'Parcel received.':stage==='nearby'?'Your rider is nearby.':'Guide your rider.'}</h2>
    <p role="status" aria-live="polite">{role.status}</p>
    {!folded&&<><p><b>Your address:</b> {role.target||'Check the door and rooftop for landmarks.'}</p>
      {stage!=='delivered'&&<><div className="ast-clue-list">{role.clues.slice(0,3).map(t=><button key={t} type="button" disabled={pending} onClick={()=>send(t)}>{t}</button>)}</div><form className="ast-clue-form" onSubmit={e=>{e.preventDefault();send(clue)}}><input ref={input} value={clue} onChange={e=>setClue(e.target.value.slice(0,160))} aria-label="A landmark clue for the rider" placeholder="Describe what you can see…" maxLength={160}/><button disabled={!clue.trim()||pending}>Send</button></form></>}
      {last&&<p className="ast-sent-clue">Last clue: “{last}” · {pending?'Sending…':role.provider==='gemini'?'Gemini':role.provider==='groq'?'Groq':'Local rider'}</p>}
      {role.canHandover&&<button type="button" className="ast-hand" onClick={()=>engine.interact()}>Accept parcel · E</button>}
      {stage==='delivered'&&<button type="button" className="ast-hand" onClick={()=>engine.returnToTitle()}>Return to the depot</button>}</>}
  </section>;
}
