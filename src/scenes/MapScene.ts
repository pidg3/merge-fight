import Phaser from 'phaser';
import { C, hex } from '../art/palette.ts';
import { STAGES, isStageUnlocked, nextStageId } from '../data/stages.ts';
import type { StageDefinition } from '../data/types.ts';
import { game } from '../state/session.ts';
import { sfx } from '../sound.ts';
import { H, W, textStyle, titleStyle } from '../ui/theme.ts';
import { Header, button, drawRivet } from '../ui/widgets.ts';

const MAP_H = 1750;
const NODE_POS: Record<string, [number, number]> = {
  '1-1': [190, 1590],
  '1-2': [500, 1440],
  '1-3': [220, 1250],
  '1-4': [500, 1050],
  FINAL: [360, 640],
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
  private viewTop = 0;
  private viewH = 0;

  constructor() {
    super('map');
  }

  create(): void {
    const h = H(this);
    const sel = this.registry.get('mapSelected') as string | undefined;
    this.selected = sel && isStageUnlocked(sel, game.state.completedStages) ? sel : nextStageId(game.state.completedStages);
    this.world = this.add.container(0, 0);
    this.drawTerrain();
    this.drawPath();
    this.drawNodes();

    const header = new Header(this, 'SECTOR MAP');
    const navH = 170;
    this.viewTop = header.height;
    this.viewH = h - header.height - navH;
    this.drawNav(h, navH);

    // Scroll so the selected stage is in view.
    const [, ny] = NODE_POS[this.selected] ?? [0, MAP_H];
    const kept = this.registry.get('mapScroll') as number | undefined;
    this.registry.set('mapScroll', undefined);
    this.setScroll(kept ?? -(ny - this.viewTop - this.viewH * 0.55));
    this.enableDrag();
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
      if (!p.isDown) return;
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
    const rnd = seeded(7);
    const g = this.add.graphics();
    this.world.add(g);
    // stormy sky
    g.fillGradientStyle(0x2a2838, 0x2a2838, 0x5a4a52, 0x5a4a52, 1).fillRect(0, 0, W, 520);
    for (let i = 0; i < 9; i++) {
      g.fillStyle(0x3b3848, 0.8).fillEllipse(rnd() * W, 80 + rnd() * 250, 220 + rnd() * 160, 60 + rnd() * 40);
    }
    // lightning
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
    // mountains
    g.fillStyle(0x4a3a36, 1);
    g.beginPath();
    g.moveTo(0, 520);
    for (let x = 0; x <= W; x += 60) g.lineTo(x, 380 + rnd() * 120);
    g.lineTo(W, 560).lineTo(0, 560).closePath().fillPath();
    // ground
    g.fillStyle(0x6b4e3a, 1).fillRect(0, 500, W, MAP_H - 500);
    // plateaus
    for (let i = 0; i < 26; i++) {
      const x = rnd() * W;
      const y = 560 + rnd() * (MAP_H - 600);
      const w = 160 + rnd() * 240;
      const hgt = 70 + rnd() * 90;
      g.fillStyle(0x3d2a20, 1).fillEllipse(x + 6, y + 14, w, hgt);
      g.fillStyle(rnd() > 0.5 ? 0x8a6648 : 0x7a5a40, 1).fillEllipse(x, y, w, hgt);
    }
    // cracks
    g.lineStyle(5, 0x2a1a12, 0.9);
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
    // acid pools
    for (let i = 0; i < 7; i++) {
      const x = rnd() * W;
      const y = 640 + rnd() * (MAP_H - 700);
      g.fillStyle(0x2a3a12, 1).fillEllipse(x, y + 4, 110, 44);
      g.fillStyle(0x7dff5a, 0.75).fillEllipse(x, y, 100, 36);
      g.fillStyle(0xd0ffb0, 0.6).fillEllipse(x - 20, y - 6, 30, 8);
    }
    // props
    const prop = (key: string, x: number, y: number, s: number) => {
      const img = this.add.image(x, y, key).setScale(s);
      this.world.add(img);
      return img;
    };
    prop('map_wreck', 590, 820, 0.9);
    prop('map_wreck', 130, 1420, 0.7).setFlipX(true);
    prop('map_building', 110, 900, 0.8);
    prop('map_building', 620, 1300, 0.75);
    prop('crate', 360, 1500, 0.5);
    prop('crate', 620, 1110, 0.45);
    prop('cell_5', 110, 1100, 0.7);
    prop('cell_1', 350, 900, 0.7);
    prop('map_citadel', 360, 560, 1.15);
  }

  private drawPath(): void {
    const pts = ['1-1', '1-2', '1-3', '1-4', 'FINAL'].map((id) => {
      const [x, y] = NODE_POS[id] ?? [0, 0];
      return new Phaser.Math.Vector2(x, id === 'FINAL' ? y + 60 : y);
    });
    const curve = new Phaser.Curves.Spline(pts);
    const g = this.add.graphics();
    this.world.add(g);
    const sample = curve.getPoints(120);
    g.lineStyle(26, 0x2a1a12, 1).strokePoints(sample);
    g.lineStyle(18, 0x9a7656, 1).strokePoints(sample);
    // dashes coloured by progress: green done, cyan open, red to boss
    const doneUntil = Math.max(0, game.state.completedStages.length);
    for (let i = 0; i < sample.length - 1; i += 3) {
      const seg = Math.floor((i / sample.length) * (pts.length - 1));
      const color = seg < doneUntil - 0 ? 0x7dff5a : seg >= 3 ? 0xff5a5a : 0x8fd8ff;
      const a = sample[i];
      const b = sample[i + 1];
      if (a && b) g.lineStyle(6, color, 0.85).lineBetween(a.x, a.y, b.x, b.y);
    }
  }

  private drawNodes(): void {
    const done = game.state.completedStages;
    for (const st of STAGES) {
      const [x, y] = NODE_POS[st.id] ?? [0, 0];
      const unlocked = isStageUnlocked(st.id, done);
      const complete = done.includes(st.id);
      const c = this.add.container(x, y);
      this.world.add(c);
      if (st.type === 'final_boss') {
        const plate = this.add.graphics();
        plate.fillStyle(hex(C.ink), 1).fillRoundedRect(-170, 110, 340, 54, 12);
        plate.fillStyle(0x5a1414, 1).fillRoundedRect(-166, 114, 332, 46, 10);
        c.add(plate);
        c.add(this.add.text(0, 137, 'FINAL BOSS: MALAKOR', textStyle(22, '#ffd0d0')).setOrigin(0.5));
        if (!unlocked) c.add(this.add.image(0, 60, 'ic_lock').setScale(0.8));
        else if (complete) c.add(this.add.image(0, 60, 'ic_check').setScale(0.8));
        const hit = this.add.zone(0, -10, 300, 300).setInteractive();
        c.add(hit);
        hit.on('pointerup', () => this.tapNode(st, unlocked));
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
    if ((this as unknown as { isDragging: () => boolean }).isDragging()) return;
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
        sfx.click();
        this.scene.start(scene);
      });
      c.add(z);
    };
    navBtn(92, 'ic_backpack', 'INVENTORY', 'inventory');
    navBtn(256, 'ic_tools', 'CRAFTING', 'craft');
    const st = STAGES.find((s) => s.id === this.selected);
    const label = st?.type === 'final_boss' ? 'BOSS' : st?.type === 'mini_boss' ? 'MINI-BOSS' : `STAGE ${this.selected}`;
    button(this, 530, y0 + navH / 2, 340, 124, 'PLAY', 'green', () => {
      this.registry.set('mapSelected', undefined);
      this.scene.start('battle', { stageId: this.selected });
    }, { fontSize: 46, sub: label });
    const replay = game.state.completedStages.includes(this.selected);
    if (replay) this.add.text(W / 2, y0 - 18, 'Replay: half reward', textStyle(18, C.steel200)).setOrigin(0.5).setDepth(1);
    const nameY = replay ? y0 - 54 : y0 - 26;
    const nm = this.add.text(W / 2, nameY, st?.name ?? '', titleStyle(32, C.gold)).setOrigin(0.5);
    const bgW = nm.width + 40;
    this.add.graphics().fillStyle(hex(C.ink), 0.75).fillRoundedRect(W / 2 - bgW / 2, nameY - 22, bgW, 44, 12);
    nm.setDepth(1);
  }
}
