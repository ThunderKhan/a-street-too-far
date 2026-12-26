import type { GameEngine } from '../game/engine';
import { RIDER_PROMPTS, type GameMode } from '../game/gameTypes.ts';

const game = { id:'street', name:'A Street Too Far' };
export const roles = {
  rider: { name:'P1 Rider', color:'#ffb95c' },
  resident: { name:'P2 Resident', color:'#55dfc9' },
};
type Role = keyof typeof roles;
export interface Seat { id:string; number:number; role?:Role; connected:boolean }
type Input = { axes:number[]; buttons:number[] };
type Action = { playerId:string; event:string; payload?:{target?:unknown} };
type Room = {
  qrSVG:string; joinCode?:string; expires:string;
  view(id:string, view:object):void;
  remove(id:string):void;
  close():void;
  on(type:'event', handler:(action:Action)=>void):()=>void;
  on(type:'input', handler:(frame:{playerId:string;input:Input;recovered?:boolean})=>void):()=>void;
  on(type:'error', handler:()=>void):()=>void;
  session:{ on(type:string, handler:()=>void):()=>void };
};
type Roster = ReadonlyMap<string,{connected:boolean}> & { online:boolean };
interface SDK {
  createRoom(options:object):Promise<Room>;
  trackPlayers(room:Room, options:{changed:(players:Roster)=>void}):{close():void};
}
export async function connect(signal:AbortSignal) {
  const module = '/sdk/src/relay-host.mjs';
  const sdk:SDK = await import(/* @vite-ignore */ module);
  signal.throwIfAborted();
  const room = await sdk.createRoom({
    game, relay:location.origin, maxPlayers:2, peer:false, localControllers:false,
    fetchImpl:(url:string, init:RequestInit) => fetch(url, {...init,redirect:'error'}),
  });
  if (signal.aborted) { room.close(); signal.throwIfAborted(); }
  return {sdk,room};
}

type Menu = Record<string,[string,()=>void]>;
type Game = {
  engine:GameEngine|null; pairing:boolean;
  prepare:()=>void; closePanel:()=>void;
  start:(shift:GameMode|'together')=>void;
};
function panel(title:string, [text,actions]:[string,Menu]) {
  const keys = Object.entries(actions).map(([id,[label]])=>({
    id, label, event:'choice', payload:{target:id},
    color:id==='rider' ? roles.rider.color : id==='resident' ? roles.resident.color : undefined,
  }));
  const lcd = {type:'lcd',title,text,sub:actions.solo ? game.name : undefined};
  const root = keys.length ? {type:'column',children:[
    {...lcd,size:100}, {type:'keys',shape:'tile',keys,columns:keys.length<=4?2:3},
  ]} : lcd;
  return {kind:'surface',surface:{v:1,id:title+'/'+keys.map(k=>k.id).join('/'),root}};
}

export type Status = { seats:Seat[]; online:boolean; qr:string };

export function controls({room,sdk}:{room:Room;sdk:SDK}, status:(value:Status)=>void, fail:()=>void) {
  const seats = new Map<string,Seat>();
  const views = new Map<string,string>();
  let ui:Game, online = true, qr = room.qrSVG, previous:number[] = [];
  let tools = false, options = false, sent = '';
  let phase:string|undefined;
  const show = () => status({seats:[...seats.values()],online,qr});
  const release = () => { ui?.engine?.setWheel(null); previous = []; };
  const choose = (seat:Seat,role:Role) => {
    if (seat.role || [...seats.values()].some(p=>p.role===role)) return;
    seat.role = role;
    if (role==='rider') ui.prepare();
    show();
  };

  // Build the permitted actions again at input time. Only fixed labels and IDs cross the socket.
  function menu(seat:Seat):[string,Menu] | null {
    if (!seat.role) {
      const keys:Menu = {};
      for (const role of ['rider','resident'] as const) {
        if (![...seats.values()].some(p=>p.role===role)) keys[role] = [roles[role].name,()=>choose(seat,role)];
      }
      return ['Choose a seat',keys];
    }
    const e = ui.engine, s = e?.getSnapshot();
    if (seat.role==='resident') {
      if (!e?.getPartnerCard()) return [s?.phase==='paused'?'Shift paused':'Waiting for co-op pickup',{}];
      const clue = (key:string,label:string):[string,()=>void] => [label,()=>{
        if (e.partnerSignal(key)) sent = label + ' sent';
      }];
      return [sent || 'Choose a clue or wave',{
        one:clue('landmark','1 Landmark'), two:clue('building','2 Facade'),
        three:clue('detail','3 Street detail'), wave:clue('wave','4 Wave'),
      }];
    }
    if (ui.pairing) return ['Phone controls',{ready:['Done',ui.closePanel]}];
    if (!e || !s) return ['Opening the depot',{}];
    if (s.phase==='title' || s.phase==='paused') {
      if (options) {
        const volume = (delta:number) => e.setAudioVolume('master', Math.min(1,Math.max(0,s.audio.master+delta)));
        return ['Master volume ' + Math.round(s.audio.master*100) + '%',{
          down:['Quieter',()=>volume(-.1)], up:['Louder',()=>volume(.1)],
          mute:[s.audio.muted?'Unmute':'Mute',()=>e.setMuted(!s.audio.muted)], back:['Back',()=>{options=false;}],
        }];
      }
      const sound:[string,()=>void] = ['Sound',()=>{options=true;}];
      if (s.phase==='title') return ['Choose your shift',{
        solo:['Solo ride',()=>ui.start('career')], together:['Ride together',()=>ui.start('together')], sound,
        rush:['Rush Hour',()=>ui.start('rush')], nomap:['No Map',()=>ui.start('nomap')], daily:['Daily',()=>ui.start('daily')],
      }];
      return ['Shift paused',{
        resume:['Resume',()=>e.resumeGame()], restart:['Restart',()=>e.restartMission()],
        sound, hub:['Back to hub',()=>e.returnToTitle()],
      }];
    }
    if (s.phase==='receipt') return ['Shift receipt',{
      next:['Ride again',()=>e.nextDelivery()], hub:['Back to hub',()=>e.returnToTitle()],
    }];
    if (s.mapOpen) return ['Neighbourhood map',{
      flag:['Flag here',()=>e.addPersonalMarker(s.player.x,s.player.z)], closeMap:['Close map',()=>e.closeMap()],
    }];
    if (s.phone.open) {
      const keys:Menu = {};
      if (!s.phone.pending) RIDER_PROMPTS.forEach((q,i)=>{
        keys['ask'+i] = ['Question '+(i+1),()=>e.sendMessage(q)];
      });
      keys.closeCall = ['Hang up',()=>e.closePhone()];
      return [s.phone.pending?'Waiting for reply':'See questions on screen',keys];
    }
    if (tools) return ['Street tools',{
      recover:['Recover',()=>e.recoverVehicle()], horn:['Horn',()=>e.pressHorn()],
      boost:['Boost',()=>e.triggerBoost()], greet:['Wave',()=>e.wave()],
      center:['Recenter',()=>e.recenterCamera()], ride:['Back',()=>{}],
    }];
    return null;
  }

  function refresh() {
    if (!ui || !online) return;
    const s = ui.engine?.getSnapshot();
    if (!s?.delivery?.hasPackage) sent = '';
    if (s?.phase!=='playing' || s.mapOpen || s.phone.open) tools = false;
    if (s?.phase!==phase) options = false;
    phase = s?.phase;
    for (const seat of seats.values()) {
      if (!seat.connected) continue;
      const role = seat.role && roles[seat.role];
      const title = role ? role.name + ' #' + seat.number : 'Phone ' + seat.number;
      const labels = {playerLabel:title, playerColor:role?.color ?? '#dddddd'};
      const list = menu(seat);
      const view = list ? { ...labels, ...panel(title,list) } : { ...labels, kind:'gamepad', title:game.name, modes:['wheel'],
        faceLabels:{'face.south':'INTERACT','face.east':'CALL','face.west':s?.noMap?'HORN':'MAP','face.north':'CAMERA'},
        instruments:{lcd:[title,'Start Pause Sel Tool','- Rev  + Handbrake']},
      };
      const key = JSON.stringify(view);
      if (views.get(seat.id) === key) continue;
      if (seat.role==='rider') release();
      room.view(seat.id,view);
      views.set(seat.id,key);
    }
  }

  const roster = sdk.trackPlayers(room,{changed(players) {
    online = players.online;
    for (const [id,seat] of seats) {
      seat.connected = online && !!players.get(id)?.connected;
      if (!seat.connected) {
        if (seat.role==='rider') release();
        views.delete(id);
      }
      if (!players.has(id)) {
        if (seat.role==='rider') tools = options = false;
        seats.delete(id);
      }
    }
    for (const [id,p] of players) if (!seats.has(id)) {
      const number = [...seats.values()].some(s=>s.number===1) ? 2 : 1;
      seats.set(id,{id,number,connected:p.connected});
    }
    refresh();
    show();
  }});
  let version = 0;
  const refreshInvite = () => {
    const current = ++version;
    qr = ''; show();
    void fetch('/relay/api/invite',{method:'POST'}).then(r=>r.json()).then(data=>{
      if (version===current) { qr = data.qrSVG; show(); }
    }).catch(fail);
  };
  const off = [
    room.on('event',({playerId,event,payload})=>{
      const seat = seats.get(playerId);
      if (!ui || !online || !seat?.connected) return;
      if (event==='controller-leave') return room.remove(playerId);
      const target = payload?.target;
      if (event!=='choice' || typeof target!=='string') return;
      const keys = menu(seat)?.[1];
      if (!keys || !Object.hasOwn(keys,target)) return;
      if (seat.role==='rider') tools = false;
      keys[target][1]();
      refresh();
    }),
    room.on('input',({playerId,input:{axes,buttons:b},recovered})=>{
      const seat = seats.get(playerId), e = ui?.engine;
      if (!e || !online || !seat?.connected || seat.role!=='rider' || menu(seat)) return;
      const hit = (i:number) => !recovered && b[i]>.5 && !(previous[i]>.5);
      e.setWheel({steer:axes[0],gas:b[7],brake:b[6],reverse:b[4]>.5,handbrake:b[5]>.5});
      if (hit(9)) e.pauseGame();
      else if (hit(8)) tools = true;
      else if (hit(1)) e.togglePhone();
      else if (hit(2)) { if (e.getSnapshot().noMap) e.pressHorn(); else e.toggleMap(); }
      else if (hit(3)) e.toggleCameraMode();
      else if (hit(0)) e.interact();
      previous = b;
      refresh();
    }),
    room.on('error',fail),
    room.session.on('join-token',refreshInvite),
    room.session.on('welcome',refreshInvite),
  ];
  const expiry = setTimeout(fail, Date.parse(room.expires)-Date.now());
  return {
    room,
    update(game:Game) { ui = game; refresh(); },
    close() {
      clearTimeout(expiry);
      release();
      off.forEach(f=>f());
      roster.close();
      room.close();
    },
  };
}
