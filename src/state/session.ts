// The one live copy of the save state, shared by all scenes.
import type { PlayerState } from '../data/types.ts';
import { loadGame, resetSave, saveGame } from './store.ts';

export const game = {
  state: loadGame() as PlayerState,
  save(): void {
    saveGame(this.state);
  },
  reset(): void {
    this.state = resetSave();
    saveGame(this.state);
  },
};
