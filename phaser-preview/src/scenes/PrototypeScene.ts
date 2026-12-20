import Phaser from 'phaser';
import { prepareContrast } from '../core/contrast';
import { PlayerPoses, loadPlayer } from '../player/poses';
import {
  speciesFor,
  loadEnemies,
  createEnemy,
  animateEnemy,
  fadeSpirit,
  walks,
  type Species,
} from '../enemies/appearance';
import { createHealth, setHealth, positionHealthBars } from '../enemies/health';
import { interactionArea } from '../player/interaction';
import { ArenaPlatforms } from '../bosses/ArenaPlatforms';
import { Giratina } from '../bosses/Giratina';
import { writeSave, LevelRewards, pickupBaseValue, awardMedal, submitRecord, eliminate, type Save } from '../save/profile';
import { sanctuaryURL } from '../levels/routing';
import { gameControls } from '../ui/gameControls';
import { levelPanel } from '../ui/levelPanel';
import { abilities } from '../player/abilities';
import { arena } from '../bosses/model';
import { nextLevel, levelURL, LevelTransition } from '../levels/progression';
import { legacy } from '../core/config';
import { regionalPlatforms, collectibles, exitFor, overlaps } from '../levels/regional';
import { biomeFor } from '../biomes/regions';
import { ExitGate } from '../levels/exitGate';
import { drawTerrain, drawStructure, drawDecoration, supportFor } from '../biomes/terrain';
import { drawCloudPlatform, cloudPlatform } from '../biomes/clouds';
import { SkyHazards } from '../levels/skyHazards';
import { FrameMetrics } from '../core/metrics';
import { characters, selectCharacter, type CharacterDefinition } from '../player/characters';
import { advanceEnemy, initialMotion, respawnDelay, type EnemyMotion } from '../enemies/motion';
import type { Platform } from '../levels/level1';
import { enemySpawns, difficultyFor, type EnemySpawn, type Difficulty } from '../enemies/roster';
import { createAttackArt, attackTexture } from '../combat/attackArt';
import { CombatEffects } from '../combat/effects';
import { basic, special, attackOrigin, inSplash, type Attack } from '../combat/attacks';
import { ActionSkills, EVOLVE_CHARGE, EVOLVE_SPEED } from '../player/actionSkills';
import { crossesEnemyTop } from '../combat/stomp';
import { DynamicPlatforms } from '../levels/DynamicPlatforms';

export class PrototypeScene extends Phaser.Scene {
  private skills = new ActionSkills();
  private dynamicPlatforms?: DynamicPlatforms;
  private skillFx!: Phaser.GameObjects.Graphics;
  private hint = '';
  private hintUntil = 0;
  private revealWasActive = false;
  private say(message: string) {
    this.hint = message;
    this.hintUntil = this.playTime + 2200;
    this.hudAt = 0;
  }
  private drawSkills(now: number) {
    const reveal = this.skills.revealRemaining(now) > 0;
    this.skillFx.clear();
    if (reveal || this.revealWasActive) {
      const bright = !reveal || Math.floor(now / 170) % 2 === 0;
      for (const ball of this.balls.getChildren() as Phaser.Physics.Arcade.Image[]) {
        if (!ball.active) continue;
        ball.setAlpha(bright ? 1 : 0.42);
        if (reveal && bright) {
          this.skillFx.lineStyle(4, 0xffe786, 1).strokeCircle(ball.x, ball.y, 26);
          this.skillFx.lineBetween(ball.x, ball.y - 36, ball.x, ball.y - 26);
        }
      }
      this.revealWasActive = reveal;
    }
    const evolved = this.skills.evolveRemaining(this.character.name, now);
    if (evolved || this.skills.dodging(now)) {
      const body = this.player.body!;
      this.skillFx.lineStyle(evolved ? 3 : 2, evolved ? 0xfce274 : 0x7ceeff, 0.85);
      this.skillFx.strokeCircle(body.center.x, body.center.y, evolved ? 26 + Math.sin(now / 110) * 2 : 19);
    }
  }
  private poses!: PlayerPoses;
  private sky!: SkyHazards;
  private skyGraphics!: Phaser.GameObjects.Graphics;
  private level = 1;
  private boss?: Giratina;
  private arenaPlatforms?: ArenaPlatforms;
  private enemyPlatforms: Platform[] = [];
  private difficulty: Difficulty = 'normal';
  private character = selectCharacter(new URLSearchParams(location.search).get('character'));
  private variant = 1;
  private totalBalls = 8;
  private player!: Phaser.Physics.Arcade.Sprite;
  private keys!: Record<string, Phaser.Input.Keyboard.Key>;
  private floor!: Phaser.Physics.Arcade.StaticGroup;
  private balls!: Phaser.Physics.Arcade.StaticGroup;
  private hud!: Phaser.GameObjects.Text;
  private metrics = new FrameMetrics();
  private jumps = 0;
  private jumpUntil = 0;
  private lastGrounded = -1000;
  private jumpConsumedAt = -1000;
  private collected = 0;
  private lastFrame = 0;
  private startedAt = 0;
  private sceneTimeStart = 0;
  private completed = false;
  private campaign = new URLSearchParams(location.search).get('campaign') === '1';
  private controls!: ReturnType<typeof gameControls>;
  private ability: ReturnType<typeof abilities>;
  private rewards = new LevelRewards();
  private playTime = 0;
  private elapsed = 0;
  private result?: { summary: string; footer: string };
  private lastTick = 0;
  private basicQueued = false;
  private specialQueued = false;
  private hudRight!: Phaser.GameObjects.Text;
  private hudRightValue = '';
  private saved = true;
  private deaths = 0;
  private respawnShield = 0;
  private lives = 0;
  private reserves = new Map<CharacterDefinition, number>();
  private switchReady = 0;
  private get team() {
    return this.campaign
      ? Object.values(characters).filter((member) => !this.profile.run?.fallen?.includes(member.name))
      : [this.character];
  }
  private selectTeammate(next: CharacterDefinition) {
    const run = this.profile.run;
    if (
      !this.campaign ||
      !run ||
      this.result ||
      this.gameOver ||
      this.controls.paused ||
      this.playTime < this.switchReady ||
      run.fallen?.includes(next.name) ||
      next === this.character
    )
      return;
    this.switchReady = this.playTime + 800;
    this.reserves.set(this.character, this.lives);
    this.skills.cancelEvolution();
    this.skills.cancelDodge();
    this.equipTeammate(next);
  }
  private equipTeammate(next: CharacterDefinition) {
    const run = this.profile.run;
    if (!run) return;
    this.character = next;
    this.ability = abilities(this.profile, next.name);
    this.specialLevel = this.ability.special;
    this.lives = this.reserves.get(next) ?? this.ability.lives;
    this.poses.select(next, this.ability.hitbox);
    this.hudAt = 0;
    run.character = next.name;
    this.persist();
    const url = new URL(location.href);
    url.searchParams.set('character', next.name);
    history.replaceState(null, '', url);
  }
  private gameOver = false;
  private stompAt = 0;
  private hudAt = 0;
  private hudValue = '';
  private droppingFrom?: number;
  private dropLatched = false;
  private dropQueued = false;
  private persist() {
    this.saved = writeSave(this.profile);
    if (!this.saved) document.querySelector('#status')!.textContent = 'No s’ha pogut desar la partida.';
  }
  private cue(key: string, volume = 1) {
    if (!this.profile.muted && this.cache.audio.exists(key)) this.sound.play(key, { volume });
  }
  private hurt(isFall = false) {
    if (
      this.completed ||
      this.entering ||
      this.gameOver ||
      this.playTime < this.respawnShield ||
      this.boss?.health.deadAt != null
    )
      return;
    if (!isFall && this.skills.dodging(this.playTime)) return;
    if (!isFall && this.skills.absorb(this.character.name, this.playTime)) {
      this.respawnShield = this.playTime + 850;
      this.effects.burst(this.player.x, this.player.y, 0xffeb89, 16);
      this.say('L’evolució ha absorbit el cop');
      return;
    }
    this.respawnShield = this.playTime + 2000;
    this.skills.loseLife(this.character.name);
    const lost = this.rewards.forfeit(this.character.name);
    for (const [shot, state] of this.activeShots) {
      if (state.owner !== this.character) continue;
      shot.disableBody(true, true);
      this.activeShots.delete(shot);
    }
    if (lost) this.say('Punts perduts: −' + lost);
    if (this.campaign && this.profile.run) {
      this.deaths = ++this.profile.run.deaths;
      if (!this.lives) {
        this.endRun();
        return;
      }
      this.lives--;
      this.boss?.clearProjectiles();
      this.persist();
    }
    this.poses.reset();
    this.player.setPosition(120, 630).setVelocity(0);
    this.player.body!.reset(120, 630);
    this.jumps = 0;
    this.jumpUntil = 0;
    this.droppingFrom = undefined;
    this.dropQueued = false;
    this.effects.burst(this.player.x, this.player.y, 0xf9d67d, 12);
    this.tweens.add({
      targets: this.player,
      alpha: 0.35,
      yoyo: true,
      repeat: 5,
      duration: 160,
      onComplete: () => this.player.setAlpha(1),
    });
  }
  private collect(ball: Phaser.Physics.Arcade.Image) {
    if (!ball.active || this.gameOver || this.entering || this.completed) return;
    ball.disableBody(true, true);
    this.collected++;
    this.exit.progress(this.collected);
    this.skills.addCharge(this.character.name);
    this.effects.burst(ball.x, ball.y, 0xffdc83, 10, 110, 310, 4, 125);
    {
      const gained = this.campaign ? this.rewards.collect(this.profile, this.level, this.character.name, this.playTime) : pickupBaseValue(this.level);
      const combo = this.campaign ? this.rewards.combo : 0;
      const label = this.add
        .text(ball.x, ball.y - 20, '+' + gained + (combo >= 2 ? '  ×' + combo : ''), {
          fontSize: '20px',
          fontStyle: 'bold',
          color: '#ffe397',
          stroke: '#182434',
          strokeThickness: 4,
        })
        .setDepth(12)
        .setOrigin(0.5);
      this.tweens.add({
        targets: label,
        y: label.y - 34,
        alpha: 0,
        duration: 740,
        onComplete: () => label.destroy(),
      });
    }
    this.cue('pickup', 0.65);
  }
  private transition = new LevelTransition();

  private enemies: {
    sprite: Phaser.Physics.Arcade.Image;
    spawn: EnemySpawn;
    species: Species;
    health: Phaser.GameObjects.Image;
    hp: number;
    motion: EnemyMotion;
    respawnAt: number;
  }[] = [];
  private exit!: ExitGate;
  private entering = false;
  private shots!: Phaser.Physics.Arcade.Group;
  private nextAttack = 0;
  private nextSpecial = 0;
  private specialLevel = 1;
  private attackCount = 0;
  private lastAttackKind = '';
  private effects!: CombatEffects;
  private nextTrail = 0;
  private activeShots = new Map<
    Phaser.Physics.Arcade.Image,
    {
      spec: Attack;
      owner: CharacterDefinition;
      bossBonus: number;
      until: number;
      born: number;
      dir: number;
      hit: Set<Phaser.Physics.Arcade.Image>;
    }
  >();
  private facing = 1;
  private sanctuary = () => location.assign(sanctuaryURL(location.href));
  private endRun() {
    this.gameOver = true;
    this.controls.disablePause();
    this.physics.pause();
    this.player.setVelocity(0);
    this.sound.stopAll();
    this.cue('death', 0.5);
    const remaining = eliminate(this.profile, this.boss?.health.hp);
    const run = this.profile.run;
    const variant = this.boss ? (this.variant + 1) % 3 : this.variant;
    if (run) run.variant = variant;
    this.persist();
    const retry = (character: (typeof remaining)[number]) => {
      if (!run) return;
      if (!this.boss) {
        closePanel();
        this.reserves.delete(this.character);
        this.equipTeammate(characters[character]);
        this.player.setAlpha(1).setPosition(120, 630).setVelocity(0);
        this.player.body!.reset(120, 630);
        this.jumps = this.jumpUntil = 0;
        this.dropLatched = this.dropQueued = false;
        this.droppingFrom = undefined;
        this.respawnShield = this.playTime + 2000;
        this.lastTick = performance.now();
        this.input.keyboard?.resetKeys();
        for (const shot of this.activeShots.keys()) shot.disableBody(true, true);
        this.activeShots.clear();
        this.physics.resume();
        this.gameOver = false;
        this.controls.enablePause();
        this.say(character + ' continua el nivell');
        document.querySelector('#status')!.textContent = biomeFor(this.level).name + ' · Equip ' + this.team.length + '/6';
        if (this.cache.audio.exists('music')) this.sound.play('music', { loop: true, volume: 0.38 });
      } else {
        run.character = character;
        this.persist();
        if (this.saved) location.replace(levelURL(location.href, this.level, variant));
        else this.sanctuary();
      }
    };
    const [first, second] = remaining;
    const closePanel = levelPanel(this, {
      title: first ? 'HA CAIGUT ' + this.character.name.toUpperCase() : 'FI DE LA PARTIDA',
      summary:
        'Nivell ' +
        this.level +
        ' de 11  ·  Morts ' +
        this.deaths +
        '\n' +
        (first ? 'Tria qui continua la partida' : 'Punts desats ' + this.profile.points),
      primary: first ? 'Continuar amb ' + first : 'Torna al santuari',
      proceed: first ? () => retry(first) : this.sanctuary,
      secondary: second ? 'Continuar amb ' + second : undefined,
      alternate: second ? () => retry(second) : undefined,
      reserves: remaining.map((name) => ({
        name,
        slot: Object.keys(characters).indexOf(name) + 1,
        choose: () => retry(name),
      })),
      escape: first ? this.sanctuary : undefined,
      footnote: !this.saved
        ? 'No s’ha pogut desar el progrés.'
        : !first
          ? 'Conserves els punts, les millores i les medalles.'
          : (this.boss
              ? 'Vida restant del cap final ' + this.boss.health.hp
              : 'Es conserven les Poké Balls trobades pels companys') + '  ·  Esc per tornar al santuari',
    });
  }
  // Crouching affects damage, without moving the feet or resizing platform collisions.
  private vulnerable = new Phaser.Geom.Rectangle();
  private damageBounds() {
    const b = this.player.body!;
    if (this.keys.S.isDown || this.keys.DOWN.isDown)
      return this.vulnerable.setTo(b.x + b.width / 2 - 10, b.y + b.height - 10, 20, 10);
    return this.vulnerable.setTo(b.x, b.y, b.width, b.height);
  }
  private damageEnemy(enemy: (typeof this.enemies)[number], amount: number) {
    enemy.hp = Math.max(0, enemy.hp - amount);
    setHealth(enemy.health, enemy.spawn.hp, enemy.hp);
    if (!enemy.hp) {
      this.cue('enemyDown', 0.45);
      fadeSpirit(enemy.sprite);
      enemy.sprite.disableBody(true, true);
      if (enemy.spawn.kind === 'sine') enemy.respawnAt = this.playTime + respawnDelay(this.level);
    }
  }
  private navigate(level: number, variant: number) {
    if (!this.transition.claim(this.completed)) return;
    this.input.enabled = false;
    this.cameras.main.fadeOut(220, 15, 20, 30);
    this.time.delayedCall(240, () => location.replace(levelURL(location.href, level, variant)));
  }
  // Save when the player wins, before the door or victory sequence can be interrupted.
  private checkpoint() {
    if (this.result) return this.result;
    this.controls.disablePause();
    const next = nextLevel(this.level),
      win = next === null,
      variant = (this.variant + 1) % 3;
    const seconds = this.elapsed / 1000;
    let summary = win
      ? 'Has guanyat el combat final!'
      : 'Nivell ' + this.level + ' de 11  ·  Totes les Poké Balls';
    let footer = 'Temps ' + seconds.toFixed(2) + ' s';
    if (this.campaign && this.profile.run) {
      const record = submitRecord(this.profile, this.level, this.difficulty, seconds);
      footer += '  ·  ' + (record.isRecord ? 'Nou rècord!' : 'Rècord ' + record.best.toFixed(2) + ' s');
      const earned = this.rewards.bank(this.profile);
      if (next === null) {
        awardMedal(this.profile, this.difficulty);
        summary +=
          '\n' +
          (this.deaths === 0 ? 'Medalla TOP  ·  Cap mort' : 'Medalla de campanya  ·  Morts ' + this.deaths);
      } else {
        this.profile.run.level = next;
        this.profile.run.variant = variant;
        summary += '\n+' + earned + ' punts  ·  Total ' + this.profile.points;
      }
      this.persist();
      if (!this.saved) footer = 'No s’ha pogut desar la partida.';
    }
    this.result = { summary, footer };
    return this.result;
  }
  private finishLevel() {
    if (this.completed || this.gameOver) return;
    this.completed = true;
    this.entering = false;
    const { summary, footer } = this.checkpoint();
    const next = nextLevel(this.level),
      win = next === null,
      variant = (this.variant + 1) % 3;
    this.player.setVelocity(0);
    this.physics.pause();
    this.sound.stopAll();
    this.cue('victory', 0.65);
    this.hud.setVisible(false);
    this.hudRight.setVisible(false);
    levelPanel(this, {
      title: win ? 'VICTÒRIA FINAL' : 'NIVELL COMPLETAT',
      summary,
      footnote: footer,
      primary: win ? 'Torna al santuari' : 'Següent nivell',
      proceed: next === null ? this.sanctuary : () => this.navigate(next, variant),
      secondary: this.campaign ? 'Santuari' : 'Torna a jugar',
      alternate: this.campaign
        ? win
          ? undefined
          : this.sanctuary
        : () => this.navigate(this.level, variant),
    });
  }
  constructor(private profile: Save) {
    super('prototype');
    this.ability = abilities(this.campaign ? profile : null, this.character.name);
    this.deaths = this.campaign ? (profile.run?.deaths ?? 0) : 0;
  }
  private spawns: EnemySpawn[] = [];
  preload() {
    const query = new URLSearchParams(location.search);
    this.level = Math.max(1, Math.min(11, Math.trunc(Number(query.get('level')) || 1)));
    const biome = biomeFor(this.level);
    if (this.level === 11) Giratina.preload(this);
    this.variant = Math.max(0, Math.min(2, Math.trunc(Number(query.get('variant') ?? 1) || 0)));
    this.difficulty = difficultyFor(query.get('difficulty'));
    this.enemyPlatforms =
      this.level === 11 ? arena(this.variant) : regionalPlatforms(this.level, this.variant);
    this.spawns = this.level === 11 ? [] : enemySpawns(this.level, this.enemyPlatforms, this.difficulty);
    for (const member of this.team) loadPlayer(this, member);
    loadEnemies(this, this.level, this.spawns);
    this.load.image('background', legacy(biome.background));
    this.load.audio('pickup', legacy('assets/recollir_pokeball.ogg'));
    this.load.audio('music', legacy(this.level === 11 ? 'assets/lluita.ogg' : 'assets/musica2.ogg'));
    this.load.audio('victory', legacy('assets/victoria_nivell.ogg'));
    if (this.campaign) this.load.audio('death', legacy('assets/musica_mort.ogg'));
    if (this.level !== 11) this.load.audio('enemyDown', legacy('assets/mort_enemic.ogg'));
  }
  create() {
    const query = new URLSearchParams(location.search);
    const { enemyPlatforms: platforms, spawns, difficulty } = this;
    prepareContrast(this);
    this.lives = this.ability.lives;
    this.sound.mute = this.profile.muted;
    this.playTime = this.time.now;
    const balls =
      this.level === 11
        ? []
        : collectibles(
            platforms,
            spawns.map((e) => ({
              x: e.x - e.width / 2,
              y: e.y - e.height / 2,
              width: e.width,
              height: e.height,
            })),
            () => 0.5,
          );
    this.totalBalls = balls.length;
    this.specialLevel = this.campaign
      ? this.ability.special
      : Math.max(0, Math.min(3, Math.trunc(Number(query.get('specialLevel') ?? 1) || 0)));
    this.sky = new SkyHazards(this.level, platforms);
    const exit = exitFor(platforms, 120)!;
    this.add.image(512, 360, 'background').setDisplaySize(1024, 720).setDepth(-2);
    this.floor = this.physics.add.staticGroup();
    if (this.level === 11) this.arenaPlatforms = new ArenaPlatforms(this, this.difficulty);
    const support = supportFor(platforms);
    if (this.level >= 3 && this.level !== 11 && support)
      drawStructure(this, support, biomeFor(this.level).region, this.level);
    for (const p of platforms) {
      const terrainArt = this.level === 11 ? drawTerrain(this, p, 5, 11) : undefined;
      if (this.level !== 11) {
        if (cloudPlatform(this.level, p, platforms)) drawCloudPlatform(this, p, biomeFor(this.level).region);
        else drawTerrain(this, p, biomeFor(this.level).region, this.level);
      }
      const body = this.floor.create(
        p.x + p.width / 2,
        p.y + p.height / 2,
        '__WHITE',
      ) as Phaser.Physics.Arcade.Image;
      body.setDisplaySize(p.width, p.height).refreshBody().setVisible(false);
      const b = body.body as Phaser.Physics.Arcade.StaticBody;
      b.checkCollision.down = false;
      b.checkCollision.left = p.height >= 50;
      b.checkCollision.right = p.height >= 50;
      if (terrainArt && p.height < 50) this.arenaPlatforms?.add(p, body, terrainArt);
    }
    const idle = this.character.name + '-idle';
    this.player = this.physics.add.sprite(120, 630, idle, 0).setDepth(6).setCollideWorldBounds(true);
    this.poses = new PlayerPoses(this.player, this.character, this.ability.hitbox);
    this.physics.add.collider(
      this.player,
      this.floor,
      undefined,
      (_p, _floor) => {
        const surface = (_floor as Phaser.Physics.Arcade.Image).body!;
        // Raised islands also block sideways movement. Only floating shelves
        // are one-way and can be dropped through by crouching.
        if (surface.height >= 50) return true;
        const body = this.player.body as Phaser.Physics.Arcade.Body;
        return (
          body.velocity.y >= 0 &&
          body.prev.y + body.height <= surface.y + 8 &&
          (this.droppingFrom === undefined || Math.abs(surface.y - this.droppingFrom) > 1)
        );
      },
      this,
    );
    this.dynamicPlatforms = new DynamicPlatforms(this, this.level, this.variant, this.player, () => this.droppingFrom);
    if (this.campaign) {
      const select = (event: KeyboardEvent) => {
        if (event.repeat || event.ctrlKey || event.metaKey || event.altKey || event.shiftKey) return;
        if (event.target !== document.body && event.target !== this.game.canvas) return;
        // Numeric shortcuts retain their slots even when a teammate has fallen.
        const team = this.team;
        const target =
          event.code === 'Tab'
            ? team[(team.indexOf(this.character) + 1) % team.length]
            : /^Digit[1-6]$/.test(event.code)
              ? Object.values(characters)[Number(event.code.at(-1)) - 1]
              : undefined;
        if (!target || this.controls.paused || this.gameOver || this.result) return;
        if (event.code === 'Tab' && team.length > 1) event.preventDefault();
        this.selectTeammate(target);
      };
      window.addEventListener('keydown', select);
      this.events.once('shutdown', () => window.removeEventListener('keydown', select));
    }
    this.keys = this.input.keyboard!.addKeys('LEFT,RIGHT,A,D,SPACE,UP,W,S,DOWN,X,J,C,K,F9') as Record<
      string,
      Phaser.Input.Keyboard.Key
    >;
    const queueDrop = (event: KeyboardEvent) => {
      if (!event.repeat && !this.dropLatched && this.player.body?.blocked.down && !this.controls.paused)
        this.dropQueued = true;
    };
    for (const key of ['S', 'DOWN']) this.input.keyboard!.on('keydown-' + key, queueDrop);
    this.events.once('shutdown', () => {
      for (const key of ['S', 'DOWN']) this.input.keyboard?.off('keydown-' + key, queueDrop);
    });
    const queueJump = (event: KeyboardEvent) => {
      if (!event.repeat) {
        if (this.keys?.S?.isDown || this.keys?.DOWN?.isDown) {
          queueDrop(event);
          this.jumpUntil = 0;
        } else this.jumpUntil = this.playTime + 120;
      }
    };
    const queueAttack = (event: KeyboardEvent) => {
      if (event.repeat || event.ctrlKey || event.altKey || event.metaKey ||
          this.result || this.gameOver || !this.controls || this.controls.paused ||
          (event.target !== document.body && event.target !== this.game.canvas)) return;
      if (event.code === 'KeyQ' && !this.boss && this.collected < this.totalBalls) {
        if (this.skills.reveal(this.playTime)) this.say('Les Poké Balls pendents s’il·luminen');
        else this.say('Ja has fet servir la pista');
      }
      if (event.code === 'KeyE') {
        if (this.skills.evolve(this.character.name, this.playTime)) {
          this.effects.burst(this.player.x, this.player.y, 0xffe88a, 18);
          this.say('Evolució activa!');
        } else this.say(this.skills.canEvolve ? 'Falta càrrega per evolucionar' : 'Evolució ja utilitzada');
      }
      if (event.code === 'ShiftLeft' || event.code === 'ShiftRight') {
        const k = this.keys;
        const direction = Number(k.RIGHT.isDown || k.D.isDown) - Number(k.LEFT.isDown || k.A.isDown);
        if (this.skills.dodge(this.playTime, this.ability.dodge, direction || this.facing))
          this.effects.burst(this.player.x, this.player.y, 0x8beeff, 8);
        else if (!this.ability.dodge) this.say('Desbloqueja l’esquiva a la botiga');
      }
      if (event.code === 'KeyX' || event.code === 'KeyJ') this.basicQueued = true;
      if (event.code === 'KeyC' || event.code === 'KeyK') this.specialQueued = true;
    };
    this.input.keyboard!.on('keydown', queueAttack);
    this.events.once('shutdown', () => this.input.keyboard?.off('keydown', queueAttack));
    for (const key of ['SPACE', 'UP', 'W']) this.input.keyboard!.on('keydown-' + key, queueJump);
    this.events.once('shutdown', () => {
      for (const key of ['SPACE', 'UP', 'W']) this.input.keyboard?.off('keydown-' + key, queueJump);
    });
    const ballValue = pickupBaseValue(this.level);
    const ballArt = this.make.graphics({ x: 0, y: 0 }, false);
    ballArt.fillStyle(0x171b26).fillCircle(20, 20, 19);
    ballArt.fillStyle(0xf4f0e5).fillCircle(20, 20, 16);
    ballArt
      .fillStyle(ballValue === 3 ? 0x9162e4 : ballValue === 2 ? 0xe59a25 : 0xd83337)
      .slice(20, 20, 16, Math.PI, Math.PI * 2, false)
      .fillPath();
    ballArt.fillStyle(0x262a34).fillRect(4, 18, 32, 4);
    ballArt.fillCircle(20, 20, 7);
    ballArt.fillStyle(0xffffff).fillCircle(20, 20, 4);
    ballArt.fillStyle(0xffb5a4).fillRect(10, 9, 7, 3);
    ballArt.lineStyle(1, 0xf5df9e, 0.65).strokeCircle(20, 20, 19);
    for (let i = 0; i < ballValue - 1; i++) ballArt.fillStyle(0xfff1ad).fillCircle(18 + i * 7, 11, 2.4);
    ballArt.generateTexture('collectible-ball', 40, 40);
    ballArt.destroy();
    this.balls = this.physics.add.staticGroup();
    for (const p of balls) {
      const b = this.balls.create(p.x, p.y, 'collectible-ball') as Phaser.Physics.Arcade.Image;
      b.setDisplaySize(40, 40).refreshBody().setDepth(4);
    }
    const hudStyle = {
      fontFamily: 'system-ui, sans-serif',
      fontSize: '17px',
      fontStyle: 'bold',
      color: '#fff2d6',
      backgroundColor: '#172235ec',
      padding: { x: 13, y: 9 },
      lineSpacing: 3,
    };
    this.hud = this.add.text(14, 14, '', hudStyle).setDepth(20);
    this.hudRight = this.add
      .text(1010, 14, '', { ...hudStyle, align: 'right' })
      .setOrigin(1, 0)
      .setDepth(20);
    this.physics.add.overlap(this.player, this.balls, (_p, b) =>
      this.collect(b as Phaser.Physics.Arcade.Image),
    );
    for (const [i, p] of platforms.entries()) {
      if (this.level === 11 && p.height < 50) continue;
      for (const [j, ratio] of (p.width > 300 ? [0.16, 0.47, 0.79] : [0.22, 0.78]).entries()) {
        const x = p.x + p.width * ratio;
        const size = [24, 30, 36][(i + j) % 3];
        if (
          balls.every((b) => Math.abs(b.x - x) > 44 || Math.abs(b.y - p.y) > 65) &&
          Math.abs(exit.x + 24 - x) > 40
        )
          drawDecoration(this, x, p.y, biomeFor(this.level).region, size, (i + j) % 3);
      }
    }
    if (this.level !== 11) this.exit = new ExitGate(this, exit, biomeFor(this.level).region);
    else
      this.boss = new Giratina(this, this.difficulty, this.campaign ? this.profile.run?.bossHp : undefined);
    this.effects = new CombatEffects(this);
    this.skillFx = this.add.graphics().setDepth(10);
    this.skyGraphics = this.add.graphics().setDepth(5);
    this.shots = this.physics.add.group({ allowGravity: false, maxSize: 24 });
    createAttackArt(this);
    for (const [index, spawn] of spawns.entries()) {
      const species = speciesFor(this.level, spawn.kind, index);
      const sprite = createEnemy(this, spawn, species);
      const health = createHealth(sprite, spawn.hp);
      sprite.body!.setAllowGravity(false);
      sprite.body!.setImmovable(true);
      // The patrol controller owns position. Arcade must not add its displacement a second time.
      sprite.body!.moves = false;
      this.enemies.push({
        sprite,
        health,
        spawn,
        species,
        hp: spawn.hp,
        motion: initialMotion(spawn),
        respawnAt: 0,
      });
    }
    this.physics.add.overlap(
      this.player,
      this.enemies.map((e) => e.sprite),
      (_player, target) => {
        if (this.completed || this.entering || this.gameOver) return;
        const e = this.enemies.find((a) => a.sprite === target),
          pb = this.player.body as Phaser.Physics.Arcade.Body;
        if (e && e.sprite.active && crossesEnemyTop(pb, e.sprite.body!)) {
          this.damageEnemy(e, 1 + Number(this.skills.evolveRemaining(this.character.name, this.playTime) > 0));
          this.respawnShield = Math.max(this.respawnShield, this.playTime + 150);
          this.player.setVelocityY(this.ability.jump * 0.8);
          this.jumps = 1;
          this.effects.burst(e.sprite.x, e.sprite.y, 0xffd989, 8);
        } else if (e?.sprite.active && overlaps(this.damageBounds(), e.sprite.body!)) this.hurt();
      },
    );
    this.physics.add.overlap(
      this.enemies.map((e) => e.sprite),
      this.shots,
      (target, shot) => {
        const a = shot as Phaser.Physics.Arcade.Image;
        const enemy = this.enemies.find((e) => e.sprite === target);
        const state = this.activeShots.get(a);
        if (enemy && enemy.sprite.active && state && !state.hit.has(enemy.sprite)) {
          state.hit.add(enemy.sprite);
          const damage = (e: typeof enemy) => {
            this.damageEnemy(e, state.spec.damage);
            this.effects.burst(e.sprite.x, e.sprite.y, state.spec.color, 8, 180, 300, 4, 100);
            if (e.hp <= 0) {
              this.effects.burst(e.sprite.x, e.sprite.y, 0xffefd5, 12, 240, 380, 4, 160);
            }
          };
          damage(enemy);
          if (state.spec.splash > 0) {
            for (const other of this.enemies) {
              if (
                other !== enemy &&
                other.sprite.active &&
                !state.hit.has(other.sprite) &&
                inSplash(enemy.sprite.x, enemy.sprite.y, other.sprite.x, other.sprite.y, state.spec.splash)
              ) {
                state.hit.add(other.sprite);
                damage(other);
              }
            }
            this.effects.burst(enemy.sprite.x, enemy.sprite.y, state.spec.color, 24, 280, 450, 5, 50);
            const ring = this.add
              .circle(enemy.sprite.x, enemy.sprite.y, 4, state.spec.color, 0)
              .setStrokeStyle(3, state.spec.color)
              .setDepth(6);
            this.tweens.add({
              targets: ring,
              scale: state.spec.splash / 4,
              alpha: 0,
              duration: 380,
              onComplete: () => ring.destroy(),
            });
          }
          if (!state.spec.pierce) {
            a.disableBody(true, true);
            this.activeShots.delete(a);
          }
        }
      },
    );
    document.querySelector('#status')!.textContent =
      biomeFor(this.level).name +
      '  ·  ' +
      (this.campaign ? 'Equip ' + this.team.length + '/6 · Tab per canviar · Tecles 1–6' : 'Pràctica');
    this.controls = gameControls(
      this,
      () => !this.result && !this.gameOver,
      () => {
        this.lastFrame = 0;
        this.lastTick = performance.now();
        this.jumpUntil = 0;
        this.dropQueued = this.dropLatched = false;
        this.basicQueued = this.specialQueued = false;
      },
      // Web Audio applies gain changes asynchronously. Reflect the requested state immediately.
      () => this.profile.muted,
      () => {
        this.profile.muted = !this.profile.muted;
        this.sound.mute = this.profile.muted;
        this.persist();
      },
    );
    const startMusic = () => {
      if (
        this.gameOver ||
        this.completed ||
        this.controls.paused ||
        !this.cache.audio.exists('music') ||
        this.sound.get('music')
      )
        return;
      this.sound.play('music', { loop: true, volume: this.boss ? 0.5 : 0.38 });
    };
    this.input.keyboard!.once('keydown', startMusic);
    this.input.once('pointerdown', startMusic);
    this.events.once('shutdown', () => {
      this.input.keyboard?.off('keydown', startMusic);
      this.input.off('pointerdown', startMusic);
    });
    const report = () => ({
      ...this.metrics.report(),
      durationMs: performance.now() - this.startedAt,
      loadMs: this.startedAt,
      heapBytes:
        (performance as Performance & { memory?: { usedJSHeapSize: number } }).memory?.usedJSHeapSize ?? null,
    });
    const publishReport = () => {
      const result = report();
      console.info('POKEQUEST_BENCHMARK', JSON.stringify(result));
      document.querySelector('#status')!.textContent = JSON.stringify(result);
    };
    this.input.keyboard!.on('keydown-F9', publishReport);
    Object.assign(window, {
      __pq: {
        ready: true,
        resetMetrics: () => {
          this.metrics.begin();
          this.lastFrame = 0;
        },
        snapshot: () => ({
          renderer: this.game.renderer.type === Phaser.CANVAS ? 'canvas' : 'webgl',
          difficulty: this.difficulty,
          paused: this.controls.paused,
          muted: this.profile.muted,
          elapsedMs: this.elapsed,
          pendingPoints: this.rewards.points,
          revealMs: this.skills.revealRemaining(this.playTime),
          evolveMs: this.skills.evolveRemaining(this.character.name, this.playTime),
          evolveCharge: this.skills.chargeFor(this.character.name),
          dodging: this.skills.dodging(this.playTime),
          dodgeCooldown: this.skills.dodgeCooldown(this.playTime),
          pickupValue: pickupBaseValue(this.level),
          combo: this.rewards.combo,
          vx: this.player.body!.velocity.x,
          jumps: this.jumps,
          bodyWidth: this.player.body!.width,
          bodyHeight: this.player.body!.height,
          displayWidth: this.player.displayWidth,
          displayHeight: this.player.displayHeight,
          character: this.character.name,
          points: this.profile.points,
          deaths: this.deaths,
          lives: this.lives,
          boss: this.boss
            ? {
                hp: this.boss.health.hp,
                max: this.boss.health.max,
                phase: this.boss.health.phase,
                ...this.boss.attackState,
                arenaStage: this.arenaPlatforms?.stage,
              }
            : null,
          enemies: this.enemies.map((e) => ({
            kind: e.spawn.kind,
            species: e.species,
            frame: e.sprite.frame.name,
            alert: e.motion.alert,
            dir: e.motion.dir,
            respawnAt: e.respawnAt,
            texture: e.sprite.texture.key,
            hp: e.hp,
            x: e.sprite.x,
            y: e.sprite.y,
            active: e.sprite.active,
          })),
          attackCount: this.attackCount,
          lastAttackKind: this.lastAttackKind,
          specialLevel: this.specialLevel,
          particleCount: this.effects.count,
          activeAttackFrames: [...this.activeShots.keys()].map((a) => a.texture.key),
          x: this.player.x,
          y: this.player.y,
          collected: this.collected,
          complete: this.completed,
          gameOver: this.gameOver,
          nextLevel: this.completed ? nextLevel(this.level) : null,
          level: this.level,
          variant: this.variant,
          totalBalls: this.totalBalls,
          platformCount: platforms.length,
          biome: biomeFor(this.level).name,
          vy: this.player.body!.velocity.y,
          grounded: this.player.body!.blocked.down,
        }),
        report,
      },
    });
    this.events.once('shutdown', () => this.input.keyboard?.off('keydown-F9', publishReport));
    this.lastTick = this.startedAt = performance.now();
    this.sceneTimeStart = this.playTime;
    this.lastFrame = 0;
    this.metrics.begin();
    this.events.on('shutdown', () => {
      this.sound.stopAll();
      console.info(this.metrics.report());
    });
  }
  update(_clock: number, delta: number) {
    const _time = (this.playTime += delta);
    const now = performance.now();
    if (!this.result && !this.gameOver) this.elapsed += now - this.lastTick;
    this.lastTick = now;
    if (this.lastFrame) this.metrics.add(now - this.lastFrame);
    this.lastFrame = now;

    this.effects.update(delta);
    if (this.completed || this.entering || this.gameOver) return;
    this.dynamicPlatforms?.update(_time);
    this.drawSkills(_time);
    const hit = this.boss ? false : this.sky.update(_time - this.sceneTimeStart, delta, this.damageBounds());
    this.skyGraphics.clear();
    for (const h of this.sky.items) {
      if (h.y < 0) {
        if (Math.floor(_time / 140) % 2)
          this.skyGraphics.fillStyle(0xf7c45b).fillTriangle(h.x - 12, 112, h.x + 12, 112, h.x, 130);
      } else {
        this.skyGraphics.fillStyle(0x968272).fillPoints(
          [
            { x: h.x - 12, y: h.y + 9 },
            { x: h.x - 4, y: h.y },
            { x: h.x + 10, y: h.y + 5 },
            { x: h.x + 12, y: h.y + 21 },
            { x: h.x, y: h.y + 28 },
            { x: h.x - 11, y: h.y + 20 },
          ],
          true,
        );
        this.skyGraphics.lineStyle(3, 0xeec88b).lineBetween(h.x - 4, h.y + 2, h.x + 8, h.y + 7);
      }
    }
    if (hit) {
      this.hurt();
    }
    if (this.player.y >= 700) {
      this.hurt(true);
      if (!this.gameOver && this.player.y >= 700) this.player.setPosition(120, 630).setVelocity(0);
    }
    if (this.gameOver) return;
    for (const e of this.enemies) {
      const q = e.spawn;
      if (!e.sprite.active) {
        if (e.respawnAt > 0 && _time >= e.respawnAt) {
          const dir = e.motion.dir,
            x = dir > 0 ? -q.width / 2 : 1024 + q.width / 2;
          e.motion = { x, y: q.y, dir, alert: false, entering: true };
          e.hp = q.hp;
          setHealth(e.health, q.hp, q.hp);
          e.respawnAt = 0;
          e.sprite.enableBody(true, x, q.y, true, true);
          for (const state of this.activeShots.values()) state.hit.delete(e.sprite);
        } else continue;
      }
      const wasAlert = e.motion.alert;
      e.motion = advanceEnemy(
        q,
        e.motion,
        this.player,
        this.enemyPlatforms,
        this.level,
        this.difficulty,
        _time,
        delta,
        this.ability.slow,
      );
      if (e.motion.alert && !wasAlert) {
        const mark = this.add
          .text(e.motion.x, e.health.y - 22, '!', {
            fontSize: '24px',
            fontStyle: 'bold',
            color: '#ff6a59',
            stroke: '#18202d',
            strokeThickness: 4,
          })
          .setOrigin(0.5)
          .setDepth(8);
        this.tweens.add({
          targets: mark,
          y: mark.y - 20,
          alpha: 0,
          duration: 550,
          onComplete: () => mark.destroy(),
        });
      }
      e.sprite.setPosition(e.motion.x, e.motion.y);
      if (walks(e.species) && q.kind !== 'ground_chaser') {
        // Keep the feet on a ledge even while the original patrol path bobs.
        const origin = e.sprite.height - 1 - (q.height / 2 + 6 + q.y - e.motion.y) / e.sprite.scaleY;
        e.sprite.setDisplayOrigin(e.sprite.displayOriginX, origin);
        e.sprite.body!.setOffset(e.sprite.body!.offset.x, origin - q.height / (2 * e.sprite.scaleY));
      }
      animateEnemy(
        e.sprite,
        e.species,
        e.motion.dir,
        _time + q.phase * 230,
        Math.abs(e.motion.x - this.player.x) < 120 && Math.abs(e.motion.y - this.player.y) < 90,
      );
      e.sprite.body!.updateFromGameObject();
    }
    positionHealthBars(this.enemies);
    const k = this.keys,
      b = this.player.body!;
    const dx = Number(k.RIGHT.isDown || k.D.isDown) - Number(k.LEFT.isDown || k.A.isDown);
    const evolving = this.skills.evolveRemaining(this.character.name, _time) > 0;
    const dodging = this.skills.dodging(_time);
    this.player.setVelocityX(dodging
      ? this.skills.dodgeDirection * Math.min(780, this.ability.speed + 290)
      : dx * Math.round(this.ability.speed * (evolving ? EVOLVE_SPEED : 1)));
    if (b.velocity.y > this.ability.maxFall) this.player.setVelocityY(this.ability.maxFall);
    if (dx) {
      this.facing = dx;
      this.player.setFlipX(dx < 0);
    }
    if (b.blocked.down && _time - this.jumpConsumedAt > 80) {
      this.jumps = 0;
      this.lastGrounded = _time;
    }
    // Ignore only the surface under our feet. A held key cannot skip a second shelf.
    const crouching = k.S.isDown || k.DOWN.isDown;
    const feet = b.y + b.height;
    if (this.droppingFrom !== undefined && feet > this.droppingFrom + 10) this.droppingFrom = undefined;
    if (!crouching) this.dropLatched = false;
    if ((this.dropQueued || (crouching && !this.dropLatched)) && b.blocked.down) {
      this.dropLatched = crouching;
      const shelf = this.enemyPlatforms.find(
        (p) => p.height < 50 && Math.abs(feet - p.y) < 1 && b.x + b.width > p.x && b.x < p.x + p.width,
      ) ?? this.dynamicPlatforms?.supportingShelf();
      if (shelf) {
        this.droppingFrom = shelf.y;
        this.jumpUntil = 0;
        this.player.setVelocityY(160);
      }
    }
    this.dropQueued = false;
    if (this.jumpUntil >= _time && this.jumpUntil > 0 && this.jumps < this.ability.jumps) {
      if (this.jumps === 0 && _time - this.lastGrounded > 100) this.jumps = 1;
      this.player.setVelocityY(this.jumps++ === 0 ? this.ability.jump : this.ability.airJump);
      this.jumpUntil = 0;
      this.jumpConsumedAt = _time;
    }
    const trail = _time >= this.nextTrail;
    if (trail) this.nextTrail = _time + 45;
    for (const [shot, state] of this.activeShots) {
      if (trail) {
        const x = state.spec.follow
          ? shot.x + state.dir * state.spec.width * 0.48
          : shot.x - state.dir * state.spec.width * 0.35;
        this.effects.burst(x, shot.y, state.spec.color, 2, 65, 180, 3);
      }
      if (_time >= state.until || shot.x < -350 || shot.x > 1374) {
        shot.disableBody(true, true);
        this.activeShots.delete(shot);
      } else {
        const texture = attackTexture(state.spec.kind, _time - state.born);
        if (shot.texture.key !== texture) {
          // Each frame has the same size. Resyncing from the image here would
          // overwrite this physics step before Arcade copies it to the image.
          shot.setTexture(texture).setDisplaySize(state.spec.width, state.spec.height);
        }
        if (state.spec.follow) {
          shot.setPosition(this.player.x + state.dir * (10 + state.spec.width / 2), this.player.y);
          shot.body!.updateFromGameObject();
        }
      }
    }
    const fire = (spec: Attack, pose: 'attack' | 'special') => {
      const dir = this.facing,
        { x } = attackOrigin(this.player.x, this.player.y, dir, spec);
      const shot = this.shots.get(
        x,
        this.player.y,
        attackTexture(spec.kind, 0),
      ) as Phaser.Physics.Arcade.Image | null;
      if (!shot) return;
      this.poses.cast(pose, _time);
      this.attackCount++;
      this.lastAttackKind = spec.kind;
      this.effects.burst(this.player.x + dir * 20, this.player.y, spec.color, 5, 90, 160, 3);
      shot
        .enableBody(true, x, this.player.y, true, true)
        .setTexture(attackTexture(spec.kind, 0))
        .setDisplaySize(spec.width, spec.height)
        .setFlipX(dir < 0)
        .setVelocityX(dir * spec.speed);
      // Pooled projectiles can change texture and dimensions between attacks.
      (shot.body as Phaser.Physics.Arcade.Body).moves = !spec.follow;
      shot.body!.setSize(shot.width, shot.height, true);
      shot.body!.updateFromGameObject();
      this.activeShots.set(shot, {
        spec: evolving ? { ...spec, damage: spec.damage + 1 } : spec,
        owner: this.character,
        bossBonus: this.ability.bossBonus,
        until: _time + spec.lifeMs,
        born: _time,
        dir,
        hit: new Set(),
      });
    };

    if ((!this.campaign || this.specialLevel > 0) && _time >= this.nextAttack && this.basicQueued) {
      const spec = basic(this.character.name);
      fire(spec, 'attack');
      this.nextAttack = _time + spec.cooldown;
    }
    if (_time >= this.nextSpecial && this.specialQueued) {
      const spec = special(this.character.name, this.specialLevel);
      if (spec) {
        fire(spec, 'special');
        this.nextSpecial = _time + spec.cooldown;
      }
    }
    this.basicQueued = this.specialQueued = false;
    this.poses.update(_time, crouching, !b.blocked.down || b.velocity.y < 0, !!dx);
    if (this.boss) {
      const bossBounds = this.boss.sprite.getBounds(),
        pb = this.player.body as Phaser.Physics.Arcade.Body;
      if (
        pb.velocity.y > 120 &&
        pb.prev.y + pb.height <= bossBounds.top + 12 &&
        pb.y + pb.height >= bossBounds.top &&
        pb.x + pb.width > bossBounds.left + 35 &&
        pb.x < bossBounds.right - 35 &&
        _time >= this.stompAt
      ) {
        this.stompAt = _time + 550;
        if (this.boss.hit(1 + this.ability.bossBonus + Number(evolving), _time))
          this.skills.addCharge(this.character.name);
        this.boss.clearProjectiles();
        this.player.setVelocityY(this.ability.bounce);
        this.respawnShield = Math.max(this.respawnShield, _time + 350);
        this.jumps = 1;
      }
      this.arenaPlatforms?.update(
        this.boss.health.hp / this.boss.health.max,
        _time,
        this.boss.health.deadAt !== null,
        this.player,
      );
      let bossHit = false;
      this.boss.update(
        _time,
        delta,
        this.player,
        () => {
          bossHit = true;
        },
        () => this.finishLevel(),
        this.damageBounds(),
      );
      // Resolve revivals after the boss finishes filtering its projectiles.
      if (bossHit) this.hurt();
      if (this.gameOver || this.completed) return;
      for (const [shot, state] of this.activeShots) {
        if (this.boss.hitMinion(shot.getBounds())) {
          if (!state.spec.pierce) {
            shot.disableBody(true, true);
            this.activeShots.delete(shot);
            continue;
          }
        }
        if (
          !state.hit.has(this.boss.sprite as unknown as Phaser.Physics.Arcade.Image) &&
          Phaser.Geom.Intersects.RectangleToRectangle(shot.getBounds(), this.boss.sprite.getBounds())
        ) {
          state.hit.add(this.boss.sprite as unknown as Phaser.Physics.Arcade.Image);
          if (this.boss.hit(state.spec.damage + state.bossBonus, _time))
            this.skills.addCharge(state.owner.name);
          if (!state.spec.follow) {
            shot.disableBody(true, true);
            this.activeShots.delete(shot);
          }
        }
      }
      if (this.boss.health.deadAt !== null) this.checkpoint();
    }
    if (!this.boss && this.collected === this.totalBalls) {
      this.exit.reveal();
      if (Phaser.Geom.Intersects.RectangleToRectangle(interactionArea(this.player), this.exit.bounds)) {
        this.entering = true;
        this.checkpoint();
        this.player.setVelocity(0);
        (this.player.body as Phaser.Physics.Arcade.Body).enable = false;
        this.exit.enter(this.player, () => this.finishLevel());
        return;
      }
    }
    const reach = this.ability.magnet;
    if (reach > 0) {
      for (const ball of this.balls.getChildren() as Phaser.Physics.Arcade.Image[]) {
        if (
          ball.active &&
          ball.x + 20 > b.x - reach &&
          ball.x - 20 < b.x + b.width + reach &&
          ball.y + 20 > b.y - reach &&
          ball.y - 20 < b.y + b.height + reach
        )
          this.collect(ball);
      }
    }
    if (_time >= this.hudAt) {
      this.hudAt = _time + 150;
      const hud =
        this.character.name +
        '  ·  Nivell ' +
        this.level +
        '/11\n' +
        (this.boss
          ? 'Combat final'
          : this.collected === this.totalBalls
            ? 'Sortida oberta  →'
            : 'Poké Balls   ' + this.collected + ' / ' + this.totalBalls) +
        (this.campaign ? '\nVides extra ' + this.lives + '  ·  Morts ' + this.deaths : '');
      if (hud !== this.hudValue) {
        this.hudValue = hud;
        this.hud.setText(hud);
      }
      const cd = Math.max(0, Math.ceil((this.nextSpecial - _time) / 100) / 10);
      const other =
        (this.campaign
          ? 'Punts ' + this.profile.points + (this.rewards.points ? '  +' + this.rewards.points : '')
          : 'Pràctica') +
        '   ·   ' +
        Math.floor(this.elapsed / 1000) +
        ' s\n' +
        (this.specialLevel === 0
          ? 'Atacs bloquejats'
          : 'Especial ' + this.specialLevel + '  ·  ' + (cd ? cd.toFixed(1) + ' s' : 'A punt')) +
        '\n' +
        (this.boss ? '' : 'Q: ' + (this.skills.canReveal ? '1 pista' : 'usada') + '  ·  ') +
        'E: ' + (evolving ? Math.ceil(this.skills.evolveRemaining(this.character.name, _time) / 1000) + ' s'
          : !this.skills.canEvolve ? 'usada' : this.skills.chargeFor(this.character.name) + '/' + EVOLVE_CHARGE) +
        '  ·  ⇧: ' + (!this.ability.dodge ? 'bloq.' : this.skills.dodgeCooldown(_time)
          ? (this.skills.dodgeCooldown(_time) / 1000).toFixed(1) + ' s' : 'a punt') +
        (this.hintUntil > _time ? '\n' + this.hint : '');
      if (other !== this.hudRightValue) {
        this.hudRightValue = other;
        this.hudRight.setText(other);
      }
    }
  }
}
