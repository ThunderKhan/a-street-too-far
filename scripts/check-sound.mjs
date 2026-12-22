// Signal-level verification of the original production synthesizer. No speakers,
// mic, files or cloud audio service; OfflineAudioContext renders in Chromium.
import assert from 'node:assert/strict';
import {chromium} from 'playwright';
import { build } from 'vite';
const result=await build({configFile:false,logLevel:'error',build:{write:false,minify:false,lib:{entry:'src/game/audio.ts',name:'StreetAudio',formats:['iife'],fileName:'street-audio'}}});
const js=(Array.isArray(result)?result[0]:result).output.find(o=>o.type==='chunk').code;
const binary=process.env.CHROMIUM_EXECUTABLE||process.env.STREET_CHROMIUM;
const browser=await chromium.launch({headless:true,executablePath:binary||undefined,args:['--no-sandbox','--disable-dev-shm-usage']});
try {
  const p=await browser.newPage();await p.route('**/*',r=>r.abort());await p.setContent('<!doctype html><title>Audio check</title>');
  await p.addScriptTag({content:js});
  const results=await p.evaluate(async()=>{
    async function take(label,act) {
      const native=new OfflineAudioContext(2,Math.floor(44100*1.65),44100);
      let starts=0;
      const ctx=new Proxy(native,{get(t,k){
        if(k==='state')return 'running';
        if(k==='createOscillator'||k==='createBufferSource')return (...args)=>{const node=t[k](...args),start=node.start.bind(node);node.start=(...a)=>{starts++;start(...a)};return node;};
        const v=Reflect.get(t,k,t);return typeof v==='function'?v.bind(t):v;
      }});
      const eng=new window.StreetAudio.AudioEngine();
      eng.ctx=ctx;eng.master=ctx.createGain();eng.worldGain=ctx.createGain();eng.sceneGain=ctx.createGain();eng.musicGain=ctx.createGain();eng.duckGain=ctx.createGain();
      eng.master.connect(ctx.destination);eng.sceneGain.connect(eng.worldGain).connect(eng.master);eng.musicGain.connect(eng.duckGain).connect(eng.master);
      eng.noise=ctx.createBuffer(1,2048,44100);let u=1;const n=eng.noise.getChannelData(0);for(let i=0;i<n.length;i++){u=(Math.imul(u,1664525)+1013904223)>>>0;n[i]=(u/4294967296)*2-1;}
      eng.applyMix();
      act(eng);
      const buffer=await native.startRendering(),data=buffer.getChannelData(0);
      let sum=0,peak=0;for(const x of data){sum+=x*x;peak=Math.max(peak,Math.abs(x));}
      return {label,starts,peak,rms:Math.sqrt(sum/data.length)};
    }
    return await Promise.all([
      take('phone double note',a=>a.phoneRing()),
      take('short incoming message',a=>a.messagePop()),
      take('landmark',a=>a.landmark()),
      take('receipt stamp + cadence',a=>a.successJingle(3)),
      take('duplicate handoff suppressed',a=>{a.successJingle(3);a.successJingle(3);}),
      take('brake bump',a=>a.bump(.8)),
      take('warning',a=>a.timeWarning()),
    ]);
  });
  for(const r of results){assert.ok(r.peak>0.003&&r.peak<.98,r.label+' peak '+r.peak);assert.ok(r.rms>.0004,r.label+' RMS '+r.rms);}
  assert.equal(results[3].starts,results[4].starts);
  assert.equal(results[3].peak,results[4].peak);
  assert.ok(results[1].rms<results[0].rms,'incoming message should be quieter than the call');
  console.table(results.map(row=>({...row,peak:+row.peak.toFixed(4),rms:+row.rms.toFixed(4)})));
  console.log('PASS: real Web Audio offline waveforms, audible signal below clipping, one receipt attack for repeated handoff, and reply quieter than ring. This is not a hardware listening test.');
} finally{await browser.close();}
