import Phaser from 'phaser';
import { C, hex } from '../art/palette.ts';
import { STAGES, isSectorUnlocked, isStageUnlocked, nextStageId, SECTORS, sectorDef, stageDef, stagesInSector } from '../data/stages.ts';
import type { StageDefinition } from '../data/types.ts';
import { game } from '../state/session.ts';
import { sfx } from '../sound.ts';
import { H, W, textStyle, titleStyle } from '../ui/theme.ts';
import { openGameMenu } from '../ui/menu.ts';
import { Header, button, drawRivet, toast } from '../ui/widgets.ts';

const MAP_H = 1750;
const SECTOR_BAR = 78;
/** Node positions by stage index within a sector (the last one is the boss fortress). */
const NODE_POS: [number, number][] = [
  [190, 1590],
  [500, 1440],
  [220, 1250],
  [500, 1050],
  [360, 640],
];

interface MapTheme {
  sky: [number, number];
  cloud: number;
  mountain: number;
  snowCaps: boolean;
  ground: number;
  plateauShadow: number;
  plateau: [number, number];
  crack: number;
  pool: [number, number, number];
  path: [number, number];
  storm: 'lightning' | 'snow' | 'spores';
  props: [string, number, number, number, boolean?][];
  fortress: string;
}

const THEMES: Record<number, MapTheme> = {
  1: {
    sky: [0x2a2838, 0x5a4a52], cloud: 0x3b3848, mountain: 0x4a3a36, snowCaps: false, ground: 0x6b4e3a,
    plateauShadow: 0x3d2a20, plateau: [0x8a6648, 0x7a5a40], crack: 0x2a1a12, pool: [0x2a3a12, 0x7dff5a, 0xd0ffb0],
    path: [0x2a1a12, 0x9a7656], storm: 'lightning',
    props: [['map_wreck', 590, 820, 0.9], ['map_wreck', 130, 1420, 0.7, true], ['map_building', 110, 900, 0.8], ['map_building', 620, 1300, 0.75], ['crate', 360, 1500, 0.5], ['crate', 620, 1110, 0.45], ['cell_5', 110, 1100, 0.7], ['cell_1', 350, 900, 0.7]],
    fortress: 'map_citadel',
  },
  2: {
    sky: [0x14213a, 0x5d7c9c], cloud: 0x2c4664, mountain: 0x6d8fb0, snowCaps: true, ground: 0xb9d3e8,
    plateauShadow: 0x7c9bb6, plateau: [0xe8f4fb, 0xd3e6f3], crack: 0x5f7f9c, pool: [0x3f6f99, 0x8fd8ff, 0xe8fbff],
    path: [0x3f5f7c, 0xf4fbff], storm: 'snow',
    props: [['map_ice', 590, 820, 0.9], ['map_ice', 130, 1420, 0.8, true], ['map_building', 110, 900, 0.8], ['map_ice', 620, 1300, 0.7], ['enemy_ice_bot', 360, 1500, 0.45], ['map_wreck', 600, 1120, 0.6], ['map_ice', 100, 1120, 0.6], ['cell_5', 350, 900, 0.7]],
    fortress: 'map_fortress',
  },
  3: {
    sky: [0x160b1f, 0x4a2a52], cloud: 0x2e1a3a, mountain: 0x3a2246, snowCaps: false, ground: 0x4a2f52,
    plateauShadow: 0x2a1630, plateau: [0x6a4278, 0x5e3a6a], crack: 0x1e0e24, pool: [0x2a3a12, 0xb8ff4a, 0xf0ffd0],
    path: [0x1e0e24, 0x8a6a96], storm: 'spores',
    props: [['map_egg', 590, 820, 0.9], ['map_egg', 130, 1420, 0.8, true], ['map_egg', 110, 900, 0.7], ['map_wreck', 620, 1300, 0.7], ['map_egg', 360, 1500, 0.5], ['map_egg', 620, 1110, 0.55], ['enemy_swarmer_0', 110, 1120, 0.6], ['cell_1', 350, 900, 0.7]],
    fortress: 'map_hive',
  },
};

/** Deterministic pseudo-random so the map looks the same every visit. */
function seeded(seed: number) {
  let s = seed;
  return () => {
    s = (s * 1664525 + 1013904223) % 4294967296;
    return s / 4294967296;
  };
}

export class MapScene extends Phaser.Scene {
  private world!: Phaser.GameObjects.Container;
  private selected = '1-1';
  private sector = 1;
  private menuOpen = false;
  private viewTop = 0;
  private viewH = 0;

  constructor() {
    super('map');
  }

  create(): void {
    const h = H(this);
    const done = game.state.completedStages;
    this.menuOpen = false;
    const sel = this.registry.get('mapSelected') as string | undefined;
    this.selected = sel && isStageUnlocked(sel, done) ? sel : nextStageId(done);
    // Which sector to show: one picked with the arrows, else the selected stage's.
    const wantSector = this.registry.get('mapSector') as number | undefined;
    this.sector = wantSector && isSectorUnlocked(wantSector, done) ? wantSector : stageDef(this.selected).sector;
    if (stageDef(this.selected).sector !== this.sector) {
      const open = stagesInSector(this.sector).filter((st) => isStageUnlocked(st.id, done));
      this.selected = (open.find((st) => !done.includes(st.id)) ?? open[open.length - 1] ?? stagesInSector(this.sector)[0]!).id;
    }
    this.world = this.add.container(0, 0);
    this.drawTerrain();
    this.drawPath();
    this.drawNodes();

    const header = new Header(this, 'SECTOR MAP');
    const navH = 170;
    this.viewTop = header.height + SECTOR_BAR;
    this.viewH = h - this.viewTop - navH;
    this.drawSectorBar(header.height);
    this.drawNav(h, navH);

    // Scroll so the selected stage is in view.
    const [, ny] = this.nodePos(this.selected);
    const kept = this.registry.get('mapScroll') as number | undefined;
    this.registry.set('mapScroll', undefined);
    this.setScroll(kept ?? -(ny - this.viewTop - this.viewH * 0.55));
    this.enableDrag();
  }

  private nodePos(id: string): [number, number] {
    const ix = stagesInSector(this.sector).findIndex((st) => st.id === id);
    return NODE_POS[ix] ?? [W / 2, MAP_H];
  }

  private drawSectorBar(y: number): void {
    const done = game.state.completedStages;
    const g = this.add.graphics();
    g.fillStyle(hex(C.ink), 0.92).fillRect(0, y - 4, W, SECTOR_BAR);
    g.lineStyle(3, hex(C.steel500), 0.8).lineBetween(0, y + SECTOR_BAR - 4, W, y + SECTOR_BAR - 4);
    const sec = sectorDef(this.sector);
    const cy = y + SECTOR_BAR / 2 - 4;
    this.add.text(W / 2, cy - 12, `SECTOR ${sec.id}`, textStyle(18, C.steel300)).setOrigin(0.5);
    this.add.text(W / 2, cy + 14, sec.name.toUpperCase(), titleStyle(32, this.sector === 2 ? C.cyan : this.sector === 3 ? C.green : C.gold)).setOrigin(0.5);
    const arrow = (dir: -1 | 1) => {
      const target = this.sector + dir;
      if (!SECTORS.some((s) => s.id === target)) return;
      const open = isSectorUnlocked(target, done);
      const x = dir < 0 ? 62 : W - 62;
      const c = this.add.container(x, cy);
      const ag = this.add.graphics();
      ag.fillStyle(hex(C.ink), 1).fillRoundedRect(-46, -30, 92, 60, 14);
      ag.fillStyle(open ? hex(C.steel500) : hex(C.steel700), 1).fillRoundedRect(-42, -26, 84, 52, 12);
      ag.fillStyle(open ? 0xffffff : hex(C.steel400), 1);
      if (dir < 0) ag.fillTriangle(-22, 0, 4, -16, 4, 16);
      else ag.fillTriangle(22, 0, -4, -16, -4, 16);
      c.add(ag);
      if (!open) c.add(this.add.image(dir < 0 ? 22 : -22, 0, 'ic_lock').setScale(0.32));
      const z = this.add.zone(0, 0, 110, 76).setInteractive({ useHandCursor: true });
      z.on('pointerup', () => {
        if (this.menuOpen) return;
        if (!open) {
          sfx.deny();
          toast(this, `Beat ${sectorDef(target - 1).bossName.toUpperCase()} to open ${sectorDef(target).name.toUpperCase()}!`, '#ffb0a0');
          return;
        }
        sfx.click();
        this.registry.set('mapSector', target);
        this.registry.set('mapSelected', undefined);
        this.registry.set('mapScroll', undefined);
        this.scene.restart();
      });
      c.add(z);
      if (open && !done.includes(stagesInSector(target)[0]?.id ?? '')) {
        this.tweens.add({ targets: c, x: x + dir * 8, yoyo: true, repeat: -1, duration: 420, ease: 'Sine.easeInOut' });
      }
    };
    arrow(-1);
    arrow(1);
  }

  private setScroll(y: number): void {
    const min = -(MAP_H - this.viewTop - this.viewH);
    this.world.y = Phaser.Math.Clamp(y, min, this.viewTop - 40);
  }

  private enableDrag(): void {
    let startY = 0;
    let startScroll = 0;
    let dragging = false;
    this.input.on('pointerdown', (p: Phaser.Input.Pointer) => {
      startY = p.y;
      startScroll = this.world.y;
      dragging = false;
    });
    this.input.on('pointermove', (p: Phaser.Input.Pointer) => {
      if (!p.isDown || this.menuOpen) return;
      if (Math.abs(p.y - startY) > 12) dragging = true;
      if (dragging) this.setScroll(startScroll + (p.y - startY));
    });
    this.input.on('pointerup', () => {
      // let node taps know whether this was a drag
      this.time.delayedCall(0, () => (dragging = false));
    });
    (this as unknown as { isDragging: () => boolean }).isDragging = () => dragging;
  }

  private drawTerrain(): void {
    const th = THEMES[this.sector] ?? THEMES[1]!;
    const rnd = seeded(7 + this.sector * 31);
    const g = this.add.graphics();
    this.world.add(g);
    // sky
    g.fillGradientStyle(th.sky[0], th.sky[0], th.sky[1], th.sky[1], 1).fillRect(0, 0, W, 520);
    for (let i = 0; i < 9; i++) {
      g.fillStyle(th.cloud, 0.8).fillEllipse(rnd() * W, 80 + rnd() * 250, 220 + rnd() * 160, 60 + rnd() * 40);
    }
    if (th.storm === 'lightning') {
      g.lineStyle(4, 0xd8f2ff, 0.9);
      for (const lx of [150, 560]) {
        g.beginPath();
        let x = lx;
        g.moveTo(x, 120);
        for (let y = 150; y < 420; y += 40) {
          x += (rnd() - 0.5) * 50;
          g.lineTo(x, y);
        }
        g.strokePath();
      }
    } else {
      const col = th.storm === 'snow' ? 0xffffff : 0xb8ff4a;
      for (let i = 0; i < 70; i++) g.fillStyle(col, 0.35 + rnd() * 0.5).fillCircle(rnd() * W, rnd() * MAP_H, 2 + rnd() * 3);
    }
    // mountains
    const peaks: [number, number][] = [];
    g.fillStyle(th.mountain, 1);
    g.beginPath();
    g.moveTo(0, 520);
    for (let x = 0; x <= W; x += 60) {
      const y = 380 + rnd() * 120;
      peaks.push([x, y]);
      g.lineTo(x, y);
    }
    g.lineTo(W, 560).lineTo(0, 560).closePath().fillPath();
    if (th.snowCaps) {
      g.fillStyle(0xffffff, 0.9);
      for (const [x, y] of peaks) if (y < 440) g.fillTriangle(x - 18, y + 22, x, y, x + 18, y + 22);
    }
    // ground
    g.fillStyle(th.ground, 1).fillRect(0, 500, W, MAP_H - 500);
    // plateaus
    for (let i = 0; i < 26; i++) {
      const x = rnd() * W;
      const y = 560 + rnd() * (MAP_H - 600);
      const w = 160 + rnd() * 240;
      const hgt = 70 + rnd() * 90;
      g.fillStyle(th.plateauShadow, 1).fillEllipse(x + 6, y + 14, w, hgt);
      g.fillStyle(rnd() > 0.5 ? th.plateau[0] : th.plateau[1], 1).fillEllipse(x, y, w, hgt);
    }
    // cracks
    g.lineStyle(5, th.crack, 0.9);
    for (let i = 0; i < 14; i++) {
      let x = rnd() * W;
      let y = 560 + rnd() * (MAP_H - 600);
      g.beginPath();
      g.moveTo(x, y);
      for (let k = 0; k < 5; k++) {
        x += (rnd() - 0.5) * 120;
        y += 20 + rnd() * 30;
        g.lineTo(x, y);
      }
      g.strokePath();
    }
    // pools (acid, ice or hive goo)
    for (let i = 0; i < 7; i++) {
      const x = rnd() * W;
      const y = 640 + rnd() * (MAP_H - 700);
      g.fillStyle(th.pool[0], 1).fillEllipse(x, y + 4, 110, 44);
      g.fillStyle(th.pool[1], 0.75).fillEllipse(x, y, 100, 36);
      g.fillStyle(th.pool[2], 0.6).fillEllipse(x - 20, y - 6, 30, 8);
    }
    for (const [key, x, y, sc, flip] of th.props) {
      this.world.add(this.add.image(x, y, key).setScale(sc).setFlipX(!!flip));
    }
    this.world.add(this.add.image(360, 560, th.fortress).setScale(1.15));
  }

  private drawPath(): void {
    const th = THEMES[this.sector] ?? THEMES[1]!;
    const stages = stagesInSector(this.sector);
    const pts = stages.map((st, i) => {
      const [x, y] = NODE_POS[i] ?? [0, 0];
      return new Phaser.Math.Vector2(x, st.type === 'final_boss' ? y + 60 : y);
    });
    const curve = new Phaser.Curves.Spline(pts);
    const g = this.add.graphics();
    this.world.add(g);
    const sample = curve.getPoints(120);
    g.lineStyle(26, th.path[0], 1).strokePoints(sample);
    g.lineStyle(18, th.path[1], 1).strokePoints(sample);
    // dashes coloured by progress: green done, cyan open, red to boss
    const doneUntil = stages.filter((st) => game.state.completedStages.includes(st.id)).length;
    for (let i = 0; i < sample.length - 1; i += 3) {
      const seg = Math.floor((i / sample.length) * (pts.length - 1));
      const color = seg < doneUntil ? 0x7dff5a : seg >= pts.length - 2 ? 0xff5a5a : 0x2f9fd8;
      const a = sample[i];
      const b = sample[i + 1];
      if (a && b) g.lineStyle(6, color, 0.85).lineBetween(a.x, a.y, b.x, b.y);
    }
  }

  private drawNodes(): void {
    const done = game.state.completedStages;
    for (const st of stagesInSector(this.sector)) {
      const [x, y] = this.nodePos(st.id);
      const unlocked = isStageUnlocked(st.id, done);
      const complete = done.includes(st.id);
      const c = this.add.container(x, y);
      this.world.add(c);
      if (st.type === 'final_boss') {
        const plate = this.add.graphics();
        plate.fillStyle(hex(C.ink), 1).fillRoundedRect(-170, 110, 340, 54, 12);
        plate.fillStyle(0x5a1414, 1).fillRoundedRect(-166, 114, 332, 46, 10);
        c.add(plate);
        const last = this.sector === SECTORS[SECTORS.length - 1]?.id;
        c.add(this.add.text(0, 137, `${last ? 'FINAL' : 'SECTOR'} BOSS: ${sectorDef(this.sector).bossName.toUpperCase()}`, textStyle(20, '#ffd0d0')).setOrigin(0.5));
        if (!unlocked) c.add(this.add.image(0, 60, 'ic_lock').setScale(0.8));
        else if (complete) c.add(this.add.image(0, 60, 'ic_check').setScale(0.8));
        const hit = this.add.zone(0, -10, 300, 300).setInteractive();
        c.add(hit);
        hit.on('pointerup', () => this.tapNode(st, unlocked));
        if (st.id === this.selected) {
          const ring = this.add.ellipse(0, 137, 356, 70).setStrokeStyle(6, hex(C.cyan), 1);
          c.addAt(ring, 0);
          this.tweens.add({ targets: ring, scale: 1.06, alpha: 0.5, yoyo: true, repeat: -1, duration: 700 });
        }
        continue;
      }
      const g = this.add.graphics();
      c.add(g);
      const boss = st.type === 'mini_boss';
      const r = boss ? 56 : 46;
      g.fillStyle(hex(C.ink), 1).fillEllipse(0, 10, r * 2 + 16, r * 1.3 + 16);
      g.fillStyle(complete ? 0x2fb53a : boss ? 0xa8141c : unlocked ? 0x2f78c4 : hex(C.steel500), 1).fillEllipse(0, 8, r * 2, r * 1.3);
      g.fillStyle(complete ? 0x7dff5a : boss ? 0xff5a5a : unlocked ? 0x8fd8ff : hex(C.steel300), 1).fillEllipse(0, 0, r * 2, r * 1.2);
      g.lineStyle(4, hex(C.ink), 1).strokeEllipse(0, 0, r * 2, r * 1.2);
      const iconKey = complete ? 'ic_check' : boss ? 'ic_skull' : unlocked ? null : 'ic_lock';
      if (iconKey) c.add(this.add.image(0, boss ? -16 : -4, iconKey).setScale(boss ? 0.8 : 0.6));
      const label = boss ? 'MINI-BOSS' : `Stage ${st.id}`;
      c.add(this.add.text(0, r * 0.6 + 26, label, textStyle(22, '#ffffff')).setOrigin(0.5));
      const hit = this.add.zone(0, 0, r * 2 + 30, r * 2 + 30).setInteractive();
      c.add(hit);
      hit.on('pointerup', () => this.tapNode(st, unlocked));
      if (st.id === this.selected) this.drawHeroMarker(c, r);
    }
  }

  private drawHeroMarker(c: Phaser.GameObjects.Container, r: number): void {
    const ring = this.add.ellipse(0, 0, r * 2 + 30, r * 1.3 + 24).setStrokeStyle(6, hex(C.cyan), 1);
    c.addAt(ring, 0);
    this.tweens.add({ targets: ring, scale: 1.12, alpha: 0.5, yoyo: true, repeat: -1, duration: 700 });
    const hero = this.add.image(0, -8, 'hero_0').setOrigin(0.5, 0.95).setScale(0.75);
    c.add(hero);
    this.tweens.add({ targets: hero, y: -18, yoyo: true, repeat: -1, duration: 450, ease: 'Sine.easeInOut' });
    (c as unknown as { heroMarker: boolean }).heroMarker = true;
  }

  private tapNode(st: StageDefinition, unlocked: boolean): void {
    if ((this as unknown as { isDragging: () => boolean }).isDragging() || this.menuOpen) return;
    if (!unlocked) {
      sfx.deny();
      return;
    }
    sfx.click();
    // Remember the selection and redraw (restart keeps things simple).
    this.registry.set('mapSelected', st.id);
    this.registry.set('mapScroll', this.world.y);
    this.scene.restart();
  }

  private drawNav(h: number, navH: number): void {
    const y0 = h - navH;
    const g = this.add.graphics();
    g.fillStyle(hex(C.ink), 1).fillRect(0, y0 - 6, W, navH + 6);
    g.fillStyle(hex(C.steel700), 1).fillRect(0, y0, W, navH);
    g.lineStyle(3, hex(C.steel400), 0.5).lineBetween(0, y0 + 3, W, y0 + 3);
    for (const x of [14, W - 14]) drawRivet(g, x, y0 + 20, 4);
    const navBtn = (x: number, icon: string, label: string, scene: string) => {
      const c = this.add.container(x, y0 + navH / 2);
      const bg = this.add.graphics();
      bg.fillStyle(hex(C.ink), 1).fillRoundedRect(-78, -64, 156, 128, 14);
      bg.fillStyle(hex(C.steel600), 1).fillRoundedRect(-74, -60, 148, 120, 12);
      c.add(bg);
      c.add(this.add.image(0, -16, icon).setScale(0.75));
      c.add(this.add.text(0, 40, label, textStyle(20)).setOrigin(0.5));
      const z = this.add.zone(0, 0, 156, 128).setInteractive({ useHandCursor: true });
      z.on('pointerup', () => {
        if (this.menuOpen) return;
        sfx.click();
        this.scene.start(scene);
      });
      c.add(z);
    };
    navBtn(92, 'ic_backpack', 'INVENTORY', 'inventory');
    navBtn(256, 'ic_tools', 'CRAFTING', 'craft');
    const st = STAGES.find((x) => x.id === this.selected);
    const label = st?.type === 'final_boss' ? 'BOSS' : st?.type === 'mini_boss' ? 'MINI-BOSS' : `STAGE ${this.selected}`;
    button(this, 530, y0 + navH / 2, 340, 124, 'PLAY', 'green', () => {
      if (this.menuOpen) return;
      this.registry.set('mapSelected', undefined);
      this.registry.set('mapSector', undefined);
      this.scene.start('battle', { stageId: this.selected });
    }, { fontSize: 46, sub: label });
    const replay = game.state.completedStages.includes(this.selected);
    if (replay) this.add.text(W / 2, y0 - 18, 'Replay: half reward', textStyle(18, C.steel200)).setOrigin(0.5).setDepth(1);
    const nameY = replay ? y0 - 54 : y0 - 26;
    const nm = this.add.text(W / 2, nameY, st?.name ?? '', titleStyle(32, C.gold)).setOrigin(0.5);
    const bgW = nm.width + 40;
    this.add.graphics().fillStyle(hex(C.ink), 0.75).fillRoundedRect(W / 2 - bgW / 2, nameY - 22, bgW, 44, 12);
    nm.setDepth(1);

    // menu: sound, restart levels, new game
    const mc = this.add.container(58, y0 - 58).setDepth(2);
    const mg = this.add.graphics();
    mg.fillStyle(hex(C.ink), 1).fillCircle(0, 3, 42);
    mg.fillStyle(hex(C.steel600), 1).fillCircle(0, 0, 38);
    mg.fillStyle(0xffffff, 1);
    for (const dy of [-12, 0, 12]) mg.fillRoundedRect(-17, dy - 7, 34, 6, 3);
    mc.add(mg);
    mc.add(this.add.text(0, 26, 'MENU', textStyle(14)).setOrigin(0.5));
    const mz = this.add.zone(0, 0, 90, 90).setInteractive({ useHandCursor: true });
    mz.on('pointerup', () => {
      if (this.menuOpen) return;
      this.menuOpen = true;
      const m = openGameMenu(this, () => {
        this.registry.set('mapSelected', undefined);
        this.registry.set('mapSector', undefined);
        this.registry.set('mapScroll', undefined);
        this.scene.restart();
      });
      m.once('destroy', () => this.time.delayedCall(0, () => (this.menuOpen = false)));
    });
    mc.add(mz);
  }
}
