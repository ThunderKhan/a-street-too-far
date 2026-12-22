import { useEffect, useRef, useState } from 'react';
import { GameEngine } from './game/engine';
import { GameUI } from './ui/GameUI';

export default function App() {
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
        eng = new GameEngine(hostRef.current);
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
  }, [worldRequested]);

  return (
    <div className="game-root">
      <div ref={hostRef} className="game-host" aria-label="A Street Too Far: interactive 3D neighbourhood" />
      {!error && <GameUI engine={engine} prepare={()=>requestWorld(true)} />}
      {error && (
        <div className="boot-screen">
          <div className="boot-kicker">DAAK · Shanti Nagar</div>
          <h1 className="boot-title">The street<br/><span>couldn’t open.</span></h1>
          <p className="boot-line">This game needs WebGL 2. Turn on hardware acceleration in your browser, then reload.</p>
          <div className="ast-cta-row"><button className="ast-play" onClick={()=>window.location.reload()}>Try again</button><button className="ast-textlink" onClick={()=>{setError(null);requestWorld(false);}}>Back to menu</button></div>
          <p className="boot-line" style={{ opacity: 0.6, fontSize: '0.75rem', marginTop: '0.6rem' }}>{error}</p>
        </div>
      )}
    </div>
  );
}
