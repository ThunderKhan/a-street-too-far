// Shared language of the fictional Shanti Nagar shift. No GPS, user account or customer record.
import {createTownPlan, normalizeTownSeed} from './townPlan.ts';
export type Speaker = 'customer' | 'courier';
export type Source = 'local' | 'gemini' | 'groq';
export interface ClueCandidate { id: string; label: string; features: string[] }
export interface ClueDecision {
  intent: 'clarify' | 'contrast' | 'describe' | 'approach' | 'come_outside' | 'wave' | 'wait';
  candidateId: string | null;
  factIds: string[];
}
export interface ClueScene { seed:string; role: Speaker; target: string | null; candidates: ClueCandidate[] }
export const PLACES: Record<string,ClueCandidate> = Object.fromEntries(([
  ['place_blue_gate_14','the garden house', ['blue gate','cream walls','one black rooftop tank','small garden','no motorcycle']],
  ['place_blue_gate_27','the yellow house', ['blue gate','yellow walls','two black rooftop tanks','red motorcycle','neem tree']],
  ['place_wedding_gate','the wedding entrance', ['marigold flower arch','fairy lights','wedding music','red and yellow tents']],
  ['place_pink_back','the rear entrance of Pink Apartments', ['faded pink walls','grey rear gate','three rooftop tanks','balconies']],
  ['place_bakery_flat','the flat above the bakery', ['mint-green side gate','cream and mint walls','purple scooter','bakery shutter']],
  ['place_iqbal_house','the turquoise house', ['turquoise walls','mint-green gate','black bicycle']],
  ['place_iqbal_shop','the general store', ['orange shutter','hanging snack packets','shop counter']],
  ['place_house_kuan','the house near the water tower', ['maroon gate','pink walls','red bicycle','one rooftop tank']],
] as Array<[string,string,string[]]>).map(([id,label,features]) => [id,{id,label,features}]));
export const ALL_KNOWN_IDS = new Set(Object.keys(PLACES));
export const factId = (c: ClueCandidate, i: number) => c.id + ':' + i;
export function sceneFor(role:Speaker,target?:string|null,permittedIds?:string[],rawSeed='default'):ClueScene {
  const plan=createTownPlan(rawSeed); const catalog={...PLACES};
  for(const b of plan.blocks) {const id='place_'+b.id;catalog[id]={id,label:b.name,features:[b.wall+' walls',b.gate+' gate', (b.tanks===2?'two':'one')+' rooftop tank'+(b.tanks===2?'s':''),b.sign+' sign',plan.label]};}
  const eligible=target?.startsWith('place_blue_gate_')?['place_blue_gate_14','place_blue_gate_27']:target?.startsWith('place_yard_house_')?plan.blocks.map(b=>'place_'+b.id):[target??''];
  const ids=permittedIds??eligible;
  return {seed:normalizeTownSeed(rawSeed),role,target:role==='customer'?target??null:null,candidates:[...new Set(ids)].map(id=>Object.prototype.hasOwnProperty.call(catalog,id)?catalog[id]:null).filter((c):c is ClueCandidate=>!!c).slice(0,8)};
}
export function knownFact(scene:ClueScene,id:string) {
  for(const c of scene.candidates) { const i=c.features.findIndex((_,idx)=>factId(c,idx)===id); if(i!==-1) return {c, value:c.features[i], id}; }
  return null;
}
const vocab = ('i me my mine your yours our we you he she it a an the go past at this that look looks like can see saw says near by behind in on to is are there have has with without none not no yes nope now what where here how far come get head find turn left right north south east west enter here around another please where stand standing wait wave waving walk outside out gate gatehouse door doors gates entrance home house homes building roof roofs rooftop rooftops above beside across opposite only single double first second one two three both black tanks tank drum drums barrel barrels water cistern cisterns black blue light dark dusty yellow mustard cream beige white painted walls wall butter lemon golden ochre sun colored coloured plaster brick garden gardening grass lawn flowers green tree shady neem bike bikes motorbike motorbikes scooter scooters motorcycle motorcycles red car cars parked bicycle cycle nearby little small next me before after corner street lane shop pharmacy medical Gupta store Sharma chai chaiwala tea wedding music hear heard sound loud flowers arch arches marigold fairy lights tent tents canopy pink faded grey gray back rear front main side mint shutter shutters bakery bread purple orange hanging snack packets counter turquoise tower balcony balconies maroon delivery rider parcel package give collect handoff hand over help name nearest route road closed closure mistake wrong correct other same where do does which what colour color count number left right turn facing parked garden outside aap bhaiya meri main yaha yahan nahi nahin wala ghar rang neela nila neeli gate hara gaadi lal laal do ek do teen tanki tankiyan chhat pe saamne peela pila ped neem bagicha kahan kaun sa bahar aao hath haath hilao seedha gale gali ke paas dukaan mandir main kahan hu Shanti Nagar Bagh Rosewood Mochi Laxmi South Bazaar Road Gulmohar Mandir Rahul Kuldeep Sabzi Mandi Baraat West Gate please call looks like it is not nearly garden grassy yard lawn patch grass courtyard pair twin two roof-top only just spot see spotted can spot am counting set of atop outside parked at their adjacent across from on front of I’m I am coming give me a sec what kind colour would describe the residence one with no parked vehicle ask which landmark need a hint hand over avatar high low streetlight lit yellow amber glow fairy bulbs celebration band drums school market poster painted teal shutters beside balcony near oh yes okay enough already here').toLowerCase().split(/[^a-z0-9]+/).filter(Boolean);
const speechWords=new Set(vocab.concat('tiny wispy pile clump cluster pair twin barrel barrels drum drums reservoir tubs cisterns butter buttery saffron grass grassy lawn patch courtyard yard pillar pillars parked motorbike motorcyclist stalls pole roof terrace parapet railing shutters vendor scent smells sweet garland garlands head toward bend canopy canvas striped sound noise stall awning sign painted signs circle between beside next beyond across after before stopped pause sage terracotta teal coral printworks marigold press copper works loom house clockmaker dial lantern studio kite paper mill corner bindery two tanks garden parked motorcycle scooter courier'.split(' ')));
const riskText=/(?:https?:|www\.|@|\+\s*\d|\d[\s().-]*(?:\d[\s().-]*){4,}|\b(?:password|email|phone number|real address|latitude|longitude)\b)/i;
// Do not transmit raw free text. Preserve game vocabulary/word order (including negations and
// comparisons), never unknown names, contact data, arbitrary street numbers or coordinates.
export function shareableClue(raw:string): string|null {
  if(typeof raw!=='string'||raw.length>280||riskText.test(raw)) return null;
  const tokens=raw.toLowerCase().replace(/[’']/g,' ').match(/[a-z]+|[0-9]+/g)??[];
  const words=tokens.map(x=> ({'1':'one','2':'two','3':'three'} as Record<string,string>)[x]??x)
    .filter(x=>speechWords.has(x));
  return words.length ? words.join(' ').slice(0,280) : null;
}
const STOP = new Set('a an the i me my we see it is are on in from to at with by and just have near looks like of front house homes building small little my can'.split(' '));
function terms(input:string):Set<string> {
  const s=input.toLowerCase().replace(/\b(?:no|not|without) (?:a |any |red |parked )*(?:bikes?|motorcycles?|motorbikes?)\b/g,' nobike ')
    .replace(/\b(?:roof ?top|roofs?|chhat)\b/g,' roof ').replace(/\b(?:tanks?|barrels?|drums?|cisterns?|tanki|tankiyan)\b/g,' tank ')
    .replace(/\b(?:double|pair|twin|2|do)\b/g,' two ').replace(/\b(?:single|1|ek)\b/g,' one ')
    .replace(/\b(?:lawn|grass|grassy|yard|gardening|bagicha)\b/g,' garden ').replace(/\b(?:motorcycles?|bikes?|motorbikes?)\b/g,' motorcycle ')
    .replace(/\b(?:butter|ochre|mustard|lemon|golden|peela|pila)\b/g,' yellow ').replace(/\b(?:beige)\b/g,' cream ')
    .replace(/\b(?:gates?|door|doors|entrance)\b/g,' gate ').replace(/\b(?:back|pichhe)\b/g,' rear ').replace(/\b(?:gray)\b/g,' grey ').replace(/\b(?:laal|lal)\b/g,' red ')
    .replace(/\b(?:walls?|plaster)\b/g,' wall ').replace(/\b(?:neela|nila|neeli)\b/g,' blue ');
  return new Set((s.match(/[a-z0-9]+/g)??[]).filter(x=>!STOP.has(x)));
}
function ranked(scene:ClueScene,message:string) {
  // Negative descriptions are as useful as positive ones. Do not match the negated
  // noun to that house, nor let "not the cream one" outweigh the yellow correction.
  const denied=new Set<string>();
  const exclusions=/\b(?:no|not|without|isn.t|isnt|is not|doesn.t have|does not have|can.t see|cannot see)\s+(?:(?:a|an|the|any|little|small|parked)\s+){0,3}(garden|lawn|yard|red bike|red motorcycle|motorcycle|bike|cream|yellow|teal|coral|sage|maroon|one tank|two tanks|neem tree)\b/gi;
  const clean=message.replace(exclusions,(_m,word:string)=>{for(const w of terms(word))denied.add(w);return /motorcycle|bike/i.test(word)?' nobike ': ' ';});
  const t=terms(clean);
  return scene.candidates.map(c=>{
    const rankedFacts=c.features.map((v,i)=>{const w=[...terms(v)]; const own=w.filter(x=>t.has(x));
      const stronger=own.filter(x=>!['tank','roof','black','gate','wall','near','one','two','three'].includes(x));
      const count=own.some(x=>['one','two','three'].includes(x))&&own.includes('tank');
      const conflicting=(w.includes('one')&&t.has('two'))||(w.includes('two')&&t.has('one'))||(w.includes('motorcycle')&&t.has('nobike'));
      const score=conflicting?0:stronger.length*2+(count?4:0)+own.length*.18;
      return {id:factId(c,i),score};}).sort((a,b)=>b.score-a.score);
    const contradiction=c.features.some(v=>[...terms(v)].some(w=>denied.has(w)&&!['tank','roof','red','tree'].includes(w)));
    // Absence by itself is often inconclusive; ask instead of driving to an arbitrary second stop.
    return {c,score:rankedFacts.reduce((x,f)=>x+f.score,0)-(contradiction?6:0),facts:rankedFacts.filter(v=>v.score>=1).map(v=>v.id)};
  }).sort((a,b)=>b.score-a.score);
}
export function localDecision(scene:ClueScene,message:string):ClueDecision {
  const rankedPlaces=ranked(scene,message), first=rankedPlaces[0], second=rankedPlaces[1];
  const distinct=!!first&&first.score>=1.8&&(!second||first.score>second.score+1);
  let intent:ClueDecision['intent']='clarify';
  if(scene.role==='customer'&&/\b(come (?:out|outside)|step (?:out|outside)|come to the gate|walk out|bahar aao)\b/i.test(message))intent='come_outside';
  else if(scene.role==='customer'&&/\b(wave|waving|haath hilao)\b/i.test(message))intent='wave';
  else if(distinct) intent=scene.role==='courier'?'approach':first.c.id===scene.target?'describe':'contrast';
  else if(scene.role==='customer'&&(/\b(describe|hint|landmark|clue|color|colour|look like|visible)\b/i.test(message)||(!second&&/\b(gate|entrance|near|music)\b/i.test(message))))intent='describe';
  return {intent,candidateId:distinct?first.c.id:null,factIds:distinct?first.facts.slice(0,2):[]};
}
const intents=new Set(['clarify','contrast','describe','approach','come_outside','wave','wait']);
export function validateDecision(raw:unknown,scene:ClueScene):ClueDecision|null {
  if(!raw||typeof raw!=='object')return null;
  const obj=raw as Record<string,unknown>;
  if(typeof obj.intent!=='string'||!intents.has(obj.intent))return null;
  if(!Array.isArray(obj.factIds)||obj.factIds.length>3||obj.factIds.some(x=>typeof x!=='string'||!knownFact(scene,x)))return null;
  if(obj.candidateId!==null&&(typeof obj.candidateId!=='string'||!scene.candidates.some(c=>c.id===obj.candidateId)))return null;
  const intent=obj.intent as ClueDecision['intent'];
  if(scene.role==='courier'&&!['approach','clarify','wait'].includes(intent))return null;
  if(scene.role==='customer'&&intent==='approach')return null;
  if(intent==='approach'||intent==='contrast'){
    if(typeof obj.candidateId!=='string'||!obj.factIds.length||!obj.factIds.every(x=>String(x).startsWith(obj.candidateId+':')))return null;
    if(intent==='contrast'&&obj.candidateId===scene.target)return null;
    // A blue gate shared by two candidates is not identification: require a genuinely distinctive fact.
    const distinguishing=obj.factIds.some(x=>{const f=knownFact(scene,String(x))!;return !scene.candidates.some(c=>c.id!==f.c.id&&c.features.includes(f.value));});
    if(!distinguishing)return null;
  }
  return {intent,candidateId:obj.candidateId as string|null,factIds:obj.factIds as string[]};
}
function describe(c:ClueCandidate, others:ClueCandidate[]) {
  const f=c.features.filter(v=>!others.some(o=>o.id!==c.id&&o.features.includes(v)));
  // Select clues that can actually be read on small screens.
  return (f.length?f:c.features).slice(0,2).join(' and ');
}
export function speak(scene:ClueScene,d:ClueDecision,style=''):string {
  const t=scene.candidates.find(c=>c.id===scene.target), c=scene.candidates.find(item=>item.id===d.candidateId);
  const warm=style==='aunty'?'Of course. ':style==='uncle'?'My friend, ':style==='student'?'Quick one: ':'';
  if(scene.role==='courier'){
    if(d.intent==='approach'&&c) {const facts=d.factIds.map(f=>knownFact(scene,f)?.value).filter(Boolean).slice(0,2).join(' and ');return ('That rules out the other stop. I’ll head toward '+c.label+' and look for '+(facts||c.features[0])+'.').slice(0,160);}
    if(d.intent==='wait')return 'I’ll wait here. Tell me one thing I can recognize from the road.';
    return scene.candidates.length>1?'I can see more than one possible stop. What do the walls, the roof or the gate look like?':'Which entrance should I use? Give me something I can see from the road.';
  }
  if(d.intent==='come_outside')return warm+'I’ll come to the gate. Watch for me at the curb.';
  if(d.intent==='wave')return warm+'Look for my hand at the curb. I’ll step out if I’m not there yet.';
  if(d.intent==='clarify')return scene.candidates.length>1?(scene.candidates.every(c=>c.features.includes('blue gate'))?'Both houses have blue gates. Can you see a garden, or how many water tanks are on the roof?':'There is more than one possible building. What is written on the sign, or how many rooftop tanks can you see?'):'Which sign or entrance are you facing? I can describe what I see from my side.';
  if(d.intent==='wait')return 'I’ll wait here. Call again if the gate is hard to spot.';
  if(!t)return 'What can you see near the entrance?';
  if(d.intent==='contrast'&&c&&c.id!==t.id)return ('That sounds like '+c.label+', not mine. On my side, look for '+describe(t,scene.candidates)+'.').slice(0,160);
  const selected=d.factIds.filter(f=>f.startsWith(t.id+':')).map(f=>knownFact(scene,f)?.value).filter(Boolean).slice(0,2).join(' and ');
  return (warm+'Look for '+(selected||describe(t,scene.candidates))+'. That’s the entrance for my parcel.').slice(0,160);
}
