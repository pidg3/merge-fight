import Phaser from 'phaser';
import { C, hex } from '../art/palette.ts';
import { AMMO_PER_PACK, MYSTERY_PART, WILDCARD_CRYSTAL_PRICE, itemDef, itemStats, sellValue } from '../data/items.ts';
import type { GridItemInstance } from '../data/types.ts';
import { GRID_SIZE, canMerge, canPlace, canWildcard, computeLoadout, isUnlocked, itemAt, unlockCost, unlockedCount, usedCells } from '../state/grid.ts';
import { game } from '../state/session.ts';
import { AMMO_PRICE, autoArrange, buyAmmo, buyShopItem, hasMergePartner, parseStock, buyWildcardWithCrystals, dropItem, openWildcard, sellItem, shopPrice, unlockCell } from '../state/store.ts';
import { sfx } from '../sound.ts';
import { H, W, textStyle } from '../ui/theme.ts';
import { Header, button, dialog, drawRivet, floatText, panel, toast } from '../ui/widgets.ts';

const CELL = 96;
const GAP = 6;
const PITCH = CELL + GAP;
const GRID_PX = GRID_SIZE * PITCH - GAP;

/** Level 4 gear colour (orange-red). */
const LV4 = '#ff7a3d';

export function itemTexture(defId: string): string {
  return `item_${defId}`;
}

/** Draws an item into a footprint-sized container (used by inventory and crafting). */
export function drawItemTile(
  scene: Phaser.Scene,
  it: { defId: string; level: number; charges?: number },
  pxW: number,
  pxH: number,
  opts: { equipped?: boolean; highlight?: number } = {},
): Phaser.GameObjects.Container {
  const c = scene.add.container(0, 0);
  const d = itemDef(it.defId);
  const g = scene.add.graphics();
  const rare = d.category === 'wildcard';
  const lvColor = rare ? hex(C.purple) : it.level >= 4 ? hex(LV4) : it.level === 3 ? hex(C.gold) : it.level === 2 ? hex(C.green) : hex(C.steel400);
  g.fillStyle(rare ? 0x3a1a5c : hex(C.steel700), 1).fillRoundedRect(0, 0, pxW, pxH, 10);
  g.lineStyle(it.level > 1 || rare ? 4 : 3, opts.highlight ?? lvColor, 1).strokeRoundedRect(2, 2, pxW - 4, pxH - 4, 9);
  c.add(g);
  if (it.level > 1) {
    const glow = scene.add.image(pxW / 2, pxH / 2, 'glow').setDisplaySize(pxW * 1.1, pxH * 1.1).setTint(lvColor).setAlpha(0.35);
    c.add(glow);
  }
  const img = scene.add.image(pxW / 2, pxH / 2 + (d.maxLevel > 1 ? 6 : 0), itemTexture(it.defId));
  const s = Math.min((pxW - 14) / img.width, (pxH - (d.maxLevel > 1 ? 30 : 14)) / img.height);
  img.setScale(s);
  c.add(img);
  if (d.maxLevel > 1) {
    c.add(scene.add.text(8, 4, `LV.${it.level}`, textStyle(18, it.level >= 4 ? LV4 : it.level === 3 ? C.gold : it.level === 2 ? C.green : '#ffffff')).setOrigin(0, 0));
  }
  if (d.category === 'ammo') {
    const n = it.charges ?? AMMO_PER_PACK;
    const bg = scene.add.graphics();
    bg.fillStyle(hex(C.ink), 1).fillRoundedRect(pxW - 46, pxH - 30, 42, 26, 10);
    bg.fillStyle(n > 0 ? hex(C.hazard) : hex(C.red), 1).fillRoundedRect(pxW - 44, pxH - 28, 38, 22, 9);
    c.add(bg);
    c.add(scene.add.text(pxW - 25, pxH - 17, `${n}`, textStyle(17, C.ink, { strokeThickness: 0 })).setOrigin(0.5));
  }
  if (opts.equipped) {
    const eb = scene.add.graphics();
    eb.fillStyle(hex(C.ink), 1).fillCircle(pxW - 16, pxH - 16, 14);
    eb.fillStyle(hex(C.cyan), 1).fillCircle(pxW - 16, pxH - 16, 11);
    c.add(eb);
    c.add(scene.add.text(pxW - 16, pxH - 16, 'E', textStyle(14, C.ink, { strokeThickness: 0 })).setOrigin(0.5));
  }
  return c;
}

export class InventoryScene extends Phaser.Scene {
  private header!: Header;
  private gridX = 0;
  private gridY = 0;
  private layer!: Phaser.GameObjects.Container;
  private preview!: Phaser.GameObjects.Graphics;
  private capacity!: Phaser.GameObjects.Text;
  private shopLayer!: Phaser.GameObjects.Container;
  private sellZone!: Phaser.GameObjects.Container;
  private sellText!: Phaser.GameObjects.Text;
  private shopY = 0;
  private dragging: { it: GridItemInstance; view: Phaser.GameObjects.Container; offX: number; offY: number } | null = null;

  constructor() {
    super('inventory');
  }

  create(): void {
    const h = H(this);
    this.add.rectangle(W / 2, h / 2, W, h, hex(C.steel900));
    this.header = new Header(this, 'INVENTORY');
    const bottomH = 130;
    const shopH = 270;
    const free = h - this.header.height - bottomH - shopH - (GRID_PX + 64);
    const gap = Math.max(16, free / 3);
    const panelY = this.header.height + gap;
    this.gridX = (W - GRID_PX) / 2;
    this.gridY = panelY + 34;

    // backpack frame (handle on top)
    const fg = this.add.graphics();
    fg.fillStyle(hex(C.ink), 1).fillRoundedRect(W / 2 - 90, panelY - 26, 180, 40, 12);
    fg.fillStyle(hex(C.leather), 1).fillRoundedRect(W / 2 - 84, panelY - 22, 168, 30, 10);
    panel(this, this.gridX - 32, panelY, GRID_PX + 64, GRID_PX + 64, { accent: hex(C.cyanDeep) });
    this.drawCells();
    this.preview = this.add.graphics().setDepth(5);
    this.layer = this.add.container(0, 0).setDepth(10);

    this.shopY = panelY + GRID_PX + 64 + gap;
    this.shopLayer = this.add.container(0, 0);
    this.drawShop();
    this.buildSellZone();

    const by = h - bottomH / 2 - 6;
    button(this, 150, by, 240, 90, 'CONFIRM', 'green', () => {
      game.save();
      this.scene.start('map');
    });
    button(this, 390, by, 200, 90, 'CHANGE', 'red', () => {
      autoArrange(game.state);
      game.save();
      sfx.merge();
      toast(this, 'Backpack tidied!');
      this.renderItems();
    });
    this.capacity = this.add.text(600, by, '', textStyle(22, '#ffffff', { align: 'center' })).setOrigin(0.5);

    this.renderItems();
    this.input.on('pointermove', (p: Phaser.Input.Pointer) => this.onDragMove(p));
    this.input.on('pointerup', (p: Phaser.Input.Pointer) => this.onDragEnd(p));
  }

  // ---------- grid ----------

  private cellXY(x: number, y: number): [number, number] {
    return [this.gridX + x * PITCH, this.gridY + y * PITCH];
  }

  private drawCells(): void {
    const g = this.add.graphics();
    const unl = game.state.unlockedCells;
    for (let y = 0; y < GRID_SIZE; y++) {
      for (let x = 0; x < GRID_SIZE; x++) {
        const [px, py] = this.cellXY(x, y);
        const open = isUnlocked(unl, x, y);
        g.fillStyle(open ? hex(C.steel700) : 0x141a21, 1).fillRoundedRect(px, py, CELL, CELL, 8);
        g.lineStyle(2, open ? hex(C.steel500) : hex(C.steel700), 1).strokeRoundedRect(px, py, CELL, CELL, 8);
        if (!open) {
          g.lineStyle(2, hex(C.steel600), 1);
          for (let k = 0; k < CELL; k += 16) g.lineBetween(px + 4, py + k + 4, px + Math.min(k + 4, CELL - 4), py + 4);
          const lock = this.add.image(px + CELL / 2, py + CELL / 2 - 8, 'ic_lock').setScale(0.42).setAlpha(0.85);
          void lock;
          const z = this.add.zone(px + CELL / 2, py + CELL / 2, CELL, CELL).setInteractive({ useHandCursor: true });
          z.on('pointerup', () => !this.dragging && this.askUnlock(x, y));
        }
      }
    }
    // expand price hint
    const cost = unlockCost(unl);
    for (let y = 0; y < GRID_SIZE; y++)
      for (let x = 0; x < GRID_SIZE; x++)
        if (!isUnlocked(unl, x, y)) {
          const [px, py] = this.cellXY(x, y);
          this.add.text(px + CELL / 2, py + CELL - 18, `+${cost}`, textStyle(16, C.gold)).setOrigin(0.5);
        }
  }

  private askUnlock(x: number, y: number): void {
    const cost = unlockCost(game.state.unlockedCells);
    dialog(this, `Expand your backpack?\nUnlock this slot for ${cost} credits.`, [
      { label: 'CANCEL', color: 'grey' },
      {
        label: `UNLOCK`,
        color: 'gold',
        onClick: () => {
          const r = unlockCell(game.state, x, y);
          if (r.ok) {
            sfx.buy();
            game.save();
            this.scene.restart();
          } else {
            sfx.deny();
            toast(this, r.msg, C.red);
          }
        },
      },
    ], { title: 'EXPAND' });
  }

  private renderItems(): void {
    this.layer.removeAll(true);
    const s = game.state;
    const lo = computeLoadout(s.inventory);
    const equipped = new Set([lo.melee?.instanceId, lo.ranged?.instanceId, lo.shield?.instanceId]);
    for (const it of s.inventory) {
      const d = itemDef(it.defId);
      const pw = d.width * PITCH - GAP;
      const ph = d.height * PITCH - GAP;
      const view = drawItemTile(this, it, pw, ph, { equipped: equipped.has(it.instanceId) });
      const [px, py] = this.cellXY(it.gridX, it.gridY);
      view.setPosition(px, py);
      view.setSize(pw, ph);
      const hit = this.add.zone(pw / 2, ph / 2, pw, ph).setInteractive({ useHandCursor: true });
      view.add(hit);
      let downAt: { x: number; y: number } | null = null;
      hit.on('pointerdown', (p: Phaser.Input.Pointer) => {
        downAt = { x: p.x, y: p.y };
        (this as unknown as { pending: unknown }).pending = { it, view, downAt, pw, ph };
      });
      hit.on('pointerup', (p: Phaser.Input.Pointer) => {
        if (!this.dragging && downAt && Math.hypot(p.x - downAt.x, p.y - downAt.y) < 10) this.showInfo(it);
        downAt = null;
      });
      this.layer.add(view);
    }
    const used = usedCells(s.inventory);
    this.capacity.setText(`CAPACITY\n${used} / ${unlockedCount(s.unlockedCells)}`);
    this.header.refresh();
  }

  // ---------- drag & drop ----------

  private onDragMove(p: Phaser.Input.Pointer): void {
    const pending = (this as unknown as { pending?: { it: GridItemInstance; view: Phaser.GameObjects.Container; downAt: { x: number; y: number }; pw: number; ph: number } }).pending;
    if (!this.dragging && pending && p.isDown && Math.hypot(p.x - pending.downAt.x, p.y - pending.downAt.y) > 10) {
      this.dragging = { it: pending.it, view: pending.view, offX: p.x - pending.view.x, offY: p.y - pending.view.y };
      this.layer.bringToTop(pending.view);
      pending.view.setScale(1.05).setAlpha(0.92);
      this.showSellZone(true, pending.it);
      sfx.click();
    }
    if (!this.dragging) return;
    const v = this.dragging.view;
    v.setPosition(p.x - this.dragging.offX, p.y - this.dragging.offY);
    this.drawPreview(p);
  }

  private dropTarget(p: Phaser.Input.Pointer) {
    if (!this.dragging) return null;
    const v = this.dragging.view;
    const tl = { x: Math.round((v.x - this.gridX) / PITCH), y: Math.round((v.y - this.gridY) / PITCH) };
    const pc = { x: Math.floor((p.x - this.gridX) / PITCH), y: Math.floor((p.y - this.gridY) / PITCH) };
    return { tl, pc };
  }

  private drawPreview(p: Phaser.Input.Pointer): void {
    this.preview.clear();
    const t = this.dropTarget(p);
    if (!t || !this.dragging) return;
    const it = this.dragging.it;
    const s = game.state;
    const target = itemAt(s.inventory, t.pc.x, t.pc.y);
    if (target && target.instanceId !== it.instanceId && (canMerge(it, target) || canWildcard(it, target))) {
      const d = itemDef(target.defId);
      const [px, py] = this.cellXY(target.gridX, target.gridY);
      this.preview.lineStyle(6, hex(C.green), 1).strokeRoundedRect(px - 3, py - 3, d.width * PITCH - GAP + 6, d.height * PITCH - GAP + 6, 10);
      return;
    }
    const d = itemDef(it.defId);
    const okPlace = canPlace(s.unlockedCells, s.inventory, it.defId, t.tl.x, t.tl.y, [it.instanceId]);
    for (let dy = 0; dy < d.height; dy++)
      for (let dx = 0; dx < d.width; dx++) {
        const cx = t.tl.x + dx;
        const cy = t.tl.y + dy;
        if (cx < 0 || cy < 0 || cx >= GRID_SIZE || cy >= GRID_SIZE) continue;
        const [px, py] = this.cellXY(cx, cy);
        this.preview.fillStyle(okPlace ? hex(C.green) : hex(C.red), 0.3).fillRoundedRect(px, py, CELL, CELL, 8);
      }
  }

  private onDragEnd(p: Phaser.Input.Pointer): void {
    (this as unknown as { pending?: unknown }).pending = undefined;
    if (!this.dragging) return;
    const { it } = this.dragging;
    this.preview.clear();
    this.showSellZone(false);
    const overSell = p.y > this.shopY - 10 && p.y < this.shopY + 260;
    if (overSell) {
      const v = sellValue(it.defId, it.level, it.charges);
      this.dragging = null;
      dialog(this, `Sell ${itemDef(it.defId).name}${it.level > 1 ? ` Lv.${it.level}` : ''} for ${v} credits?`, [
        { label: 'KEEP', color: 'grey', onClick: () => this.renderItems() },
        {
          label: 'SELL',
          color: 'gold',
          onClick: () => {
            sellItem(game.state, it.instanceId);
            sfx.coin();
            game.save();
            this.renderItems();
          },
        },
      ], { image: itemTexture(it.defId) });
      return;
    }
    const t = this.dropTarget(p);
    this.dragging = null;
    if (!t) return this.renderItems();
    const r = dropItem(game.state, it.instanceId, t.pc, t.tl);
    if (r.kind === 'merge' || r.kind === 'wildcard' || r.kind === 'refill') {
      sfx.merge();
      game.save();
      this.renderItems();
      const [px, py] = this.cellXY(t.pc.x, t.pc.y);
      this.burst(px + CELL / 2, py + CELL / 2, r.kind === 'wildcard' ? hex(C.purple) : hex(C.green));
      floatText(this, px + CELL / 2, py, r.msg, r.kind === 'wildcard' ? '#e2b8ff' : C.green, 28);
    } else if (r.kind === 'move') {
      sfx.click();
      game.save();
      this.renderItems();
    } else {
      sfx.deny();
      if (r.msg !== "Doesn't fit there") toast(this, r.msg, '#ffb0a0');
      this.renderItems();
    }
  }

  private burst(x: number, y: number, color: number): void {
    for (let i = 0; i < 18; i++) {
      const a = (i / 18) * Math.PI * 2;
      const sp = this.add.image(x, y, 'glow').setTint(color).setScale(0.25).setDepth(50);
      this.tweens.add({ targets: sp, x: x + Math.cos(a) * 120, y: y + Math.sin(a) * 120, alpha: 0, scale: 0.05, duration: 500, ease: 'Quad.easeOut', onComplete: () => sp.destroy() });
    }
    const ring = this.add.circle(x, y, 20).setStrokeStyle(8, color).setDepth(50);
    this.tweens.add({ targets: ring, radius: 110, alpha: 0, duration: 450, onComplete: () => ring.destroy() });
  }

  // ---------- item info ----------

  private showInfo(it: GridItemInstance): void {
    const d = itemDef(it.defId);
    const st = itemStats(it.defId, it.level);
    const lines = [d.blurb];
    if (st.damage) lines.push(`Damage ${st.damage}   Speed ${st.attackSpeed}/s`);
    if (st.defense) lines.push(`Blocks ${st.defense} hits before recharging`);
    if (d.category === 'ammo') {
      lines.push(`${it.charges ?? AMMO_PER_PACK} / ${AMMO_PER_PACK} shots left`);
      lines.push('Your blaster uses ammo from every pack. Drop a pack on a part-used one to combine them.');
    }
    if (d.maxLevel > 1 && it.level < d.maxLevel) lines.push(`Merge with another Lv.${it.level} to level up!`);
    const lo = computeLoadout(game.state.inventory);
    if ([lo.melee, lo.ranged, lo.shield].some((e) => e?.instanceId === it.instanceId)) lines.push('★ Equipped (your best of this type)');
    const title = `${d.name.toUpperCase()}${d.maxLevel > 1 ? ` LV.${it.level}` : ''}`;
    const sell = { label: `SELL ${sellValue(it.defId, it.level, it.charges)}`, color: 'gold' as const, onClick: () => {
      sellItem(game.state, it.instanceId);
      sfx.coin();
      game.save();
      this.renderItems();
    } };
    if (d.category === 'wildcard') {
      dialog(this, `${d.blurb}`, [
        { label: 'CLOSE', color: 'grey' },
        {
          label: 'OPEN',
          color: 'purple',
          onClick: () => {
            const r = openWildcard(game.state, it.instanceId);
            if (r.ok) {
              sfx.merge();
              game.save();
              this.renderItems();
              const [px, py] = this.cellXY(it.gridX, it.gridY);
              this.burst(px + CELL / 2, py + CELL / 2, hex(C.purple));
              toast(this, r.msg, '#e2b8ff');
            } else {
              sfx.deny();
              toast(this, r.msg, C.red);
            }
          },
        },
      ], { title, image: itemTexture(it.defId) });
      return;
    }
    dialog(this, lines.join('\n'), [{ label: 'CLOSE', color: 'grey' }, sell], { title, image: itemTexture(it.defId) });
  }

  // ---------- shop ----------

  private drawShop(): void {
    this.shopLayer.removeAll(true);
    const y0 = this.shopY;
    const p = panel(this, 20, y0, W - 40, 250, { title: 'SHOP' });
    this.shopLayer.add(p);
    const s = game.state;
    const cardW = 124;
    const slots = [{ id: 'ammo_refill', i: -1 }, ...s.shopStock.map((id, i) => ({ id, i })), { id: 'crystal_wildcard', i: 3 }];
    slots.forEach(({ id, i }, k) => {
      const cx = 34 + k * (cardW + 8);
      const cy = y0 + 34;
      const c = this.add.container(cx, cy);
      this.shopLayer.add(c);
      const g = this.add.graphics();
      const purple = id === MYSTERY_PART.id || id === 'crystal_wildcard';
      const isAmmo = id === 'ammo_refill';
      g.fillStyle(hex(C.ink), 1).fillRoundedRect(-3, -3, cardW + 6, 202, 12);
      g.fillStyle(purple ? 0x3a1a5c : isAmmo ? 0x3b4a30 : hex(C.steel600), 1).fillRoundedRect(0, 0, cardW, 196, 10);
      g.fillStyle(0x000000, 0.25).fillRect(0, 0, cardW, 34);
      c.add(g);
      if (!id) {
        c.add(this.add.text(cardW / 2, 98, 'SOLD', textStyle(26, C.steel300)).setOrigin(0.5));
        return;
      }
      const isCrystal = id === 'crystal_wildcard';
      const plain = !isAmmo && !isCrystal && id !== MYSTERY_PART.id;
      const stock = plain ? parseStock(id) : { defId: '', level: 1 };
      const tex = isAmmo ? 'item_ammo_pack' : isCrystal ? 'item_mystery_wildcard' : id === MYSTERY_PART.id ? 'item_mystery_part' : itemTexture(stock.defId);
      const name = isAmmo ? `AMMO x${AMMO_PER_PACK}` : isCrystal ? 'WILDCARD' : id === MYSTERY_PART.id ? 'MYSTERY' : itemDef(stock.defId).name.toUpperCase();
      c.add(this.add.text(cardW / 2, 17, name, textStyle(name.length > 11 ? 13 : name.length > 9 ? 15 : 17)).setOrigin(0.5));
      const img = this.add.image(cardW / 2, 82, tex);
      img.setScale(Math.min(90 / img.width, 80 / img.height));
      c.add(img);
      if (plain && itemDef(stock.defId).maxLevel > 1) {
        const lvCol = stock.level >= 2 ? C.green : '#ffffff';
        c.add(this.add.text(6, 40, `LV.${stock.level}`, textStyle(16, lvCol)).setOrigin(0, 0));
      }
      if (plain && hasMergePartner(s, stock.defId, stock.level)) {
        const mb = this.add.container(cardW / 2, 116);
        const mg = this.add.graphics();
        mg.fillStyle(hex(C.ink), 1).fillRoundedRect(-50, -14, 100, 28, 14);
        mg.fillStyle(hex(C.green), 1).fillRoundedRect(-47, -11, 94, 22, 11);
        mb.add(mg);
        mb.add(this.add.text(0, 0, 'MERGE!', textStyle(16, C.ink, { strokeThickness: 0 })).setOrigin(0.5));
        c.add(mb);
        this.tweens.add({ targets: mb, scale: 1.12, yoyo: true, repeat: -1, duration: 450, ease: 'Sine.easeInOut' });
      }
      const price = isAmmo ? AMMO_PRICE : isCrystal ? WILDCARD_CRYSTAL_PRICE : shopPrice(id);
      c.add(this.add.image(cardW / 2 - 34, 136, isCrystal ? 'crystal' : 'coin').setDisplaySize(26, isCrystal ? 28 : 26));
      c.add(this.add.text(cardW / 2 - 16, 136, `${price}`, textStyle(22, isCrystal ? '#e2b8ff' : C.gold)).setOrigin(0, 0.5));
      const can = isCrystal ? s.crystals >= price : s.credits >= price;
      const b = button(this, cardW / 2, 172, cardW - 16, 40, 'BUY', 'green', () => {
        const r = isAmmo ? buyAmmo(s) : isCrystal ? buyWildcardWithCrystals(s) : buyShopItem(s, i);
        if (r.ok) {
          sfx.buy();
          game.save();
          toast(this, r.msg, C.green);
          this.drawShop();
          this.renderItems();
        } else {
          sfx.deny();
          toast(this, r.msg, '#ffb0a0');
        }
      }, { fontSize: 20 });
      b.setEnabled(can);
      c.add(b);
    });
  }

  private buildSellZone(): void {
    this.sellZone = this.add.container(0, 0).setDepth(8).setVisible(false);
    const g = this.add.graphics();
    g.fillStyle(0x3a2a08, 0.95).fillRoundedRect(20, this.shopY - 6, W - 40, 262, 16);
    g.lineStyle(6, hex(C.gold), 1).strokeRoundedRect(20, this.shopY - 6, W - 40, 262, 16);
    this.sellZone.add(g);
    this.sellZone.add(this.add.image(W / 2 - 160, this.shopY + 124, 'ic_sell').setScale(1.1));
    this.sellText = this.add.text(W / 2 + 40, this.shopY + 124, '', textStyle(32, C.gold, { align: 'center' })).setOrigin(0.5);
    this.sellZone.add(this.sellText);
    drawRivet(g, 40, this.shopY + 14);
  }

  private showSellZone(on: boolean, it?: GridItemInstance): void {
    this.sellZone.setVisible(on);
    if (on && it) this.sellText.setText(`DROP HERE\nTO SELL +${sellValue(it.defId, it.level, it.charges)}`);
  }
}
