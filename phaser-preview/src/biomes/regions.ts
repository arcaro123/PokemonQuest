const names=['Bosc dels Ecos','Costa de les Marees','Mines de Cristall','Cims del Silenci','Cor del Volcà','Ciutadella Perduda'] as const;
const decor=['fulles','flors','cristall','cristall','cristall','estendard'] as const;
export function biomeFor(level:number){if(!Number.isInteger(level)||level<1||level>11)throw new RangeError('Invalid level');const region=Math.min(5,Math.floor((level-1)/2));return {region,name:names[region],background:'biomes/bioma'+region+'.jpg',ground:'biomes/tile'+region+'.png',ledge:'biomes/tile_float'+region+'.png',decor:'biomes/decor_'+decor[region]+'.png'};}
