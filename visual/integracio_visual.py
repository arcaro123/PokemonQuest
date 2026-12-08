import math, argparse, base64, hashlib, io, os, shutil, subprocess, sys, tempfile, urllib.request, zipfile
from pathlib import Path
BASE_COMMIT = 'ece2898ef833e261467264bcccee9147527204b1'
BASE_BLOB = '3cb90dda88235984ba9a64ed3a127063d4620b53'
REGIONS = ('Bosc dels Ecos','Costa de les Marees','Mines de Cristall','Cims del Silenci','Cor del Volcà','Ciutadella Perduda')
EXTRA = {'Vaporeon': ('Pikachu', (100,210,255)), 'Leafeon': ('Jolteon', (138,210,100)), 'Umbreon': ('Pikachu', (235,206,96))}
ENEMY_FILES = {0: 'zubat', 1: 'butterfree', 3: 'beedrill', 2: 'poochyena'}

def install(g):
    pg=g['pygame']; screen=g['screen']; W,H=screen.get_size(); assetdir=Path(__file__).parent/'visual_v7'
    old_load=g['load_textures']; bg_cache={}; raw={}; tiles={}; current=[-1]; font=g['_font']
    ink=(240,236,219); dim=(181,193,201); gold=(245,194,111); aqua=(115,223,218)
    def image(name):
        if name not in raw: raw[name]=pg.image.load(str(assetdir/name)).convert_alpha()
        return raw[name]
    def text(t,x,y,size=24,color=ink,bold=False,center=False):
        s=font(size,bold).render(str(t),True,color); screen.blit(s,(int(x-s.get_width()/2 if center else x),int(y))); return s.get_width()
    def panel(rect,active=False,alpha=224):
        r=pg.Rect(rect); s=pg.Surface(r.size,pg.SRCALPHA); s.fill((18,27,42,alpha) if not active else (38,42,51,alpha)); screen.blit(s,r.topleft)
        pg.draw.rect(screen,gold if active else (84,104,121),r,2 if active else 1,border_radius=5)
        if active: pg.draw.line(screen,gold,(r.x+9,r.y+4),(r.x+9,r.bottom-5),3)
    def backdrop(region,player_x=None,menu=False):
        key=region,menu
        if key not in bg_cache:
            im=image(f'bioma{region}.jpg'); k=max((W+180)/im.get_width(),H/im.get_height()); bg_cache[key]=pg.transform.scale(im,(round(im.get_width()*k),round(im.get_height()*k))).convert()
        im=bg_cache[key]; extra=im.get_width()-W
        ratio=.50
        screen.blit(im,(-int(extra*ratio),-(im.get_height()-H)//2))
        if not menu:
            shade=tiles.get('shade')
            if shade is None: shade=pg.Surface((W,H),pg.SRCALPHA);shade.fill((8,17,31,45));tiles['shade']=shade
            screen.blit(shade,(0,0))
    player_anim={}; enemy_anim={}; enemy_sizes={}
    def player_pose(ch,state,vy,on_ground,now):
        i=next((i for i,c in enumerate(g['CHARACTERS']) if c is ch),0)
        key='duck' if state=='ajupit' else ('jump' if vy<0 else 'fall') if not on_ground else 'run' if state=='camina' else 'idle'
        frames=player_anim[i][key];return frames[(now//(90 if key=='run' else 180))%len(frames)]
    def draw_flyer(kind,enemy,flip,now):
        frames=enemy_anim[kind];im=frames[(now//105)%len(frames)][int(flip)]
        g['visual_entity_blit'](im,enemy.topleft)
    def arena_detail(gs,now):
        phase=max(1,min(4,gs.boss_phase))
        key=('arena_detail',phase)
        def build():
            layer=pg.Surface((W,H),pg.SRCALPHA)
            # Broken columns at the edges frame the arena without hiding its centre.
            for x in (34,W-82):
                pg.draw.polygon(layer,(35,30,58,200),[(x,H-50),(x+8,270),(x+38,252),(x+45,H-50)])
                for y in range(310,H-65,44):
                    pg.draw.line(layer,(94,72,126,180),(x+9,y),(x+39,y),3)
            for x in range(105,W-80,105):
                y=H-66
                pg.draw.lines(layer,(130+phase*20,80,195,180),True,[(x,y-8),(x+7,y),(x,y+8),(x-7,y)],2)
            return layer
        screen.blit(cache_art(key,build),(0,0))
        color=(150+phase*20,80+phase*9,235)
        for i in range(7):
            x=W//2+(i-3)*64
            y=H-57
            k=2+int((1+math.sin(now/260+i))*1.5)
            pg.draw.rect(screen,color,(x-k,y-k,k*2,k*2))
    def decoration(gs,now):
        if gs.is_boss:
            arena_detail(gs,now)
            return
        region=min(5,max(0,(gs.level-1)//2))
        for p in gs.platforms:
            if p.width<64:continue
            seed=gs.level*997+p.x*71+p.y*131
            rng=art_random.Random(seed)
            slots=list(range(max(20,p.left+20),min(W-20,p.right-20),65))
            rng.shuffle(slots)
            for x in slots[:min(5,max(1,p.width//90))]:
                size=rng.choice((16,22,28,34))
                variant=rng.randrange(3)
                rect=pg.Rect(x-size//2,p.top-size,size,size)
                if any(rect.colliderect(z) for z in g['hud_reserved_rects']()):continue
                if any(rect.inflate(12,6).colliderect(ball) for ball in gs.pokeballs):continue
                if gs.exit_rect is not None and rect.inflate(16,8).colliderect(gs.exit_rect):continue
                if any(rect.colliderect(q) for q in gs.platforms if q is not p):continue
                key=('decor',region,size,variant)
                screen.blit(cache_art(key,lambda:decor_piece(region,size,variant)),rect.topleft)
    def load():
        import copy
        yield from old_load()
        original={c.nom:c for c in g['CHARACTERS']}
        if not {'Jolteon','Flareon'} <= original.keys():
            raise ValueError('Falten els sprites originals de Jolteon o Flareon.')
        roster=[original['Pikachu'],original['Jolteon'],original['Flareon']]
        for name,(profile,color) in EXTRA.items():
            path=Path(__file__).parent/'assets'/f'{name.lower()}.png'
            if not path.is_file(): continue
            # Reuse an existing gameplay profile during phase 1; balance is deferred.
            g['ABILITIES'][name]=copy.deepcopy(g['ABILITIES'][profile])
            g['SPECIAL_BY_CHAR'][name]=g['SPECIAL_BY_CHAR'][profile]
            g['ATTACK_COLORS'][name]=color
            roster.append(g['make_eevee_evolution'](name,str(path)))
        g['CHARACTERS'][:]=roster
        g['ACTIVE']['nom']=roster[0].nom
        for i,ch in enumerate(roster):
            player_anim[i]={'idle':[ch.idle],'run':ch.run,'jump':[ch.run[0]],'fall':[ch.run[-1]],'duck':[ch.duck]}
        # Enemy replacements only when a local authorized file has been supplied.
        extra=Path(__file__).parent/'pokemon_enemies'
        def enemy_frame(stem,size,frame):
            path=extra/f'{stem}_{frame}.png'
            if not path.is_file():path=extra/f'{stem}.png'
            if not path.is_file():return None
            im=pg.image.load(str(path)).convert_alpha()
            bb=im.get_bounding_rect()
            if not bb.width or not bb.height:raise ValueError(f'Sprite buit: {path.name}')
            im=im.subsurface(bb).copy();k=min(size[0]/bb.width,size[1]/bb.height)
            im=pg.transform.scale(im,(max(1,round(bb.width*k)),max(1,round(bb.height*k))))
            out=pg.Surface(size,pg.SRCALPHA);out.blit(im,((size[0]-im.get_width())//2,size[1]-im.get_height()));return out
        for kind,key in ((0,'enemy_texture1'),(1,'enemy_texture2'),(3,'enemy_chaser_texture')):
            old=g[key];size=old.get_size();enemy_sizes[kind]=size;frames=[]
            for f in range(4):
                im=enemy_frame(ENEMY_FILES[kind],size,f)
                if im is None:break
                frames.append((im,pg.transform.flip(im,True,False)))
            enemy_anim[kind]=frames or [(old,pg.transform.flip(old,True,False))]
            g[key]=enemy_anim[kind][0][0]
        ground=g['ground_frames'][0]
        if ground:
            seq=[enemy_frame(ENEMY_FILES[2],ground[0].get_size(),f) for f in range(4)]
            if all(im is not None for im in seq):
                ground[:]=seq;g['ground_frames'][1][:]=[pg.transform.flip(im,True,False) for im in seq];g['ground_bob'][:]=[0]*4
        # Giratina and Poké Balls remain the original game's resources.
        g['_face_cache'].clear();g['logo_texture']=None
        yield 'Pokémon del projecte carregats'
    def bg(path):screen.blit(image('menu.jpg'),(0,0))
    def ambient(level,now,player_x):
        r=min(5,max(0,(level-1)//2)); backdrop(r,player_x)
        if current[0]!=r:
            current[0]=r
            for key,sz in [('platform_texture',(50,50)),('float_platform_texture',(50,30))]:
                ck=(r,sz)
                if ck not in tiles: tiles[ck]=image(f'tile_float{r}.png' if sz[1]==30 else f'tile{r}.png').convert()
                g[key]=tiles[ck]
        # Region-specific animated atmosphere. No calls to the gameplay RNG.
        colors=((205,241,150),(184,231,247),(169,200,255),(240,249,255),(255,155,73),(213,175,250))
        for i in range(26 if r==3 else 18):
            t=now/1000; v=(9,14,6,20,16,5)[r]; x=int((i*173+t*(v+2*(i%4)))%W)
            if r in (3,1):y=int((i*97+t*(17+i%8))%H)
            elif r==4:y=int((i*97-t*(22+i%7))%H)
            else:y=int((i*97+math.sin(t*.8+i)*12)%H)
            pg.draw.circle(screen,colors[r],(x,y),1+(i%9==0))
    def ornament(r,active=False,kind='boto'):
        name=kind+('_actiu' if kind=='boto' and active else '_activa' if kind=='placa' and active else '')+'.png'
        im=image(name); screen.blit(pg.transform.scale(im,r.size) if im.get_size()!=r.size else im,r.topleft)
    def menu_buttons(): return [pg.Rect(48,232+i*64,360,56) for i in range(5)]
    def medal_button():return pg.Rect(W-87,H-87,56,56)
    def menu(play_label='JUGAR',has_run=False,keyboard_focus=None):
        screen.blit(image('menu.jpg'),(0,0))
        if 'menu_gradient' not in tiles:
            shade=pg.Surface((W,H),pg.SRCALPHA)
            for x in range(W):pg.draw.line(shade,(5,15,28,max(0,int(180*(1-x/650)))),(x,0),(x,H))
            tiles['menu_gradient']=shade
        screen.blit(tiles['menu_gradient'],(0,0))
        ornament(pg.Rect(30,55,530,88),kind='titol');text('PokemonQuest',295,79,42,ink,True,True)
        text('Aventura de plataformes',58,159,22,aqua,True)
        labels=[play_label.capitalize(),'Santuari · habilitats','Crèdits','Ajuda','Sortir'];mouse=pg.mouse.get_pos()
        for i,(r,label) in enumerate(zip(menu_buttons(),labels)):
            active=r.collidepoint(mouse) or keyboard_focus==i;ornament(r,active or i==0 and keyboard_focus is None and not any(q.collidepoint(mouse) for q in menu_buttons()));text(label,r.centerx,r.y+15,26,ink,True,True)
        text('Dificultat: '+g['diff']()['nom']+'  ·  D',58,568,20,ink);text('Punts: '+str(g['SAVE']['points']),58,599,20,gold)
        r=medal_button();panel(r,r.collidepoint(mouse) or keyboard_focus==len(menu_buttons()));g['draw_medal'](screen,r.centerx,r.centery,38,'normal',True,True,pg.time.get_ticks());text(f"{g['count_medals']()}/{g['MEDALS_TOTAL']}",r.centerx,r.y-24,18,gold,True,True)
        if has_run:text('R  ·  Nova partida',58,635,18,ink)
        if g['MUTED']['on']:text('So desactivat',58,660,16,ink)
        text('EDICIÓ VISUAL',W-180,16,15,ink);pg.display.flip()
    def cards_for(indices,slots=6):
        w=150; gap=12; n=slots
        start=(W-(n*w+(n-1)*gap))//2
        return [pg.Rect(start+i*(w+gap),280,w,234) for i in range(len(indices))]
    def select_cards():return cards_for(list(range(len(g['CHARACTERS']))))
    def death_cards(used):
        indices=[i for i in range(len(g['CHARACTERS'])) if i not in used]
        return list(zip(indices,cards_for(indices,len(indices)))) if indices else []
    def display_name(i):return g['CHARACTERS'][i].nom
    def display_sprite(i):return g['CHARACTERS'][i].idle.surf[0]
    def selection(selected,used,remaining=False):
        screen.blit(image('santuari.jpg'),(0,0));ornament(pg.Rect(W//2-265,28,530,88),kind='titol');text('SANTUARI',W//2,49,46,ink,True,True)
        text('Tria el teu Pokémon',W//2,124,23,ink,True,True)
        pairs=death_cards(used) if remaining else list(enumerate(select_cards()))
        if not remaining:
            roster_names=[c.nom for c in g['CHARACTERS']]
            missing=[name for name in EXTRA if name not in roster_names]
            for j,name in enumerate(missing):
                r=cards_for(range(6))[len(roster_names)+j]
                panel((r.x,r.y,r.w,176),False,190)
                text('?',r.centerx,r.y+35,52,dim,True,True)
                ornament(pg.Rect(r.x,r.y+181,r.w,52),False,'placa')
                text(name,r.centerx,r.y+191,22,dim,True,True)
                text('Pendent de sprite',r.centerx,r.y+238,16,ink,False,True)
        for i,r in pairs:
            active=i==selected and i not in used
            im=display_sprite(i);bb=im.get_bounding_rect()
            if bb.width and bb.height:
                im=im.subsurface(bb).copy();k=min(128/im.get_width(),135/im.get_height());im=pg.transform.scale(im,(max(1,round(im.get_width()*k)),max(1,round(im.get_height()*k))))
            ped=image('pedestal_actiu.png' if active else 'pedestal.png');ped=pg.transform.scale(ped,(r.w,62));screen.blit(ped,(r.x,r.y+128))
            g['visual_entity_blit'](im,(r.centerx-im.get_width()//2,r.y+149-im.get_height()),'player')
            ornament(pg.Rect(r.x,r.y+181,r.w,52),active,'placa');text(display_name(i),r.centerx,r.y+191,23,ink,True,True)
            if i in used:text('No disponible',r.centerx,r.y+238,17,ink,True,True)
        panel((W//2-315,564,630,74),False,235);text(display_name(selected),W//2,572,32,gold,True,True);text('Tria amb les fletxes o el ratolí',W//2,610,19,ink,False,True)
        text('ENTER o clic: començar   ·   ESC: tornar',W//2,669,20,ink,True,True);pg.display.flip()
    def death_selection(selected,used):selection(selected,used,True)
    def hud(gs,selected,used,now,shown_time):
        ornament(pg.Rect(12,12,285,107),kind='titol');ornament(pg.Rect(W-254,12,242,107),kind='titol')
        im=display_sprite(selected);k=min(50/im.get_width(),61/im.get_height());im=pg.transform.scale(im,(round(im.get_width()*k),round(im.get_height()*k)));screen.blit(im,(26,28));text(display_name(selected),88,24,27,ink,True);text(g['diff']()['nom'],88,57,18,dim);text('Vides extra: '+str(gs.extra_lives),88,81,18,dim)
        region=min(5,max(0,(gs.level-1)//2))
        if gs.is_boss:
            text('SANTUARI DISTORSIONAT',W//2,18,22,ink,True,True)
            text(f'Giratina · Fase {gs.boss_phase}',W//2,47,18,(207,164,246),True,True)
        else:
            text(REGIONS[region],W//2,19,24,ink,True,True);text(f'Nivell {gs.level}',W//2,48,18,ink,False,True)
        text(f'{shown_time:.1f} s',W-236,24,21,ink,True)
        if not gs.is_boss:text(f'Poké Balls: {gs.collected_pokeballs}/{gs.total_pokeballs}',W-236,52,22,aqua,True);text(f'Punts: {g["SAVE"]["points"]} (+{gs.level_points})',W-236,83,18,gold)
        nom=g['CHARACTERS'][selected].nom
        if g['attacks_unlocked'](nom):
            panel((12,128,285,49),False,212);text('ATAC',25,135,15,dim,True);g['draw_cd_bar'](94,145,185,7,1-max(0,gs.attack_ready_at-now)/g['ATTACK_COOLDOWN_MS'],aqua)
        else:text('Atac bloquejat · Santuari',24,132,17,ink,True)
        sid=g['SPECIAL_BY_CHAR'].get(nom)
        if sid and g['ability_level'](nom,sid)>0:
            panel((12,183,285,40),False,212);text('ESPECIAL',25,192,15,dim,True);g['draw_cd_bar'](113,200,165,7,1-max(0,gs.special_ready_at-now)/max(1,gs.special_cd_total),gold)
        if gs.combo>=2 and now-gs.last_pickup_at<=g['COMBO_WINDOW_MS']:text(f'COMBO ×{gs.combo}',24,232,24,gold,True)
        if not gs.is_boss:
            if gs.exit_rect is not None:text('Portal obert · busca la sortida',W//2,73,16,aqua,True,True)
            elif g['RUN']['deaths']==0:text('Recompensa sense morts',W//2,73,16,gold,False,True)
    g.update(load_textures=load,imprimir_pantalla_fons=bg,draw_ambient=ambient,show_start_menu=menu,get_menu_buttons=menu_buttons,get_medals_button=medal_button,show_character_select=selection,get_select_card_rects=select_cards,show_death_character_select=death_selection,get_death_select_card_rects=death_cards,visual_hud=hud,visual_pose=player_pose,visual_flyer=draw_flyer,visual_decoration=decoration,YELLOW=gold,GOLD=gold)

    # V1/V2: continuous, seeded pixel-art silhouettes rather than tiled strips.
    # Rendering uses a local RNG, so decoration never affects gameplay.
    import random as art_random
    from collections import OrderedDict
    terrain_cache=OrderedDict()
    palettes=(
        ((24,42,38),(46,66,47),(77,93,57),(124,148,74),(174,184,105)),
        ((29,54,67),(53,83,91),(91,116,112),(150,164,139),(207,209,171)),
        ((28,28,58),(51,48,92),(83,70,133),(134,117,185),(108,217,235)),
        ((39,59,86),(70,100,132),(114,150,185),(193,218,237),(241,246,250)),
        ((37,27,42),(64,42,54),(99,64,69),(163,87,63),(250,160,63)),
        ((35,36,57),(64,63,82),(94,93,111),(146,139,145),(197,175,124)),
    )
    def cache_art(key,builder):
        if key not in terrain_cache:
            terrain_cache[key]=builder()
            if len(terrain_cache)>192:terrain_cache.popitem(last=False)
        else:terrain_cache.move_to_end(key)
        return terrain_cache[key]
    def pixel_scale(im,size):
        return pg.transform.scale(im,size)
    def decor_piece(region,size,variant):
        n=size//2; im=pg.Surface((n,n),pg.SRCALPHA)
        dark,mid,rock,cap,accent=palettes[region]
        rng=art_random.Random(region*123+variant*17+size)
        if region in (2,3):
            for x in (n//4,n//2,3*n//4):
                h=rng.randint(max(3,n//3),n-2); w=max(2,n//6)
                pts=[(x-w,n-2),(x-w,n-h+3),(x,n-h),(x+w,n-h+4),(x+w,n-2)]
                pg.draw.polygon(im,mid,pts)
                pg.draw.polygon(im,cap,[(x,n-h),(x+w,n-h+4),(x+w,n-2),(x,n-3)])
                pg.draw.line(im,accent,(x,n-h+1),(x,n-4),1)
        elif region==0:
            for x in (n//4,n//2,3*n//4):
                h=rng.randint(3,max(3,n-3))
                pg.draw.line(im,rock,(x,n-2),(x,n-h),2)
                pg.draw.polygon(im,cap,[(x-3,n-h+2),(x,n-h-2),(x+3,n-h+2)])
        elif region==1:
            for x in (n//3,2*n//3):
                pg.draw.lines(im,rock,False,[(x,n-2),(x,n//2),(x-3,3)],2)
                pg.draw.line(im,accent,(x,n//2),(x+3,n//3),2)
        elif region==4:
            pg.draw.polygon(im,dark,[(1,n-2),(3,n//2),(n//2,2),(n-2,n//2),(n-1,n-2)])
            pg.draw.lines(im,accent,False,[(n//2,3),(n//2-2,n//2),(n//2+2,n-3)],1)
        else:
            pg.draw.polygon(im,mid,[(2,n-2),(3,n//3),(n-4,2),(n-2,n-2)])
            pg.draw.line(im,cap,(4,n//3),(n-5,n//3),2)
            pg.draw.line(im,accent,(n//2,5),(n//2,n-4),1)
        return pixel_scale(im,(size,size))
    def hazard_piece(region):
        im=pg.Surface((12,14),pg.SRCALPHA)
        dark,mid,rock,cap,accent=palettes[region]
        if region==0:
            pg.draw.ellipse(im,mid,(2,4,8,9))
            pg.draw.polygon(im,cap,[(1,5),(3,2),(9,2),(11,5)])
            pg.draw.line(im,accent,(6,0),(6,3),1)
        elif region in (2,3):
            pg.draw.polygon(im,mid,[(1,3),(6,0),(11,4),(8,9),(5,13),(2,8)])
            pg.draw.polygon(im,cap,[(6,0),(11,4),(5,13),(6,5)])
            pg.draw.line(im,accent,(6,1),(3,5),1)
        else:
            pg.draw.polygon(im,dark,[(1,4),(4,1),(9,2),(11,7),(8,12),(3,13),(0,8)])
            pg.draw.polygon(im,rock,[(1,4),(4,1),(9,2),(8,6),(3,7)])
            pg.draw.lines(im,accent if region==4 else cap,False,[(4,2),(6,5),(4,8),(7,11)],1)
        return pixel_scale(im,(24,28))
    def draw_regional_hazards(gs,now):
        region=min(5,max(0,(gs.level-1)//2))
        dark,mid,rock,cap,accent=palettes[region]
        sprite=cache_art(('hazard',region),lambda:hazard_piece(region))
        for h in gs.sky_hazards:
            x=h['x']; y=int(h['y'])
            surfaces=[p.top for p in gs.platforms if p.left<=x<p.right and p.top>=max(0,y)]
            impact=min(surfaces) if surfaces else H-1
            if now<h['fall_at']:
                alpha=int(110+75*(1+math.sin(now/95))/2)
                mark=pg.Surface((36,10),pg.SRCALPHA)
                pg.draw.ellipse(mark,(*gold,alpha),(0,0,36,9),2)
                screen.blit(mark,(x-18,impact-6))
                pg.draw.polygon(screen,gold,[(x-7,112),(x+7,112),(x,124)])
            else:
                for j in range(3):
                    yy=y-6-j*7
                    if yy>=0:pg.draw.rect(screen,accent if j==0 else rock,(x-2+j,yy,3,4))
                screen.blit(sprite,(x-12,y))
    g['draw_sky_hazards']=draw_regional_hazards
    def terrain_piece(region,width,height,seed,ground):
        rng=art_random.Random(seed)
        w,h=max(2,(width+1)//2),max(2,(height+1)//2)
        im=pg.Surface((w,h),pg.SRCALPHA)
        dark,mid,rock,cap,accent=palettes[region]
        # Continuous silhouette: a straight readable collision edge and broken rock underneath.
        bottom=[(0,h-2)]
        x=0
        while x<w:
            x=min(w,x+rng.randint(5,16))
            bottom.append((x,h-1 if ground else max(3,h-rng.randint(1,min(5,h-2)))))
        shape=[(0,0),(w-1,0)]+list(reversed(bottom))
        pg.draw.polygon(im,dark,shape)
        # Large irregular facets, with no repeating tile period.
        x=0
        while x<w:
            n=rng.randint(9,27); end=min(w-1,x+n)
            y=rng.randint(2,max(2,h//2))
            pg.draw.polygon(im,rock if rng.random()<.30 else mid,[(x,2),(end,2),(max(x,end-3),min(h-3,y+5)),(x+n//3,min(h-2,y+7)),(x,y)])
            if end-x>4:pg.draw.lines(im,mid if region==5 else dark,False,[(end-2,3),(end-5,y),(end-1,min(h-2,y+7))],1)
            x+=n
        # Apply biome-specific details.
        for _ in range(max(1,w//9)):
            x=rng.randrange(w); y=rng.randint(3,max(3,h-4))
            if region==0:
                pg.draw.line(im,cap,(x,2),(min(w-1,x+2),min(h-2,y)),1)
                if rng.random()<.35:pg.draw.line(im,rock,(x,y),(max(0,x-3),min(h-2,y+3)),1)
            elif region==1:
                pg.draw.line(im,rock,(x,y),(min(w-1,x+rng.randint(3,8)),y),1)
            elif region in (2,3):
                n=rng.randint(2,5)
                pg.draw.polygon(im,accent,[(x,y),(min(w-1,x+n),max(2,y-n)),(min(w-1,x+n+1),y),(x+1,min(h-2,y+2))])
                pg.draw.line(im,cap,(x,y),(min(w-1,x+n),max(2,y-n)),1)
            elif region==4:
                pg.draw.lines(im,accent,False,[(x,3),(min(w-1,x+3),y),(max(0,x-1),min(h-2,y+3))],1)
            else:
                pg.draw.line(im,dark,(x,y),(min(w-1,x+6),y),1)
                if rng.random()<.22:pg.draw.line(im,accent,(x,y-2),(x,min(h-2,y+2)),1)
        # Clear top edge with varied moss/snow/stone lip.
        pg.draw.line(im,cap,(0,0),(w-1,0),2)
        x=0
        while x<w:
            n=rng.randint(3,13)
            pg.draw.line(im,accent if rng.random()<.2 else cap,(x,1),(min(w-1,x+n),1),1)
            if region in (0,3) and rng.random()<.6:pg.draw.line(im,cap,(x,2),(min(w-1,x+2),min(h-2,4)),1)
            x+=n
        # Mask details to the rock silhouette, preserving transparent end cuts.
        mask=pg.Surface((w,h),pg.SRCALPHA)
        pg.draw.polygon(mask,(255,255,255,255),shape)
        im.blit(mask,(0,0),special_flags=pg.BLEND_RGBA_MULT)
        return pixel_scale(im,(width,height))
    def structure_piece(region,width,height,seed):
        rng=art_random.Random(seed)
        w,h=max(8,width//2),max(8,height//2)
        im=pg.Surface((w,h),pg.SRCALPHA)
        dark,mid,rock,cap,accent=palettes[region]
        # Open structures with visible background between supports, not opaque walls.
        for side in (-1,1):
            cx=int(w*(.22 if side<0 else .78))
            bw=max(4,min(18,w//7))
            if region==0:
                points=[(cx-bw,0),(cx+bw,0),(cx+bw//2,h//2),(cx+bw+4,h-1),(cx-bw-7,h-1),(cx-bw//2,h//2)]
            elif region in (2,3,4):
                points=[(cx-bw,0),(cx+bw,0),(cx+bw//2,h//3),(cx+bw+2,2*h//3),(cx+bw+5,h-1),(cx-bw-4,h-1),(cx-bw//2,2*h//3)]
            else:
                points=[(cx-bw-3,0),(cx+bw+3,0),(cx+bw,5),(cx+bw,h-8),(cx+bw+5,h-1),(cx-bw-5,h-1),(cx-bw,h-8),(cx-bw,5)]
            pg.draw.polygon(im,dark,points)
            pg.draw.polygon(im,mid,[(cx-bw+3,2),(cx+bw-2,2),(cx+bw//2,h-5),(cx-bw+2,h-5)])
            for y in range(5,h-3,rng.randint(7,12)):
                xx=cx+rng.randint(-max(1,bw//2),max(1,bw//2))
                if region in (1,5):
                    pg.draw.line(im,rock,(cx-bw+2,y),(cx+bw-2,y),1)
                elif region in (2,3):
                    pg.draw.polygon(im,rock,[(xx-2,y+3),(xx,y-4),(xx+4,y),(xx+2,y+5)])
                    pg.draw.line(im,accent,(xx,y-3),(xx+2,y),1)
                elif region==4:
                    pg.draw.lines(im,rock,False,[(xx,y-3),(xx-2,y),(xx+2,y+5)],1)
                else:
                    pg.draw.lines(im,cap,False,[(xx,y-4),(xx-2,y),(xx+1,y+4)],1)
        # A broken lintel or mineral arch ties the supports to the playable roof.
        if region in (1,5):
            pg.draw.arc(im,mid,(int(w*.22),-h//5,int(w*.56),max(8,h//2)),0,math.pi, max(2,min(6,h//9)))
            pg.draw.rect(im,rock,(int(w*.12),0,int(w*.76),max(2,h//15)))
        else:
            pg.draw.polygon(im,mid,[(0,0),(w-1,0),(int(w*.82),max(3,h//8)),(int(w*.62),3),(int(w*.37),max(3,h//10)),(int(w*.15),max(3,h//7))])
        return pixel_scale(im,(width,height))
    def cloud_art(region,width,height,seed):
        rng=art_random.Random(seed)
        w,h=max(2,(width+1)//2),max(8,(height+1)//2)
        im=pg.Surface((w,h+8),pg.SRCALPHA)
        dark,mid,rock,cap,accent=palettes[region]
        shadow=(102,139,163) if region==1 else (112,147,186)
        middle=(174,203,220) if region==1 else (181,207,230)
        light=(221,235,239) if region==1 else (231,243,250)
        outline=[(0,0),(w-1,0),(w-1,h//2)]
        x=w-1
        while x>0:
            x=max(0,x-rng.randint(3,10))
            outline.append((x,h+rng.randint(-3,6)))
        outline.append((0,h//2))
        pg.draw.polygon(im,shadow,outline)
        x=0
        while x<w:
            span=rng.randint(7,19); end=min(w-1,x+span)
            low=rng.randint(max(3,h//2),h+1)
            pg.draw.polygon(im,middle,[(x,0),(end,0),(end,low-3),(max(x,end-3),low),(x+span//3,low),(x,low-3)])
            pg.draw.lines(im,light,False,[(x,0),(end,0),(end,max(1,low//3))],2)
            x+=span
        pg.draw.line(im,light,(0,0),(w-1,0),2)
        mask=pg.Surface(im.get_size(),pg.SRCALPHA)
        pg.draw.polygon(mask,(255,255,255,255),outline)
        im.blit(mask,(0,0),special_flags=pg.BLEND_RGBA_MULT)
        return pixel_scale(im,(width,height+16))
    def gate_art(region):
        # Shared 2-pixel art scale; distinct arch material and regional ornaments.
        dark,mid,rock,cap,accent=palettes[region]
        frame=pg.Surface((36,44),pg.SRCALPHA)
        shape=[(2,43),(2,16),(5,9),(10,4),(16,1),(20,1),(27,4),(32,10),(34,16),(34,43)]
        inner=[(8,43),(8,18),(10,12),(15,8),(21,8),(26,12),(28,18),(28,43)]
        pg.draw.polygon(frame,dark,shape)
        pg.draw.lines(frame,rock,False,shape,3)
        pg.draw.polygon(frame,(0,0,0,0),inner)
        pg.draw.lines(frame,cap,False,inner,1)
        for side in (5,31):
            for y in range(19,40,6):
                if region==0:
                    pg.draw.line(frame,accent,(side,y),(side+(-2 if side>18 else 2),y-3),1)
                elif region in (2,3):
                    pg.draw.polygon(frame,accent,[(side,y-3),(side+2,y),(side,y+3),(side-2,y)])
                elif region==4:
                    pg.draw.lines(frame,accent,False,[(side,y-2),(side-1,y),(side+1,y+2)],1)
                else:
                    pg.draw.line(frame,cap,(side-2,y),(side+2,y),1)
        pg.draw.polygon(frame,accent,[(18,2),(21,5),(18,8),(15,5)])
        pg.draw.rect(frame,rock,(1,41,34,3))
        leaf=pg.Surface((12,35),pg.SRCALPHA)
        pg.draw.rect(leaf,mid,(0,0,12,35))
        for x in (2,6,10):
            pg.draw.line(leaf,rock,(x,0),(x,34),1)
        for y in (5,27):
            pg.draw.rect(leaf,dark,(0,y,12,3))
            pg.draw.rect(leaf,cap,(1,y,10,1))
        pg.draw.rect(leaf,accent,(9,17,2,3))
        return frame,leaf
    def regional_exit(gs,now):
        door=gs.exit_rect
        if door is None:return
        region=min(5,max(0,(gs.level-1)//2))
        dark,mid,rock,cap,accent=palettes[region]
        frame,leaf=cache_art(('gate',region),lambda:gate_art(region))
        progress=min(1.,max(0.,(now-gs.exit_enter_at)/650)) if gs.exit_enter_at else 0.
        progress=progress*progress*(3-2*progress)
        canvas=pg.Surface((36,44),pg.SRCALPHA)
        pg.draw.polygon(canvas,(14,23,35),[(8,43),(8,18),(10,12),(15,8),(21,8),(26,12),(28,18),(28,43)])
        if progress>0:
            for j in range(4):
                pg.draw.line(canvas,tuple(int(c*(.25+j*.12)) for c in accent),(10+j*2,22),(10+j*2,42),1)
        visible=max(0,int(10*(1-progress)))
        if visible:
            canvas.blit(leaf,(8,9),(0,0,visible,34))
            canvas.blit(pg.transform.flip(leaf,True,False),(28-visible,9),(12-visible,0,visible,34))
        canvas.blit(frame,(0,0))
        size=(door.width+24,door.height+12)
        screen.blit(pixel_scale(canvas,size),(door.centerx-size[0]//2,door.bottom-size[1]))
        if not gs.exit_enter_at:
            y=door.top-20+int(2*math.sin(now/220))
            pg.draw.polygon(screen,accent,[(door.centerx,y-5),(door.centerx+5,y),(door.centerx,y+5),(door.centerx-5,y)])
    g['draw_exit']=regional_exit
    def terrain(gs,p):
        region=min(5,max(0,(gs.level-1)//2))
        seed=(gs.level*1000003+p.x*131+p.y*313+p.width*17+p.height)
        candidates=[q for q in gs.platforms if q.height<50 and q.width>=120]
        supports=[q for q in candidates if 0<=q.left and q.right<=W and 90<=H-50-q.bottom<=250
                  and any(f.top==H-50 and f.left<=q.left+14 and f.right>=q.right-14 for f in gs.platforms)]
        chosen=max(supports,key=lambda q:(q.width,q.top)) if supports else None
        if not gs.is_boss and gs.level>=3 and chosen is not None and p==chosen:
            bh=H-50-p.bottom; bw=p.width-20
            skey=('support',region,bw,bh,seed)
            screen.blit(cache_art(skey,lambda:structure_piece(region,bw,bh,seed)),(p.x+10,p.bottom))
        if gs.is_boss:
            key=('boss_terrain',p.width,p.height,seed)
            def boss_piece():
                im=terrain_piece(5,p.width,p.height,seed,p.top>=H-50)
                for x in range(16,p.width-8,43):
                    y=min(p.height-5,10)
                    pg.draw.lines(im,(167,104,224),True,[(x,y-3),(x+4,y),(x,y+3),(x-4,y)],1)
                return im
            screen.blit(cache_art(key,boss_piece),p.topleft)
        elif p.height<50 and p.top<H-300 and region in (1,3) and p!=chosen:
            ck=('cloud',region,p.width,p.height,seed)
            screen.blit(cache_art(ck,lambda:cloud_art(region,p.width,p.height,seed)),p.topleft)
        else:
            key=('terrain',region,p.width,p.height,seed)
            screen.blit(cache_art(key,lambda:terrain_piece(region,p.width,p.height,seed,p.top==H-50)),p.topleft)
    g['visual_platform']=terrain
    def loading(msg,step):
        screen.blit(image('menu.jpg'),(0,0));panel((W//2-320,H//2-108,640,216),True,235)
        text('PokemonQuest',W//2,H//2-76,42,gold,True,True);text(msg,W//2,H//2-14,24,ink,False,True)
        bar=pg.Rect(W//2-250,H//2+45,500,18);pg.draw.rect(screen,(35,44,55),bar,border_radius=5)
        fraction=max(0,min(1,step/(g['LOAD_STEPS']+1)))
        if fraction:pg.draw.rect(screen,aqua,(bar.x,bar.y,int(bar.w*fraction),bar.h),border_radius=5)
        text(f'{int(fraction*100)} %',W//2,H//2+72,18,ink,True,True);pg.display.flip()
    def pause(snapshot):
        screen.blit(snapshot,(0,0));panel((W//2-235,H//2-130,470,260),True,245)
        text('PAUSA',W//2,H//2-99,46,gold,True,True);text('P o ESC · Continuar',W//2,H//2-10,26,ink,True,True)
        text('N · So '+('desactivat' if g['MUTED']['on'] else 'activat'),W//2,H//2+43,22,dim,False,True);pg.display.flip()
    def victory(time_taken,collected_pokeballs,total_pokeballs,level,points_gained=0,points_total=0,best_time=None,is_record=False,keyboard_focus=None):
        backdrop(min(5,max(0,(level-1)//2)));panel((W//2-320,38,640,H-85),True,238)
        text('NIVELL COMPLETAT',W//2,62,42,gold,True,True);text(f'Nivell {level} · {REGIONS[min(5,max(0,(level-1)//2))]}',W//2,125,24,ink,True,True)
        text(f'Poké Balls: {collected_pokeballs}/{total_pokeballs}',W//2,182,28,aqua,True,True);text(f'+{points_gained} punts · Total {points_total}',W//2,233,27,gold,True,True)
        text(f'Temps: {time_taken:.2f} s',W//2,281,24,ink,False,True)
        if best_time is not None:text(('Nou rècord: ' if is_record else 'Rècord: ')+f'{best_time:.2f} s',W//2,322,22,ink,False,True)
        for i,(name,label,r) in enumerate(g['get_victory_buttons'](level)):
            ornament(r,r.collidepoint(pg.mouse.get_pos()) or keyboard_focus==i);text('SANTUARI' if name=='shop' else label,r.centerx,r.y+13,24,ink,True,True)
        pg.display.flip()
    def defeat(bg,t,info):
        screen.blit(bg,(0,0));panel((W//2-320,70,640,H-140),True,245)
        text('FI DE LA PARTIDA',W//2,105,43,(255,172,140),True,True);text('Giratina' if info['boss'] else f'Nivell {info["level"]}',W//2,180,28,ink,True,True)
        if info['boss']:text(f'Vida del boss restant: {info["boss_pct"]} %',W//2,248,24,ink,False,True)
        else:text(f'Poké Balls: {info["balls"][0]}/{info["balls"][1]}',W//2,248,24,ink,False,True)
        text(f'Punts: {g["SAVE"]["points"]}',W//2,300,26,gold,True,True)
        if t>=g['GO_INPUT_MS']:
            for i,label in enumerate(('ENTER · Tornar-ho a provar','B · Santuari','ESC · Menú')):
                r=pg.Rect(W//2-210,355+i*58,420,48);ornament(r,i==0);text(label,r.centerx,r.y+12,23,ink,True,True)
        pg.display.flip()
    g.update(draw_loading=loading,show_pause=pause,show_victory_screen=victory,show_game_over=defeat)

    # Captures del buffer real de Pygame, mai d'un mockup.
    if not g['IS_WEB']:
        old_get=pg.event.get;old_flip=pg.display.flip;pending=[False];count=[0]
        def events(*args,**kwargs):
            result=[]
            for event in old_get(*args,**kwargs):
                if event.type==pg.KEYDOWN and event.key==pg.K_F12:pending[0]=True
                else:result.append(event)
            return result
        def flip():
            if pending[0]:
                pending[0]=False;count[0]+=1; p=Path(__file__).parent/'captures';p.mkdir(exist_ok=True);name=p/f'captura_{__import__("time").time_ns()}_{count[0]:03}.png';pg.image.save(screen,str(name));print('Captura real:',name)
            return old_flip()
        pg.event.get=events;pg.display.flip=flip

def install_contrast(g):
    from collections import deque, OrderedDict
    pg=g['pygame']; cache=OrderedDict(); old_load=g['load_textures']
    def repair(surface):
        w,h=surface.get_size()
        alpha=[surface.get_at((x,y)).a for y in range(h) for x in range(w)]
        seen=bytearray(w*h); queue=deque()
        def visit(i):
            if alpha[i]==0 and not seen[i]:seen[i]=1;queue.append(i)
        for x in range(w):visit(x);visit((h-1)*w+x)
        for y in range(h):visit(y*w);visit(y*w+w-1)
        while queue:
            i=queue.popleft();x,y=i%w,i//w
            if x:visit(i-1)
            if x<w-1:visit(i+1)
            if y:visit(i-w)
            if y<h-1:visit(i+w)
        for i,a in enumerate(alpha):
            if a==0 and not seen[i]:surface.set_at((i%w,i//w),(0,0,0,255))
    def outlined(im,role):
        key=(id(im),role)
        if key in cache:cache.move_to_end(key);return cache[key][1]
        w,h=im.get_size();mask=pg.mask.from_surface(im,127)
        pale=mask.to_surface(setcolor=(170,220,250,210) if role=='player' else (255,170,110,210),unsetcolor=(0,0,0,0))
        dark=mask.to_surface(setcolor=(12,16,24,255),unsetcolor=(0,0,0,0))
        out=pg.Surface((w+6,h+6),pg.SRCALPHA)
        for dx in range(-3,4):
            for dy in range(-3,4):
                if dx*dx+dy*dy<=4:out.blit(pale,(3+dx,3+dy))
        for dx in range(-2,3):
            for dy in range(-2,3):
                if dx*dx+dy*dy<=1:out.blit(dark,(3+dx,3+dy))
        out.blit(im,(3,3));cache[key]=(im,out)
        if len(cache)>128:cache.popitem(last=False)
        return out
    def entity_blit(im,pos,role='enemy',target=None):
        target=g['screen'] if target is None else target
        x,y=pos.topleft if hasattr(pos,'topleft') else pos[:2]
        return target.blit(outlined(im,role),(int(x)-3,int(y)-3))
    def draw(self,target,direccio,centre_x,peus_y,dy=0):
        im=self.surf[direccio];bb=self.bb[direccio]
        return entity_blit(im,(centre_x-bb.centerx,peus_y-bb.bottom+dy),'player',target)
    def load():
        yield from old_load()
        for ch in g['CHARACTERS']:
            if ch.nom.lower()=='jolteon':
                for spr in [ch.idle,*ch.run,ch.duck]:
                    for direction,im in spr.surf.items():
                        repair(im);spr.bb[direction]=im.get_bounding_rect()
        cache.clear();g.get('_face_cache',{}).clear()
    g['Sprite'].draw=draw;g['load_textures']=load;g['visual_entity_blit']=entity_blit
