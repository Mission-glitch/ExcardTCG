// Slots on the table are wide and low, so they show only a strip of each picture.
// This says where the face (or the main object) is, so that the strip is always the interesting part.

/** Card id -> height of the face in a picture that is 576 high. Cards not listed use the usual crop. */
const FACE_Y: Record<string, number> = {
  'silas-apprentice': 178, 'silas-raven': 172, 'silas-twin-blades': 190, 'silas-poisoner': 178, 'silas-shadow-archer': 180, 'silas-pathfinder': 180,
  'silas-debt-collector': 172, 'silas-executioner': 172, 'silas-soul-sealer': 200, 'silas-nameless': 190, 'silas-backdoor': 190, 'silas-vanish': 190,
  'silas-acid': 255, 'silas-contract': 240, 'silas-dark-alley': 245, 'token-poison': 285,
  'token-mer-see': 210, 'token-mer-devour': 210, 'token-mer-step': 190, 'token-mer-clone': 200, 'mer-acolyte': 205, 'mer-candle': 205, 'mer-zealot': 190,
  'mer-scribe': 215, 'mer-hooded': 230, 'mer-sentinel': 220, 'mer-warden': 190, 'mer-herald': 175, 'mer-oracle': 172, 'mer-omen': 190, 'mer-verdict': 178,
  'mer-collapse': 200, 'mer-abyss': 255, 'mer-leak': 215, 'mer-drops': 250, 'mer-chant': 200,
  'vera-bone-rat': 220, 'vera-walking-bones': 170, 'vera-soul-thrall': 270, 'vera-gravedigger': 194, 'vera-risen-knight': 178, 'vera-maggot-king': 205,
  'vera-open-grave': 221, 'vera-revive-ritual': 172, 'vera-sacrifice-fiend': 189, 'vera-hungry-fiend': 235, 'vera-corpse-giant': 170, 'vera-calamity-fiend': 175,
  'vera-price-of-power': 220, 'vera-rend': 275, 'vera-demon-altar': 190, 'trig-haunted': 205, 'trig-revealed': 260, 'trig-heal': 185, 'trig-liar': 225,
  'token-silver-soldier': 172, 'krov-spearman': 210, 'krov-archer': 180, 'krov-recruit': 285, 'krov-shieldbearer': 180, 'krov-trumpeter': 215, 'krov-cavalry': 205,
  'krov-bannerman': 150, 'krov-instructor': 195, 'krov-sergeant': 195, 'krov-aida': 215, 'krov-raise-shield': 215, 'krov-all-out': 260, 'krov-reinforce': 275,
  'krov-full-assault': 235, 'krov-barracks': 245,
  'ill-apprentice': 245, 'ill-shadow-doll': 194, 'ill-scribe': 245, 'ill-conman': 220, 'ill-librarian': 180, 'ill-tragedy-troupe': 178, 'ill-assistant': 185,
  'ill-faceless': 180, 'ill-conjurer': 215, 'ill-double-act': 205, 'ill-grand-illusion': 200, 'ill-whisper': 195, 'ill-glint': 215, 'ill-mist': 215,
  'ill-tome-secret': 210, 'ill-forked-tongue': 200, 'ill-bolt': 240, 'ill-tower': 200, 'token-ill-spark': 184,
  'alice-clock-rabbit': 180, 'alice-cheshire': 210, 'alice-tea-guest': 160, 'alice-hatter': 245, 'alice-heart-knight': 188, 'alice-dream-keeper': 186,
  'alice-rag-doll': 205, 'alice-card-soldier': 190, 'alice-queen-hearts': 190, 'alice-afternoon-tea': 175, 'alice-drink-me': 325, 'alice-wake-up': 205,
  'alice-rabbit-hole': 233, 'alice-eternal-slumber': 310, 'alice-endless-tea': 270, 'token-dream-doll': 205, 'token-dream-true': 190, 'token-playing-card': 260,
};

const USUAL = 0.2;
// A slot shows about 180 of the 576, and the name covers the bottom of that
const share = (y: number): number => Math.max(0, Math.min(1, (y - 66) / 396));

/** 0 = show the top of the picture, 1 = the bottom. */
export function artFocus(url: string): number {
  const y = FACE_Y[url.slice(url.lastIndexOf('/') + 1).replace(/\.\w+$/, '')];
  return y === undefined ? USUAL : share(y);
}

const style = document.createElement('style');
style.textContent = Object.entries(FACE_Y)
  .map(([id, y]) => `img[src$='/${id}.webp']{object-position:center ${(share(y) * 100).toFixed(0)}% !important}`)
  .join('\n');
document.head.append(style);
