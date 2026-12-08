import asyncio, os
os.environ['SDL_VIDEODRIVER']='dummy'
os.environ['SDL_AUDIODRIVER']='dummy'
g={'__name__':'smoke','__file__':os.path.abspath('main.py')}
exec(compile(open('main.py',encoding='utf-8').read(),'main.py','exec'),g)
asyncio.run(g['load_all']())
assert [c.nom for c in g['CHARACTERS']][:3]==['Pikachu','Jolteon','Flareon']
g['show_start_menu']()
g['show_character_select'](0,set())
g['show_character_select'](1,set())
g['show_shop'](0,0,'',True)
for level in range(1,12):
    gs=g['GameState'](level)
    g['draw_ambient'](level,1000,200)
    for p in gs.platforms:g['visual_platform'](gs,p)
    g['visual_decoration'](gs,1000)
    g['visual_hud'](gs,0,set(),1000,3.2)
    for i,c in enumerate(g['CHARACTERS']):
        pose=g['visual_pose'](c,'camina',0,True,1000)
        pose.draw(g['screen'],0,100,200)
    g['show_victory_screen'](4.5,8,8,level,8,8)
g['show_pause'](g['screen'].copy())
g['show_game_over'](g['screen'].copy(),3000,{'level':1,'boss':False,'balls':(3,8),'boss_pct':100})
print('Visual smoke test OK')
g['pygame'].quit()
