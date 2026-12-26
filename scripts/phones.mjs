// Optional local game server. Keep room creation and host credentials on loopback.
import {execFileSync} from 'node:child_process';
import {readFile} from 'node:fs/promises';
import {createServer} from 'node:http';
import {isIPv4} from 'node:net';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {preview} from 'vite';

const [, , checkout, address = '127.0.0.1'] = process.argv;
const revision = '6576f93d770b32155411834ddc157269d927481c';
if (!checkout || !isIPv4(address) || !/^(127\.0\.0\.1$|10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.)/.test(address))
  throw Error('Usage: node scripts/phones.mjs <SDK checkout> <private IPv4 or 127.0.0.1>');
const sdk = resolve(checkout);
const git = (...args) => execFileSync('git', args, {cwd:sdk, encoding:'utf8'}).trim();
if (git('rev-parse','HEAD') !== revision || git('status','--porcelain'))
  throw Error('Use a clean Controller+ SDK v0.40.4 checkout at ' + revision);

const {ControllerHost, serveControllerAssets} = await import(pathToFileURL(resolve(sdk,'adapters/node-host.mjs')));
const license = await readFile(resolve(sdk,'LICENSE.md'));
const gameOrigin = 'http://127.0.0.1:49509';
const phoneOrigin = 'http://' + address + ':49510';

async function assets(req, res) {
  const path = req.url.split('?')[0];
  if (path === '/sdk/LICENSE.md') return res.writeHead(200, {'Content-Type':'text/plain'}).end(license);
  // The stock page imports this module even on a LAN. Do not create a tracking ID or send counts.
  if (path === '/sdk/web/telemetry.mjs')
    return res.writeHead(200, {'Content-Type':'text/javascript'}).end('export function track() {}');
  if (path.startsWith('/sdk/examples/') || !await serveControllerAssets(req,res)) res.writeHead(404).end();
}

let host;
async function openRoom() {
  const server = createServer((req,res) => {
    if ('http://' + req.headers.host !== phoneOrigin) return res.writeHead(403).end();
    res.setHeader('Content-Security-Policy', "connect-src 'self' ws://" + address + ":49510; frame-ancestors 'none'");
    assets(req,res).catch(() => res.destroy());
  });
  const room = new ControllerHost({server, origin:phoneOrigin, allowedOrigins:[gameOrigin],
    game:{id:'street', name:'A Street Too Far', controls:{}}, maxPlayers:2});
  room.setDefaultView({kind:'waiting',title:'A Street Too Far',text:'Joining…'});
  host = room;
  let lastSeen = Date.now();
  const check = setInterval(() => {
    if (room.hosts.size) lastSeen = Date.now();
    if (Date.now() > room.expires || Date.now() - lastSeen > 30000) close();
  }, 1000);
  function close() {
    if (host !== room) return;
    host = null;
    clearInterval(check);
    server.close();
    server.closeAllConnections();
    void room.close();
  }
  room.on('command', ({command}) => { if (command === 'end') close(); });
  server.on('error', close);
  await new Promise((done,fail) => server.once('error',fail).listen(49510,address,done));
  return {...room.credentials(), qrSVG:await room.qrSVG(), expires:new Date(room.expires).toISOString()};
}

async function localRoom(req,res,next) {
  if (req.url.startsWith('/sdk/')) return assets(req,res);
  if (!req.url.startsWith('/relay/')) return next();
  res.setHeader('Cache-Control','no-store');
  if (req.method !== 'POST' || req.headers.origin !== gameOrigin || 'http://' + req.headers.host !== gameOrigin)
    return res.writeHead(403).end();
  res.setHeader('Content-Type','application/json');
  if (req.url === '/relay/api/invite' && host) return res.end(JSON.stringify({qrSVG:await host.qrSVG()}));
  if (req.url !== '/relay/api/rooms') return res.writeHead(404).end('{}');
  if (host) return res.writeHead(409).end('{"error":"room_busy"}');
  res.end(JSON.stringify(await openRoom()));
}

const site = await preview({
  mode:'phones', build:{outDir:'dist/phones'},
  preview:{host:'127.0.0.1',port:49509,strictPort:true,cors:false,headers:{'X-Frame-Options':'DENY'}},
  plugins:[{name:'street:phones', configurePreviewServer(server) {
    server.middlewares.use((req,res,next) => {
      localRoom(req,res,next).catch(() => res.writeHead(503).end('{}'));
    });
  }}],
});
site.printUrls();
