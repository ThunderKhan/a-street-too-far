// Production acceptance: actual Chromium + keyboard, never direct writes to game state.
// The optional diagnostic reader inspects the mounted component's public snapshot
// and engine pose so the test can steer through the actual map and stop at its gate.
import assert from 'node:assert/strict';
import { mkdir,writeFile } from 'node:fs/promises';
import { chromium } from 'playwright';
import { serveBuilt } from './serve-built.mjs';
for (const key of ['GEMINI_API_KEY','GROQ_API_KEY','CUSTOMER_AI_PROVIDER']) process.env[key]='';
const server=await serveBuilt();
const base=server.origin;
const binary=process.env.CHROMIUM_EXECUTABLE||process.env.STREET_CHROMIUM;
const opt=binary?{executablePath:binary}:{};
const browser=await chromium.launch({headless:true,...opt,args:['--disable-dev-shm-usage','--enable-webgl','--ignore-gpu-blocklist','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--autoplay-policy=no-user-gesture-required']});
const page=await browser.newPage({viewport:{width:880,height:560},deviceScaleFactor:1});
const cdp=await page.context().newCDPSession(page);
const snap=async path=>{const capture=await cdp.send('Page.captureScreenshot',{format:'png',fromSurface:true,captureBeyondViewport:false});await writeFile(path,Buffer.from(capture.data,'base64'));console.log('SCREENSHOT',path);};
const faults=[],calls=[];
page.on('requestfailed',r=>console.warn('resource',r.url().slice(0,160),r.failure()?.errorText));
page.on('pageerror', e=>{faults.push(e.message);console.error(e.message)});
page.on('console', m=>{if(m.type()==='error'){console.error(m.text().slice(0,300));if(/shader|WebGLProgram/i.test(m.text()))faults.push(m.text().slice(0,250));}});
await page.route('**/*', r=>{const u=new URL(r.request().url());if(u.origin!==base && !['data:','blob:'].includes(u.protocol))return r.abort();if(u.pathname==='/api/customer'&&r.request().method()==='POST')calls.push(u.pathname);return r.continue();});
await mkdir('test-results',{recursive:true});
let active=new Set();
const keys=async next=>{next=new Set(next);for(const k of active)if(!next.has(k))await page.keyboard.up(k);for(const k of next)if(!active.has(k))await page.keyboard.down(k);active=next;};
const info=()=>page.evaluate(()=>{const e=window.__streetRead();const v=e.veh,m=e.mission;return{phase:e.getSnapshot().phase,x:v.x,z:v.z,h:v.heading,s:v.speed,carry:m?.hasPackage,customer:m?.customerPos,route:m?e.buildRouteInfo(m).shortest:[],distance:m?.travelled,receipt:e.getSnapshot().receipt, phone:!!e.phoneOpen,sim:e.simTime,fps:e.renderer.info.render.calls,batch:e.scene.userData.cityBatch,ctx:e.audio.context?.state,muted:e.getSnapshot().audio.muted};});
const report=(label,data)=>console.log(label,JSON.stringify(data));
try {
  page.setDefaultTimeout(120000);
  console.log('OPEN',base);const nav=await page.goto(base,{waitUntil:'domcontentloaded',timeout:150000});console.log('DOCUMENT',nav?.status(),await page.title());
  await page.getByRole('button',{name:/^Start(?: a)? shift/i}).waitFor();console.log('TITLE ready');
  // The title is covered by the UI suite; don't block a real driving test on cover animations.
  const decoded = await page.evaluate(async () => {
    const shown=document.querySelector('.ast-still, .ast-cover-art');
    const matches=getComputedStyle(shown).backgroundImage.match(/url\(["']?([^"')]+)["']?\)/);
    if(!matches) throw Error('No cover art URL');
    const load=async src=>{const img=new Image();img.src=src;await img.decode();return [img.naturalWidth,img.naturalHeight]};
    const cover=await load(matches[1]),atlas=await load('/art/mohalla-panels.webp');
    if(cover[0]<400||atlas[0]<256)throw Error('Real art failed to decode');return {cover,atlas};
  });
  report('DECODED ASSETS',decoded);
  await page.evaluate(()=>{
    window.__streetRead=()=>{for(const el of document.querySelectorAll('button,main,canvas,div')){const k=Object.keys(el).find(k=>k.startsWith('__reactFiber$'));if(!k)continue;for(let f=el[k];f;f=f.return){const e=f.memoizedProps?.engine;if(e && typeof e.getSnapshot==='function')return e;}} throw Error('React game was not mounted');};
  });
  const friendly=process.argv.includes('--couch')||process.env.STREET_MODE==='couch';
  await page.getByRole('button',{name:/^Start(?: a)? shift/i}).click();
  if(friendly)await page.getByRole('button',{name:/^A friend/i}).click();
  await page.getByLabel('Your street name').fill('QA rider');
  await page.getByRole('button',{name:friendly?/Ride with a friend/i:/Ride out/i}).click();
  await page.waitForFunction(()=>{try{return window.__streetRead().getSnapshot().phase==='playing'}catch{return false}});
  await page.keyboard.press('e');
  await page.waitForFunction(()=>!!window.__streetRead().mission?.hasPackage);
  let state=await info();report('PICKUP',{x:state.x,z:state.z,route:state.route,ctx:state.ctx,draws:state.fps,batch:state.batch});
  if(friendly){
    const before=calls.length;
    const desk=page.getByRole('button',{name:/Resident desk/i}); if(await desk.getAttribute('aria-expanded')==='false')await desk.click();
    await page.keyboard.press('1');await page.keyboard.press('4');
    await page.getByText(/stepped outside to wave/i).first().waitFor({timeout:15000});
    assert.equal((await info()).phase,'playing');assert.equal(calls.length,before);
    console.log('P2: sent a clue and stepped out; no API call and no pause.');
  }
  await page.keyboard.press('Escape');await page.waitForFunction(()=>window.__streetRead().phase==='paused');
  await page.getByRole('button',{name:/mute all sound/i}).click();
  await page.waitForTimeout(160);assert.equal((await info()).muted,true);
  await page.getByRole('button',{name:/Unmute sound/i}).click();
  assert.equal((await info()).muted,false);
  await page.getByRole('button',{name:/^RESUME SHIFT$/i}).click();await page.waitForFunction(()=>window.__streetRead().phase==='playing');
  console.log('PAUSE + MUTE OK; driving.');
  if(process.env.STREET_SHORT==='1'){await keys(['w']);await page.waitForFunction(()=>window.__streetRead().veh.speed>0.2);await keys([]);console.log('PASS: start, real WebGL frame, pickup, pause/resume and keyboard throttle.');}
  else {
    const pts=state.route;
    assert.ok(pts.length>=3);
    const delay=Number(process.env.STREET_POLL_MS)||110;
    let reverseUntil=0;
    let i=0,stall=0,last={x:state.x,z:state.z},stable=0;
    const until=Date.now()+Number(process.env.STREET_TIMEOUT_MS||540000);
    while(Date.now()<until){
      state=await info();
      if(state.phase==='receipt')break;
      if(state.sim<reverseUntil){
        await keys(['s']);
        await page.waitForTimeout(delay);
        continue;
      }
      // Waypoint following chooses normal steering and throttle. Never teleport,
      // set position, grant a parcel, freeze NPCs or invoke handoff internals.
      const final=i===pts.length-1, goal=final ? state.customer : pts[i],dx=goal.x-state.x,dz=goal.z-state.z,d=Math.hypot(dx,dz);
      if(!final && d<3.0){i++;report('WAYPOINT',{i,x:state.x,z:state.z});
        if(i===3||i===4){await keys([]);await snap('test-results/'+(friendly?'couch':'rider')+(i===3?'-street.png':'-bazaar.png'));}
        continue;}
      if(final&&Math.hypot(state.customer.x-state.x,state.customer.z-state.z)<2.65){
        await keys(['Space']);if(Math.abs(state.s)<0.45){await page.keyboard.press('e');stable++;if(stable%6===0)report('HANDOFF WAIT',state.phase);}
      }else{
        const err=Math.atan2(Math.sin(Math.atan2(dx,dz)-state.h),Math.cos(Math.atan2(dx,dz)-state.h));
        const desired=d<5||Math.abs(err)>1 ? 2.5 : Math.abs(err)>.4 ? 4.2 : 6.4;
        const k=[];if(state.s<desired-0.3)k.push('w');else if(state.s>desired+0.7)k.push('Space');
        if(err>0.10)k.push('a');if(err<-.10)k.push('d');
        await keys(k);
      }
      if(Math.hypot(state.x-last.x,state.z-last.z)<0.035)stall++;else {last={x:state.x,z:state.z};stall=0;}
      if(stall===12 && Math.abs(state.s)<.1 && d>3){
        report('Backing out of traffic',{x:state.x,z:state.z,i});
        reverseUntil=state.sim+.83;
        stall=0;
      }
      await page.waitForTimeout(delay);
    }
    await keys([]);state=await info();assert.equal(state.phase,'receipt','No receipt after actual keyboard route. Last pose '+JSON.stringify({x:state.x,z:state.z,h:state.h,i,goal:pts[i]}));
    assert.ok(state.receipt.travelled>5);assert.ok(state.receipt.actualDistance>0);
    report('PASS physical delivery',{travelled:state.receipt.travelled,reference:state.receipt.actualDistance,calls:state.receipt.calls,stars:state.receipt.stars});
    await snap('test-results/'+(friendly?'couch':'rider')+'-receipt.png');
  }
  assert.deepEqual(faults,[]);assert.equal(calls.length,0);
} catch(error) {
  console.error('FAIL',String(error));
  console.error('PAGE:',await page.locator('body').innerText({timeout:5000}).then(t=>t.slice(0,2000)).catch(()=>'(unresponsive)'));
  if(process.env.STREET_FAILURE_IMAGE==='1') await snap('test-results/failed-rider.png').catch(()=>{});
  throw error;
} finally {
  await keys([]).catch(()=>{});await browser.close();await server.close();
}
