// Isolated UI integration, deliberately not a live-inference or full-scene test.
// Mounts the shipped dispatch console and consent toggle against the real role client.
// All tab requests are intercepted, including the two synthetic provider outcomes.
import assert from 'node:assert/strict';
import {build} from 'esbuild';
import {chromium} from 'playwright';
const bundle=await build({stdin:{resolveDir:process.cwd(),sourcefile:'clue-browser-fixture.tsx',loader:'tsx',contents:`
import React,{useState} from 'react';import {createRoot} from 'react-dom/client';
import {CustomerConsole,ClueConsent} from './src/ui/StreetTools.tsx';
import {decideCourierRoute} from './src/game/roleAI.ts';
import {sceneFor} from './src/game/clueContract.ts';
function TestBench(){const [pending,setPending]=useState(false),[reply,setReply]=useState({provider:'local',message:'Wait for a clue.'});const c=sceneFor('courier',null,['place_blue_gate_14','place_blue_gate_27']).candidates;
 const engine={roleView:()=>({name:'Neighbour',clues:['Blue gate','Little lawn','Two rooftop tanks'],stage:'waiting',target:'Fictional house',canHandover:false,status:reply.message,provider:reply.provider}),sendCustomerClue:async message=>{setPending(true);try{setReply(await decideCourierRoute({message,candidates:c}));}finally{setPending(false);}}};return <><ClueConsent/><CustomerConsole engine={engine} pending={pending}/></>;}createRoot(document.getElementById('root')).render(<TestBench/>);
`},bundle:true,platform:'browser',jsx:'automatic',write:false,logLevel:'silent',minify:true,define:{'process.env.NODE_ENV':'"production"'}});
const origin='http://street.test';const localChromium=process.env.CHROMIUM_EXECUTABLE||process.env.STREET_CHROMIUM||undefined;
const browser=await chromium.launch({headless:true,executablePath:localChromium,args:['--no-sandbox','--disable-dev-shm-usage','--disable-gpu']});
try{
 const page=await browser.newPage();const faults=[],external=[];let calls=0;page.on('pageerror',e=>faults.push(String(e)));
 await page.route('**/*',async route=>{
   const u=new URL(route.request().url());if(u.origin!==origin){external.push(u.origin);return route.abort();}
   if(u.pathname==='/')return route.fulfill({contentType:'text/html',body:'<html><body><div id="root"></div><script src="/game-test.js"></script></body></html>'});
   if(u.pathname==='/game-test.js')return route.fulfill({contentType:'text/javascript',body:bundle.outputFiles[0].text});
   if(u.pathname==='/api/customer'){
     const b=route.request().postDataJSON();calls++;if(calls===2)return route.fulfill({status:503,contentType:'application/json',body:JSON.stringify({ok:false})});
     return route.fulfill({contentType:'application/json',body:JSON.stringify({ok:true,runId:b.runId,turn:b.turn,source:'gemini',decision:{intent:'approach',candidateId:'place_blue_gate_14',factIds:['place_blue_gate_14:3'],evidence:'lawn'}})});
   }return route.fulfill({status:404,body:''});
 });
 await page.goto(origin);const box=page.getByRole('region',{name:'Customer dispatch'});const attribution=box.locator('.ast-sent-clue');
 await box.getByRole('button',{name:'Blue gate'}).click();await attribution.filter({hasText:'Local rider'}).waitFor();
 await box.getByRole('status').filter({hasText:/more than one/i}).waitFor();assert.equal(calls,0);
 await page.getByRole('checkbox',{name:/Enable live AI clues/i}).check();await box.getByRole('button',{name:'Little lawn'}).click();
 await attribution.filter({hasText:'Gemini'}).waitFor();await box.getByRole('status').filter({hasText:/garden house/i}).waitFor();assert.equal(calls,1);
 await box.getByRole('button',{name:'Two rooftop tanks'}).click();await attribution.filter({hasText:'Local rider'}).waitFor();
 await box.getByRole('status').filter({hasText:/yellow house/i}).waitFor();assert.equal(calls,2);
 assert.deepEqual(faults,[]);assert.deepEqual(external,[]);
 console.log('PASS: visible dispatch provenance and clue consequences in Chromium. Default ambiguous clue -> Local rider; opted-in mocked Gemini -> garden house; next unavailable provider -> Local rider/yellow house. No external requests, credentials or live inference.');
}finally{await browser.close();}
