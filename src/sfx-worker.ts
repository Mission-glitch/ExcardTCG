// Makes every sound effect away from the page, so that making them never holds up the picture.
import { renderGameSound } from './sfx-set';
import { SOUNDS, type SoundId } from './sfx-synth';

const post = self.postMessage.bind(self) as unknown as (message: unknown, transfer: Transferable[]) => void;
for (const kind of Object.keys(SOUNDS) as SoundId[]) {
  const take = renderGameSound(kind);
  post({ kind, take }, [take.left.buffer, take.right.buffer]);
}
self.close();
