import Phaser from 'phaser';
import { C, hex } from '../art/palette.ts';
import { PART_IDS, itemDef } from '../data/items.ts';
import { RECIPES } from '../data/recipes.ts';
import type { CraftingRecipe } from '../data/types.ts';
import { emptyCraftGrid, matchRecipe, partsNeeded, type CraftGrid } from '../state/crafting.ts';
import { game } from '../state/session.ts';
import {
  MAX_HEARTS,
  MAX_STAT_LEVEL,
  craft,
  healthUpgradeCost,
  partCounts,
  statUpgradeCost,
  upgradeHealth,
  upgradeStat,
  type StatKey,
} from '../state/store.ts';
import { sfx } from '../sound.ts';
import { H, W, textStyle } from '../ui/theme.ts';
import { Header, button, panel, toast, type Button } from '../ui/widgets.ts';
import { drawItemTile, itemTexture } from './InventoryScene.ts';

const SLOT = 92;
const SGAP = 12;

export class CraftScene extends Phaser.Scene {
  private header!: Header;
  private grid: CraftGrid = emptyCraftGrid();
  private selectedPart: string | null = null;
  private benchLayer!: Phaser.GameObjects.Container;
  private upgradeLayer!: Phaser.GameObjects.Container;
  private craftBtn!: Button;
  private benchY = 0;
  private upY = 0;

  constructor() {
    super('craft');
  }

  create(): void {
    const h = H(this);
    this.add.rectangle(W / 2, h / 2, W, h, hex(C.steel900));
    this.header = new Header(this, 'CRAFT & UPGRADE');
    this.grid = emptyCraftGrid();
    this.selectedPart = PART_IDS.find((p) => (partCounts(game.state)[p] ?? 0) > 0) ?? null;
    const bottomH = 120;
    const upH = 360;
    const benchH = 560;
    const free = h - this.header.height - bottomH - upH - benchH;
    const gap = Math.max(22, free / 3);
    this.upY = this.header.height + gap;
    this.benchY = this.upY + upH + gap;
    this.upgradeLayer = this.add.container(0, 0);
    this.benchLayer = this.add.container(0, 0);
    this.drawUpgrades();
    this.drawBench();

    const by = h - bottomH / 2 - 6;
    button(this, 130, by, 220, 86, 'CONFIRM', 'green', () => {
      game.save();
      this.scene.start('map');
    });
    button(this, 360, by, 220, 86, 'INVENTORY', 'blue', () => this.scene.start('inventory'), { fontSize: 26 });
    button(this, 590, by, 220, 86, 'BATTLE', 'grey', () => {
      game.save();
      this.scene.start('map');
    }, { fontSize: 28 });
  }

  // ---------- hero upgrades ----------

  private drawUpgrades(): void {
    this.upgradeLayer.removeAll(true);
    const s = game.state;
    const y0 = this.upY;
    const p = panel(this, 20, y0, W - 40, 360, { title: 'CHARACTER UPGRADE' });
    this.upgradeLayer.add(p);
    const heroImg = this.add.image(140, y0 + 330, 'hero_0').setOrigin(0.5, 1).setScale(1.65);
    const shadow = this.add.image(140, y0 + 326, 'shadow').setDisplaySize(150, 36);
    this.upgradeLayer.add([shadow, heroImg]);
    const sword = this.add.image(196, y0 + 186, 'item_plasma_sword').setScale(0.32).setAngle(25);
    this.upgradeLayer.add(sword);

    // Health row
    const rx = 270;
    let ry = y0 + 44;
    this.upgradeLayer.add(this.add.text(rx, ry, 'HEALTH', textStyle(22)).setOrigin(0, 0));
    for (let i = 0; i < MAX_HEARTS; i++) {
      const hk = i < s.maxHealth ? 'heart' : 'heart_empty';
      this.upgradeLayer.add(this.add.image(rx + 132 + i * 34, ry + 14, hk).setScale(0.62).setAlpha(i < s.maxHealth ? 1 : 0.45));
    }
    ry += 40;
    const hc = healthUpgradeCost(s);
    const maxed = s.maxHealth >= MAX_HEARTS;
    const hb = button(this, rx + 200, ry + 30, 400, 62, maxed ? 'MAX HEALTH' : '+1 MAX HEALTH', 'green', () => {
      const r = upgradeHealth(s);
      this.afterUpgrade(r);
    }, { sub: maxed ? '' : `${hc} credits`, fontSize: 26 });
    hb.setEnabled(!maxed && s.credits >= hc);
    this.upgradeLayer.add(hb);
    ry += 80;

    const rows: { key: StatKey; label: string; icon: string }[] = [
      { key: 'meleeAtk', label: 'MELEE ATK', icon: 'ic_sword' },
      { key: 'shield', label: 'SHIELD', icon: 'ic_shield' },
      { key: 'speed', label: 'SPEED', icon: 'ic_dash' },
    ];
    for (const r of rows) {
      const lvl = s.stats[r.key];
      const g = this.add.graphics();
      g.fillStyle(hex(C.steel700), 1).fillRoundedRect(rx - 6, ry - 6, 410, 62, 10);
      g.lineStyle(2, hex(C.steel500), 1).strokeRoundedRect(rx - 6, ry - 6, 410, 62, 10);
      this.upgradeLayer.add(g);
      this.upgradeLayer.add(this.add.image(rx + 26, ry + 25, r.icon).setScale(0.5));
      this.upgradeLayer.add(this.add.text(rx + 56, ry + 4, r.label, textStyle(18)).setOrigin(0, 0));
      this.upgradeLayer.add(this.add.text(rx + 56, ry + 26, `LV. ${lvl}`, textStyle(22, C.gold)).setOrigin(0, 0));
      const cost = statUpgradeCost(s, r.key);
      const max = lvl >= MAX_STAT_LEVEL;
      const b = button(this, rx + 300, ry + 25, 190, 50, max ? 'MAX' : '+UPGRADE', 'green', () => this.afterUpgrade(upgradeStat(s, r.key)), {
        fontSize: 20,
        sub: max ? '' : `${cost}`,
      });
      b.setEnabled(!max && s.credits >= cost);
      this.upgradeLayer.add(b);
      ry += 70;
    }
  }

  private afterUpgrade(r: { ok: boolean; msg: string }): void {
    if (r.ok) {
      sfx.merge();
      game.save();
      toast(this, r.msg, C.green);
      this.header.refresh();
      this.drawUpgrades();
    } else {
      sfx.deny();
      toast(this, r.msg, '#ffb0a0');
    }
  }

  // ---------- workbench ----------

  private drawBench(): void {
    this.benchLayer.removeAll(true);
    const y0 = this.benchY;
    const p = panel(this, 20, y0, W - 40, 560, { title: '3x3 CRAFTING WORKBENCH' });
    this.benchLayer.add(p);
    const gx = 60;
    const gy = y0 + 46;
    const gsize = 3 * SLOT + 2 * SGAP;
    const g = this.add.graphics();
    g.fillStyle(hex(C.ink), 1).fillRoundedRect(gx - 14, gy - 14, gsize + 28, gsize + 28, 14);
    g.fillStyle(hex(C.steel800), 1).fillRoundedRect(gx - 10, gy - 10, gsize + 20, gsize + 20, 12);
    this.benchLayer.add(g);
    const have = partCounts(game.state);
    const used = partsNeeded(this.grid);
    for (let y = 0; y < 3; y++)
      for (let x = 0; x < 3; x++) {
        const px = gx + x * (SLOT + SGAP);
        const py = gy + y * (SLOT + SGAP);
        const cell = this.grid[y]?.[x] ?? null;
        const cg = this.add.graphics();
        cg.fillStyle(hex(C.steel600), 1).fillRoundedRect(px, py, SLOT, SLOT, 10);
        cg.lineStyle(3, hex(C.ink), 1).strokeRoundedRect(px, py, SLOT, SLOT, 10);
        cg.fillStyle(hex(C.steel400), 1).fillCircle(px + 8, py + 8, 2.5).fillCircle(px + SLOT - 8, py + 8, 2.5);
        this.benchLayer.add(cg);
        if (cell) {
          const missing = (used[cell] ?? 0) > (have[cell] ?? 0);
          const img = this.add.image(px + SLOT / 2, py + SLOT / 2, itemTexture(cell)).setScale(0.78);
          if (missing) img.setTint(0xff7070).setAlpha(0.7);
          this.benchLayer.add(img);
        }
        const z = this.add.zone(px + SLOT / 2, py + SLOT / 2, SLOT, SLOT).setInteractive({ useHandCursor: true });
        z.on('pointerup', () => this.tapCell(x, y));
        this.benchLayer.add(z);
      }

    // arrow + output
    const ox = gx + gsize + 70;
    const oy = gy + gsize / 2 - 50;
    const recipe = matchRecipe(this.grid);
    const ag = this.add.graphics();
    ag.fillStyle(recipe ? hex(C.green) : hex(C.steel600), 1);
    ag.fillTriangle(ox - 40, oy - 26, ox - 40, oy + 26, ox - 4, oy);
    ag.fillRect(ox - 70, oy - 10, 32, 20);
    this.benchLayer.add(ag);
    const outW = 180;
    const outX = ox + 10;
    const og = this.add.graphics();
    og.fillStyle(hex(C.ink), 1).fillRoundedRect(outX - 4, oy - outW / 2 - 4, outW + 8, outW + 8, 14);
    og.fillStyle(hex(C.steel800), 1).fillRoundedRect(outX, oy - outW / 2, outW, outW, 12);
    og.lineStyle(5, recipe ? hex(C.gold) : hex(C.steel600), 1).strokeRoundedRect(outX, oy - outW / 2, outW, outW, 12);
    this.benchLayer.add(og);
    if (recipe) {
      const tile = drawItemTile(this, { defId: recipe.outputDefId, level: recipe.outputLevel }, outW - 20, outW - 20);
      tile.setPosition(outX + 10, oy - outW / 2 + 10);
      this.benchLayer.add(tile);
      this.benchLayer.add(this.add.text(outX + outW / 2, oy + outW / 2 + 20, itemDef(recipe.outputDefId).name.toUpperCase(), textStyle(20, C.gold)).setOrigin(0.5));
    } else {
      this.benchLayer.add(this.add.text(outX + outW / 2, oy, '?', textStyle(80, C.steel500)).setOrigin(0.5));
      this.benchLayer.add(this.add.text(outX + outW / 2, oy + outW / 2 + 20, 'Place parts', textStyle(18, C.steel300)).setOrigin(0.5));
    }

    // parts tray
    const ty = gy + gsize + 34;
    this.benchLayer.add(this.add.text(48, ty, 'YOUR PARTS (tap one, then tap the grid)', textStyle(17, C.steel200)).setOrigin(0, 0));
    PART_IDS.forEach((pid, i) => {
      const tx = 48 + i * 132;
      const count = (have[pid] ?? 0) - (used[pid] ?? 0);
      const sel = this.selectedPart === pid;
      const tg = this.add.graphics();
      tg.fillStyle(hex(C.ink), 1).fillRoundedRect(tx - 3, ty + 27, 126, 86, 12);
      tg.fillStyle(sel ? 0x1f4a2a : hex(C.steel700), 1).fillRoundedRect(tx, ty + 30, 120, 80, 10);
      tg.lineStyle(4, sel ? hex(C.green) : hex(C.steel500), 1).strokeRoundedRect(tx, ty + 30, 120, 80, 10);
      this.benchLayer.add(tg);
      this.benchLayer.add(this.add.image(tx + 40, ty + 70, itemTexture(pid)).setScale(0.62).setAlpha(count > 0 ? 1 : 0.35));
      this.benchLayer.add(this.add.text(tx + 98, ty + 70, `x${Math.max(0, count)}`, textStyle(22, count > 0 ? '#ffffff' : C.steel400)).setOrigin(0.5));
      const z = this.add.zone(tx + 60, ty + 70, 120, 80).setInteractive({ useHandCursor: true });
      z.on('pointerup', () => {
        this.selectedPart = pid;
        sfx.click();
        this.drawBench();
      });
      this.benchLayer.add(z);
    });

    const bx = 48 + 3 * 132 + 4;
    this.benchLayer.add(button(this, bx + 112, ty + 46, 224, 52, 'RECIPES', 'blue', () => this.showRecipes(), { fontSize: 22 }));
    this.benchLayer.add(button(this, bx + 112, ty + 108, 224, 52, 'CLEAR', 'grey', () => {
      this.grid = emptyCraftGrid();
      this.drawBench();
    }, { fontSize: 22 }));

    // craft
    const canCraft = !!recipe && Object.entries(used).every(([k, n]) => (have[k] ?? 0) >= n);
    this.craftBtn = button(this, outX + outW / 2, oy + outW / 2 + 82, 220, 70, 'CRAFT', 'green', () => this.doCraft(), { fontSize: 34 });
    this.craftBtn.setEnabled(canCraft);
    this.benchLayer.add(this.craftBtn);
  }

  private tapCell(x: number, y: number): void {
    const row = this.grid[y];
    if (!row) return;
    if (row[x]) {
      row[x] = null;
      sfx.click();
    } else if (this.selectedPart) {
      const have = partCounts(game.state)[this.selectedPart] ?? 0;
      const used = partsNeeded(this.grid)[this.selectedPart] ?? 0;
      if (used >= have) {
        sfx.deny();
        toast(this, `No more ${itemDef(this.selectedPart).name}s. Buy them in the shop!`, '#ffb0a0');
        return;
      }
      row[x] = this.selectedPart;
      sfx.click();
    } else {
      sfx.deny();
      toast(this, 'Pick a part first', '#ffb0a0');
      return;
    }
    this.drawBench();
  }

  private doCraft(): void {
    const r = craft(game.state, this.grid);
    if (r.ok) {
      sfx.craft();
      game.save();
      this.grid = emptyCraftGrid();
      toast(this, r.msg, C.gold);
      this.header.refresh();
      this.drawBench();
    } else {
      sfx.deny();
      toast(this, r.msg, '#ffb0a0');
    }
  }

  private showRecipes(): void {
    const h = H(this);
    const root = this.add.container(0, 0).setDepth(20000);
    root.add(this.add.rectangle(W / 2, h / 2, W, h, 0x000000, 0.7).setInteractive());
    const ph = 200 + RECIPES.length * 220;
    const p = panel(this, 30, h / 2 - ph / 2, W - 60, ph, { title: 'RECIPE BOOK' });
    root.add(p);
    RECIPES.forEach((r, i) => this.drawRecipeRow(p, r, 50, 50 + i * 220, () => {
      root.destroy();
      this.grid = r.pattern.map((row) => [...row]);
      this.drawBench();
    }));
    p.add(button(this, (W - 60) / 2, ph - 60, 240, 70, 'CLOSE', 'grey', () => root.destroy()));
  }

  private drawRecipeRow(p: Phaser.GameObjects.Container, r: CraftingRecipe, x: number, y: number, onUse: () => void): void {
    const s = 56;
    const g = this.add.graphics();
    g.fillStyle(hex(C.steel700), 1).fillRoundedRect(x - 16, y - 10, W - 60 - 2 * (x - 16), 200, 12);
    p.add(g);
    for (let ry = 0; ry < 3; ry++)
      for (let rx = 0; rx < 3; rx++) {
        g.fillStyle(hex(C.steel600), 1).fillRoundedRect(x + rx * (s + 6), y + ry * (s + 6), s, s, 6);
        const id = r.pattern[ry]?.[rx];
        if (id) p.add(this.add.image(x + rx * (s + 6) + s / 2, y + ry * (s + 6) + s / 2, itemTexture(id)).setScale(0.48));
      }
    const ox = x + 3 * (s + 6) + 30;
    g.fillStyle(hex(C.green), 1).fillTriangle(ox, y + 70, ox, y + 110, ox + 28, y + 90);
    const tile = drawItemTile(this, { defId: r.outputDefId, level: r.outputLevel }, 150, 150);
    tile.setPosition(ox + 44, y + 14);
    p.add(tile);
    p.add(this.add.text(ox + 210, y + 40, itemDef(r.outputDefId).name.toUpperCase(), textStyle(20, C.gold, { wordWrap: { width: 140 } })).setOrigin(0, 0));
    p.add(button(this, ox + 270, y + 140, 120, 50, 'USE', 'green', onUse, { fontSize: 20 }));
  }
}
