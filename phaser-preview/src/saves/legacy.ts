export const legacyKeys=['pokequest_save_visual','pokequest_records_visual','pokequest_medals_visual'] as const;
export function readLegacy(storage:Pick<Storage,'getItem'>){return Object.fromEntries(legacyKeys.map(key=>{const raw=storage.getItem(key);try{return [key,{raw,value:raw===null?null:JSON.parse(raw),valid:true}];}catch{return [key,{raw,value:null,valid:false}];}}));}
