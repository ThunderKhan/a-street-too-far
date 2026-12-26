import { useEffect, useMemo, useRef, useState, useSyncExternalStore, type CSSProperties } from 'react';
import type { GameEngine } from '../game/engine';
import type { ChatMsg } from '../game/agent';
import type { GameSnapshot, ReceiptData } from '../game/gameTypes';
import { MODE_INFO, RIDER_PROMPTS, fmtClock, fmtSeconds } from '../game/gameTypes';
import { MapSvg, RouteMapSvg } from './MapSvg';
import { downloadReceiptImage } from './receiptImage';
import { DispatchCover, readIdentity } from './DispatchCover';
import { ClueConsent, CustomerConsole, StreetTools } from './StreetTools';
import { CouchPanel } from '../friend/CouchPanel';
import { PhoneDesk } from '../phones/PhoneDesk';
import './dispatch.css';

/* ------------------------------------------------------------------ */
/* Shared bits                                                          */
/* ------------------------------------------------------------------ */

const stopFocus = (e: { preventDefault: () => void }) => e.preventDefault();

async function copyText(text: string): Promise<boolean> {
  try {
    if (navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch { /* fall through */ }
  try {
    const ta = document.createElement('textarea');
    ta.value = text; ta.style.position = 'fixed'; ta.style.opacity = '0';
    document.body.appendChild(ta); ta.select();
    const ok = document.execCommand('copy');
    ta.remove();
    return ok;
  } catch { return false; }
}

function Stars({ count, big = false }: { count: number; big?: boolean }) {
  return <span className={`stars ${big ? 'stars-big' : ''}`} aria-label={`${count} out of 5 stars`}>{'★'.repeat(Math.max(0, Math.min(5, count)))}<i>{'★'.repeat(Math.max(0, 5 - Math.max(0, Math.min(5, count))))}</i></span>;
}

function VolumeRow({ engine, label, kind, value }: { engine: GameEngine; label: string; kind: 'master' | 'music' | 'sfx'; value: number }) {
  return (
    <label className="vol-row">
      <span className="vol-label">{label}</span>
      <input
        className="vol-slider" type="range" min={0} max={1} step={0.01} value={value}
        style={{ '--val': `${Math.round(value * 100)}%` } as CSSProperties}
        onChange={(e) => engine.setAudioVolume(kind, Number(e.target.value))}
        aria-label={`${label} volume`}
      />
      <span className="vol-value">{Math.round(value * 100)}</span>
    </label>
  );
}

function SettingsBody({ engine, snapshot, onClose, showClose = true }: { engine: GameEngine; snapshot: GameSnapshot; onClose?: () => void; showClose?: boolean }) {
  const [confirmReset, setConfirmReset] = useState(false);
  const p = snapshot.progress;
  return (
    <div className="settings-body">
      {showClose && (
        <div className="panel-head">
          <div><div className="panel-kicker">Dispatch / Garage</div><div className="panel-title">Settings &amp; Garage</div></div>
          <button className="panel-close" onClick={onClose}>Close <kbd>Esc</kbd></button>
        </div>
      )}
      <div className="settings-cols">
        <section className="settings-section">
          <h3>Sound</h3>
          <VolumeRow engine={engine} label="Master" kind="master" value={snapshot.audio.master} />
          <VolumeRow engine={engine} label="Music" kind="music" value={snapshot.audio.music} />
          <VolumeRow engine={engine} label="World &amp; scooter" kind="sfx" value={snapshot.audio.sfx} />
          <button className={`switch-btn ${snapshot.audio.muted ? 'on' : ''}`} onClick={() => engine.setMuted(!snapshot.audio.muted)}>
            {snapshot.audio.muted ? 'Unmute sound' : 'Mute all sound'}
          </button>
          <p className="settings-note">Sound starts after your first tap. Directional captions remain on when muted.</p>
        </section>
        <section className="settings-section">
          <h3>Controls</h3>
          <div className="control-list">
            <div><kbd>W</kbd><kbd>A</kbd><kbd>S</kbd><kbd>D</kbd> or arrows <span>drive</span></div>
            <div><kbd>Space</kbd> <span>handbrake / sharp turn</span></div>
            <div><kbd>Shift</kbd> <span>boost</span> · <kbd>H</kbd> <span>horn</span> · <kbd>R</kbd> <span>recover</span></div>
            <div><kbd>Q</kbd> <span>phone</span> · <kbd>E</kbd> <span>parcel / deliver</span> · <kbd>F</kbd> <span>wave</span></div>
            <div><kbd>M</kbd> <span>map</span> · <kbd>V</kbd> <span>camera</span> · <kbd>C</kbd> <span>recenter</span> · <kbd>Esc</kbd> <span>pause</span></div>
            <div className="control-note">Drag to look around; scroll to zoom. V cycles views. Z chase · X first person · B overhead.</div>
          </div>
        </section>
      </div>

      <section className="settings-section garage-section">
        <div className="garage-head">
          <h3>Garage · scooter paint</h3>
          <span className="garage-level">Level {p.level} · {p.levelTitle} · {p.deliveries} deliveries</span>
        </div>
        <p className="settings-note">Complete deliveries to unlock colours. Selecting an unlocked paint changes your scooter.</p>
        <div className="paints">
          {p.paints.map((paint) => (
            <button
              key={paint.id}
              className={`paint-swatch ${paint.unlocked ? '' : 'is-locked'} ${paint.selected ? 'is-selected' : ''}`}
              disabled={!paint.unlocked}
              onClick={() => engine.selectPaint(paint.id)}
              title={paint.unlocked ? paint.name : `Locked — ${paint.unlockAt} completed deliveries`}
            >
              <span className="swatch-dab" style={{ background: `linear-gradient(135deg, ${paint.body} 0 58%, ${paint.panel} 58% 77%, ${paint.accent} 77% 100%)` }} />
              <span className="swatch-name">{paint.name}</span>
              <span className="swatch-meta">{paint.unlocked ? (paint.selected ? 'Selected' : 'Select') : `${paint.unlockAt} deliveries`}</span>
            </button>
          ))}
        </div>
        <h3 className="perk-title">Scooter parts</h3>
        <div className="perks">
          {p.perks.map((perk) => (
            <div key={perk.name} className={`perk ${perk.unlocked ? 'is-on' : 'is-off'}`}>
              <span className="perk-mark">{perk.unlocked ? '✦' : '·'}</span>
              <span><b>{perk.name}</b><small>{perk.unlocked ? perk.description : `${perk.unlockAt} completed deliveries — ${perk.description}`}</small></span>
            </div>
          ))}
        </div>
        <div className="settings-foot">
          <span className="progress-line">₹{p.coins} · {p.xp} XP / {p.nextLevelXp} XP · streak {p.streak} (best {p.bestStreak})</span>
          {confirmReset ? (
            <span className="reset-confirm">
              <button className="link-btn danger" onClick={() => { engine.resetProgress(); setConfirmReset(false); }}>Yes, reset progress</button>
              <button className="link-btn" onClick={() => setConfirmReset(false)}>Cancel</button>
            </span>
          ) : (
            <button className="link-btn" onClick={() => setConfirmReset(true)}>Reset local progress</button>
          )}
        </div>
      </section>
    </div>
  );
}

const MODE_EMOJI: Record<string, string> = { career: 'DAAK', rush: '5:00', daily: 'AAF', nomap: 'N / A' };

function ModesPanel({ engine, snapshot, onClose }: { engine: GameEngine; snapshot: GameSnapshot; onClose: () => void }) {
  return (
    <div className="panel-head-wrap">
      <div className="panel-head">
        <div><div className="panel-kicker">One neighbourhood, different shifts</div><div className="panel-title">Shifts</div></div>
      </div>
      <div className="mode-list">
        {MODE_INFO.map((m) => {
          const li = m.mode === 'rush' ? 0 : snapshot.progress.level - 1;
          return (
            <div className="mode-row" key={m.mode}>
              <div className="mode-stamp">{MODE_EMOJI[m.mode]}</div>
              <div className="mode-copy">
                <div className="mode-kicker">{m.kicker}{m.mode === 'rush' ? ' · available now' : m.mode === 'career' ? ` · Level ${snapshot.progress.level}` : m.mode === 'daily' ? ` · ${snapshot.daily.dateText}` : ' · navigate by landmarks'}</div>
                <div className="mode-name">{m.name}{m.mode === 'career' && <span className="mode-current">recommended</span>}</div>
                <div className="mode-desc">{m.description}{m.mode === 'daily' && snapshot.daily.best ? ` Your best today: ${fmtClock(snapshot.daily.best.time)} (${snapshot.daily.best.calls} calls).` : ''}</div>
              </div>
              <button className="btn-go" onClick={() => { onClose(); engine.startShift(m.mode); }} onMouseDown={stopFocus}><span>RIDE</span><span className="btn-go-arrow">→</span></button>
              <div className="mode-level">{m.mode === 'rush' ? '5 min' : m.mode === 'daily' ? '1 drop' : m.mode === 'nomap' ? 'Zero map' : `Level ${li + 1}`}</div>
            </div>
          );
        })}
      </div>
      <p className="settings-note mode-footnote">Your progress stays on this device. Career deliveries unlock scooter paint and parts.</p>
    </div>
  );
}

function tickerVisible(snapshot: GameSnapshot): boolean {
  return !snapshot.phone.open;
}

function HudFeed({ snapshot }: { snapshot: GameSnapshot }) {
  return (
    <>
      {snapshot.rushCard && (
        <div className="hud-rushcard">
          <span className="rcoat">DROP {snapshot.rushCard.drop} ✓</span>
          <Stars count={snapshot.rushCard.stars} />
          <span>{fmtSeconds(snapshot.rushCard.seconds)} · +₹{snapshot.rushCard.payout}</span>
        </div>
      )}
      {snapshot.toast && (
        <div key={snapshot.toast.id} className={`hud-toast hud-toast-${snapshot.toast.kind}`}>
          <span className="toast-mark">{snapshot.toast.kind === 'landmark' ? '◆' : snapshot.toast.kind === 'warn' ? '!' : snapshot.toast.kind === 'good' ? '✓' : 'i'}</span>
          <span><b>{snapshot.toast.title}</b><span>{snapshot.toast.text}</span></span>
        </div>
      )}
      {snapshot.ticker && tickerVisible(snapshot) && (
        <div key={snapshot.ticker.id} className="hud-ticker">
          <span className="ticker-from">{snapshot.ticker.from}<i>on phone</i></span>
          <span className="ticker-text">{snapshot.ticker.text}</span>
        </div>
      )}
      {snapshot.soundHints.length > 0 && (
        <div className="sound-hints">
          {snapshot.soundHints.map((h) => (
            <span className="sound-hint" key={h.id} title={`Sound: ${h.direction}, ${h.distance} metres`}>
              <span aria-hidden="true" className="sound-arrow" style={{ transform: `rotate(${h.arrow.toFixed(0)}deg)` }}>↑</span>
              <span>{h.label}</span><i>{h.direction} · {h.distance}m</i>
            </span>
          ))}
        </div>
      )}
    </>
  );
}

function Hud({ engine, snapshot, touch }: { engine: GameEngine; snapshot: GameSnapshot; touch: boolean }) {
  const d = snapshot.delivery;
  const t = snapshot.timer;
  const rush = t.kind === 'rush';
  if (snapshot.phase === 'receipt' && !d) return null;
  const clock = rush ? fmtClock(Math.ceil(t.rushTimeLeft)) : fmtClock(Math.max(0, t.parSeconds - t.elapsed));
  const timerLabel = rush ? `RUSH HOUR · ${t.rushDrops} DROPS` : t.late ? `LATE +${fmtClock(t.lateBy)}` : `EXPECTED BY ${fmtClock(t.parSeconds)}`;
  const speed = Math.round(snapshot.player.speedKmh);
  const interactLabel = d && d.objectiveKind === 'pickup' ? 'COLLECT PARCEL' : d && d.objectiveKind === 'deliver' ? 'HAND OVER' : 'E · CHECK';
  return (
    <div className={`hud ${touch ? 'hud-touch' : ''}`}>
      <div className="hud-top-left">
        {d && (
          <div className="slip-card">
            <div className="slip-top"><span>DAAK · ORDER #{d.orderNo}</span><span className="slip-title">{d.title}</span></div>
            <div className="slip-customer">{d.customerName} <span>· {d.customerShort === d.customerName ? 'customer' : d.profile}</span></div>
            <div className="slip-address">{d.addressLine}</div>
            <div className="slip-landmark"><span className="lm-dot" /> {d.landmarkHint}</div>
            <div className="slip-quote">{d.instructions}</div>
            <div className="slip-objective"><span className={`objective-dot ${d.objectiveKind}`} />{d.objective}</div>
          </div>
        )}
      </div>

      <div className="hud-top-center">
        <div className={`timer-badge ${rush ? 'is-rush' : t.late ? 'is-late' : ''}`}>
          <span className="timer-digits">{clock}</span>
          <span className="timer-label">{timerLabel}</span>
        </div>
        {!touch && <HudFeed snapshot={snapshot} />}
      </div>

      <div className="hud-top-right">
        {!snapshot.noMap ? (
          <div className="map-card paper">
            <div className="map-head"><span className="map-title">SHANTI NAGAR</span><span className="map-sub">map · {snapshot.map.discoveredLandmarks.length} known</span></div>
            <button type="button" className="ast-map-open" aria-label="Open neighbourhood map" onClick={()=>engine.toggleMap()}><span className="map-frame map-frame-mini"><MapSvg map={snapshot.map} compact /></span></button>
            <div className="map-card-foot"><span><i className="legend-dot orange" /> you</span><span><i className="legend-dot rust" /> search area</span></div>
          </div>
        ) : (
          <div className="no-map-card paper"><span className="no-map-stamp">NO MAP</span><span>Use signs, sounds and the phone.</span></div>
        )}
      </div>

      <div className="hud-bottomleft">
        <div className="speedo">
          <span className="speedo-num">{speed}</span><span className="speedo-unit">km/h</span>
        </div>
        <div className="boost-meter" title="Shift boost">
          <span className="boost-label">BOOST</span>
          <span className="boost-track"><i style={{ width: `${Math.round(snapshot.player.boostCharge * 100)}%` }} /></span>
          <span className="boost-key"><kbd>SHIFT</kbd></span>
        </div>
        {!touch && (
          <div className="key-hints" hidden={snapshot.player.speedNorm > .05}>
            <span><kbd>W</kbd><kbd>A</kbd><kbd>S</kbd><kbd>D</kbd> drive</span><span><kbd>Space</kbd> skid</span><span><kbd>V</kbd> camera</span><span><kbd>H</kbd> horn</span><span><kbd>Q</kbd> phone</span><span><kbd>E</kbd> interact</span><span><kbd>M</kbd> map</span>
          </div>
        )}
      </div>

      {!touch && (
        <div className="hud-bottomright">
          <div className={`package-chip ${d?.hasPackage ? 'is-loaded' : ''}`}><i /> {d?.hasPackage ? '1 parcel · DAAK bag' : 'Parcel at the counter'}</div>
          <div className="hud-buttons">
            <button className="hud-btn" onMouseDown={stopFocus} onClick={() => engine.togglePhone()} aria-label="Open phone (Q)">
              <svg aria-hidden="true" width="21" height="21" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><rect x="6" y="2" width="12" height="20" rx="2"/><path d="M10 18h4"/></svg><span><b>PHONE</b><i><kbd>Q</kbd> customer</i></span>
              {snapshot.phone.unread > 0 && <span className="hud-badge">{snapshot.phone.unread}</span>}
            </button>
            <button className={`hud-btn hud-btn-e ${d?.hasPackage ? 'is-ready' : ''}`} onMouseDown={stopFocus} onClick={() => engine.interact()} aria-label="Interact (E)">
              <span className="hud-btn-icon hud-btn-e-icon">E</span><span><b>{interactLabel}</b><i><kbd>E</kbd> {d && d.objectiveKind === 'pickup' ? 'collect parcel' : 'deliver parcel'}</i></span>
            </button>
          </div>
          <button className="mini-mapbtn" onMouseDown={stopFocus} onClick={() => engine.toggleMap()} aria-label="Open map (M)">Open map <kbd>M</kbd></button>
        </div>
      )}

      {touch && (
        <div className="hud-touch-feed">
          {snapshot.rushCard && <HudFeed snapshot={{ ...snapshot, toast: null, ticker: null, soundHints: [] }} />}
          {snapshot.toast && <HudFeed snapshot={{ ...snapshot, rushCard: null, ticker: null, soundHints: [] }} />}
          {snapshot.ticker && tickerVisible(snapshot) && <HudFeed snapshot={{ ...snapshot, rushCard: null, toast: null, soundHints: [] }} />}
          {snapshot.soundHints.length > 0 && <HudFeed snapshot={{ ...snapshot, rushCard: null, toast: null, ticker: null }} />}
        </div>
      )}
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Touch controls                                                       */
/* ------------------------------------------------------------------ */

function TouchControls({ engine, snapshot, customer = false }: { engine: GameEngine; snapshot: GameSnapshot; customer?:boolean }) {
  const d = snapshot.delivery;
  const hold = (name: 'forward' | 'back' | 'left' | 'right' | 'brake', on: boolean) => (e: React.PointerEvent<HTMLButtonElement>) => {
    e.preventDefault();
    if (on) { try { e.currentTarget.setPointerCapture(e.pointerId); } catch { /* ignore */ } }
    engine.setVirtualControl(name, on);
  };
  const interact = () => engine.interact();
  const eLabel = !d?.hasPackage ? 'COLLECT' : d.objectiveKind === 'deliver' ? 'HAND OVER' : 'CHECK';
  return (
    <div className={customer?'touch-controls customer-touch':'touch-controls'}>
      <div className="touch-left">
        <div className="touch-dpad">
          <button className="touch-btn touch-up" aria-label={customer?'Walk forward':'Accelerate'} onPointerDown={hold('forward', true)} onPointerUp={hold('forward', false)} onPointerCancel={hold('forward', false)} onLostPointerCapture={hold('forward', false)} onMouseDown={stopFocus}>▲</button>
          <button className="touch-btn touch-leftbtn" aria-label="Steer left" onPointerDown={hold('left', true)} onPointerUp={hold('left', false)} onPointerCancel={hold('left', false)} onLostPointerCapture={hold('left', false)} onMouseDown={stopFocus}>◀</button>
          <button className="touch-btn touch-rightbtn" aria-label="Steer right" onPointerDown={hold('right', true)} onPointerUp={hold('right', false)} onPointerCancel={hold('right', false)} onLostPointerCapture={hold('right', false)} onMouseDown={stopFocus}>▶</button>
          <button className="touch-btn touch-down" aria-label={customer?'Step backward':'Brake and reverse'} onPointerDown={hold('back', true)} onPointerUp={hold('back', false)} onPointerCancel={hold('back', false)} onLostPointerCapture={hold('back', false)} onMouseDown={stopFocus}>▼</button>
        </div>
        <button className="touch-btn touch-brake" hidden={customer} aria-label="Handbrake" onPointerDown={hold('brake', true)} onPointerUp={hold('brake', false)} onPointerCancel={hold('brake', false)} onLostPointerCapture={hold('brake', false)} onMouseDown={stopFocus}>SKID</button>
      </div>
      <div className="touch-right" hidden={customer}>
        <div className="touch-aux">
          <button className="touch-btn touch-auxbtn" onPointerDown={stopFocus} onClick={() => engine.togglePhone()} aria-label="Phone">☎{snapshot.phone.unread > 0 && <i className="touch-badge">{snapshot.phone.unread}</i>}</button>
          <button className="touch-btn touch-auxbtn" onPointerDown={stopFocus} onClick={() => engine.toggleMap()} aria-label="Map">MAP</button>
          <button className="touch-btn touch-auxbtn" onPointerDown={stopFocus} onClick={() => engine.pressHorn()} aria-label="Horn">HORN</button>
          <button className="touch-btn touch-auxbtn" onPointerDown={stopFocus} onClick={() => engine.triggerBoost()} aria-label="Boost">BOOST</button>
          <button className="touch-btn touch-auxbtn" onPointerDown={stopFocus} onClick={() => engine.wave()} aria-label="Wave">WAVE</button>
          <button className="touch-btn touch-auxbtn" onPointerDown={stopFocus} onClick={() => engine.recoverVehicle()} aria-label="Recover scooter">RESET</button>
        </div>
        <button className="touch-btn touch-e" aria-label="Interact" onPointerDown={stopFocus} onClick={interact}><b>E</b><span>{eLabel}</span></button>
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Phone                                                                */
/* ------------------------------------------------------------------ */

function PhonePanel({ engine, snapshot }: { engine: GameEngine; snapshot: GameSnapshot }) {
  const [text, setText] = useState('');
  const endRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const open = snapshot.phone.open;
  const pending = snapshot.phone.pending;
  const msgs = snapshot.phone.messages;
  const resident=engine.roleView().role==='customer';
  useEffect(() => {
    if (open) endRef.current?.scrollIntoView({ block: 'end' });
  }, [msgs.length, pending, open]);
  const send = (value: string) => {
    const v = value.trim();
    if (!v || pending) return;
    if(resident) engine.sendCustomerClue(v); else engine.sendMessage(v);
    setText('');
    inputRef.current?.blur();
  };
  const lastAI=[...msgs].reverse().find(m=>m.provider||m.source==='partner');
  const label=lastAI?.source==='partner'?'Your partner':lastAI?.provider==='groq'?'Groq reply':lastAI?.provider==='gemini'?'Gemini reply':'Local directions';
  const live=lastAI?.provider==='groq'||lastAI?.provider==='gemini';
  if (!open) return null;
  return (
    <div className="phone-panel" role="dialog" aria-label="DAAK phone">
      <div className="phone-top">
        <div className="phoneTopLine">
          <span className={`phone-dot ${live ? 'live' : ''}`} />
          <span className="phone-name">DAAK PHONE</span>
          <span className={`phone-ai ${live ? 'live' : ''}`} title={snapshot.ai.detail}>{label}</span>
          <button className="panel-close phone-x" onClick={() => engine.closePhone()} >Close <kbd>Q</kbd></button>
        </div>
        <div className="phone-sub">{snapshot.delivery?.customerName} · {snapshot.delivery?.customerShort} {pending ? '· typing…' : '· line open'} <span className={`phone-line ${pending ? 'busy' : ''}`} /></div>
      </div>
      <div className="phone-chat" role="log" aria-live="polite" aria-label="Customer conversation">
        {msgs.map((m: ChatMsg, i: number) => (
          <div key={i} className={`msg msg-${m.role}`}>
            <span className="msg-role">{m.source==='partner'?'Your partner':m.role===(resident?'customer':'rider')?'You':resident?'Rider':snapshot.delivery?.customerShort ?? 'Customer'}</span>
            <span className="msg-bubble">{m.text}</span>{m.role===(resident?'rider':'customer') && <small className="ast-chip-source">{m.source==='partner'?'Local co-op':m.provider==='gemini'?'Gemini':m.provider==='groq'?'Groq':m.provider==='local'?'Local directions':'Order message'}</small>}
          </div>
        ))}
        {pending && <div className="msg msg-customer typing"><span className="msg-role">{snapshot.delivery?.customerShort}</span><span className="msg-bubble"><span className="typing-dots"><i/><i/><i/></span></span></div>}
        <div ref={endRef} />
      </div>
      <div className="quick-grid">
        {(resident?engine.roleView().clues.slice(0,3):RIDER_PROMPTS).map((q) => (
          <button key={q} className="quick-chip" disabled={pending} onMouseDown={stopFocus} onClick={() => send(q)}>{q}</button>
        ))}
      </div>
      <form className="phone-input-row" onSubmit={(e) => { e.preventDefault(); send(text); }}>
        <input
          ref={inputRef} className="phone-input" value={text} onChange={(e) => setText(e.target.value)}
          onFocus={() => engine.setTyping(true)} onBlur={() => engine.setTyping(false)}
          onKeyDown={(e) => { if (e.key === 'Escape') { e.preventDefault(); inputRef.current?.blur(); engine.closePhone(); } }}
          placeholder="Ask about a landmark…" maxLength={300} disabled={pending} autoComplete="off" spellCheck={false}
          aria-label="Message to customer"
        />
        <button className="phone-send" type="submit" disabled={pending || !text.trim()}>Send</button>
      </form>
      <div className="ast-phone-note"><ClueConsent/></div>
      <div className="phone-foot">Use only in-game landmarks. Close the phone to return to the road.</div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Map overlay                                                          */
/* ------------------------------------------------------------------ */

function MapOverlay({ engine, snapshot }: { engine: GameEngine; snapshot: GameSnapshot }) {
  if (!snapshot.mapOpen) return null;
  return (
    <div className="overlay-veil overlay-map" onMouseDown={(e) => { if (e.target === e.currentTarget) engine.closeMap(); }}>
      <div className="paper sheet map-sheet">
        <div className="sheet-head">
          <div><div className="sheet-kicker">Drawn from memory · approximate search area</div><div className="sheet-title">Neighbourhood map</div></div>
          <div className="sheet-head-right"><button className="panel-close" onClick={() => engine.closeMap()}>Close <kbd>M</kbd></button></div>
        </div>
        <div className="map-frame"><MapSvg map={snapshot.map} onMapClick={(x, z) => engine.addPersonalMarker(x, z)} /></div>
        <div className="map-legend">
          <span><i className="legend-dot orange" /> you</span>
          <span><i className="legend-swatch main" /> road</span>
          <span><i className="legend-dot rust" /> general search area</span>
          <span><i className="legend-swatch mark" /> your flag</span>
          <span className="legend-copy">Tap to leave a flag. The map never marks the exact door.</span>
        </div>
        <div className="sheet-foot">
          <span className="map-count">{snapshot.map.discoveredLandmarks.length} landmarks discovered {snapshot.map.discoveredRoads.length ? `· ${snapshot.map.discoveredRoads.length} streets mapped` : ''} {snapshot.map.discoveredLandmarks.length < snapshot.map.landmarks.length ? '· Explore to reveal more.' : '· Neighbourhood mapped.'}</span>
          <span className="marker-actions"><button className="link-btn" onClick={()=>engine.addPersonalMarker(snapshot.map.player.x,snapshot.map.player.z)}>Flag my position</button>
            {snapshot.map.markers.length > 0 && <span className="marker-count">{snapshot.map.markers.length } flags</span>}
            <button className="link-btn" onClick={() => engine.clearPersonalMarkers()} disabled={snapshot.map.markers.length === 0}>Clear flags</button>
          </span>
        </div>
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Pause                                                                */
/* ------------------------------------------------------------------ */

function PauseSheet({ engine, snapshot, phones }: { phones?:()=>void; engine: GameEngine; snapshot: GameSnapshot }) {
  return (
    <div className="overlay-veil overlay-pause">
      <div className="paper sheet pause-sheet">
        <div className="panel-head">
          <div><div className="panel-kicker">Dispatch / Break</div><div className="panel-title">Shift paused</div></div>
          <button className="panel-close" onClick={() => engine.resumeGame()}>Resume <kbd>Esc</kbd></button>
        </div>
        <div className="pause-actions-top">
          <button className="btn-paper primary" onMouseDown={stopFocus} onClick={() => engine.resumeGame()}>RESUME SHIFT</button>
          <button className="btn-paper" onMouseDown={stopFocus} onClick={() => engine.restartMission()}>RESTART DELIVERY</button>
          <button className="btn-paper" onMouseDown={stopFocus} onClick={() => engine.returnToTitle()}>BACK TO DAAK HUB</button>
        </div>
        {phones && <button className="btn-paper" onClick={phones}>Phone controls</button>}
        <SettingsBody engine={engine} snapshot={snapshot} showClose={false} />
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Receipt                                                              */
/* ------------------------------------------------------------------ */

function ReceiptModal({ engine, receipt, phones }: { phones?:()=>void; engine: GameEngine; receipt: ReceiptData }) {
  const [copied, setCopied] = useState(false);
  const [linkShown, setLinkShown] = useState(false);
  const [download, setDownload] = useState<'idle' | 'ok' | 'fail'>('idle');
  const link = receipt.challengeLink;
  const isRush = receipt.kind === 'rush';
  const primaryLabel = isRush ? 'PLAY AGAIN' : receipt.mode === 'daily' ? 'TRY AGAIN' : receipt.mode === 'nomap' ? 'NEXT DELIVERY · NO MAP' : 'NEXT DELIVERY';
  const handleChallenge = async () => {
    if (!link) return;
    setLinkShown(true);
    const nav = navigator as Navigator & { share?: (data: { title?: string; text?: string; url?: string }) => Promise<void> };
    if (nav.share) {
      try {
        await nav.share({
          title: 'A Street Too Far',
          text: `Can you find this house in a shorter ride? My route: ${Math.round(receipt.travelled)} m in ${fmtClock(receipt.timeTaken)} with ${receipt.calls} phone call${receipt.calls === 1 ? '' : 's'}.`,
          url: link,
        });
        setCopied(true);
        return;
      } catch (err) { if (err instanceof DOMException && err.name === 'AbortError') return; }
    }
    const ok = await copyText(link);
    setCopied(ok);
  };
  const handleDownload = async () => {
    const ok = await downloadReceiptImage(receipt);
    setDownload(ok ? 'ok' : 'fail');
  };
  return (
    <div className="overlay-veil overlay-receipt">
      <div className="paper receipt-sheet">
        <div className="receipt-top">
          <div>
            <div className="receipt-brand">DAAK <span>A Street Too Far · delivery receipt</span></div>
            <div className="receipt-title">{isRush ? 'Rush Hour · shift complete' : receipt.title}</div>
            <div className="receipt-order">{isRush ? `5-MINUTE MADNESS · ${receipt.rush?.drops ?? 0} DROPS` : `ORDER #${receipt.orderNo} · DELIVERY #${receipt.deliveryNo}`}</div>
          </div>
          <div className="receipt-stamp">DAAK<br /><span>{isRush ? 'RUSH' : 'HOME'} ✓</span></div>
        </div>
        <div className="receipt-meta">
          <span>{receipt.role==='customer'?'Resident':'Rider'}: <b>{engine.roleView().name || readIdentity().name || 'Dispatch rider'}</b></span><span>{receipt.role==='customer'?'Courier':'Customer'}: <b>{receipt.role==='customer'?'DAAK rider':receipt.customerName}</b></span>{receipt.assisted&&<span className="ast-assisted">Assisted · roadside recovery</span>}
          {!isRush && <span>Address: <b>{receipt.placeLabel}</b></span>}
          <span>Time: <b>{fmtClock(receipt.timeTaken)}</b> {!isRush && <i>· expected {fmtClock(receipt.parSeconds)}{receipt.late ? ' · late' : ''}</i>}</span>
        </div>

        {isRush && receipt.rush ? (
          <div className="receipt-grid">
            <div className="receipt-fields">
              <div className="receipt-figures receipt-figures-rush">
                <div><span>Drops</span><b>{receipt.rush.drops}</b></div>
                <div><span>Average stars</span><b>{receipt.rush.avgStars} / 5</b></div>
                <div><span>Earned</span><b>₹{receipt.rush.coins}</b></div>
                <div><span>XP</span><b>+{receipt.rush.xp}</b></div>
              </div>
              <h4 className="receipt-h4">Drop log</h4>
              <div className="rush-log">
                {receipt.rush.log.map((d, i) => (
                  <div className="rush-drop" key={i}><span>{i + 1}. <b>#{d.orderNo}</b> {d.customer}</span><span><Stars count={d.stars} /> <i>{fmtClock(d.seconds)}</i></span></div>
                ))}
                {receipt.rush.log.length === 0 && <div className="receipt-small">No drops this time. In Rush Hour the parcel starts in your bag: head straight to the gate.</div>}
              </div>
            </div>
            <div className="receipt-right rush-aside">
              <div className="receipt-stars-line"><span>Shift rating</span><Stars count={receipt.stars} big /></div>
              <p className="receipt-quote">“{receipt.quote}”</p>
              <div className="receipt-rewards"><span>₹{receipt.payout} earned</span><span>+{receipt.xpGained} XP</span></div>
              {receipt.streak > 0 && <div className="receipt-small">Streak: {receipt.streak} consecutive delivery{receipt.streak === 1 ? '' : 's'}.</div>}
              <div className="receipt-level">Level {receipt.level} · {receipt.levelTitle}{receipt.levelUp ? ' · level up!' : ''}</div>
            </div>
          </div>
        ) : (
          <div className="receipt-grid">
            <div className="receipt-fields">
              <div className="receipt-figures">
                <div><span>Shortest road route</span><b>{Math.round(receipt.actualDistance)} m</b></div>
                <div><span>Distance travelled</span><b>{receipt.travelled >= 1000 ? `${(receipt.travelled / 1000).toFixed(2)} km` : `${Math.round(receipt.travelled)} m`}</b></div>
                <div><span>Wrong turns</span><b>{receipt.wrongTurns}</b></div>
                <div><span>Wrong gates</span><b>{receipt.wrongGates}</b></div>
                <div><span>Phone calls</span><b>{receipt.calls}</b></div>
                <div><span>Delivery time</span><b>{fmtClock(receipt.timeTaken)}</b></div>
              </div>
              <div className="receipt-quote-block">
                <div className="receipt-stars-line"><span>Customer rating</span><Stars count={receipt.stars} big /></div>
                <p className="receipt-quote">“{receipt.quote}”</p>
              </div>
              <div className="receipt-rewards"><span><b>+₹{receipt.payout}</b> {receipt.tip > 0 ? `(tip ₹${receipt.tip} included)` : '(no tip)'}</span><span><b>+{receipt.xpGained} XP</b></span>{receipt.payout > 0 && <span className="receipt-reward-note">Level {receipt.level} · {receipt.levelTitle}{receipt.levelUp ? ' — level up!' : ''}</span>}</div>
            </div>
            <div className="receipt-right">
              <div className="receipt-map"><RouteMapSvg receipt={receipt} /></div>
              <div className="receipt-map-caption"><span><i className="route-dash" /> Shortest road route: {Math.round(receipt.actualDistance)} m</span><span><i className="route-solid" /> Your route: {Math.round(receipt.travelled)} m</span></div>
            </div>
          </div>
        )}

        {!isRush && (
          <div className="challenge-result-row">
            {receipt.challengeResult?.active && (
              <div className={`challenge-result ${receipt.challengeResult.result === 'beat' ? 'win' : 'miss'}`}>
                <b>{receipt.challengeResult.result === 'beat'?'You beat the challenge.':'Challenge complete.'}</b>{' '}
                {'targetDistance' in receipt.challengeResult && typeof receipt.challengeResult.targetDistance==='number' ? <>Your route: {Math.round(receipt.travelled)} m · Friend’s route: {Math.round(receipt.challengeResult.targetDistance)} m. </>:null}
                You: {fmtClock(receipt.timeTaken)}, {receipt.calls} call(s). Friend: {fmtClock(receipt.challengeResult.targetTime)}, {receipt.challengeResult.targetCalls} call(s).
              </div>
            )}
            {receipt.mode === 'daily' && receipt.dailyBest !== undefined && (
              <div className={`challenge-result ${receipt.isDailyBest ? 'win' : ''}`}>{receipt.isDailyBest ? <>New daily best: <b>{fmtClock(receipt.dailyBest)}</b></> : <>Daily best: <b>{fmtClock(receipt.dailyBest)}</b>.</>}</div>
            )}
            {(receipt.unlockedPaints.length > 0 || receipt.unlockedPerks.length > 0) && (
              <div className="unlock-row">
                {receipt.unlockedPaints.map((p) => <span key={p.id} className="unlock-chip">New paint: {p.name}</span>)}
                {receipt.unlockedPerks.map((p) => <span key={p.name} className="unlock-chip perkchip">{p.name} — {p.description}</span>)}
              </div>
            )}
          </div>
        )}

        <div className="receipt-actions">
          <button className="btn-paper primary" onMouseDown={stopFocus} onClick={() => engine.nextDelivery()}>{primaryLabel} →</button>
          {link && (
            <button className="btn-paper challenge-btn" onMouseDown={stopFocus} onClick={handleChallenge}>{copied ? 'CHALLENGE READY ✓' : 'CHALLENGE A FRIEND'}</button>
          )}
          <button className="btn-paper" onMouseDown={stopFocus} onClick={handleDownload}>{download === 'ok' ? 'IMAGE DOWNLOADED ✓' : download === 'fail' ? 'DOWNLOAD FAILED — TRY AGAIN' : 'DOWNLOAD RECEIPT'}</button>
          <button className="btn-paper ghost" onMouseDown={stopFocus} onClick={() => engine.returnToTitle()}>BACK TO HUB</button>
          {phones && <button className="btn-paper" onClick={phones}>Phone controls</button>}
          {linkShown && link && (
            <div className="copy-row">
              <input className="link-input" readOnly value={link} onFocus={(e) => e.currentTarget.select()} aria-label="Challenge link" />
              <button className="link-btn" onMouseDown={stopFocus} onClick={async () => { const ok = await copyText(link); setCopied(ok); }}>{copied ? 'copied ✓' : 'copy link'}</button>
            </div>
          )}
        </div>
        {link&&<div className="receipt-footnote">Send this same delivery to a friend. They can play it in their own time.</div>}
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Root UI                                                              */
/* ------------------------------------------------------------------ */

const emptySubscribe = () => () => {};
const emptySnapshot = () => null;
function GameUI({ engine,prepare }: { engine: GameEngine | null; prepare:()=>void }) {
  const snapshot = useSyncExternalStore(engine?.subscribe ?? emptySubscribe, engine?.getSnapshot ?? emptySnapshot, engine?.getSnapshot ?? emptySnapshot);
  const touch = useMemo(() => typeof window !== 'undefined' && window.matchMedia('(pointer: coarse)').matches && window.matchMedia('(max-width: 1100px)').matches, []);
  const [pairing,setPairing] = useState(false);
  const phones = import.meta.env.MODE==='phones' && !snapshot?.challengeActive && engine?.roleView().role!=='customer' ? ()=>setPairing(true) : undefined;
  const desk = phones && <PhoneDesk engine={engine} prepare={prepare} open={pairing} dismiss={()=>setPairing(false)}/>;
  if(!engine || !snapshot || snapshot.phase==='title')return <>{desk}<DispatchCover phones={phones} prepare={prepare} engine={engine} snapshot={snapshot} settings={engine && snapshot?<SettingsBody engine={engine} snapshot={snapshot} showClose={false}/>:<p role="status">Opening the garage…</p>} modes={engine && snapshot?<ModesPanel engine={engine} snapshot={snapshot} onClose={()=>{}}/>:<p role="status">Opening the depot…</p>}/>{engine&&<CouchPanel engine={engine}/>}</>;
  const inGame=true;
  const customer=engine.roleView().role==='customer';
  return (
    <>
      {desk}
      {inGame && !customer && snapshot.phase !== 'receipt' && <Hud engine={engine} snapshot={snapshot} touch={touch} />}
      {snapshot.phase==='playing' && !snapshot.mapOpen && !snapshot.phone.open && <StreetTools engine={engine}/>}
      {snapshot.phase==='playing' && customer && !snapshot.phone.open && <CustomerConsole engine={engine} pending={snapshot.phone.pending}/>}
      {inGame &&<CouchPanel engine={engine}/>}
      {snapshot.phase === 'playing' && touch && !snapshot.mapOpen && !snapshot.phone.open && <TouchControls engine={engine} snapshot={snapshot} customer={customer} />}
      {snapshot.phase === 'playing' && snapshot.phone.open && <PhonePanel engine={engine} snapshot={snapshot} />}
      {snapshot.phase === 'playing' && snapshot.mapOpen && <MapOverlay engine={engine} snapshot={snapshot} />}
      {snapshot.phase === 'paused' && <PauseSheet phones={phones} engine={engine} snapshot={snapshot} />}
      {snapshot.phase === 'receipt' && snapshot.receipt && <ReceiptModal phones={phones} engine={engine} receipt={snapshot.receipt} />}
    </>
  );
}

export { GameUI };
