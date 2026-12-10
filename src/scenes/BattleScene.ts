import Phaser from 'phaser';
import { C, hex } from '../art/palette.ts';
import { PART_IDS, itemDef, itemStats } from '../data/items.ts';
import { ENEMIES, STAGE_ORDER, stageDef, type EnemyDefinition } from '../data/stages.ts';
import type { EnemyKind, StageDefinition } from '../data/types.ts';
import { computeLoadout } from '../state/grid.ts';
import { game } from '../state/session.ts';
import { completeStage, type BattleLoot, type StageClearSummary } from '../state/store.ts';
import { sfx } from '../sound.ts';
import { FONT_UI, H, W, textStyle, titleStyle } from '../ui/theme.ts';
import { button, panel } from '../ui/widgets.ts';
import { Controls, type BattleInput } from './battle/Controls.ts';

// ------------------------------------------------------------------ constants

const X0 = 118; // floor left edge (walls outside)
const X1 = W - 118;
const HUD_TOP = 140; // screen px covered by the HUD strip
const HERO_SCALE = 0.82;
const SPECIAL_MAX = 10;
const BASE_SPEED = 250;
const DEPTH_FX = 9000;
const DEPTH_HUD = 14000;

type Phase = 'intro' | 'fight' | 'travel' | 'won' | 'lost';
type EState = 'warp' | 'idle' | 'chase' | 'windup' | 'strike' | 'recover' | 'stun' | 'charge' | 'dead';

interface Hero {
  x: number;
  y: number;
  kx: number; // knockback velocity
  ky: number;
  fx: number; // facing (unit)
  fy: number;
  hp: number;
  maxHp: number;
  invuln: number;
  dashT: number;
  dashCd: number;
  dvx: number;
  dvy: number;
  atkCd: number;
  combo: number;
  comboT: number;
  shootCd: number;
  shield: number; // 0..100
  shieldBroken: number;
  blocking: boolean;
  special: number;
  swingT: number;
  swingDir: number;
  gunT: number;
  walkT: number;
  moving: boolean;
  img: Phaser.GameObjects.Image;
  shadow: Phaser.GameObjects.Image;
  weapon: Phaser.GameObjects.Image | null;
  gun: Phaser.GameObjects.Image | null;
  shieldImg: Phaser.GameObjects.Image | null;
  aura: Phaser.GameObjects.Graphics;
}

interface Enemy {
  id: number;
  kind: EnemyKind;
  def: EnemyDefinition;
  x: number;
  y: number;
  kx: number;
  ky: number;
  hp: number;
  maxHp: number;
  r: number;
  img: Phaser.GameObjects.Image;
  shadow: Phaser.GameObjects.Image;
  bar: Phaser.GameObjects.Graphics;
  warn: Phaser.GameObjects.Text;
  state: EState;
  t: number;
  cd: number;
  kbMult: number;
  scale: number;
  hover: number;
  walkT: number;
  flash: number;
  boss: boolean;
  phase: number;
  attackIx: number;
  orbit: number;
  tx: number; // attack target / charge direction
  ty: number;
  hits: number;
}

interface Bolt {
  img: Phaser.GameObjects.Image;
  x: number;
  y: number;
  vx: number;
  vy: number;
  owner: 'hero' | 'enemy';
  dmg: number;
  life: number;
  r: number;
}

type PickupKind = 'cell1' | 'cell5' | 'coin' | 'heart' | 'part' | 'crystal';
interface Pickup {
  kind: PickupKind;
  x: number;
  y: number;
  img: Phaser.GameObjects.Image;
  glow?: Phaser.GameObjects.Image;
  life: number; // seconds left (cells only); -999 = vacuum to hero
  value: number;
  partId?: string;
  age: number;
  vx: number;
  vy: number;
}

interface Crate {
  x: number;
  y: number;
  hp: number;
  img: Phaser.GameObjects.Image;
  shadow: Phaser.GameObjects.Image;
}

interface Hazard {
  kind: 'ring' | 'wedge' | 'line';
  x: number;
  y: number;
  r: number;
  ang: number;
  spread: number;
  w: number;
  t: number;
  total: number;
  g: Phaser.GameObjects.Graphics;
  hurts: boolean;
}

interface SpawnJob {
  at: number;
  run: () => void;
  enemy?: boolean;
}

interface WeaponGeom {
  originX: number;
  originY: number;
  scale: number;
  baseAngle: number; // rotation that makes the weapon point "up"
}

const WEAPON_GEOM: Record<string, WeaponGeom> = {
  plasma_sword: { originX: 0.5, originY: 0.8, scale: 0.36, baseAngle: 0 },
  stun_axe: { originX: 0.27, originY: 0.86, scale: 0.46, baseAngle: -30 },
  plasma_axe: { originX: 0.27, originY: 0.86, scale: 0.5, baseAngle: -30 },
};
const DEFAULT_GEOM: WeaponGeom = { originX: 0.5, originY: 0.8, scale: 0.36, baseAngle: 0 };

type ToHero = { dx: number; dy: number; d: number; ux: number; uy: number };

/**
 * Fix an overlay (and everything inside it) to the screen. Phaser's input
 * hit-testing uses each child's own scroll factor, so setting it only on the
 * parent container leaves buttons offset by the camera scroll.
 */
function pinToScreen(o: Phaser.GameObjects.GameObject): void {
  (o as unknown as Phaser.GameObjects.Components.ScrollFactor).setScrollFactor?.(0);
  if (o instanceof Phaser.GameObjects.Container) o.list.forEach(pinToScreen);
}

// ------------------------------------------------------------------ scene

export class BattleScene extends Phaser.Scene {
  private stage!: StageDefinition;
  private controls!: Controls;
  private hero!: Hero;
  private enemies: Enemy[] = [];
  private bolts: Bolt[] = [];
  private pickups: Pickup[] = [];
  private crates: Crate[] = [];
  private hazards: Hazard[] = [];
  private jobs: SpawnJob[] = [];
  private phase: Phase = 'intro';
  private waveIx = 0;
  private waveT = 0;
  private clock = 0;
  private freezeMs = 0;
  private paused = false;
  private arenaH = 800;
  private topPad = 0;
  private worldH = 0;
  private gates: { y: number; g: Phaser.GameObjects.Graphics; open: boolean }[] = [];
  private nextId = 1;
  private loot: BattleLoot = { credits: 0, crystals: 0, parts: [] };
  private melee = { dmg: 5, rate: 2.4, range: 75, defId: '' };
  private ranged: { dmg: number; rate: number; range: number; defId: string } | null = null;
  private blockCost = 0;
  private heroSpeed = BASE_SPEED;
  private goArrow?: Phaser.GameObjects.Container;
  // HUD
  private hearts: Phaser.GameObjects.Image[] = [];
  private meter!: Phaser.GameObjects.Graphics;
  private lootText!: Phaser.GameObjects.Text;
  private waveText!: Phaser.GameObjects.Text;
  private bossBar?: { g: Phaser.GameObjects.Graphics; name: Phaser.GameObjects.Text; enemy: Enemy; segs: number };
  private flashRect!: Phaser.GameObjects.Rectangle;
  // test hooks
  bot = false;
  god = false;
  stats = { swings: 0, hitsTaken: 0, kills: 0, time: 0, hitBy: {} as Record<string, number> };

  constructor() {
    super('battle');
  }

  init(data: { stageId?: string }): void {
    this.stage = stageDef(data.stageId ?? game.state.currentStageId);
    this.enemies = [];
    this.bolts = [];
    this.pickups = [];
    this.crates = [];
    this.hazards = [];
    this.jobs = [];
    this.gates = [];
    this.phase = 'intro';
    this.waveIx = 0;
    this.waveT = 0;
    this.clock = 0;
    this.freezeMs = 0;
    this.paused = false;
    this.loot = { credits: 0, crystals: 0, parts: [] };
    this.bossBar = undefined;
    this.goArrow = undefined;
    this.hearts = [];
    this.stats = { swings: 0, hitsTaken: 0, kills: 0, time: 0, hitBy: {} };
    const reg = this.registry.get('battleFlags') as { bot?: boolean; god?: boolean } | undefined;
    const q = new URLSearchParams(window.location.search);
    this.bot = !!reg?.bot || q.has('bot');
    this.god = !!reg?.god || q.has('god');
  }

  // ---------------------------------------------------------------- setup

  create(): void {
    const h = H(this);
    this.controls = new Controls(this);
    this.arenaH = Math.round(this.controls.topY - HUD_TOP);
    const n = this.stage.waves.length;
    this.topPad = HUD_TOP + 260;
    this.worldH = this.topPad + n * this.arenaH + (h - this.controls.topY) + 260;
    this.computeLoadout();
    this.buildWorld();
    this.createHero();
    this.buildHud();
    this.cameras.main.setScroll(0, this.arenaTop(0) - HUD_TOP);

    const mf = (window as unknown as { __mf?: Record<string, unknown> }).__mf;
    if (mf) mf.battle = this;

    const label = this.stage.type === 'final_boss' ? 'FINAL BOSS' : this.stage.type === 'mini_boss' ? 'MINI-BOSS' : `STAGE ${this.stage.id}`;
    this.banner(label, this.stage.name.toUpperCase(), C.gold);
    this.time.delayedCall(1400, () => {
      if (this.phase !== 'intro') return;
      this.banner('FIGHT!', '', C.red);
      this.startWave(0);
    });
  }

  private computeLoadout(): void {
    const lo = computeLoadout(game.state.inventory);
    const st = game.state.stats;
    if (lo.melee) {
      const s = itemStats(lo.melee.defId, lo.melee.level);
      this.melee = {
        dmg: (s.damage ?? 8) * (1 + 0.15 * (st.meleeAtk - 1)),
        rate: s.attackSpeed ?? 2.5,
        range: s.range ?? 90,
        defId: lo.melee.defId,
      };
    } else {
      this.melee = { dmg: 5 * (1 + 0.15 * (st.meleeAtk - 1)), rate: 2.4, range: 75, defId: '' };
    }
    if (lo.ranged) {
      const s = itemStats(lo.ranged.defId, lo.ranged.level);
      this.ranged = { dmg: s.damage ?? 5, rate: s.attackSpeed ?? 2.5, range: s.range ?? 500, defId: lo.ranged.defId };
    } else this.ranged = null;
    if (lo.shield) {
      const def = itemStats(lo.shield.defId, lo.shield.level).defense ?? 3;
      this.blockCost = Math.max(10, 42 - def * 3 - (st.shield - 1) * 5);
    } else this.blockCost = 0;
    this.heroSpeed = BASE_SPEED * (1 + 0.08 * (st.speed - 1));
  }

  arenaTop(i: number): number {
    return this.topPad + (this.stage.waves.length - 1 - i) * this.arenaH;
  }
  arenaBottom(i: number): number {
    return this.arenaTop(i) + this.arenaH;
  }

  private buildWorld(): void {
    const boss = this.stage.type !== 'normal';
    const floorKey = boss ? 'arena_floor' : 'floor';
    this.add.tileSprite(X0 - 8, 0, X1 - X0 + 16, this.worldH, floorKey).setOrigin(0, 0).setDepth(-1000);
    const shade = this.add.graphics().setDepth(-999);
    shade.fillStyle(0x000000, 0.18).fillRect(X0 - 8, 0, 40, this.worldH).fillRect(X1 - 32, 0, 40, this.worldH);
    this.add.tileSprite(0, 0, X0, this.worldH, 'wall_l').setOrigin(0, 0).setDepth(-900);
    this.add.tileSprite(X1, 0, W - X1, this.worldH, 'wall_r').setOrigin(0, 0).setDepth(-900);

    // end bulkhead above the last arena
    const top = this.arenaTop(this.stage.waves.length - 1);
    const door = this.add.graphics().setDepth(-800);
    door.fillStyle(hex(C.steel900), 1).fillRect(X0 - 8, 0, X1 - X0 + 16, top - 30);
    door.fillStyle(hex(C.steel700), 1).fillRect(X0 + 40, top - 210, X1 - X0 - 80, 180);
    door.lineStyle(5, hex(C.ink), 1).strokeRect(X0 + 40, top - 210, X1 - X0 - 80, 180);
    door.lineStyle(4, hex(C.ink), 1).lineBetween(W / 2, top - 210, W / 2, top - 30);
    for (let i = 0; i < 6; i++) {
      door.fillStyle(i % 2 ? hex(C.ink) : hex(C.hazard), 1);
      door.fillRect(X0 + 40 + i * ((X1 - X0 - 80) / 6), top - 60, (X1 - X0 - 80) / 6, 26);
    }
    door.fillStyle(hex(boss ? C.red : C.cyan), 1).fillCircle(W / 2 - 60, top - 130, 10).fillCircle(W / 2 + 60, top - 130, 10);

    // floor decals per arena (vents, scorch marks)
    const rnd = new Phaser.Math.RandomDataGenerator([this.stage.id]);
    for (let i = 0; i < this.stage.waves.length; i++) {
      const g = this.add.graphics().setDepth(-990);
      for (let k = 0; k < 4; k++) {
        const x = rnd.between(X0 + 60, X1 - 60);
        const y = rnd.between(this.arenaTop(i) + 80, this.arenaBottom(i) - 80);
        if (rnd.frac() < 0.5) {
          g.fillStyle(0x000000, 0.22).fillEllipse(x, y, rnd.between(60, 120), rnd.between(30, 60));
        } else {
          g.fillStyle(hex(C.steel800), 0.9).fillRoundedRect(x - 40, y - 18, 80, 36, 6);
          g.lineStyle(3, hex(C.ink), 0.8).strokeRoundedRect(x - 40, y - 18, 80, 36, 6);
          for (let s = 0; s < 4; s++) g.lineBetween(x - 30 + s * 20, y - 12, x - 30 + s * 20, y + 12);
        }
      }
    }

    // gates: bottom of arena 0, then the top of each arena except the last
    const ys = [this.arenaBottom(0)];
    for (let i = 0; i < this.stage.waves.length - 1; i++) ys.push(this.arenaTop(i));
    for (const y of ys) this.gates.push({ y, g: this.add.graphics(), open: false });
    this.gates.forEach((gt) => this.drawGate(gt));
  }

  private drawGate(gt: { y: number; g: Phaser.GameObjects.Graphics; open: boolean }): void {
    const g = gt.g;
    g.clear();
    g.setDepth(gt.y - 4);
    const y = gt.y;
    for (let i = 0; i < 12; i++) {
      g.fillStyle(i % 2 ? hex(C.ink) : hex(C.hazard), 0.85);
      g.fillRect(X0 + i * ((X1 - X0) / 12), y - 8, (X1 - X0) / 12, 16);
    }
    for (const px of [X0 - 4, X1 + 4]) {
      g.fillStyle(hex(C.ink), 1).fillRoundedRect(px - 20, y - 70, 40, 82, 8);
      g.fillStyle(hex(C.steel500), 1).fillRoundedRect(px - 15, y - 66, 30, 72, 6);
      g.fillStyle(gt.open ? hex(C.green) : hex(C.red), 1).fillCircle(px, y - 50, 8);
    }
    if (!gt.open) {
      for (const [off, a] of [[-38, 0.9], [-22, 0.7]] as const) {
        g.lineStyle(7, hex(C.red), a * 0.35).lineBetween(X0 + 10, y + off, X1 - 10, y + off);
        g.lineStyle(3, 0xffc0c0, a).lineBetween(X0 + 10, y + off, X1 - 10, y + off);
      }
    }
  }

  private createHero(): void {
    const x = W / 2;
    const y = this.arenaBottom(0) - 140;
    const shadow = this.add.image(x, y, 'shadow').setScale(0.95, 0.9);
    const img = this.add.image(x, y, 'hero_0').setOrigin(0.5, 0.96).setScale(HERO_SCALE);
    const aura = this.add.graphics();
    let weapon: Phaser.GameObjects.Image | null = null;
    if (this.melee.defId) {
      const geo = WEAPON_GEOM[this.melee.defId] ?? DEFAULT_GEOM;
      weapon = this.add.image(x, y, `item_${this.melee.defId}`).setOrigin(geo.originX, geo.originY).setScale(geo.scale);
    }
    const gun = this.ranged ? this.add.image(x, y, `item_${this.ranged.defId}`).setOrigin(0.32, 0.6).setScale(0.3).setVisible(false) : null;
    const shieldImg = this.blockCost ? this.add.image(x, y, 'item_energy_shield').setScale(0.4).setVisible(false) : null;
    this.hero = {
      x, y, kx: 0, ky: 0, fx: 0, fy: -1,
      hp: game.state.maxHealth, maxHp: game.state.maxHealth,
      invuln: 0, dashT: 0, dashCd: 0, dvx: 0, dvy: 0,
      atkCd: 0, combo: 0, comboT: 0, shootCd: 0,
      shield: 100, shieldBroken: 0, blocking: false,
      special: 0, swingT: 0, swingDir: 1, gunT: 0, walkT: 0, moving: false,
      img, shadow, weapon, gun, shieldImg, aura,
    };
    if (!this.ranged) this.controls.setEnabled('shoot', false);
    if (!this.blockCost) this.controls.setEnabled('block', false);
  }

  private buildHud(): void {
    const g = this.add.graphics().setScrollFactor(0).setDepth(DEPTH_HUD);
    g.fillStyle(hex(C.ink), 0.82).fillRect(0, 0, W, HUD_TOP - 12);
    g.fillStyle(hex(C.steel600), 1).fillRect(0, HUD_TOP - 14, W, 4);
    for (let i = 0; i < this.hero.maxHp; i++) {
      this.hearts.push(this.add.image(42 + i * 44, 40, 'heart').setDisplaySize(42, 38).setScrollFactor(0).setDepth(DEPTH_HUD + 1));
    }
    this.add.text(30, 85, 'SUPER', textStyle(17, C.gold)).setOrigin(0, 0.5).setScrollFactor(0).setDepth(DEPTH_HUD + 1);
    this.meter = this.add.graphics().setScrollFactor(0).setDepth(DEPTH_HUD + 1);

    const pill = this.add.graphics().setScrollFactor(0).setDepth(DEPTH_HUD + 1);
    pill.fillStyle(hex(C.steel800), 1).fillRoundedRect(W - 260, 20, 160, 42, 21);
    pill.lineStyle(3, hex(C.goldDeep), 1).strokeRoundedRect(W - 260, 20, 160, 42, 21);
    this.add.image(W - 238, 41, 'coin').setDisplaySize(34, 34).setScrollFactor(0).setDepth(DEPTH_HUD + 2);
    this.lootText = this.add.text(W - 214, 41, '0', textStyle(24)).setOrigin(0, 0.5).setScrollFactor(0).setDepth(DEPTH_HUD + 2);
    this.waveText = this.add.text(W - 180, 92, '', textStyle(24, C.steel100)).setOrigin(0.5).setScrollFactor(0).setDepth(DEPTH_HUD + 2);

    const pb = this.add.container(W - 50, 41).setScrollFactor(0).setDepth(DEPTH_HUD + 2);
    const pg = this.add.graphics();
    pg.fillStyle(hex(C.ink), 1).fillCircle(0, 3, 30);
    pg.fillStyle(hex(C.steel600), 1).fillCircle(0, 0, 28);
    pg.fillStyle(0xffffff, 1).fillRoundedRect(-11, -12, 8, 24, 2).fillRoundedRect(3, -12, 8, 24, 2);
    pb.add(pg);
    const pz = this.add.zone(W - 50, 41, 80, 80).setScrollFactor(0).setDepth(DEPTH_HUD + 3).setInteractive({ useHandCursor: true });
    pz.on('pointerup', () => this.pause());
    this.input.keyboard?.on('keydown-ESC', () => this.pause());
    this.input.keyboard?.on('keydown-P', () => this.pause());

    this.flashRect = this.add.rectangle(W / 2, H(this) / 2, W, H(this), 0xff0000, 0).setScrollFactor(0).setDepth(DEPTH_HUD - 1);
    this.refreshHud();
  }

  private refreshHud(): void {
    this.hearts.forEach((img, i) => img.setTexture(i < this.hero.hp ? 'heart' : 'heart_empty'));
    const m = this.meter;
    m.clear();
    const full = this.hero.special >= SPECIAL_MAX;
    for (let i = 0; i < SPECIAL_MAX; i++) {
      const x = 104 + i * 24;
      m.fillStyle(hex(C.ink), 1).fillRoundedRect(x - 2, 74, 24, 22, 4);
      const on = i < this.hero.special;
      const col = full ? (Math.floor(this.clock * 8) % 2 ? hex(C.cyan) : hex(C.gold)) : hex(C.gold);
      m.fillStyle(on ? col : hex(C.steel700), 1).fillRoundedRect(x, 76, 20, 18, 3);
    }
    this.lootText.setText(`${this.loot.credits}`);
    const n = this.stage.waves.length;
    this.waveText.setText(this.stage.type === 'final_boss' ? 'BOSS' : `WAVE ${Math.min(this.waveIx + 1, n)}/${n}`);
    if (this.bossBar) this.drawBossBar();
  }

  // ---------------------------------------------------------------- waves

  private startWave(i: number): void {
    this.waveIx = i;
    this.waveT = 0;
    this.phase = 'fight';
    this.setGate(i, false);
    if (i + 1 < this.gates.length) this.setGate(i + 1, false);
    const wave = this.stage.waves[i];
    if (!wave) return;
    const list: EnemyKind[] = [];
    for (const e of wave.enemies) for (let k = 0; k < e.count; k++) list.push(e.enemyId);
    const small = list.filter((k) => k !== 'brute' && k !== 'malakor');
    const bosses = list.filter((k) => k === 'brute' || k === 'malakor');
    let t = bosses.length ? 2.4 : 0.2;
    for (const k of bosses) this.jobs.push({ at: 0.3, run: () => this.spawnBoss(k), enemy: true });
    for (const k of small) {
      this.jobs.push({ at: t, run: () => this.spawnEnemy(k), enemy: true });
      t += 0.45;
    }
    let pt = 2.5;
    for (const p of wave.pickups) {
      for (let k = 0; k < p.count; k++) {
        if (p.type === 'crate') this.spawnCrate();
        else {
          const kind: PickupKind = p.type === 'buff_5' ? 'cell5' : 'cell1';
          this.jobs.push({ at: pt, run: () => this.spawnCell(kind) });
          pt += p.type === 'buff_5' ? 4.5 : 3;
        }
      }
    }
    this.refreshHud();
  }

  private setGate(i: number, open: boolean): void {
    const gt = this.gates[i];
    if (!gt || gt.open === open) return;
    gt.open = open;
    this.drawGate(gt);
  }

  private waveCleared(): void {
    const last = this.waveIx >= this.stage.waves.length - 1;
    this.vacuum();
    this.hazards.forEach((hz) => hz.g.destroy());
    this.hazards = [];
    this.bolts.forEach((b) => b.img.destroy());
    this.bolts = [];
    if (last) {
      this.victory();
      return;
    }
    if (this.hero.hp < this.hero.maxHp) {
      this.hero.hp++;
      this.worldText(this.hero.x, this.hero.y - 150, '+1 ♥', C.red, 32);
      this.refreshHud();
    }
    this.phase = 'travel';
    this.setGate(this.waveIx + 1, true);
    sfx.pop();
    this.banner('GO!', 'Head to the next room', C.green);
    const y = this.arenaTop(this.waveIx) + 90;
    const c = this.add.container(W / 2, y).setDepth(DEPTH_FX);
    const ag = this.add.graphics();
    ag.fillStyle(hex(C.ink), 1).fillTriangle(0, -50, -46, 6, 46, 6).fillRect(-20, 0, 40, 46);
    ag.fillStyle(hex(C.green), 1).fillTriangle(0, -42, -36, 0, 36, 0).fillRect(-13, -2, 26, 42);
    c.add(ag);
    this.tweens.add({ targets: c, y: y - 24, yoyo: true, repeat: -1, duration: 400 });
    this.goArrow = c;
  }

  private enterNextArena(): void {
    this.goArrow?.destroy();
    this.goArrow = undefined;
    const next = this.waveIx + 1;
    this.phase = 'intro';
    this.waveIx = next;
    this.setGate(next, false);
    this.hero.y = Math.min(this.hero.y, this.arenaBottom(next) - 60);
    const bossWave = this.stage.waves[next]?.enemies.some((e) => e.enemyId === 'brute' || e.enemyId === 'malakor');
    this.banner(bossWave ? 'BOSS WAVE' : `WAVE ${next + 1}`, '', C.cyan);
    this.refreshHud();
    this.time.delayedCall(700, () => this.startWave(next));
  }

  // ---------------------------------------------------------------- spawning

  private freeSpot(minDistHero: number): { x: number; y: number } {
    const top = this.arenaTop(this.waveIx);
    for (let tries = 0; tries < 30; tries++) {
      const x = Phaser.Math.Between(X0 + 60, X1 - 60);
      const y = Phaser.Math.Between(top + 170, top + this.arenaH * 0.55);
      if (Phaser.Math.Distance.Between(x, y, this.hero.x, this.hero.y) > minDistHero) return { x, y };
    }
    return { x: Phaser.Math.Between(X0 + 60, X1 - 60), y: top + 110 };
  }

  private makeEnemy(kind: EnemyKind, x: number, y: number): Enemy {
    const def = ENEMIES[kind];
    const tex = kind === 'pirate' || kind === 'gunner' ? `enemy_${kind}_0` : `enemy_${kind}`;
    // bosses shrink a little on short (16:9) screens so the arena isn't all boss
    const fit = Phaser.Math.Clamp(this.arenaH / 1050, 0.75, 1);
    const scale = kind === 'brute' ? 0.95 * fit : kind === 'malakor' ? 0.86 * fit : 0.78;
    const shadow = this.add.image(x, y, 'shadow').setScale((def.radius * 2.6) / 100, (def.radius * 1.4) / 48);
    const img = this.add.image(x, y, tex).setOrigin(0.5, 0.95).setScale(scale);
    const bar = this.add.graphics().setDepth(DEPTH_FX - 10);
    const warn = this.add.text(x, y, '!', { ...titleStyle(54, C.hazard), stroke: C.ink, strokeThickness: 8 }).setOrigin(0.5).setDepth(DEPTH_FX).setVisible(false);
    const hp = Math.round(def.hp * this.stage.hpScale);
    const r = kind === 'brute' || kind === 'malakor' ? def.radius * fit : def.radius;
    shadow.setScale((r * 2.6) / 100, (r * 1.4) / 48);
    const e: Enemy = {
      id: this.nextId++, kind, def, x, y, kx: 0, ky: 0, hp, maxHp: hp, r, img, shadow, bar, warn,
      state: 'warp', t: 0.7, cd: 0.8 + Math.random() * 0.8,
      kbMult: kind === 'brute' ? 0.2 : kind === 'malakor' ? 0.04 : 1,
      scale, hover: kind === 'drone' ? 70 : 0, walkT: 0, flash: 0, boss: kind === 'brute' || kind === 'malakor',
      phase: 1, attackIx: 0, orbit: Math.random() * Math.PI * 2, tx: 0, ty: 0, hits: 0,
    };
    this.enemies.push(e);
    return e;
  }

  private spawnEnemy(kind: EnemyKind): void {
    if (this.phase === 'won' || this.phase === 'lost') return;
    const p = this.freeSpot(280);
    const e = this.makeEnemy(kind, p.x, p.y);
    e.img.setAlpha(0).setScale(e.scale * 0.2, e.scale * 1.6);
    e.shadow.setAlpha(0);
    const mark = this.add.image(p.x, p.y, 'ring').setDisplaySize(110, 60).setTint(hex(C.purple)).setDepth(p.y - 2).setAlpha(0.9);
    const beam = this.add.rectangle(p.x, p.y - 200, 70, 400, hex(C.purple), 0).setDepth(p.y + 1).setBlendMode(Phaser.BlendModes.ADD);
    this.tweens.add({ targets: mark, angle: 180, alpha: 0.4, duration: 700, onComplete: () => mark.destroy() });
    this.tweens.add({ targets: beam, fillAlpha: 0.45, yoyo: true, duration: 350, onComplete: () => beam.destroy() });
    this.tweens.add({ targets: e.img, alpha: 1, scaleX: e.scale, scaleY: e.scale, delay: 450, duration: 250, ease: 'Back.easeOut' });
    this.tweens.add({ targets: e.shadow, alpha: 1, delay: 450, duration: 250 });
    this.time.delayedCall(450, () => sfx.pop());
  }

  private spawnBoss(kind: EnemyKind): void {
    const top = this.arenaTop(this.waveIx);
    const x = W / 2;
    const y = top + Math.max(this.arenaH * 0.3, kind === 'malakor' ? 420 : 340);
    const e = this.makeEnemy(kind, x, y);
    e.state = 'warp';
    e.t = 1.6;
    e.cd = 1.2;
    e.img.setY(y - 900);
    const sx = e.shadow.scaleX;
    const sy = e.shadow.scaleY;
    e.shadow.setScale(0.1);
    this.tweens.add({
      targets: e.img,
      y,
      duration: 650,
      delay: 300,
      ease: 'Quad.easeIn',
      onComplete: () => {
        sfx.slam();
        this.cameras.main.shake(350, 0.018);
        this.burst(x, y, 14, C.steel300);
        this.shockRing(x, y, 220, C.steel200);
      },
    });
    this.tweens.add({ targets: e.shadow, scaleX: sx, scaleY: sy, duration: 950 });
    const name = kind === 'malakor' ? 'OVERLORD MALAKOR' : 'SCRAPJAW';
    this.time.delayedCall(900, () => this.banner(name, kind === 'malakor' ? 'Dodge the red warnings!' : 'Mini-boss!', C.red));
    this.makeBossBar(e, name, kind === 'malakor' ? 4 : 3);
  }

  private spawnCrate(): void {
    const top = this.arenaTop(this.waveIx);
    const left = Math.random() < 0.5;
    const x = left ? X0 + 62 : X1 - 62;
    const y = Phaser.Math.Between(top + 140, top + this.arenaH - 140);
    const shadow = this.add.image(x, y + 2, 'shadow').setScale(1.1, 1).setDepth(y - 1);
    const img = this.add.image(x, y, 'crate').setOrigin(0.5, 0.9).setScale(0.85).setDepth(y);
    this.crates.push({ x, y, hp: 2, img, shadow });
  }

  private spawnCell(kind: 'cell1' | 'cell5'): void {
    if (this.phase !== 'fight') return;
    const top = this.arenaTop(this.waveIx);
    let x = W / 2;
    let y = top + this.arenaH / 2;
    for (let tries = 0; tries < 20; tries++) {
      const nearWall = Math.random() < 0.6;
      x = nearWall ? (Math.random() < 0.5 ? X0 + 50 : X1 - 50) : Phaser.Math.Between(X0 + 80, X1 - 80);
      y = Phaser.Math.Between(top + 120, top + this.arenaH - 110);
      const clear = this.crates.every((c) => Phaser.Math.Distance.Between(c.x, c.y, x, y) > 130) && this.pickups.every((o) => Phaser.Math.Distance.Between(o.x, o.y, x, y) > 100);
      if (clear) break;
    }
    const glow = this.add.image(x, y - 30, 'glow').setScale(1.1).setTint(hex(kind === 'cell5' ? C.cyan : C.gold)).setBlendMode(Phaser.BlendModes.ADD).setDepth(y - 1);
    const img = this.add.image(x, y, kind === 'cell5' ? 'cell_5' : 'cell_1').setOrigin(0.5, 1).setScale(0).setDepth(y);
    this.tweens.add({ targets: img, scale: 0.9, duration: 300, ease: 'Back.easeOut' });
    this.pickups.push({ kind, x, y, img, glow, life: 7, value: kind === 'cell5' ? 5 : 1, age: 0, vx: 0, vy: 0 });
    sfx.pop();
  }

  private dropPickup(kind: PickupKind, x: number, y: number, value = 1, partId?: string): void {
    const tex = kind === 'heart' ? 'heart' : kind === 'crystal' ? 'crystal' : kind === 'part' ? `item_${partId}` : 'coin';
    const img = this.add.image(x, y, tex).setOrigin(0.5, 0.9);
    img.setScale(kind === 'coin' ? 0.8 : kind === 'part' ? 0.5 : 0.85);
    const a = Math.random() * Math.PI * 2;
    const sp = 140 + Math.random() * 160;
    this.pickups.push({ kind, x, y, img, life: Infinity, value, partId, age: 0, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp * 0.7 });
  }

  private dropCoins(x: number, y: number, total: number): void {
    const n = Phaser.Math.Clamp(Math.round(total / 3), 1, 6);
    let left = total;
    for (let i = 0; i < n; i++) {
      const v = i === n - 1 ? left : Math.max(1, Math.round(total / n));
      left -= v;
      if (v > 0) this.dropPickup('coin', x, y, v);
    }
  }

  // ---------------------------------------------------------------- update loop

  update(_time: number, deltaMs: number): void {
    if (this.paused) return;
    if (this.freezeMs > 0) {
      this.freezeMs -= deltaMs;
      return;
    }
    const dt = Math.min(deltaMs, 50) / 1000;
    this.clock += dt;
    this.stats.time += dt;
    if (this.phase === 'fight') {
      this.waveT += dt;
      const due = this.jobs.filter((j) => j.at <= this.waveT);
      if (due.length) {
        this.jobs = this.jobs.filter((j) => j.at > this.waveT);
        due.forEach((j) => j.run());
      }
    }

    const inp = this.phase === 'won' || this.phase === 'lost' ? null : this.bot ? this.botInput() : this.controls.read();
    this.updateHero(dt, inp);
    for (const e of this.enemies) this.updateEnemy(e, dt);
    this.separate();
    this.updateBolts(dt);
    this.updateHazards(dt);
    this.updatePickups(dt);
    this.enemies = this.enemies.filter((e) => e.state !== 'dead');
    this.updateCamera(dt);
    this.updateControlsUi();
    if (this.hero.special >= SPECIAL_MAX) this.refreshHud();
    else if (this.bossBar) this.drawBossBar();

    if (this.phase === 'fight' && this.enemies.length === 0 && !this.jobs.some((j) => j.enemy)) {
      this.jobs = [];
      this.waveCleared();
    }
    if (this.phase === 'travel' && this.hero.y < this.arenaBottom(this.waveIx + 1) - 170) {
      this.enterNextArena();
    }
  }

  private updateCamera(dt: number): void {
    const cam = this.cameras.main;
    let target: number;
    if (this.phase === 'travel') {
      const lo = this.arenaTop(this.waveIx + 1) - HUD_TOP;
      const hi = this.arenaTop(this.waveIx) - HUD_TOP;
      target = Phaser.Math.Clamp(this.hero.y - (HUD_TOP + this.arenaH * 0.62), lo, hi);
    } else {
      target = this.arenaTop(this.waveIx) - HUD_TOP;
    }
    cam.scrollY += (target - cam.scrollY) * Math.min(1, dt * 6);
  }

  private updateControlsUi(): void {
    const hr = this.hero;
    this.controls.setCooldown('attack', hr.atkCd * this.melee.rate);
    this.controls.setCooldown('dash', hr.dashCd / 0.9);
    if (this.ranged) this.controls.setCooldown('shoot', hr.shootCd * this.ranged.rate);
    if (this.blockCost) this.controls.setCooldown('block', hr.shieldBroken > 0 ? hr.shieldBroken / 2 : (1 - hr.shield / 100) * 0.8);
    const full = hr.special >= SPECIAL_MAX;
    this.controls.setGlow('attack', full, full ? 'SUPER!' : 'ATTACK');
  }

  // ---------------------------------------------------------------- hero

  private moveBounds(): { minX: number; maxX: number; minY: number; maxY: number } {
    const minX = X0 + 34;
    const maxX = X1 - 34;
    // keep the hero's whole sprite below the HUD (and below the boss bar when there is one)
    const topMargin = 140 + (this.bossBar ? 70 : 0);
    if (this.phase === 'travel') return { minX, maxX, minY: this.arenaTop(this.waveIx + 1) + 60, maxY: this.arenaBottom(this.waveIx) - 30 };
    return { minX, maxX, minY: this.arenaTop(this.waveIx) + topMargin, maxY: this.arenaBottom(this.waveIx) - 30 };
  }

  private updateHero(dt: number, inp: BattleInput | null): void {
    const hr = this.hero;
    hr.invuln = Math.max(0, hr.invuln - dt);
    hr.atkCd = Math.max(0, hr.atkCd - dt);
    hr.shootCd = Math.max(0, hr.shootCd - dt);
    hr.dashCd = Math.max(0, hr.dashCd - dt);
    hr.comboT = Math.max(0, hr.comboT - dt);
    if (hr.comboT <= 0) hr.combo = 0;
    hr.swingT = Math.max(0, hr.swingT - dt);
    hr.gunT = Math.max(0, hr.gunT - dt);
    hr.shieldBroken = Math.max(0, hr.shieldBroken - dt);
    if (this.phase === 'lost') return;

    let vx = 0;
    let vy = 0;
    if (inp) {
      hr.blocking = inp.block && this.blockCost > 0 && hr.shieldBroken <= 0 && hr.dashT <= 0;
      const spd = this.heroSpeed * (hr.blocking ? 0.45 : 1) * (hr.swingT > 0 ? 0.6 : 1);
      vx = inp.mx * spd;
      vy = inp.my * spd;
      if ((inp.mx || inp.my) && !hr.blocking && hr.swingT <= 0) {
        const l = Math.hypot(inp.mx, inp.my);
        hr.fx = inp.mx / l;
        hr.fy = inp.my / l;
      }
      if (inp.dash && hr.dashCd <= 0 && hr.dashT <= 0) this.heroDash(inp);
      if (inp.attack && !hr.blocking && hr.atkCd <= 0 && hr.dashT <= 0) this.heroAttack();
      if (inp.shoot && this.ranged && !hr.blocking && hr.shootCd <= 0 && hr.dashT <= 0 && hr.swingT <= 0) this.heroShoot();
    } else hr.blocking = false;

    if (hr.blocking) hr.shield = Math.max(0, hr.shield - 4 * dt);
    else hr.shield = Math.min(100, hr.shield + 28 * dt);

    if (hr.dashT > 0) {
      hr.dashT -= dt;
      vx = hr.dvx;
      vy = hr.dvy;
      if (Math.random() < 0.6) this.ghost();
    }
    hr.moving = Math.hypot(vx, vy) > 10;
    hr.x += (vx + hr.kx) * dt;
    hr.y += (vy + hr.ky) * dt;
    const damp = Math.pow(0.0008, dt);
    hr.kx *= damp;
    hr.ky *= damp;
    const b = this.moveBounds();
    hr.x = Phaser.Math.Clamp(hr.x, b.minX, b.maxX);
    hr.y = Phaser.Math.Clamp(hr.y, b.minY, b.maxY);
    for (const c of this.crates) this.pushOut(hr, c.x, c.y, 62);

    this.renderHero(dt);
  }

  private pushOut(o: { x: number; y: number }, cx: number, cy: number, r: number): void {
    const dx = o.x - cx;
    const dy = (o.y - cy) * 1.4;
    const d = Math.hypot(dx, dy);
    if (d < r && d > 0.01) {
      o.x = cx + (dx / d) * r;
      o.y = cy + (dy / d) * r / 1.4;
    }
  }

  private renderHero(dt: number): void {
    const hr = this.hero;
    const side = hr.fx < -0.15 ? -1 : hr.fx > 0.15 ? 1 : hr.img.flipX ? -1 : 1;
    if (hr.moving) hr.walkT += dt;
    const frame = hr.moving && Math.floor(hr.walkT * 7) % 2 ? 'hero_1' : 'hero_0';
    const bob = hr.moving ? Math.abs(Math.sin(hr.walkT * 14)) * -4 : Math.sin(this.clock * 3) * 1.5;
    hr.img.setTexture(frame).setFlipX(side < 0).setPosition(hr.x, hr.y + bob).setDepth(hr.y);
    hr.shadow.setPosition(hr.x, hr.y).setDepth(hr.y - 2);
    const blink = hr.invuln > 0 && hr.dashT <= 0 && Math.floor(this.clock * 16) % 2 === 0;
    hr.img.setAlpha(blink ? 0.35 : 1);

    if (hr.weapon) {
      const geo = WEAPON_GEOM[this.melee.defId] ?? DEFAULT_GEOM;
      let ang: number;
      if (hr.swingT > 0) {
        const p = Phaser.Math.Easing.Cubic.Out(1 - hr.swingT / 0.16);
        ang = hr.swingDir > 0 ? Phaser.Math.Linear(-80, 140, p) : Phaser.Math.Linear(140, -60, p);
      } else {
        ang = 28 + Math.sin(this.clock * 3) * 3;
      }
      const flip = side < 0;
      hr.weapon
        .setFlipX(flip)
        .setOrigin(flip ? 1 - geo.originX : geo.originX, geo.originY)
        .setAngle(flip ? -(ang + geo.baseAngle) : ang + geo.baseAngle)
        .setPosition(hr.x + side * 30, hr.y - 64 + bob)
        .setDepth(hr.y + (hr.fy < -0.5 && hr.swingT <= 0 ? -1 : 1))
        .setVisible(!hr.blocking)
        .setAlpha(blink ? 0.35 : 1);
    }
    if (hr.gun) {
      hr.gun.setVisible(hr.gunT > 0 && !hr.blocking);
      if (hr.gunT > 0) {
        const a = Math.atan2(hr.fy, hr.fx);
        hr.gun.setPosition(hr.x + hr.fx * 26, hr.y - 70 + hr.fy * 16).setRotation(a).setFlipY(hr.fx < 0).setDepth(hr.y + (hr.fy < 0 ? -1 : 2));
      }
    }
    if (hr.shieldImg) {
      hr.shieldImg.setVisible(hr.blocking);
      if (hr.blocking) {
        hr.shieldImg
          .setPosition(hr.x + hr.fx * 34, hr.y - 64 + hr.fy * 22)
          .setDepth(hr.y + (hr.fy < -0.3 ? -1 : 2))
          .setScale(0.4 + Math.sin(this.clock * 20) * 0.01)
          .setAlpha(0.6 + (hr.shield / 100) * 0.4);
      }
    }
    const g = hr.aura;
    g.clear().setDepth(hr.y - 1);
    if (hr.blocking) {
      g.lineStyle(5, hex(C.cyan), 0.5).strokeEllipse(hr.x, hr.y - 60, 150, 170);
      g.fillStyle(hex(C.cyan), 0.08).fillEllipse(hr.x, hr.y - 60, 150, 170);
    }
    if (this.blockCost && (hr.shield < 99 || hr.shieldBroken > 0)) {
      const frac = hr.shieldBroken > 0 ? 0 : hr.shield / 100;
      g.lineStyle(7, hex(C.ink), 0.8).beginPath().arc(hr.x, hr.y - 155, 15, 0, Math.PI * 2).strokePath();
      if (frac > 0) g.lineStyle(4, hex(C.cyan), 1).beginPath().arc(hr.x, hr.y - 155, 15, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * frac).strokePath();
      else g.lineStyle(4, hex(C.red), 1).beginPath().arc(hr.x, hr.y - 155, 15, 0, Math.PI * 2).strokePath();
    }
  }

  private ghost(): void {
    const hr = this.hero;
    const gimg = this.add.image(hr.x, hr.y, hr.img.texture.key).setOrigin(0.5, 0.96).setScale(HERO_SCALE).setFlipX(hr.img.flipX).setTint(hex(C.cyan)).setAlpha(0.45).setDepth(hr.y - 3);
    this.tweens.add({ targets: gimg, alpha: 0, duration: 220, onComplete: () => gimg.destroy() });
  }

  private nearestTarget(maxD: number): { x: number; y: number } | null {
    let best: { x: number; y: number } | null = null;
    let bd = maxD;
    const hr = this.hero;
    for (const e of this.enemies) {
      if (e.state === 'warp' || e.state === 'dead') continue;
      const d = Phaser.Math.Distance.Between(hr.x, hr.y, e.x, e.y) - e.r;
      if (d < bd) {
        bd = d;
        best = e;
      }
    }
    for (const c of this.crates) {
      const d = Phaser.Math.Distance.Between(hr.x, hr.y, c.x, c.y) - 40;
      if (d < bd) {
        bd = d;
        best = c;
      }
    }
    return best;
  }

  private faceTo(x: number, y: number): void {
    const dx = x - this.hero.x;
    const dy = y - this.hero.y;
    const l = Math.hypot(dx, dy);
    if (l > 1) {
      this.hero.fx = dx / l;
      this.hero.fy = dy / l;
    }
  }

  private heroDash(inp: BattleInput): void {
    const hr = this.hero;
    let dx = inp.mx;
    let dy = inp.my;
    if (!dx && !dy) {
      dx = hr.fx;
      dy = hr.fy;
    }
    const l = Math.hypot(dx, dy) || 1;
    const sp = this.heroSpeed * 3.4;
    hr.dvx = (dx / l) * sp;
    hr.dvy = (dy / l) * sp;
    hr.dashT = 0.2;
    hr.dashCd = 0.9;
    hr.invuln = Math.max(hr.invuln, 0.28);
    sfx.dash();
  }

  private heroAttack(): void {
    const hr = this.hero;
    const tgt = this.nearestTarget(this.melee.range + 150);
    if (tgt) this.faceTo(tgt.x, tgt.y);
    hr.atkCd = 1 / this.melee.rate;
    this.stats.swings++;
    if (hr.special >= SPECIAL_MAX) {
      hr.special = 0;
      this.superAttack();
      this.refreshHud();
      return;
    }
    hr.combo = (hr.combo % 3) + 1;
    hr.comboT = 0.75;
    hr.swingT = 0.16;
    hr.swingDir = hr.combo === 2 ? -1 : 1;
    const finisher = hr.combo === 3;
    sfx.swing();
    const a = Math.atan2(hr.fy, hr.fx);
    const sl = this.add
      .image(hr.x + hr.fx * 50, hr.y - 55 + hr.fy * 36, 'slash')
      .setRotation(a + Math.PI / 4)
      .setScale(finisher ? 0.85 : 0.62)
      .setDepth(hr.y + 5)
      .setFlipY(hr.swingDir < 0);
    if (finisher) sl.setTint(hex(C.gold));
    this.tweens.add({ targets: sl, alpha: 0, scale: sl.scale * 1.25, duration: 170, onComplete: () => sl.destroy() });
    hr.kx += hr.fx * 160;
    hr.ky += hr.fy * 160;

    const reach = this.melee.range + (finisher ? 12 : 0);
    const dmg = this.melee.dmg * (finisher ? 1.5 : 1);
    let hitAny = false;
    for (const e of this.enemies) {
      if (e.state === 'warp' || e.state === 'dead') continue;
      if (this.inArc(e.x, e.y, e.r, reach, 80)) {
        this.hurtEnemy(e, dmg, finisher ? 520 : 260, finisher);
        hitAny = true;
      }
    }
    for (const c of [...this.crates]) {
      if (this.inArc(c.x, c.y, 40, reach, 80)) {
        this.hitCrate(c);
        hitAny = true;
      }
    }
    if (hitAny) this.freezeMs = finisher ? 90 : 55;
  }

  private inArc(x: number, y: number, r: number, reach: number, halfDeg: number): boolean {
    const hr = this.hero;
    const dx = x - hr.x;
    const dy = y - hr.y;
    const d = Math.hypot(dx, dy);
    if (d - r > reach) return false;
    if (d < r + 30) return true;
    const dot = (dx * hr.fx + dy * hr.fy) / d;
    return dot >= Math.cos((halfDeg * Math.PI) / 180);
  }

  private superAttack(): void {
    const hr = this.hero;
    sfx.special();
    this.cameras.main.shake(260, 0.014);
    this.cameras.main.flash(120, 120, 230, 255);
    const reach = this.melee.range + 150;
    for (let i = 0; i < 3; i++) {
      const sl = this.add.image(hr.x, hr.y - 50, 'slash').setScale(1.3).setDepth(hr.y + 5).setTint(i === 1 ? hex(C.gold) : hex(C.cyan)).setRotation((i * Math.PI * 2) / 3);
      this.tweens.add({ targets: sl, rotation: sl.rotation + Math.PI * 2, alpha: 0, scale: 1.9, duration: 420, onComplete: () => sl.destroy() });
    }
    this.shockRing(hr.x, hr.y, reach + 40, C.cyan);
    hr.swingT = 0.16;
    hr.invuln = Math.max(hr.invuln, 0.5);
    for (const e of this.enemies) {
      if (e.state === 'warp' || e.state === 'dead') continue;
      const d = Phaser.Math.Distance.Between(hr.x, hr.y, e.x, e.y) - e.r;
      if (d <= reach) this.hurtEnemy(e, this.melee.dmg * 3 + 20, 700, true);
    }
    for (const c of [...this.crates]) if (Phaser.Math.Distance.Between(hr.x, hr.y, c.x, c.y) < reach + 40) this.hitCrate(c, true);
    this.worldText(hr.x, hr.y - 170, 'SUPER!', C.cyan, 44);
    this.freezeMs = 120;
  }

  private heroShoot(): void {
    const hr = this.hero;
    const rg = this.ranged;
    if (!rg) return;
    const tgt = this.nearestTarget(rg.range);
    if (tgt) this.faceTo(tgt.x, tgt.y);
    hr.shootCd = 1 / rg.rate;
    hr.gunT = 0.3;
    const sp = 900;
    const x = hr.x + hr.fx * 60;
    const y = hr.y + hr.fy * 30;
    const img = this.add.image(x, y - 70, 'bolt_player').setRotation(Math.atan2(hr.fy, hr.fx)).setScale(1.1);
    this.bolts.push({ img, x, y, vx: hr.fx * sp, vy: hr.fy * sp, owner: 'hero', dmg: rg.dmg, life: rg.range / sp, r: 14 });
    const fl = this.add.image(x, y - 70, 'glow').setScale(0.6).setTint(hex(C.cyan)).setBlendMode(Phaser.BlendModes.ADD).setDepth(DEPTH_FX);
    this.tweens.add({ targets: fl, alpha: 0, scale: 0.2, duration: 120, onComplete: () => fl.destroy() });
    sfx.shoot();
  }

  /** Returns true if the hit landed (not blocked / dodged). */
  private hurtHero(dmg: number, sx: number, sy: number, heavy = false, src = '?'): boolean {
    const hr = this.hero;
    if (this.phase === 'won' || this.phase === 'lost') return false;
    if (hr.invuln > 0 || hr.dashT > 0) return false;
    const dx = hr.x - sx;
    const dy = hr.y - sy;
    const l = Math.hypot(dx, dy) || 1;
    if (hr.blocking) {
      hr.shield -= this.blockCost * (heavy ? 1.8 : 1);
      hr.kx += (dx / l) * 260;
      hr.ky += (dy / l) * 260;
      sfx.block();
      this.spark(hr.x + hr.fx * 40, hr.y - 64 + hr.fy * 20, C.cyan);
      this.worldText(hr.x, hr.y - 170, 'BLOCK', C.cyan, 26);
      hr.invuln = 0.25;
      if (hr.shield <= 0) {
        hr.shield = 0;
        hr.shieldBroken = 2;
        hr.blocking = false;
        sfx.deny();
        this.worldText(hr.x, hr.y - 200, 'SHIELD DOWN!', C.red, 26);
      }
      return false;
    }
    if (this.god) {
      this.worldText(hr.x, hr.y - 170, 'GOD', C.purple, 20);
      hr.invuln = 0.6;
      return false;
    }
    hr.hp -= dmg;
    this.stats.hitsTaken++;
    this.stats.hitBy[src] = (this.stats.hitBy[src] ?? 0) + 1;
    hr.invuln = 1.3;
    hr.kx += (dx / l) * 520;
    hr.ky += (dy / l) * 520;
    sfx.hurt();
    this.cameras.main.shake(160, 0.012);
    this.flashRect.setFillStyle(0xff0000, 0.28);
    this.tweens.add({ targets: this.flashRect, fillAlpha: 0, duration: 260 });
    this.freezeMs = 70;
    this.refreshHud();
    if (hr.hp <= 0) this.defeat();
    return true;
  }

  // ---------------------------------------------------------------- enemies

  private hurtEnemy(e: Enemy, dmg: number, kb: number, big = false): void {
    if (e.state === 'dead' || e.state === 'warp') return;
    const hr = this.hero;
    const dmgR = Math.max(1, Math.round(dmg * (0.9 + Math.random() * 0.2)));
    e.hp -= dmgR;
    e.hits++;
    e.flash = 0.08;
    const dx = e.x - hr.x;
    const dy = e.y - hr.y;
    const l = Math.hypot(dx, dy) || 1;
    e.kx += (dx / l) * kb * e.kbMult;
    e.ky += (dy / l) * kb * e.kbMult;
    const hy = e.y - e.hover - e.img.displayHeight * 0.45;
    this.worldText(e.x + Phaser.Math.Between(-16, 16), hy - 40, `${dmgR}`, big ? C.gold : '#ffffff', big ? 40 : 32);
    this.spark(e.x - (dx / l) * e.r * 0.6, hy, big ? C.gold : C.cyan);
    sfx.hit();
    // small enemies flinch, which cancels their wind-up
    if (!e.boss) {
      e.state = 'stun';
      e.t = big ? 0.45 : 0.22;
      e.warn.setVisible(false);
    }
    if (e.hp <= 0) this.killEnemy(e);
  }

  private killEnemy(e: Enemy): void {
    e.state = 'dead';
    this.stats.kills++;
    e.warn.destroy();
    e.bar.destroy();
    const img = e.img;
    const sh = e.shadow;
    this.burst(e.x, e.y - e.hover - 40, e.boss ? 26 : 8, e.kind === 'drone' ? C.steel300 : C.hazard);
    if (e.boss) {
      this.cameras.main.shake(600, 0.02);
      this.cameras.main.flash(200, 255, 255, 255);
      sfx.slam();
      this.freezeMs = 220;
      for (let i = 0; i < 5; i++) this.time.delayedCall(i * 130, () => this.shockRing(e.x + Phaser.Math.Between(-60, 60), e.y + Phaser.Math.Between(-40, 20), 120, C.hazard));
      this.bossBar?.g.destroy();
      this.bossBar?.name.destroy();
      this.bossBar = undefined;
      this.hazards.forEach((hz) => hz.g.destroy());
      this.hazards = [];
      // bosses take their minions down with them
      this.enemies.forEach((o) => {
        if (o !== e && o.state !== 'dead') this.killEnemy(o);
      });
    }
    this.tweens.add({
      targets: img,
      alpha: 0,
      angle: (e.x < this.hero.x ? -1 : 1) * 80,
      y: img.y + (e.hover ? e.hover : -10),
      duration: e.boss ? 900 : 380,
      onComplete: () => img.destroy(),
    });
    this.tweens.add({ targets: sh, alpha: 0, duration: 380, onComplete: () => sh.destroy() });
    if (e.def.credits > 0) this.dropCoins(e.x, e.y, e.def.credits);
    if (e.kind === 'brute') this.dropPickup('crystal', e.x, e.y);
  }

  private toHero(e: Enemy): ToHero {
    const dx = this.hero.x - e.x;
    const dy = this.hero.y - e.y;
    const d = Math.hypot(dx, dy) || 1;
    return { dx, dy, d, ux: dx / d, uy: dy / d };
  }

  private updateEnemy(e: Enemy, dt: number): void {
    if (e.state === 'dead') return;
    e.t -= dt;
    e.cd -= dt;
    e.flash -= dt;
    let vx = 0;
    let vy = 0;
    const th = this.toHero(e);
    const spd = e.def.speed * (e.boss ? 1 + (e.phase - 1) * 0.2 : 1);

    if (e.state === 'warp') {
      if (e.t <= 0) e.state = 'chase';
      this.renderEnemy(e, dt, false);
      return;
    }
    if (this.phase === 'lost' || this.phase === 'won') {
      e.warn.setVisible(false);
      this.renderEnemy(e, dt, false);
      return;
    }
    if (e.state === 'stun') {
      if (e.t <= 0) e.state = 'chase';
    } else {
      switch (e.kind) {
        case 'pirate':
          [vx, vy] = this.aiPirate(e, th, spd);
          break;
        case 'gunner':
          [vx, vy] = this.aiGunner(e, th, spd);
          break;
        case 'drone':
          [vx, vy] = this.aiDrone(e, th, spd, dt);
          break;
        case 'brute':
          [vx, vy] = this.aiBrute(e, th, spd);
          break;
        case 'malakor':
          [vx, vy] = this.aiMalakor(e, th, spd);
          break;
      }
    }
    if ((e.state as EState) === 'dead') return;
    const moving = Math.hypot(vx, vy) > 5;
    e.x += (vx + e.kx) * dt;
    e.y += (vy + e.ky) * dt;
    const damp = Math.pow(0.002, dt);
    e.kx *= damp;
    e.ky *= damp;
    e.x = Phaser.Math.Clamp(e.x, X0 + e.r * 0.8, X1 - e.r * 0.8);
    e.y = Phaser.Math.Clamp(e.y, this.enemyMinY(e), this.arenaBottom(this.waveIx) - 20);
    for (const c of this.crates) this.pushOut(e, c.x, c.y, 50 + e.r * 0.6);
    this.renderEnemy(e, dt, moving);
  }

  /** Lowest y an enemy's feet may go, so its whole sprite stays visible below the HUD. */
  private enemyMinY(e: Enemy): number {
    const visible = Math.max(70, e.img.height * e.scale * 0.92 - e.hover) + (this.bossBar ? 70 : 0);
    return this.arenaTop(this.waveIx) + Math.min(visible, this.arenaH * 0.45);
  }

  private renderEnemy(e: Enemy, dt: number, moving: boolean): void {
    if (moving) e.walkT += dt;
    const hr = this.hero;
    if (e.kind === 'pirate' || e.kind === 'gunner') {
      const f = moving && Math.floor(e.walkT * 6) % 2 ? 1 : 0;
      e.img.setTexture(`enemy_${e.kind}_${f}`);
    }
    if (e.kind !== 'drone' && e.state !== 'charge') e.img.setFlipX(hr.x < e.x);
    const bob = e.kind === 'drone' ? Math.sin(this.clock * 5 + e.id) * 8 : moving ? Math.abs(Math.sin(e.walkT * 12)) * -3 : 0;
    if (!(e.state === 'warp' && e.boss)) e.img.setPosition(e.x, e.y - e.hover + bob);
    e.img.setDepth(e.y);
    e.shadow.setPosition(e.x, e.y).setDepth(e.y - 2);
    if (e.flash > 0) e.img.setTint(0xffffff).setTintMode(Phaser.TintModes.FILL);
    else if (e.state === 'windup' && Math.floor(this.clock * 12) % 2 === 0) e.img.setTint(0xff8a6a).setTintMode(Phaser.TintModes.MULTIPLY);
    else e.img.clearTint().setTintMode(Phaser.TintModes.MULTIPLY);
    const headY = e.y - e.hover - e.img.displayHeight * 0.95;
    e.warn.setPosition(e.x, headY - 24);
    e.bar.clear();
    if (!e.boss && e.hits > 0) {
      const w = 70;
      e.bar.fillStyle(hex(C.ink), 1).fillRoundedRect(e.x - w / 2 - 2, headY - 4, w + 4, 12, 4);
      e.bar.fillStyle(hex(C.red), 1).fillRoundedRect(e.x - w / 2, headY - 2, (w * Math.max(0, e.hp)) / e.maxHp, 8, 3);
    }
  }

  private windup(e: Enemy, t: number, showBang = true): void {
    e.state = 'windup';
    e.t = t;
    if (showBang) {
      e.warn.setVisible(true).setScale(0.3);
      this.tweens.add({ targets: e.warn, scale: 1, duration: 160, ease: 'Back.easeOut' });
    }
  }

  private aiPirate(e: Enemy, th: ToHero, spd: number): [number, number] {
    switch (e.state) {
      case 'windup':
        if (e.t <= 0) {
          e.warn.setVisible(false);
          e.state = 'recover';
          e.t = 0.55;
          e.cd = 1.1 + Math.random() * 0.8;
          e.kx += th.ux * 320;
          e.ky += th.uy * 320;
          const a = Math.atan2(th.uy, th.ux);
          const sl = this.add.image(e.x + th.ux * 40, e.y - 60 + th.uy * 30, 'slash').setRotation(a + Math.PI / 4).setScale(0.5).setTint(hex(C.red)).setDepth(e.y + 5);
          this.tweens.add({ targets: sl, alpha: 0, duration: 160, onComplete: () => sl.destroy() });
          sfx.swing();
          if (th.d < 108 + e.r * 0.2) this.hurtHero(1, e.x, e.y, false, 'pirate');
        }
        return [0, 0];
      case 'recover':
        if (e.t <= 0) e.state = 'chase';
        return [-th.ux * spd * 0.3, -th.uy * spd * 0.3];
      default: {
        e.state = 'chase';
        if (th.d < 82 + e.r * 0.2 && e.cd <= 0) {
          this.windup(e, 0.55);
          return [0, 0];
        }
        if (th.d > 70) return [th.ux * spd, th.uy * spd];
        return [0, 0];
      }
    }
  }

  private aiGunner(e: Enemy, th: ToHero, spd: number): [number, number] {
    switch (e.state) {
      case 'windup':
        if (e.t <= 0) {
          e.warn.setVisible(false);
          e.state = 'recover';
          e.t = 0.35;
          e.cd = 1.9 + Math.random() * 1.0;
          this.enemyBolt(e.x + th.ux * 40, e.y + th.uy * 20, th.ux, th.uy, 360);
        }
        return [0, 0];
      case 'recover':
        if (e.t <= 0) e.state = 'chase';
        return [0, 0];
      default: {
        e.state = 'chase';
        if (e.cd <= 0 && th.d < 560) {
          this.windup(e, 0.65);
          return [0, 0];
        }
        if (th.d < 260) return [-th.ux * spd, -th.uy * spd];
        if (th.d > 420) return [th.ux * spd, th.uy * spd];
        const side = e.id % 2 ? 1 : -1;
        return [-th.uy * spd * 0.6 * side, th.ux * spd * 0.6 * side];
      }
    }
  }

  private aiDrone(e: Enemy, th: ToHero, spd: number, dt: number): [number, number] {
    switch (e.state) {
      case 'windup':
        if (e.t <= 0) {
          e.warn.setVisible(false);
          e.state = 'charge';
          e.t = 0.45;
          e.tx = th.ux;
          e.ty = th.uy;
          sfx.dash();
        }
        return [0, 0];
      case 'charge': {
        if (Phaser.Math.Distance.Between(e.x, e.y, this.hero.x, this.hero.y) < e.r + 34) {
          const blocked = this.hero.blocking;
          if (this.hurtHero(1, e.x, e.y, false, 'drone') || blocked) {
            e.state = 'recover';
            e.t = 0.7;
            e.kx = -e.tx * 300;
            e.ky = -e.ty * 300;
            return [0, 0];
          }
        }
        if (e.t <= 0) {
          e.state = 'recover';
          e.t = 0.6;
        }
        return [e.tx * 560, e.ty * 560];
      }
      case 'recover':
        if (e.t <= 0) {
          e.state = 'chase';
          e.cd = 1.8 + Math.random() * 1.4;
        }
        return [0, 0];
      default: {
        e.state = 'chase';
        e.orbit += dt * 1.1 * (e.id % 2 ? 1 : -1);
        const tx = this.hero.x + Math.cos(e.orbit) * 230;
        const ty = this.hero.y + Math.sin(e.orbit) * 170;
        const dx = tx - e.x;
        const dy = ty - e.y;
        const l = Math.hypot(dx, dy) || 1;
        if (e.cd <= 0 && th.d < 380) {
          this.windup(e, 0.55);
          return [0, 0];
        }
        const k = Math.min(1, l / 60);
        return [(dx / l) * spd * k, (dy / l) * spd * k];
      }
    }
  }

  private aiBrute(e: Enemy, th: ToHero, spd: number): [number, number] {
    switch (e.state) {
      case 'windup':
        if (e.t <= 0) {
          this.tweens.add({ targets: e.img, scaleY: e.scale, duration: 80 });
          if (e.tx === 0 && e.ty === 0) {
            e.state = 'recover';
            e.t = 0.9;
            e.cd = 1.4;
          } else {
            e.state = 'charge';
            e.t = 0.75;
            sfx.dash();
          }
        }
        return [0, 0];
      case 'charge': {
        if (Phaser.Math.Distance.Between(e.x, e.y, this.hero.x, this.hero.y) < e.r + 36) this.hurtHero(1, e.x, e.y, true, 'charge');
        const nearWall = e.x <= X0 + e.r || e.x >= X1 - e.r || e.y <= this.enemyMinY(e) + 10 || e.y >= this.arenaBottom(this.waveIx) - 30;
        if (e.t <= 0 || (nearWall && e.t < 0.6)) {
          e.state = 'recover';
          e.t = 1.3; // dizzy: free hits
          e.cd = 1.2;
          if (nearWall) {
            this.cameras.main.shake(200, 0.01);
            sfx.slam();
            this.worldText(e.x, e.y - 260, 'DIZZY!', C.hazard, 30);
          }
          return [0, 0];
        }
        return [e.tx * 640, e.ty * 640];
      }
      case 'recover':
        if (e.t <= 0) e.state = 'chase';
        return [0, 0];
      default: {
        e.state = 'chase';
        if (e.cd <= 0) {
          if (th.d < 230 || e.attackIx % 2 === 0) {
            e.attackIx++;
            this.windup(e, 1.0, false);
            e.tx = 0;
            e.ty = 0;
            this.addHazard({ kind: 'ring', x: e.x, y: e.y, r: 190, t: 1.0 });
            this.tweens.add({ targets: e.img, scaleY: e.scale * 1.12, duration: 900 });
          } else {
            e.attackIx++;
            this.windup(e, 0.8, false);
            e.tx = th.ux;
            e.ty = th.uy;
            e.img.setFlipX(th.ux < 0);
            this.addHazard({ kind: 'line', x: e.x, y: e.y, r: 620, ang: Math.atan2(th.uy, th.ux), w: e.r * 2, t: 0.8, hurts: false });
          }
          sfx.warn();
          return [0, 0];
        }
        return th.d > 120 ? [th.ux * spd, th.uy * spd] : [0, 0];
      }
    }
  }

  private aiMalakor(e: Enemy, th: ToHero, spd: number): [number, number] {
    const frac = e.hp / e.maxHp;
    const want = frac > 0.66 ? 1 : frac > 0.33 ? 2 : 3;
    if (want > e.phase) {
      e.phase = want;
      this.banner(want === 2 ? 'MALAKOR IS ANGRY!' : 'FINAL FURY!', 'He calls for backup!', C.red);
      this.cameras.main.shake(400, 0.015);
      sfx.slam();
      this.spawnEnemy('pirate');
      this.spawnEnemy(want === 3 ? 'drone' : 'pirate');
    }
    const cdBase = e.phase === 1 ? 1.6 : e.phase === 2 ? 1.2 : 0.9;
    switch (e.state) {
      case 'windup':
        if (e.t <= 0) {
          if (e.tx === 1) {
            const shots = e.phase === 1 ? 3 : e.phase === 2 ? 5 : 7;
            const fire = () => {
              const t2 = this.toHero(e);
              const base = Math.atan2(t2.uy, t2.ux);
              for (let i = 0; i < shots; i++) {
                const a = base + ((i - (shots - 1) / 2) * Phaser.Math.DegToRad(64)) / (shots - 1);
                this.enemyBolt(e.x + (t2.ux < 0 ? -90 : 90), e.y, Math.cos(a), Math.sin(a), 270);
              }
            };
            fire();
            if (e.phase >= 2) this.time.delayedCall(500, () => (e.state as EState) !== 'dead' && this.phase === 'fight' && fire());
          }
          e.state = 'recover';
          e.t = 0.5;
          e.cd = cdBase;
        }
        return [0, 0];
      case 'recover':
        if (e.t <= 0) e.state = 'chase';
        return [0, 0];
      default: {
        e.state = 'chase';
        if (e.cd <= 0) {
          const kinds = ['slam', 'cleaver', 'volley'] as const;
          let k: (typeof kinds)[number] = kinds[e.attackIx % 3] ?? 'slam';
          if (k === 'cleaver' && th.d > 360) k = 'volley';
          e.attackIx++;
          e.tx = 0;
          if (k === 'slam') {
            const tt = e.phase === 3 ? 0.9 : 1.1;
            const b = this.moveBounds();
            for (let i = 0; i < e.phase; i++) {
              const ox = i === 0 ? 0 : Phaser.Math.Between(-200, 200);
              const oy = i === 0 ? 0 : Phaser.Math.Between(-150, 150);
              this.addHazard({ kind: 'ring', x: Phaser.Math.Clamp(this.hero.x + ox, b.minX, b.maxX), y: Phaser.Math.Clamp(this.hero.y + oy, b.minY, b.maxY), r: 140, t: tt + i * 0.15 });
            }
            this.windup(e, tt, false);
            this.tweens.add({ targets: e.img, y: e.img.y - 30, yoyo: true, duration: tt * 500 });
          } else if (k === 'cleaver') {
            this.addHazard({ kind: 'wedge', x: e.x, y: e.y, r: 300, ang: Math.atan2(th.uy, th.ux), spread: 45, t: 1.1 });
            this.windup(e, 1.1, false);
          } else {
            this.windup(e, 0.6, false);
            e.tx = 1; // volley
            const gl = this.add.image(e.x + (th.ux < 0 ? -90 : 90), e.y - 210, 'glow').setTint(hex(C.red)).setBlendMode(Phaser.BlendModes.ADD).setDepth(DEPTH_FX).setScale(0.3);
            this.tweens.add({ targets: gl, scale: 1.3, alpha: 0.2, duration: 600, onComplete: () => gl.destroy() });
          }
          sfx.warn();
          return [0, 0];
        }
        if (th.d > 260) return [th.ux * spd, th.uy * spd];
        if (th.d < 170) return [-th.ux * spd * 0.6, -th.uy * spd * 0.6];
        return [-th.uy * spd * 0.4, th.ux * spd * 0.4];
      }
    }
  }

  private separate(): void {
    const list = this.enemies.filter((e) => e.state !== 'dead' && e.state !== 'warp' && e.state !== 'charge');
    for (let i = 0; i < list.length; i++)
      for (let j = i + 1; j < list.length; j++) {
        const a = list[i]!;
        const b = list[j]!;
        if (a.kind === 'drone' || b.kind === 'drone') continue;
        const dx = b.x - a.x;
        const dy = b.y - a.y;
        const d = Math.hypot(dx, dy) || 0.01;
        const min = (a.r + b.r) * 0.9;
        if (d < min) {
          const push = (min - d) / 2;
          const wa = a.boss ? 0.1 : 1;
          const wb = b.boss ? 0.1 : 1;
          a.x -= (dx / d) * push * wa;
          a.y -= (dy / d) * push * wa;
          b.x += (dx / d) * push * wb;
          b.y += (dy / d) * push * wb;
        }
      }
    for (const e of list) {
      if (e.kind === 'drone') continue;
      const dx = e.x - this.hero.x;
      const dy = e.y - this.hero.y;
      const d = Math.hypot(dx, dy) || 0.01;
      const min = e.r + 24;
      if (d < min) {
        e.x += (dx / d) * (min - d);
        e.y += (dy / d) * (min - d);
      }
    }
  }

  // ---------------------------------------------------------------- bolts & hazards

  private enemyBolt(x: number, y: number, ux: number, uy: number, sp: number): void {
    const img = this.add.image(x, y - 70, 'bolt_enemy').setScale(0.9);
    this.bolts.push({ img, x, y, vx: ux * sp, vy: uy * sp, owner: 'enemy', dmg: 1, life: 3, r: 16 });
    sfx.enemyShoot();
  }

  private updateBolts(dt: number): void {
    const keep: Bolt[] = [];
    const top = this.arenaTop(this.waveIx) - 40;
    for (const b of this.bolts) {
      b.x += b.vx * dt;
      b.y += b.vy * dt;
      b.life -= dt;
      b.img.setPosition(b.x, b.y - 70).setDepth(b.y + 3);
      if (b.owner === 'enemy') b.img.rotation += dt * 10;
      let dead = b.life <= 0 || b.x < X0 - 20 || b.x > X1 + 20 || b.y < top || b.y > this.arenaBottom(this.waveIx) + 40;
      if (!dead && b.owner === 'hero') {
        for (const e of this.enemies) {
          if (e.state === 'warp' || e.state === 'dead') continue;
          if (Phaser.Math.Distance.Between(b.x, b.y, e.x, e.y) < e.r + b.r + (e.hover ? 20 : 0)) {
            this.hurtEnemy(e, b.dmg, 120);
            dead = true;
            break;
          }
        }
        if (!dead)
          for (const c of [...this.crates])
            if (Phaser.Math.Distance.Between(b.x, b.y, c.x, c.y) < 50) {
              this.hitCrate(c);
              dead = true;
              break;
            }
      } else if (!dead && b.owner === 'enemy' && this.hero.dashT <= 0) {
        if (Phaser.Math.Distance.Between(b.x, b.y, this.hero.x, this.hero.y) < 30 + b.r) {
          this.hurtHero(b.dmg, b.x - b.vx * 0.1, b.y - b.vy * 0.1, false, 'bolt');
          dead = true;
        }
      }
      if (dead) {
        this.spark(b.x, b.y - 70, b.owner === 'hero' ? C.cyan : C.red, 0.5);
        b.img.destroy();
      } else keep.push(b);
    }
    this.bolts = keep;
  }

  private addHazard(o: { kind: Hazard['kind']; x: number; y: number; r: number; t: number; ang?: number; spread?: number; w?: number; hurts?: boolean }): void {
    const g = this.add.graphics().setDepth(-500);
    this.hazards.push({ kind: o.kind, x: o.x, y: o.y, r: o.r, ang: o.ang ?? 0, spread: o.spread ?? 0, w: o.w ?? 0, t: o.t, total: o.t, g, hurts: o.hurts ?? true });
  }

  private inHazard(hz: Hazard, x: number, y: number, pad = 0): boolean {
    const dx = x - hz.x;
    const dy = y - hz.y;
    if (hz.kind === 'ring') {
      const rx = hz.r + pad;
      const ry = hz.r * 0.8 + pad;
      return (dx * dx) / (rx * rx) + (dy * dy) / (ry * ry) <= 1;
    }
    if (hz.kind === 'wedge') {
      const d = Math.hypot(dx, dy);
      if (d > hz.r + pad) return false;
      if (d < 60) return true;
      const a = Phaser.Math.Angle.Wrap(Math.atan2(dy, dx) - hz.ang);
      return Math.abs(a) <= Phaser.Math.DegToRad(hz.spread) + pad / Math.max(d, 1);
    }
    const ux = Math.cos(hz.ang);
    const uy = Math.sin(hz.ang);
    const along = dx * ux + dy * uy;
    const across = Math.abs(-dx * uy + dy * ux);
    return along > -20 && along < hz.r && across < hz.w / 2 + pad;
  }

  private updateHazards(dt: number): void {
    const keep: Hazard[] = [];
    for (const hz of this.hazards) {
      hz.t -= dt;
      const p = Phaser.Math.Clamp(1 - hz.t / hz.total, 0, 1);
      const g = hz.g;
      g.clear();
      const pulse = 0.55 + Math.sin(this.clock * 20) * 0.25;
      if (hz.kind === 'ring') {
        g.fillStyle(hex(C.red), 0.16).fillEllipse(hz.x, hz.y, hz.r * 2, hz.r * 1.6);
        g.fillStyle(hex(C.red), 0.35).fillEllipse(hz.x, hz.y, hz.r * 2 * p, hz.r * 1.6 * p);
        g.lineStyle(6, hex(C.red), pulse + 0.2).strokeEllipse(hz.x, hz.y, hz.r * 2, hz.r * 1.6);
      } else if (hz.kind === 'wedge') {
        const s = Phaser.Math.DegToRad(hz.spread);
        g.fillStyle(hex(C.red), 0.16).slice(hz.x, hz.y, hz.r, hz.ang - s, hz.ang + s, false).fillPath();
        g.fillStyle(hex(C.red), 0.35).slice(hz.x, hz.y, hz.r * p, hz.ang - s, hz.ang + s, false).fillPath();
        g.lineStyle(6, hex(C.red), pulse + 0.2).slice(hz.x, hz.y, hz.r, hz.ang - s, hz.ang + s, false).strokePath();
      } else {
        const ux = Math.cos(hz.ang);
        const uy = Math.sin(hz.ang);
        const nx = -uy * (hz.w / 2);
        const ny = ux * (hz.w / 2);
        const ex = hz.x + ux * hz.r;
        const ey = hz.y + uy * hz.r;
        g.fillStyle(hex(C.red), 0.12 + p * 0.25);
        g.fillPoints([
          new Phaser.Math.Vector2(hz.x + nx, hz.y + ny),
          new Phaser.Math.Vector2(ex + nx, ey + ny),
          new Phaser.Math.Vector2(ex - nx, ey - ny),
          new Phaser.Math.Vector2(hz.x - nx, hz.y - ny),
        ], true);
        g.lineStyle(4, hex(C.red), pulse);
        g.lineBetween(hz.x + nx, hz.y + ny, ex + nx, ey + ny).lineBetween(hz.x - nx, hz.y - ny, ex - nx, ey - ny);
      }
      if (hz.t <= 0) {
        if (hz.hurts) {
          if (this.inHazard(hz, this.hero.x, this.hero.y)) this.hurtHero(1, hz.x, hz.y, true, hz.kind);
          if (hz.kind === 'ring') {
            this.shockRing(hz.x, hz.y, hz.r, C.hazard);
            this.burst(hz.x, hz.y, 6, C.hazard);
          } else {
            const sl = this.add
              .image(hz.x + Math.cos(hz.ang) * hz.r * 0.5, hz.y - 60 + Math.sin(hz.ang) * hz.r * 0.4, 'slash')
              .setRotation(hz.ang + Math.PI / 4)
              .setScale(2)
              .setTint(hex(C.red))
              .setDepth(DEPTH_FX - 1);
            this.tweens.add({ targets: sl, alpha: 0, duration: 250, onComplete: () => sl.destroy() });
          }
          sfx.slam();
          this.cameras.main.shake(140, 0.008);
        }
        g.destroy();
      } else keep.push(hz);
    }
    this.hazards = keep;
  }

  // ---------------------------------------------------------------- pickups & crates

  private hitCrate(c: Crate, smash = false): void {
    c.hp -= smash ? 2 : 1;
    sfx.crate();
    this.spark(c.x, c.y - 40, C.hazard, 0.7);
    this.tweens.add({ targets: c.img, angle: { from: -8, to: 0 }, duration: 120 });
    if (c.hp > 0) return;
    this.crates = this.crates.filter((o) => o !== c);
    this.burst(c.x, c.y - 30, 10, C.rust);
    c.img.destroy();
    c.shadow.destroy();
    this.dropCoins(c.x, c.y, Phaser.Math.Between(12, 22));
    if (Math.random() < 0.4) this.dropPickup('part', c.x, c.y, 1, PART_IDS[Phaser.Math.Between(0, PART_IDS.length - 1)]);
    if (this.hero.hp < this.hero.maxHp && Math.random() < 0.6) this.dropPickup('heart', c.x, c.y);
    if (Math.random() < 0.15) this.dropPickup('crystal', c.x, c.y);
  }

  private vacuum(): void {
    for (const p of this.pickups) if (p.kind !== 'cell1' && p.kind !== 'cell5') p.life = -999;
  }

  private updatePickups(dt: number): void {
    const hr = this.hero;
    const keep: Pickup[] = [];
    for (const p of this.pickups) {
      p.age += dt;
      const cell = p.kind === 'cell1' || p.kind === 'cell5';
      if (cell) p.life -= dt;
      if (p.age < 0.5) {
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.vx *= Math.pow(0.02, dt);
        p.vy *= Math.pow(0.02, dt);
        const b = this.moveBounds();
        p.x = Phaser.Math.Clamp(p.x, b.minX, b.maxX);
        p.y = Phaser.Math.Clamp(p.y, b.minY, b.maxY);
      }
      const dx = hr.x - p.x;
      const dy = hr.y - p.y;
      const d = Math.hypot(dx, dy);
      const magnet = !cell && p.age > 0.5 && (d < 170 || p.life === -999 || this.phase === 'won');
      if (magnet) {
        const sp = Math.max(500, 1400 - d);
        p.x += (dx / (d || 1)) * Math.min(d, sp * dt);
        p.y += (dy / (d || 1)) * Math.min(d, sp * dt);
      }
      const hop = p.age < 0.5 ? -Math.sin((p.age / 0.5) * Math.PI) * 50 : cell ? -8 - Math.sin(this.clock * 4) * 6 : 0;
      p.img.setPosition(p.x, p.y + hop).setDepth(p.y);
      p.glow?.setPosition(p.x, p.y - 30).setDepth(p.y - 1);
      if (cell && p.life < 2) p.img.setAlpha(Math.floor(this.clock * 10) % 2 === 0 ? 1 : 0.25);
      const d2 = Math.hypot(hr.x - p.x, hr.y - p.y);
      if (d2 < (cell ? 60 : 44) && (p.age > 0.45 || cell) && this.phase !== 'lost') {
        this.collect(p);
        continue;
      }
      if (cell && p.life <= 0) {
        const targets = p.glow ? [p.img, p.glow] : [p.img];
        this.tweens.add({ targets, alpha: 0, scale: 0, duration: 200, onComplete: () => targets.forEach((o) => o.destroy()) });
        continue;
      }
      keep.push(p);
    }
    this.pickups = keep;
  }

  private collect(p: Pickup): void {
    const hr = this.hero;
    p.img.destroy();
    p.glow?.destroy();
    switch (p.kind) {
      case 'coin':
        this.loot.credits += p.value;
        sfx.coin();
        this.worldText(hr.x + 30, hr.y - 150, `+${p.value}`, C.gold, 24);
        break;
      case 'cell1':
      case 'cell5': {
        const before = hr.special;
        hr.special = Math.min(SPECIAL_MAX, hr.special + p.value);
        sfx.pickup();
        this.worldText(hr.x, hr.y - 170, `+${p.value} ⚡`, p.kind === 'cell5' ? C.cyan : C.gold, 34);
        if (before < SPECIAL_MAX && hr.special >= SPECIAL_MAX) this.banner('SUPER READY!', 'Press ATTACK for a spin blast', C.cyan);
        break;
      }
      case 'heart':
        hr.hp = Math.min(hr.maxHp, hr.hp + 1);
        sfx.pickup();
        this.worldText(hr.x, hr.y - 170, '+1 ♥', C.red, 32);
        break;
      case 'crystal':
        this.loot.crystals += 1;
        sfx.pickup();
        this.worldText(hr.x, hr.y - 170, '+1 crystal', C.purple, 28);
        break;
      case 'part':
        if (p.partId) {
          this.loot.parts.push(p.partId);
          this.worldText(hr.x, hr.y - 170, itemDef(p.partId).name, C.green, 26);
        }
        sfx.pickup();
        break;
    }
    this.refreshHud();
  }

  // ---------------------------------------------------------------- fx helpers

  private worldText(x: number, y: number, text: string, color: string, size: number): void {
    const t = this.add.text(x, y, text, { ...textStyle(size, color), fontFamily: FONT_UI, stroke: C.ink, strokeThickness: 6 }).setOrigin(0.5).setDepth(DEPTH_FX + 50);
    this.tweens.add({ targets: t, y: y - 60, alpha: { from: 1, to: 0 }, duration: 750, ease: 'Quad.easeOut', onComplete: () => t.destroy() });
  }

  private spark(x: number, y: number, color: string, scale = 1): void {
    const s = this.add.image(x, y, 'spark').setScale(0.4 * scale).setDepth(DEPTH_FX).setTint(hex(color)).setAngle(Math.random() * 360);
    this.tweens.add({ targets: s, scale: 1.1 * scale, alpha: 0, angle: s.angle + 60, duration: 180, onComplete: () => s.destroy() });
  }

  private burst(x: number, y: number, n: number, color: string): void {
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2;
      const d = 40 + Math.random() * 80;
      const s = this.add.image(x, y, 'spark').setScale(0.25 + Math.random() * 0.25).setDepth(DEPTH_FX).setTint(hex(color));
      this.tweens.add({ targets: s, x: x + Math.cos(a) * d, y: y + Math.sin(a) * d * 0.7, alpha: 0, angle: 200, duration: 350 + Math.random() * 200, onComplete: () => s.destroy() });
    }
  }

  private shockRing(x: number, y: number, r: number, color: string): void {
    const g = this.add.graphics().setDepth(y + 1);
    const o = { p: 0 };
    this.tweens.add({
      targets: o,
      p: 1,
      duration: 300,
      onUpdate: () => {
        g.clear();
        g.lineStyle(10 * (1 - o.p) + 2, hex(color), 1 - o.p).strokeEllipse(x, y, r * 2 * o.p, r * 1.6 * o.p);
      },
      onComplete: () => g.destroy(),
    });
  }

  private banner(title: string, sub: string, color: string): void {
    const y = HUD_TOP + 170;
    const t = this.add.text(W / 2, y, title, { ...titleStyle(76, color), stroke: C.ink, strokeThickness: 12 }).setOrigin(0.5).setScrollFactor(0).setDepth(DEPTH_HUD + 20);
    const parts: Phaser.GameObjects.Text[] = [t];
    if (sub) parts.push(this.add.text(W / 2, y + 62, sub, { ...textStyle(26), stroke: C.ink, strokeThickness: 6 }).setOrigin(0.5).setScrollFactor(0).setDepth(DEPTH_HUD + 20));
    t.setScale(2.2).setAlpha(0);
    this.tweens.add({ targets: t, scale: 1, alpha: 1, duration: 220, ease: 'Back.easeOut' });
    this.tweens.add({ targets: parts, alpha: 0, y: '-=40', delay: 1100, duration: 350, onComplete: () => parts.forEach((o) => o.destroy()) });
  }

  // ---------------------------------------------------------------- boss bar

  private makeBossBar(e: Enemy, name: string, segs: number): void {
    const g = this.add.graphics().setScrollFactor(0).setDepth(DEPTH_HUD + 2);
    const t = this.add.text(W / 2, HUD_TOP - 2, name, { ...titleStyle(30, C.red), stroke: C.ink, strokeThickness: 6 }).setOrigin(0.5, 0).setScrollFactor(0).setDepth(DEPTH_HUD + 3);
    this.bossBar = { g, name: t, enemy: e, segs };
    this.drawBossBar();
  }

  private drawBossBar(): void {
    const bb = this.bossBar;
    if (!bb) return;
    const g = bb.g;
    g.clear();
    const x = 90;
    const y = HUD_TOP + 38;
    const w = W - 180;
    const hgt = 26;
    g.fillStyle(hex(C.ink), 1).fillRoundedRect(x - 5, y - 5, w + 10, hgt + 10, 8);
    g.fillStyle(hex(C.steel800), 1).fillRect(x, y, w, hgt);
    const frac = Math.max(0, bb.enemy.hp) / bb.enemy.maxHp;
    const sw = w / bb.segs;
    for (let i = 0; i < bb.segs; i++) {
      const segFrac = Phaser.Math.Clamp(frac * bb.segs - i, 0, 1);
      if (segFrac > 0) {
        g.fillStyle(hex(C.redDeep), 1).fillRect(x + i * sw + 2, y + 2, (sw - 4) * segFrac, hgt - 4);
        g.fillStyle(hex(C.red), 1).fillRect(x + i * sw + 2, y + 2, (sw - 4) * segFrac, (hgt - 4) * 0.55);
      }
      if (i > 0) g.fillStyle(hex(C.ink), 1).fillRect(x + i * sw - 2, y - 2, 4, hgt + 4);
    }
  }

  // ---------------------------------------------------------------- end states

  private pause(): void {
    if (this.paused || this.phase === 'won' || this.phase === 'lost') return;
    this.paused = true;
    this.controls.enabled = false;
    this.controls.releaseAll();
    this.tweens.pauseAll();
    const root = this.add.container(0, 0).setScrollFactor(0).setDepth(DEPTH_HUD + 100);
    const h = H(this);
    root.add(this.add.rectangle(W / 2, h / 2, W, h, 0x000000, 0.65).setInteractive());
    const pw = 560;
    const ph = 420;
    const p = panel(this, W / 2 - pw / 2, h / 2 - ph / 2, pw, ph, { title: 'PAUSED' });
    root.add(p);
    p.add(this.add.text(pw / 2, 80, 'Quitting loses the loot\nfrom this fight.', textStyle(26, '#ffffff', { align: 'center' })).setOrigin(0.5, 0));
    p.add(
      button(this, pw / 2, 230, 360, 80, 'RESUME', 'green', () => {
        root.destroy();
        this.paused = false;
        this.tweens.resumeAll();
        this.controls.enabled = true;
      }),
    );
    p.add(
      button(this, pw / 2, 336, 360, 70, 'QUIT TO MAP', 'red', () => {
        this.tweens.resumeAll();
        this.scene.start('map');
      }),
    );
    pinToScreen(root);
  }

  private victory(): void {
    this.phase = 'won';
    this.controls.enabled = false;
    this.controls.releaseAll();
    this.hero.blocking = false;
    sfx.win();
    this.banner(this.stage.type === 'final_boss' ? 'VICTORY!' : 'STAGE CLEAR!', '', C.gold);
    this.time.delayedCall(1700, () => {
      const firstFinal = this.stage.type === 'final_boss' && !game.state.completedStages.includes(this.stage.id);
      const sum = completeStage(game.state, this.stage.id, this.loot);
      game.save();
      this.showSummary(sum, firstFinal);
    });
  }

  private showSummary(sum: StageClearSummary, firstFinal: boolean): void {
    const h = H(this);
    const root = this.add.container(0, 0).setScrollFactor(0).setDepth(DEPTH_HUD + 100);
    root.add(this.add.rectangle(W / 2, h / 2, W, h, 0x000000, 0.7).setInteractive());
    const pw = 620;
    const ph = 640 + (firstFinal ? 80 : 0) + (sum.items.length ? 120 : 0);
    const p = panel(this, W / 2 - pw / 2, h / 2 - ph / 2, pw, ph, { title: firstFinal ? 'SECTOR SAVED!' : 'VICTORY!' });
    root.add(p);
    const glow = this.add.image(pw / 2, 120, 'glow').setScale(2).setTint(hex(C.gold)).setAlpha(0.5).setBlendMode(Phaser.BlendModes.ADD);
    const hero = this.add.image(pw / 2, 190, 'hero_0').setOrigin(0.5, 1).setScale(0.9);
    p.add([glow, hero]);
    for (let i = 0; i < 3; i++) {
      const st = this.add.image(pw / 2 + (i - 1) * 90, 236 - (i === 1 ? 16 : 0), 'ic_star').setScale(0);
      p.add(st);
      this.tweens.add({ targets: st, scale: i === 1 ? 0.8 : 0.65, delay: 200 + i * 180, duration: 300, ease: 'Back.easeOut', onStart: () => sfx.coin() });
    }
    let y = 300;
    if (firstFinal) {
      p.add(this.add.text(pw / 2, y, 'Overlord Malakor is defeated!\nThe sector is safe. You are a hero!', textStyle(24, C.gold, { align: 'center' })).setOrigin(0.5, 0));
      y += 84;
    } else if (!sum.firstClear) {
      p.add(this.add.text(pw / 2, y, 'Replay reward (half)', textStyle(20, C.steel200)).setOrigin(0.5, 0));
      y += 34;
    }
    const row = (icon: string, text: string, color: string) => {
      p.add(this.add.image(pw / 2 - 150, y + 24, icon).setDisplaySize(44, 44));
      p.add(this.add.text(pw / 2 - 110, y + 24, text, textStyle(30, color)).setOrigin(0, 0.5));
      y += 60;
    };
    row('coin', `+${sum.credits} credits`, C.gold);
    if (sum.crystals) row('crystal', `+${sum.crystals} crystals`, C.purple);
    if (sum.items.length) {
      p.add(this.add.text(pw / 2, y + 6, 'NEW ITEMS', textStyle(20, C.green)).setOrigin(0.5, 0));
      y += 36;
      const shown = sum.items.slice(0, 6);
      shown.forEach((id, i) => {
        const img = this.add.image(pw / 2 + (i - (shown.length - 1) / 2) * 84, y + 36, `item_${id}`);
        img.setScale(Math.min(70 / img.width, 70 / img.height));
        p.add(img);
      });
      y += 84;
    }
    if (sum.soldForSpace.length) {
      p.add(this.add.text(pw / 2, y, `Backpack full: sold ${sum.soldForSpace.length} item(s) for credits`, textStyle(18, C.steel200)).setOrigin(0.5, 0));
    }
    const nextId = STAGE_ORDER[STAGE_ORDER.indexOf(this.stage.id) + 1];
    p.add(
      button(this, pw / 2, ph - 70, 380, 84, 'CONTINUE', 'green', () => {
        if (nextId) this.registry.set('mapSelected', nextId);
        this.scene.start('map');
      }, { fontSize: 36 }),
    );
    pinToScreen(root);
    root.setAlpha(0);
    this.tweens.add({ targets: root, alpha: 1, duration: 200 });
  }

  private defeat(): void {
    this.phase = 'lost';
    this.controls.enabled = false;
    this.controls.releaseAll();
    const hr = this.hero;
    hr.blocking = false;
    hr.weapon?.setVisible(false);
    hr.gun?.setVisible(false);
    hr.shieldImg?.setVisible(false);
    hr.aura.clear();
    hr.img.setAlpha(1);
    sfx.lose();
    this.tweens.add({ targets: hr.img, angle: hr.img.flipX ? 90 : -90, y: hr.y - 20, duration: 400, ease: 'Quad.easeIn' });
    this.cameras.main.shake(300, 0.015);
    this.time.delayedCall(1200, () => this.showDefeat());
  }

  private showDefeat(): void {
    const h = H(this);
    const root = this.add.container(0, 0).setScrollFactor(0).setDepth(DEPTH_HUD + 100);
    root.add(this.add.rectangle(W / 2, h / 2, W, h, 0x000000, 0.7).setInteractive());
    const pw = 600;
    const ph = 560;
    const p = panel(this, W / 2 - pw / 2, h / 2 - ph / 2, pw, ph, { title: 'KNOCKED OUT!' });
    root.add(p);
    p.add(this.add.image(pw / 2, 150, 'hero_portrait').setScale(1.1).setTint(0xb0b0b0));
    const lost = this.loot.credits + this.loot.parts.length + this.loot.crystals;
    const msg = lost ? "You dropped this fight's loot.\nYour backpack and gear are safe!" : 'Your backpack and gear are safe!';
    p.add(this.add.text(pw / 2, 240, msg, textStyle(24, '#ffffff', { align: 'center' })).setOrigin(0.5, 0));
    p.add(this.add.text(pw / 2, 320, 'Tip: hold BLOCK when you see a "!"\nand DASH out of red circles.', textStyle(20, C.cyan, { align: 'center' })).setOrigin(0.5, 0));
    p.add(button(this, pw / 2 - 140, ph - 74, 250, 84, 'RETRY', 'green', () => this.scene.restart({ stageId: this.stage.id }), { fontSize: 34 }));
    p.add(button(this, pw / 2 + 140, ph - 74, 250, 84, 'MAP', 'blue', () => this.scene.start('map'), { fontSize: 34 }));
    pinToScreen(root);
    root.setAlpha(0);
    this.tweens.add({ targets: root, alpha: 1, duration: 200 });
  }

  // ---------------------------------------------------------------- test bot

  /** Simple autoplayer used by the automated playtests (?bot). */
  private botInput(): BattleInput {
    const hr = this.hero;
    const inp: BattleInput = { mx: 0, my: 0, attack: false, block: false, dash: false, shoot: false };
    const go = (x: number, y: number) => {
      const dx = x - hr.x;
      const dy = y - hr.y;
      const l = Math.hypot(dx, dy);
      if (l > 8) {
        inp.mx = dx / l;
        inp.my = dy / l;
      }
    };
    // 1) get out of telegraphed danger
    for (const hz of this.hazards) {
      if (!this.inHazard(hz, hr.x, hr.y, 40)) continue;
      let ax = hr.x - hz.x;
      let ay = hr.y - hz.y;
      if (hz.kind !== 'ring') {
        ax = -Math.sin(hz.ang);
        ay = Math.cos(hz.ang);
        if ((hr.x - hz.x) * ax + (hr.y - hz.y) * ay < 0) {
          ax = -ax;
          ay = -ay;
        }
      }
      const l = Math.hypot(ax, ay) || 1;
      inp.mx = ax / l;
      inp.my = ay / l;
      if (hz.t < 0.45 && hr.dashCd <= 0) inp.dash = true;
      return inp;
    }
    // 2) block incoming
    const threat =
      this.bolts.some((b) => b.owner === 'enemy' && Phaser.Math.Distance.Between(b.x, b.y, hr.x, hr.y) < 160) ||
      this.enemies.some((e) => (e.state === 'windup' || e.state === 'charge') && !e.boss && Phaser.Math.Distance.Between(e.x, e.y, hr.x, hr.y) < 170 + e.r);
    if (threat && this.blockCost && hr.shieldBroken <= 0 && hr.shield > this.blockCost) {
      inp.block = true;
      return inp;
    }
    // 3) fight nearest enemy
    let target: Enemy | null = null;
    let bd = Infinity;
    for (const e of this.enemies) {
      if (e.state === 'dead' || e.state === 'warp') continue;
      const d = Phaser.Math.Distance.Between(e.x, e.y, hr.x, hr.y);
      if (d < bd) {
        bd = d;
        target = e;
      }
    }
    const cell = this.pickups.find((p) => (p.kind === 'cell1' || p.kind === 'cell5') && Phaser.Math.Distance.Between(p.x, p.y, hr.x, hr.y) < 380);
    if (cell && (!target || bd > 260)) {
      go(cell.x, cell.y);
      return inp;
    }
    if (target) {
      const reach = this.melee.range + target.r;
      if (bd > reach * 0.8) go(target.x, target.y);
      if (bd < reach + 10) {
        inp.attack = true;
      } else if (this.ranged && bd < this.ranged.range) inp.shoot = true;
      return inp;
    }
    const crate = this.crates[0];
    if (crate) {
      go(crate.x, crate.y + 70);
      if (Phaser.Math.Distance.Between(crate.x, crate.y, hr.x, hr.y) < this.melee.range + 50) inp.attack = true;
      return inp;
    }
    if (this.phase === 'travel') go(W / 2, this.arenaBottom(this.waveIx + 1) - 300);
    return inp;
  }
}
