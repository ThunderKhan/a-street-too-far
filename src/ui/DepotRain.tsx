import { useEffect, useRef } from 'react';

// Screen-space streaks and ellipse impacts on the lane below the depot.
export function DepotRain(){
  const ref=useRef<HTMLCanvasElement>(null);
  useEffect(()=>{
    const canvas=ref.current!, ctx=canvas.getContext('2d');
    if(!ctx)return;
    const quiet=matchMedia('(prefers-reduced-motion: reduce)');
    let frame=0, last=0;
    const drops=Array.from({length:240},()=>({
      x:Math.random(), y:Math.random(), depth:.35+.65*Math.random()
    }));
    function animate(now:number){
      frame=requestAnimationFrame(animate);
      if(now-last<32||!ctx)return;
      last=now;
      const w=canvas.clientWidth,h=canvas.clientHeight;
      if(canvas.width!==w||canvas.height!==h){canvas.width=w;canvas.height=h}
      ctx.clearRect(0,0,w,h);
      for(const drop of drops){
        const phase=(drop.y+now*.0014*drop.depth)%1;
        const x=drop.x*w-phase*48, y=phase*h;
        ctx.strokeStyle='rgba(205,225,237,'+(.32*drop.depth)+')';
        ctx.beginPath();
        ctx.moveTo(x,y);ctx.lineTo(x+1,y-15*drop.depth);
        ctx.stroke();
        if(phase>.8){
          const t=(phase-.8)*5;
          ctx.strokeStyle='rgba(255,208,139,'+(.43*(1-t))+')';
          ctx.beginPath();
          ctx.ellipse(drop.x*w,h*(.86+.14*drop.depth),t*13,t*2,0,0,Math.PI*2);
          ctx.stroke();
        }
      }
    }
    function restart(){
      cancelAnimationFrame(frame);
      ctx?.clearRect(0,0,canvas.width,canvas.height);
      if(!quiet.matches)frame=requestAnimationFrame(animate);
    }
    quiet.addEventListener('change',restart);restart();
    return ()=>{cancelAnimationFrame(frame);quiet.removeEventListener('change',restart)};
  },[]);
  return <canvas className="depot-weather" ref={ref}/>;
}
