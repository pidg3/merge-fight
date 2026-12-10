import type Phaser from 'phaser';
import { SPRITES } from './sprites.ts';

function loadImage(svg: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('SVG failed to load'));
    img.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
  });
}

/** Rasterise every SVG sprite into a Phaser texture (key = sprite name). */
export async function loadSvgTextures(scene: Phaser.Scene, onProgress?: (f: number) => void): Promise<void> {
  const entries = Object.entries(SPRITES);
  let done = 0;
  await Promise.all(
    entries.map(async ([key, def]) => {
      if (scene.textures.exists(key)) return;
      try {
        const img = await loadImage(def.svg);
        // Draw to a canvas first so the texture is a plain bitmap at the SVG's size.
        const canvas = document.createElement('canvas');
        canvas.width = def.w;
        canvas.height = def.h;
        canvas.getContext('2d')?.drawImage(img, 0, 0, def.w, def.h);
        scene.textures.addCanvas(key, canvas);
      } catch (e) {
        console.warn(`texture ${key} failed`, e);
      }
      done++;
      onProgress?.(done / entries.length);
    }),
  );
}
