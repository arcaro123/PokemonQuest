import {it,expect} from 'vitest';import {SkyHazards} from '../src/levels/skyHazards';
const player={x:0,y:0,width:40,height:40};
it('keeps introductory levels free of hazards',()=>{const h=new SkyHazards(3,[]);h.update(10000,16,player);expect(h.items).toHaveLength(0);});
it('warns for 1100ms before falling and respects level speed',()=>{const h=new SkyHazards(4,[],()=>0);h.update(6500,16,player);expect(h.items[0].x).toBe(330);h.update(7599,16,player);expect(h.items[0].y).toBe(-28);h.update(7600,1000/60,player);expect(h.items[0].y).toBeCloseTo(-22.92);});
