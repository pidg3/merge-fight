// Dev tool: writes every sprite to one HTML contact sheet for visual review.
// Usage: node scripts/art-sheet.ts > /tmp/sheet.html
import { SPRITES } from '../src/art/sprites.ts';

const cells = Object.entries(SPRITES)
  .map(([k, s]) => `<figure><div style="width:${s.w}px;height:${s.h}px">${s.svg}</div><figcaption>${k} ${s.w}x${s.h}</figcaption></figure>`)
  .join('');
process.stdout.write(`<!DOCTYPE html><html><body style="margin:0;background:#3a4350;font:12px sans-serif;color:#fff">
<div style="display:flex;flex-wrap:wrap;gap:14px;padding:14px;align-items:flex-end">${cells}</div></body></html>`);
