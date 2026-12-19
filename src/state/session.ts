// The one live copy of the save state, shared by all scenes.
import type { PlayerState } from '../data/types.ts';
import { setMuted } from '../sound.ts';
import { loadGame, resetSave, saveGame } from './store.ts';

const MUTE_KEY = 'merge-fight-muted';

function loadMuted(): boolean {
  try {
    return typeof localStorage !== 'undefined' && localStorage.getItem(MUTE_KEY) === '1';
  } catch {
    return false;
  }
}

export const game = {
  state: loadGame() as PlayerState,
  muted: loadMuted(),
  save(): void {
    saveGame(this.state);
  },
  reset(): void {
    this.state = resetSave();
    saveGame(this.state);
  },
  setMuted(m: boolean): void {
    this.muted = m;
    setMuted(m);
    try {
      localStorage.setItem(MUTE_KEY, m ? '1' : '0');
    } catch {
      /* ignore */
    }
  },
};

setMuted(game.muted);
