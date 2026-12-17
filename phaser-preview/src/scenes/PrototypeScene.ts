import Phaser from 'phaser';
import { ArenaPlatforms } from '../bosses/ArenaPlatforms';
import { Giratina } from '../bosses/Giratina';
import { writeSave, LevelRewards, awardMedal, submitRecord, eliminate, type Save } from '../save/profile';
import { sanctuaryURL } from '../levels/routing';
import { gameControls } from '../ui/gameControls';
import { levelPanel } from '../ui/levelPanel';
import { abilities } from '../player/abilities';
import { arena } from '../bosses/model';
import { nextLevel, levelURL, LevelTransition } from '../levels/progression';
import { legacy } from '../core/config';
import { regionalPlatforms, collectibles, exitFor } from '../levels/regional';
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
export class PrototypeScene extends Phaser.Scene {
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
    this.character = next;
    this.ability = abilities(this.profile, next.name);
    this.specialLevel = this.ability.special;
    this.lives = this.reserves.get(next) ?? this.ability.lives;
    this.player.anims.stop();
    this.player.setTexture(next.name + '-idle');
    this.normalizePlayerBody();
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
  private dropUntil = 0;
  private persist() {
    this.saved = writeSave(this.profile);
    if (!this.saved) document.querySelector('#status')!.textContent = 'No s’ha pogut desar la partida.';
  }
  private cue(key: string, volume = 1) {
    if (!this.profile.muted && this.cache.audio.exists(key)) this.sound.play(key, { volume });
  }
  private hurt() {
    if (
      this.completed ||
      this.entering ||
      this.gameOver ||
      this.playTime < this.respawnShield ||
      this.boss?.health.deadAt != null
    )
      return;
    this.respawnShield = this.playTime + 2000;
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
    this.player.setPosition(120, 630).setVelocity(0);
    this.player.body!.reset(120, 630);
    this.jumps = 0;
    this.jumpUntil = 0;
    this.dropUntil = 0;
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
    this.effects.burst(ball.x, ball.y, 0xffdc83, 10, 110, 310, 4, 125);
    if (this.campaign) {
      const gained = this.rewards.collect(this.profile, this.level, this.character.name, this.playTime);
      const combo = this.rewards.combo;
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
    const variant = (this.variant + 1) % 3;
    if (run) run.variant = variant;
    this.persist();
    const retry = (character: (typeof remaining)[number]) => {
      if (!run) return;
      run.character = character;
      this.persist();
      if (this.saved) location.replace(levelURL(location.href, this.level, variant));
      else this.sanctuary();
    };
    const [first, second] = remaining;
    levelPanel(this, {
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
      escape: first ? this.sanctuary : undefined,
      footnote: !this.saved
        ? 'No s’ha pogut desar el progrés.'
        : !first
          ? 'Conserves els punts, les millores i les medalles.'
          : (this.boss
              ? 'Vida restant del cap final ' + this.boss.health.hp
              : 'Tornaràs a començar el nivell') + '  ·  Esc per tornar al santuari',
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
  private normalizePlayerBody() {
    const body = this.player.body as Phaser.Physics.Arcade.Body;
    const { size } = this.character;
    this.player.setDisplaySize(size, size);
    const sx = Math.abs(this.player.scaleX),
      sy = Math.abs(this.player.scaleY);
    const w = this.ability.hitbox;
    body.updateBounds();
    body.setSize(w / sx, w / sy, false);
    // Keep feet at the same height when changing animation frame or hitbox.
    body.setOffset((size - w) / 2 / sx, (size - 5 - w) / sy);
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
  preload() {
    const query = new URLSearchParams(location.search);
    this.level = Math.max(1, Math.min(11, Math.trunc(Number(query.get('level')) || 1)));
    const biome = biomeFor(this.level);
    if (this.level === 11) Giratina.preload(this);
    for (const member of this.team) {
      const texture = (pose: string, file: string) =>
        this.load.image(member.name + '-' + pose, legacy('assets/' + file));
      texture('idle', member.idle);
      if (member.duck) texture('duck', member.duck);
      member.run.forEach((file, i) => texture('run' + i, file));
    }
    for (const [key, path] of Object.entries({
      background: biome.background,
      enemy: 'assets/volador1.png',
      patrol: 'assets/volador2.png',
      chaser: 'assets/volador.png',
      ...(this.level >= 4 && this.level <= 6
        ? {
            groundEnemy: 'assets/terra.png',
            groundRun1: 'assets/terra_corre1.png',
            groundRun2: 'assets/terra_corre2.png',
            groundRun3: 'assets/terra_corre3.png',
            groundRun4: 'assets/terra_corre4.png',
          }
        : {}),
    }))
      this.load.image(key, legacy(path));
    this.load.audio('pickup', legacy('assets/recollir_pokeball.ogg'));
    this.load.audio('music', legacy(this.level === 11 ? 'assets/lluita.ogg' : 'assets/musica2.ogg'));
    this.load.audio('victory', legacy('assets/victoria_nivell.ogg'));
    if (this.campaign) this.load.audio('death', legacy('assets/musica_mort.ogg'));
    if (this.level !== 11) this.load.audio('enemyDown', legacy('assets/mort_enemic.ogg'));
  }
  create() {
    const query = new URLSearchParams(location.search);
    this.level = Math.max(1, Math.min(11, Math.trunc(Number(query.get('level')) || 1)));
    this.variant = Math.max(0, Math.min(2, Math.trunc(Number(query.get('variant') ?? 1) || 0)));
    const platforms = this.level === 11 ? arena() : regionalPlatforms(this.level, this.variant);
    const difficulty = difficultyFor(query.get('difficulty'));
    this.difficulty = difficulty;
    this.enemyPlatforms = platforms;
    this.lives = this.ability.lives;
    this.sound.mute = this.profile.muted;
    this.playTime = this.time.now;
    const spawns = this.level === 11 ? [] : enemySpawns(this.level, platforms, difficulty);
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
      b.checkCollision.left = false;
      b.checkCollision.right = false;
      if (terrainArt && p.y < 670) this.arenaPlatforms?.add(p, body, terrainArt);
    }
    this.player = this.physics.add
      .sprite(120, 630, this.character.name + '-idle')
      .setDisplaySize(this.character.size, this.character.size)
      .setCollideWorldBounds(true);
    this.normalizePlayerBody();
    this.physics.add.collider(
      this.player,
      this.floor,
      undefined,
      (_p, _floor) =>
        this.player.body!.velocity.y >= 0 &&
        (this.player.body as Phaser.Physics.Arcade.Body).prev.y + this.player.body!.height <=
          (_floor as Phaser.GameObjects.Image).getBounds().top + 8 &&
        (this.playTime >= this.dropUntil || (_floor as Phaser.GameObjects.Image).y >= 670),
      this,
    );
    for (const event of [
      Phaser.Animations.Events.ANIMATION_START,
      Phaser.Animations.Events.ANIMATION_UPDATE,
      Phaser.Animations.Events.ANIMATION_REPEAT,
    ])
      this.player.on(event, () => this.normalizePlayerBody());
    for (const member of this.team) {
      this.anims.create({
        key: member.name + '-run',
        frames: member.run.map((_, i) => ({ key: member.name + '-run' + i })),
        frameRate: 11,
        repeat: -1,
      });
    }
    if (this.campaign) {
      const team = this.team;
      const select = (event: KeyboardEvent) => {
        if (event.repeat || event.ctrlKey || event.metaKey || event.altKey || event.shiftKey) return;
        if (event.target !== document.body && event.target !== this.game.canvas) return;
        // Numeric shortcuts retain their slots even when a teammate has fallen.
        const target =
          event.code === 'Tab'
            ? team[(team.indexOf(this.character) + 1) % team.length]
            : /^Digit[1-3]$/.test(event.code)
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
    const queueJump = (event: KeyboardEvent) => {
      if (!event.repeat) {
        if (this.keys?.S?.isDown || this.keys?.DOWN?.isDown) {
          this.dropUntil = this.playTime + 240;
          this.player.setVelocityY(160);
          this.jumpUntil = 0;
        } else this.jumpUntil = this.playTime + 120;
      }
    };
    const queueAttack = (event: KeyboardEvent) => {
      if (event.repeat || this.result || this.gameOver) return;
      if (event.code === 'KeyX' || event.code === 'KeyJ') this.basicQueued = true;
      if (event.code === 'KeyC' || event.code === 'KeyK') this.specialQueued = true;
    };
    this.input.keyboard!.on('keydown', queueAttack);
    this.events.once('shutdown', () => this.input.keyboard?.off('keydown', queueAttack));
    for (const key of ['SPACE', 'UP', 'W']) this.input.keyboard!.on('keydown-' + key, queueJump);
    this.events.once('shutdown', () => {
      for (const key of ['SPACE', 'UP', 'W']) this.input.keyboard?.off('keydown-' + key, queueJump);
    });
    const ballArt = this.make.graphics({ x: 0, y: 0 }, false);
    ballArt.fillStyle(0x171b26).fillCircle(20, 20, 19);
    ballArt.fillStyle(0xf4f0e5).fillCircle(20, 20, 16);
    ballArt
      .fillStyle(0xd83337)
      .slice(20, 20, 16, Math.PI, Math.PI * 2, false)
      .fillPath();
    ballArt.fillStyle(0x262a34).fillRect(4, 18, 32, 4);
    ballArt.fillCircle(20, 20, 7);
    ballArt.fillStyle(0xffffff).fillCircle(20, 20, 4);
    ballArt.fillStyle(0xffb5a4).fillRect(10, 9, 7, 3);
    ballArt.lineStyle(1, 0xf5df9e, 0.65).strokeCircle(20, 20, 19);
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
      if (this.level === 11 && p.y < 670) continue;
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
    this.skyGraphics = this.add.graphics().setDepth(5);
    this.shots = this.physics.add.group({ allowGravity: false, maxSize: 24 });
    createAttackArt(this);
    for (const spawn of spawns) {
      const key =
        spawn.kind === 'ground_chaser' ? 'groundEnemy' : spawn.kind === 'sine' ? 'enemy' : spawn.kind;
      const sprite = this.physics.add
        .image(spawn.x, spawn.y, key)
        .setDisplaySize(spawn.width, spawn.height)
        .setDepth(2);
      sprite.body!.setAllowGravity(false);
      sprite.body!.setImmovable(true);
      // The patrol controller owns position. Arcade must not add its displacement a second time.
      sprite.body!.moves = false;
      this.enemies.push({ sprite, spawn, hp: spawn.hp, motion: initialMotion(spawn), respawnAt: 0 });
    }
    this.physics.add.overlap(
      this.player,
      this.enemies.map((e) => e.sprite),
      (_player, target) => {
        if (this.completed || this.entering || this.gameOver) return;
        const e = this.enemies.find((a) => a.sprite === target),
          pb = this.player.body as Phaser.Physics.Arcade.Body;
        if (e && pb.velocity.y > 100 && pb.prev.y + pb.height <= e.sprite.getBounds().top + 12) {
          e.hp--;
          this.player.setVelocityY(this.ability.jump * 0.8);
          this.jumps = 1;
          this.effects.burst(e.sprite.x, e.sprite.y, 0xffd989, 8);
          if (e.hp <= 0) {
            this.cue('enemyDown', 0.45);
            e.sprite.disableBody(true, true);
            if (e.spawn.kind === 'sine') e.respawnAt = this.playTime + respawnDelay(this.level);
          }
        } else if (
          e &&
          Phaser.Geom.Intersects.RectangleToRectangle(this.damageBounds(), e.sprite.getBounds())
        )
          this.hurt();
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
            e.hp -= state.spec.damage;
            this.effects.burst(e.sprite.x, e.sprite.y, state.spec.color, 8, 180, 300, 4, 100);
            if (e.hp <= 0) {
              this.cue('enemyDown', 0.45);
              this.effects.burst(e.sprite.x, e.sprite.y, 0xffefd5, 12, 240, 380, 4, 160);
              e.sprite.disableBody(true, true);
              if (e.spawn.kind === 'sine') e.respawnAt = this.playTime + respawnDelay(this.level);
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
      (this.campaign
        ? this.team
            .map((member) => Object.values(characters).indexOf(member) + 1 + ' ' + member.name)
            .join(' · ')
        : 'Pràctica');
    this.controls = gameControls(
      this,
      () => !this.result && !this.gameOver,
      () => {
        this.lastFrame = 0;
        this.lastTick = performance.now();
        this.jumpUntil = 0;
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
      this.hurt();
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
          .text(e.motion.x, e.motion.y - q.height / 2 - 14, '!', {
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
      if (q.kind === 'ground_chaser') {
        const key = 'groundRun' + (1 + (Math.floor(_time / 120) % 4));
        if (e.sprite.texture.key !== key) {
          e.sprite.setTexture(key).setDisplaySize(q.width, q.height);
          const body = e.sprite.body as Phaser.Physics.Arcade.Body;
          body.updateBounds();
          body.setSize(q.width / Math.abs(e.sprite.scaleX), q.height / Math.abs(e.sprite.scaleY), true);
        }
      }
      e.sprite.setFlipX(q.kind === 'ground_chaser' ? e.motion.dir > 0 : e.motion.dir < 0);
      e.sprite.body!.updateFromGameObject();
    }
    const k = this.keys,
      b = this.player.body!;
    const dx = Number(k.RIGHT.isDown || k.D.isDown) - Number(k.LEFT.isDown || k.A.isDown);
    this.player.setVelocityX(dx * this.ability.speed);
    if (b.velocity.y > this.ability.maxFall) this.player.setVelocityY(this.ability.maxFall);
    if (dx) {
      this.facing = dx;
      this.player.setFlipX(dx < 0);
    }
    if (b.blocked.down && _time - this.jumpConsumedAt > 80) {
      this.jumps = 0;
      this.lastGrounded = _time;
    }
    if (this.jumpUntil >= _time && this.jumpUntil > 0 && this.jumps < this.ability.jumps) {
      if (this.jumps === 0 && _time - this.lastGrounded > 100) this.jumps = 1;
      this.player.setVelocityY(this.jumps++ === 0 ? this.ability.jump : this.ability.airJump);
      this.jumpUntil = 0;
      this.jumpConsumedAt = _time;
    }
    if (k.S.isDown || k.DOWN.isDown) {
      this.player.anims.stop();
      const pose = this.character.name + (this.character.duck ? '-duck' : '-idle');
      if (this.player.texture.key !== pose) {
        this.player.setTexture(pose);
        this.normalizePlayerBody();
      }
    } else if (dx && b.blocked.down) {
      this.player.play(this.character.name + '-run', true);
      if (
        Math.abs(this.player.displayWidth - this.character.size) > 0.01 ||
        Math.abs(this.player.displayHeight - this.character.size) > 0.01
      )
        this.normalizePlayerBody();
    } else {
      this.player.anims.stop();
      if (this.player.texture.key !== this.character.name + '-idle') {
        this.player.setTexture(this.character.name + '-idle');
        this.normalizePlayerBody();
      }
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
    const fire = (spec: Attack) => {
      const dir = this.facing,
        { x } = attackOrigin(this.player.x, this.player.y, dir, spec);
      const shot = this.shots.get(
        x,
        this.player.y,
        attackTexture(spec.kind, 0),
      ) as Phaser.Physics.Arcade.Image | null;
      if (!shot) return;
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
        spec,
        bossBonus: this.ability.bossBonus,
        until: _time + spec.lifeMs,
        born: _time,
        dir,
        hit: new Set(),
      });
    };

    if ((!this.campaign || this.specialLevel > 0) && _time >= this.nextAttack && this.basicQueued) {
      const spec = basic(this.character.name);
      fire(spec);
      this.nextAttack = _time + spec.cooldown;
    }
    if (_time >= this.nextSpecial && this.specialQueued) {
      const spec = special(this.character.name, this.specialLevel);
      if (spec) {
        fire(spec);
        this.nextSpecial = _time + spec.cooldown;
      }
    }
    this.basicQueued = this.specialQueued = false;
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
        this.boss.hit(1 + this.ability.bossBonus, _time);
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
          this.boss.hit(state.spec.damage + state.bossBonus, _time);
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
      if (Phaser.Geom.Intersects.RectangleToRectangle(this.player.getBounds(), this.exit.bounds)) {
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
          : 'Especial ' + this.specialLevel + '  ·  ' + (cd ? cd.toFixed(1) + ' s' : 'A punt'));
      if (other !== this.hudRightValue) {
        this.hudRightValue = other;
        this.hudRight.setText(other);
      }
    }
  }
}
