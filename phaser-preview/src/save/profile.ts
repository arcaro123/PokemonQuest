import type {CharacterName} from '../combat/attacks';
import type {Difficulty} from '../enemies/roster';
export type Upgrade={id:string;name:string;description:string;costs:number[]};
const item=(id:string,name:string,description:string,costs:number[]):Upgrade=>({id,name,description,costs:costs.map(c=>{const n=c*2.5;return n%1===.5?Math.floor(n/2)*2+(Math.floor(n)%2===1?2:0):n;})});
export const upgrades:Record<CharacterName,Upgrade[]>={
 Pikachu:[item('triple_salt','Triple salt','Un tercer salt a l’aire',[8]),item('punts_extra','Punts extra','Punts addicionals per Poké Ball',[6,12]),item('rebot','Rebot elèctric','Rebot més alt sobre el boss',[5,10]),item('vida_extra','Vida extra','Revius sense perdre el nivell',[12,20]),item('cua','Llamp elèctric','Desbloqueja i millora els atacs',[10,18,28])],
 Jolteon:[item('velocitat','Més ràpid','Més velocitat de moviment',[5,10,15]),item('planeig','Planeig','Caiguda més lenta',[6,12]),item('cos_agil','Cos àgil','Col·lisió més petita',[7,14]),item('imant','Imant','Atrau les Poké Balls',[5,10,15]),item('plasma','Ona de plasma','Desbloqueja i millora els atacs',[10,18,28])],
 Flareon:[item('salt_alt','Salt alt','Primer salt més potent',[5,10,15]),item('doble_fort','Doble salt potent','Segon salt més potent',[6,12]),item('mal_boss','Foc intens','Dany addicional al boss',[12,22]),item('enemics_lents','Enemics lents','Redueix velocitat enemiga',[5,10]),item('foc','Cometa de foc','Desbloqueja i millora els atacs',[10,18,28])]
};
export const specialId:Record<CharacterName,string>={Pikachu:'cua',Jolteon:'plasma',Flareon:'foc'};
type Medal={completed:boolean;noDeaths:boolean};
export interface Save{points:number;upgrades:Partial<Record<CharacterName,Record<string,number>>>;medals:Record<Difficulty,Medal>;run:{level:number;deaths:number;difficulty:Difficulty;character:CharacterName}|null;muted:boolean}
export const emptySave=():Save=>({points:0,upgrades:{},medals:{facil:{completed:false,noDeaths:false},normal:{completed:false,noDeaths:false},dificil:{completed:false,noDeaths:false}},run:null,muted:false});
const key='pokemonquest-phaser-v1';
export function readSave():Save{try{const raw=JSON.parse(localStorage.getItem(key)??'null');if(!raw||typeof raw!=='object')return emptySave();const s=emptySave();s.points=Number.isSafeInteger(raw.points)&&raw.points>=0?raw.points:0;s.muted=raw.muted===true;for(const c of Object.keys(upgrades) as CharacterName[])for(const u of upgrades[c]){const n=raw.upgrades?.[c]?.[u.id];if(Number.isInteger(n)&&n>=0&&n<=u.costs.length)(s.upgrades[c]??={})[u.id]=n;}for(const d of ['facil','normal','dificil'] as const){s.medals[d].completed=raw.medals?.[d]?.completed===true;s.medals[d].noDeaths=s.medals[d].completed&&raw.medals?.[d]?.noDeaths===true;}const r=raw.run;if(r&&Number.isInteger(r.level)&&r.level>=1&&r.level<=11&&Number.isSafeInteger(r.deaths)&&r.deaths>=0&&['facil','normal','dificil'].includes(r.difficulty)&&Object.hasOwn(upgrades,r.character))s.run=r;return s;}catch{return emptySave();}}
export function writeSave(s:Save){try{localStorage.setItem(key,JSON.stringify(s));return true;}catch{return false;}}
export const rank=(s:Save,c:CharacterName,id:string)=>s.upgrades[c]?.[id]??0;
export function purchase(s:Save,c:CharacterName,id:string){const u=upgrades[c].find(u=>u.id===id),n=rank(s,c,id);if(!u||n>=u.costs.length||s.points<u.costs[n])return false;s.points-=u.costs[n];(s.upgrades[c]??={})[id]=n+1;return true;}
export function reward(s:Save,level:number,c:CharacterName){s.points+=(level<=5?1:2)+(c==='Pikachu'?rank(s,c,'punts_extra'):0);}
export function awardMedal(s:Save,d:Difficulty){s.medals[d].completed=true;if(s.run?.deaths===0)s.medals[d].noDeaths=true;s.run=null;}
