import {test,expect} from '@playwright/test';test('sanctuary purchases persist and campaign starts with bought ability',async({page})=>{
 await page.addInitScript(()=>{if(!localStorage.getItem('pokemonquest-phaser-v1'))localStorage.setItem('pokemonquest-phaser-v1',JSON.stringify({points:25,upgrades:{},medals:{},run:null,muted:true}));});
 await page.goto('/?menu=1');await expect(page.getByRole('heading',{name:'PokémonQuest'})).toBeVisible();
 await page.locator('article').filter({hasText:'Llamp elèctric'}).getByRole('button').click();await expect(page.getByText('Punts disponibles: 0')).toBeVisible();
 await page.reload();await expect(page.locator('article').filter({hasText:'Llamp elèctric'})).toContainText('1/3');
 await page.getByRole('button',{name:'Nova partida'}).click();await page.waitForFunction(()=>Boolean((window as any).__pq?.ready));const snap=await page.evaluate(()=>(window as any).__pq.snapshot());expect(snap.level).toBe(1);expect(snap.specialLevel).toBe(1);expect(snap.points).toBe(0);
 await page.getByRole('button',{name:'Santuari'}).click();await expect(page.getByRole('button',{name:'Continuar · nivell 1'})).toBeVisible();await page.screenshot({path:'test-results/sanctuary.png'});
});