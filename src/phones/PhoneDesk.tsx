/// <reference types="vite/client" />
import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import type { GameEngine } from '../game/engine';
import { beginCouchShift } from '../friend/CouchPanel';
import { DispatchDialog, readIdentity, RIDERS } from '../ui/DispatchCover';
import { connect, controls, roles, type Status } from './controller';
import styles from './phones.css?inline';

type Props = {engine:GameEngine|null; prepare:()=>void; open:boolean; dismiss:()=>void};

export function PhoneDesk({engine,prepare,open,dismiss}:Props) {
  const [status,setStatus] = useState<Status|null>(null);
  const [message,setMessage] = useState('');
  const [busy,setBusy] = useState(false);
  const session = useRef<ReturnType<typeof controls>|null>(null);
  const request = useRef<AbortController|null>(null);
  const phase = engine?.getSnapshot().phase ?? 'title';
  const previous = useRef(phase);
  const stop = () => {
    request.current?.abort();
    request.current = null;
    session.current?.close();
    session.current = null;
    setStatus(null);
    setBusy(false);
    setMessage('');
  };
  useEffect(()=>{
    window.addEventListener('pagehide',stop);
    return ()=>{window.removeEventListener('pagehide',stop); stop();};
  },[]);
  useLayoutEffect(()=>{
    if (phase==='title' && previous.current!=='title') stop();
    previous.current = phase;
    session.current?.update({engine,prepare,pairing:open,closePanel:dismiss,start(shift) {
      if (!engine || engine.getSnapshot().phase!=='title') return;
      const person = readIdentity();
      engine.setPlayerCharacter({...person,name:person.name.trim() || RIDERS.find(r=>r.id===person.avatar)!.name});
      if (shift==='together') beginCouchShift(engine);
      else engine.startShift(shift);
    }});
  });
  const start = async () => {
    const attempt = new AbortController();
    request.current = attempt;
    const fail = () => {
      if (attempt.signal.aborted) return;
      stop();
      setMessage('Phone connection ended. Check the local server and try again.');
    };
    setBusy(true);
    setMessage('');
    try {
      const connection = await connect(attempt.signal);
      if (attempt.signal.aborted) return connection.room.close();
      session.current = controls(connection,s=>{if (!attempt.signal.aborted) setStatus(s);},fail);
      setBusy(false);
    } catch { fail(); }
  };
  const close = () => { if (busy) stop(); dismiss(); };
  const away = status?.seats.find(p=>!p.connected);
  if (!open) {
    const alert = message || (status && !status.online ? 'Reconnecting phones…' :
      away ? 'Phone #'+away.number+' disconnected. Seat held for 5 minutes.' : '');
    return alert ? <><style>{styles}</style><div className="phone-alert" role="status">{alert} {phase==='playing'?'Pause to manage phones.':''}</div></> : null;
  }
  return <DispatchDialog label="Phone controls" close={close}>
    <style>{styles}</style>
    <h2>Phone controls</h2>
    {!status ? <>
      <p className="ast-intro">Drive with a wheel or send a clue from the resident’s seat. The keyboard still works.</p>
      <p className="ast-role-note">Connect opens a Controller+ server on this computer. Use trusted Wi-Fi only. The QR lets anyone who sees it join. Controls and seat labels travel unencrypted on the local network. No public relay or account.</p>
      <p role="status">{busy?'Connecting to the local server…':message}</p>
      <div className="ast-cta-row">
        <button className="ast-play" disabled={busy} onClick={start}>{message?'Retry':'Connect'}</button>
        <button className="ast-textlink" onClick={close}>Cancel</button>
      </div>
    </> : <>
      <div className="phone-pair">
        {status.online && status.qr && <figure>
          <img alt="Scan to join this game" src={'data:image/svg+xml;charset=utf-8,'+encodeURIComponent(status.qr)}/>
          {session.current?.room.joinCode && <figcaption>{session.current.room.joinCode}</figcaption>}
        </figure>}
        <div>
          <div className="ast-kicker" role="status">{!status.online?'Reconnecting…':status.seats.length?'Paired phones':'Waiting for phones'}</div>
          <p>Scan with your phone camera on the same Wi-Fi. Open in your browser, skip the name and choose a seat.</p>
          {status.seats.map(p=><div className="phone-seat" key={p.id}>
            <span><strong style={{color:p.role?roles[p.role].color:'white'}}>{p.role?roles[p.role].name:'Choose a seat'}</strong><br/>Phone #{p.number} · {p.connected?'Paired':'Reconnecting'}</span>
            <button aria-label={'Remove phone '+p.number} onClick={()=>session.current?.room.remove(p.id)}>Remove</button>
          </div>)}
          <p>For two players, pick <b>Ride together</b> on P1 or <b>A friend</b> on the computer. Use pause to manage phones.</p>
        </div>
      </div>
      <div className="ast-cta-row">
        <button className="ast-play" onClick={close}>Done</button>
        <button className="ast-textlink" onClick={stop}>Disconnect all</button>
      </div>
    </>}
  </DispatchDialog>;
}
