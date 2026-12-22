import {loadModels} from './game/models';
import { useEffect, useRef, useState } from 'react';
import { AudioEngine } from './game/audio';
import { GameEngine, loadProgress } from './game/engine';
import { GameUI } from './ui/GameUI';

export default function App() {
  const [audio] = useState(()=>{
    const sound = new AudioEngine();
    const settings = loadProgress().audio;
    sound.setVolumes(settings);
    sound.setMuted(settings.muted);
    return sound;
  });
  useEffect(()=>{
    const unlock=()=>audio.init();
    window.addEventListener("keydown",unlock,{once:true});
    return ()=>{window.removeEventListener("keydown",unlock);audio.dispose()};
  },[audio]);
  const hostRef = useRef<HTMLDivElement>(null);
  const [worldRequested, requestWorld] = useState(false);
  const [engine, setEngine] = useState<GameEngine | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!worldRequested) return;
    let cancelled = false;
    let eng: GameEngine | null = null;
    const boot = async () => {
      try {
        // The world's canvas textures use the display fonts, so wait briefly for them.
        try {
          await Promise.race([document.fonts.ready, new Promise((res) => setTimeout(res, 1600))]);
          await Promise.race([
            Promise.all([document.fonts.load('800 64px "Baloo 2"'), document.fonts.load('700 28px "Caveat"')]),
            new Promise((res) => setTimeout(res, 900)),
          ]);
        } catch { /* fall back to system fonts */ }
        await new Promise<void>((res) => requestAnimationFrame(() => res()));
        if (cancelled || !hostRef.current) return;
        await loadModels();
        if (cancelled || !hostRef.current) return;
        eng = new GameEngine(hostRef.current,audio);
        if (cancelled) { eng.dispose(); return; }
        const token = new URLSearchParams(window.location.search).get('c');
        if (token) eng.setIncomingChallengeToken(token);
        setEngine(eng);
      } catch (err) {
        console.error(err);
        setError(err instanceof Error ? err.message : 'Unknown startup error');
      }
    };
    void boot();
    return () => {
      cancelled = true;
      if (eng) eng.dispose();
    };
  }, [worldRequested,audio]);

  return (
    <div className="game-root" onPointerDownCapture={()=>audio.init()} onKeyDownCapture={()=>audio.init()}
      onClickCapture={e=>{
        if(e.target instanceof Element && e.target.closest('.ast-cover button, .ast-cover input[type=checkbox]')){
          audio.init();
          audio.menuClick();
        }
      }}>
      <div ref={hostRef} className="game-host" aria-label="A Street Too Far: interactive 3D neighbourhood" />
      {!error && <GameUI engine={engine} prepare={()=>requestWorld(true)} />}
      {error && (
        <div className="boot-screen">
          <div className="boot-kicker">DAAK · Shanti Nagar</div>
          <h1 className="boot-title">The street<br/><span>couldn’t open.</span></h1>
          <p className="boot-line">Check your connection and WebGL 2 support, then retry.</p>
          <div className="ast-cta-row"><button className="ast-play" onClick={()=>window.location.reload()}>Try again</button><button className="ast-textlink" onClick={()=>{setError(null);requestWorld(false);}}>Back to menu</button></div>
          <p className="boot-line" style={{ opacity: 0.6, fontSize: '0.75rem', marginTop: '0.6rem' }}>{error}</p>
        </div>
      )}
    </div>
  );
}
