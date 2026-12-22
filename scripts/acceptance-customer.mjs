import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import path from 'node:path';
console.log('Building isolated customer acceptance bundle…');
import { createServer } from 'node:http';
import { chromium } from 'playwright';
import { build } from 'vite';
const bundles=await build({logLevel:'warn',build:{write:false}}),bundle=(Array.isArray(bundles)?bundles:[bundles]).flatMap(b=>b.output);
const html=bundle.find(a=>a.fileName==='index.html');assert.ok(html&&html.type==='asset');
console.log('Bundle ready. Launching browser.');
const srv=createServer(async(req,res)=>{if(req.url?.startsWith('/api/customer')){res.writeHead(200,{'Content-Type':'application/json'});return res.end(JSON.stringify({ok:true,live:false,provider:null}));}
const file=new URL(req.url,'http://127.0.0.1').pathname;
if(file!=='/'){if(/^\/(art|assets)\/[a-z0-9_.-]+$/i.test(file)){try{let buf=await readFile(path.join('public',file));res.writeHead(200,{'Content-Type':file.endsWith('.glb')?'model/gltf-binary':file.endsWith('.webp')?'image/webp':'image/png'});return res.end(buf);}catch{}}res.writeHead(404);return res.end();}
res.writeHead(200,{'Content-Type':'text/html; charset=utf-8'});res.end(html.source);});
await new Promise(r=>srv.listen(0,'127.0.0.1',r));
const origin='http://127.0.0.1:'+srv.address().port;let browser, page;
try {
 browser=await chromium.launch({headless:true,executablePath:process.env.CHROMIUM_EXECUTABLE||undefined,args:['--no-sandbox','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--disable-dev-shm-usage','--disable-background-timer-throttling']});
 page=await browser.newPage({viewport:{width:820,height:560},deviceScaleFactor:1,reducedMotion:'reduce'});
 const faults=[],external=[];page.on('pageerror',e=>{faults.push(e.message);console.log('PAGE:',e.message)});
 await page.route('**/*',route=>{const url=route.request().url();if(url.startsWith(origin)||url.startsWith('data:')||url.startsWith('blob:'))return route.continue();external.push(url);return route.abort();});
 page.setDefaultTimeout(90000);
 console.log('Browser ready. Opening title.');await page.goto(origin+'/?town=qa-customer&quality=low');console.log('Title loaded:',await page.title());
 await page.getByRole('button',{name:/Start (?:a )?shift/i}).dispatchEvent('click');
 const dialog=page.getByRole('dialog');await dialog.waitFor();console.log('Role picker visible.');
 await dialog.getByRole('textbox',{name:'Your street name'}).fill('Ayan');await dialog.getByRole('button',{name:/The customer/i}).dispatchEvent('click');console.log('Role selected.');await dialog.locator('button[type=submit]').dispatchEvent('click');
 const consoleBox=page.getByRole('region',{name:'Customer dispatch'});
 await consoleBox.waitFor();console.log('Customer spawned in the 3D neighbourhood.');
 if(process.env.ASTF_CUSTOMER_CAPTURE){await page.screenshot({path:process.env.ASTF_CUSTOMER_CAPTURE,timeout:90000});console.log('Customer gameplay frame saved.');}
 for(const [key,view] of [['v','first'],['v','bird'],['v','third'],['b','bird'],['x','first'],['z','third']]){
  await page.keyboard.press(key);
  await page.locator('.ast-toolbar[data-camera="'+view+'"]').waitFor();
 }
 await page.getByRole('button',{name:'Pause game'}).dispatchEvent('click');await page.getByText(/shift paused/i).waitFor();
 await page.getByRole('button',{name:/resume shift/i}).dispatchEvent('click');console.log('Three views, pause/resume verified.');
 await consoleBox.getByRole('button',{name:/there is a blue gate/i}).dispatchEvent('click');
 await consoleBox.getByText(/Last clue/i).waitFor();assert.equal(await page.getByRole('button',{name:/Accept parcel/i}).count(),0);
 await consoleBox.getByRole('button',{name:/red motorcycle/i}).dispatchEvent('click');console.log('Specific clue sent. Waiting for in-world courier.');
 let n=0;const ticker=setInterval(async()=>{try{console.log('Courier:',(++n)*20+'s',await consoleBox.locator('[role=status]').textContent({timeout:2500}));}catch{}},20000);
 try{await consoleBox.getByRole('button',{name:/accept parcel/i}).waitFor({timeout:220000});}finally{clearInterval(ticker);}
 await consoleBox.getByRole('button',{name:/accept parcel/i}).dispatchEvent('click');
 await page.locator('.receipt-sheet,.receipt-paper,.receipt-brand').first().waitFor({timeout:45000});
 assert.deepEqual(faults,[]);assert.deepEqual(external,[]);console.log('PASS: actual 3D customer UI → ambiguous clue → specific clue → AI rider travels → parcel received → receipt; three cameras and pause/resume. No external requests.');
}catch(error){if(page)console.log('Final screen:',(await page.locator('body').innerText({timeout:5000}).catch(()=>'' )).slice(0,950));throw error;}finally{await browser?.close();srv.close();}
