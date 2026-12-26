import { useCallback, useEffect, useState, useSyncExternalStore } from 'react';
import type { GameEngine } from '../game/engine';
import './couch.css';

/** Same-device co-op. No WebSocket, friend link, or matchmaking claim. Both people act on one simulation. */
const sessions = new WeakSet<GameEngine>();
const change = new EventTarget();
function setLocalGame(engine: GameEngine, value: boolean) {
  if (sessions.has(engine) === value) return;
  if (value) sessions.add(engine); else sessions.delete(engine);
  engine.setPartnerPresent(value);
  change.dispatchEvent(new Event('change'));
}
export function beginCouchShift(engine: GameEngine) {
  engine.startShift('career');
  if (sessions.has(engine)) { engine.setPartnerPresent(true); return; }
  setLocalGame(engine, true);
  // The HUD is unmounted on title; end the session from an engine subscription, not a HUD render.
  const stop = engine.subscribe(() => {
    if (engine.getSnapshot().phase !== 'title') return;
    stop();
    setLocalGame(engine, false);
  });
}
function onChange(f: () => void) {
  change.addEventListener('change', f);
  return () => change.removeEventListener('change', f);
}
export function CouchPanel({ engine }: {engine: GameEngine}) {
  const active = useSyncExternalStore(onChange, () => sessions.has(engine), () => false);
  const subscribePhase = useCallback((cb: () => void) => active ? engine.subscribe(cb) : () => {}, [active, engine]);
  const snap = useSyncExternalStore(subscribePhase, engine.getSnapshot);
  const [expanded, setExpanded] = useState(false);
  const [sent, setSent] = useState('');
  useEffect(() => {
    if (active && snap.phase === 'title') setLocalGame(engine, false);
  }, [engine, active, snap.phase]);
  useEffect(() => {
    setExpanded(false); setSent('');
  }, [active, snap.delivery?.orderNo]);
  const send = useCallback((index: number) => {
    const current = engine.getSnapshot();
    if (!sessions.has(engine) || current.phase !== 'playing') return;
    const card = engine.getPartnerCard();
    if (!card) return;
    const cue = index === 3 ? {key:'wave',text:'Stepped outside to wave.'} : card.cues[index];
    if (cue && engine.partnerSignal(cue.key)) setSent(index === 3 ? cue.text : 'Sent: ' + cue.text);
  }, [engine]);
  useEffect(() => {
    if (!active) return;
    const handler = (event: KeyboardEvent) => {
      if (event.repeat || event.altKey || event.ctrlKey || event.metaKey || event.isComposing) return;
      const node = event.target instanceof HTMLElement ? event.target : null;
      if (node && (node.isContentEditable || node.closest('input, textarea, select, [role="textbox"]'))) return;
      const index = ['Digit1', 'Digit2', 'Digit3', 'Digit4'].indexOf(event.code);
      if (index === -1 || engine.getSnapshot().phase !== 'playing') return;
      event.preventDefault();
      send(index);
    };
    window.addEventListener('keydown', handler);
    return () => window.removeEventListener('keydown', handler);
  }, [engine, active, send]);
  if (!active || snap.phase !== 'playing') return null;
  const card = engine.getPartnerCard();
  return <aside className="couch-card" aria-label="Local co-op resident controls">
    <button type="button" className="couch-head" aria-expanded={expanded} onClick={() => setExpanded(x=>!x)}>
      <span className="couch-player">P2</span><span>Resident desk <small>{import.meta.env.MODE==='phones'?'Shared screen':'Same keyboard'}</small></span>
      <span className="couch-chevron" aria-hidden>{expanded ? '⌃' : '⌄'}</span>
    </button>
    {expanded && <div className="couch-body">
      <p>{card ? <><strong>{card.name}</strong> · {card.home}</> : 'Player 1: pick up the parcel at the depot.'}</p>
      <small>Player 1 rides. Player 2 can call out a clue, press a number, or tap a button.</small>
      {card?.lastQuestion && <p className="couch-question">Rider: {card.lastQuestion}</p>}
      {card && <div className="couch-buttons">
        {card.cues.slice(0,3).map((c,i)=><button key={c.key} onClick={()=>send(i)} title={c.text}><kbd>{i+1}</kbd>{c.label}</button>)}
        <button onClick={()=>send(3)}><kbd>4</kbd>Step outside &amp; wave</button>
      </div>}
      <p role="status" className="couch-sent">{sent}</p>
    </div>}
  </aside>;
}
