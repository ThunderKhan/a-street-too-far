/** Versioned, pure generator. No renderer, DOM, network access, or unseeded randomness. */
export const TOWN_VERSION = 1;
export type V = {x:number; z:number};
export type Block = {
  id: string; lot: string; name: string; sign: string; number: string; w:number; d:number;
  floors:number; color:string; wall:string; gate:string; gateHex:string; tanks:number; tile:number;
  line: 'spine'|'cross'; seg:number; t:number; side:1|-1; resident:string;
};
export function normalizeTownSeed(input: string): string {
  return input.trim().toLowerCase().replace(/[^a-z0-9_-]/g,'').slice(0,48) || 'default';
}
function stream(text:string) {
  let h=2166136261; for(const c of text) h=Math.imul(h^c.charCodeAt(0),16777619);
  return ()=>{ h=(h+0x6d2b79f5)|0; let z=Math.imul(h^(h>>>15),1|h); z=(z+Math.imul(z^(z>>>7),61|z))^z; return ((z^(z>>>14))>>>0)/4294967296; };
}
const NAMES=[['Paper Mill Lane','Kite Paper Works','KITE PAPER'],['Clockmaker Lane','Dial House','DIAL HOUSE'],['Lantern Lane','Lantern Studio','LANTERN'],['Printworks Road','Marigold Press','MARIGOLD PRESS'],['Copper Lane','Copper Workshop','COPPER WORKS'],['Loom Street','Loom House','LOOM HOUSE']] as const;
const walls=[['ochre','#dca957'],['cream','#eedfc3'],['terracotta','#c98770'],['sage','#a1b4a1']] as const;
const gates=[['teal','#217b77'],['coral','#bb5744'],['mustard','#cd9536']] as const;
export function createTownPlan(raw:string) {
  const seed=normalizeTownSeed(raw), r=stream('astf-district-v1:'+seed);
  const pick=<T>(list:readonly T[]):T=>list[Math.floor(r()*list.length)];
  const anchor=pick(NAMES), label=anchor[0], targetIndex=r()<0.5?0:1;
  // A continuous infill lane in the southwest quarter. Both ends are existing connected junctions.
  const nodes:Record<string,V>={
    yd_gate:{x:-72+Math.round(r()*5),z:34+Math.round(r()*5)},
    yd_steps:{x:-62+Math.round(r()*8),z:53+Math.round(r()*8)},
    yd_court:{x:-38+Math.round(r()*9),z:58+Math.round(r()*8)},
    yd_turn:{x:-22+Math.round(r()*5),z:50+Math.round(r()*7)},
  };
  const choice=r()<0.5;
  const roads=[
    {id:'yard_spine',name:label,shortName:label,nodes:['sw_3','yd_gate','yd_steps','yd_court','s_3'],width:5.8,kind:'lane' as const},
    {id:'yard_cross',name:'Courtyard Cut',shortName:'Courtyard Cut',nodes:choice?['yd_court','yd_turn','j_south_1']:['yd_steps','yd_turn','j_south_1'],width:4.6,kind:'lane' as const},
  ];
  const numbers=[16+Math.floor(r()*14),46+Math.floor(r()*24)];
  const blocks:Block[]=[0,1].map(i=>{
    const w=pick(walls), g=pick(gates);
    return {id:'yard_house_'+i,lot:'yard_house_'+i,name:i===targetIndex?anchor[1]:'Corner Bindery',
      sign:i===targetIndex?anchor[2]:'CORNER BINDERY',number:String(numbers[i]),w:7+r()*1.5,d:6.8,
      floors:2+Math.floor(r()*2),color:w[1],wall:w[0],gate:g[0],gateHex:g[1],tanks:i===targetIndex?2:1,
      tile:Math.floor(r()*4),line:'spine',seg:i===0?1:2,t:i===0?0.60:0.62,side:1,
      resident:i===targetIndex?'the printmaker':'the shopkeeper'};
  });
  return {version:TOWN_VERSION,seed,label,nodes,roads,blocks,target:blocks[targetIndex],style:Math.floor(r()*4),phase:r()};
}
export function townSeedFromURL(url: string | null, date=new Date()):string {
  const p=url?new URL(url,'https://street.invalid').searchParams:null;
  return normalizeTownSeed(p?.get('town') || p?.get('seed') || date.toISOString().slice(0,10));
}
export function nextTownURL(): string {
  const u=new URL(window.location.href);
  const token=new Uint32Array(1); crypto.getRandomValues(token);
  u.search='';u.hash='';u.searchParams.set('town',token[0].toString(36));return u.href;
}
