// The clubs of the Floodlight Cup: invented names, kits and squads.
import { makeRandom } from './random.js';

export const CLUBS = [
  { name: 'Harbor Hawks', short: 'HAW', shirt: '#1f4fb8', trim: '#ffd23f', shorts: '#f4f6fb', skin: 0, keeper: '#2bd47d' },
  { name: 'Ember City', short: 'EMB', shirt: '#d8342c', trim: '#ffffff', shorts: '#1a1a22', skin: 1, keeper: '#f2e14c' },
  { name: 'Sunspire United', short: 'SUN', shirt: '#f6c21c', trim: '#1b2a6b', shorts: '#1b2a6b', skin: 2, keeper: '#9b5de5' },
  { name: 'Frostgate', short: 'FRO', shirt: '#f3f6fb', trim: '#43a5ff', shorts: '#43a5ff', skin: 3, keeper: '#ff6f3c' },
  { name: 'Violet Vale', short: 'VIO', shirt: '#7a3fd0', trim: '#f9f871', shorts: '#ffffff', skin: 4, keeper: '#ff9f1c' },
  { name: 'Copperhead', short: 'COP', shirt: '#ef7d2d', trim: '#1c1c1c', shorts: '#2b2b2b', skin: 5, keeper: '#3ec1d3' },
];

const FIRST = ['Ari', 'Bo', 'Cal', 'Dax', 'Eli', 'Fin', 'Gus', 'Hal', 'Ivo', 'Jet', 'Kai', 'Lio', 'Max', 'Nico', 'Oz', 'Pim', 'Rui', 'Sol', 'Teo', 'Uli', 'Vin', 'Wes', 'Yan', 'Zed'];
const LAST_A = ['Brum', 'Cor', 'Dal', 'Fen', 'Gar', 'Hol', 'Kes', 'Lun', 'Mar', 'Nor', 'Pell', 'Quin', 'Ros', 'Sab', 'Tor', 'Var', 'Wyn'];
const LAST_B = ['ley', 'sen', 'ano', 'ick', 'ova', 'ham', 'dez', 'mann', 'ello', 'by', 'ard', 'ski', 'ton', 'ez'];

export const SKINS = ['#f1c7a3', '#8d5a3b', '#e0ac7e', '#5c3a26', '#c68a62', '#f6d9bf'];
export const HAIR = ['#2a1b10', '#111111', '#7a4b21', '#d9b25b', '#3b2b20', '#a53b1e'];

/** Seven named players for a club, the same every time for the same club. */
export function makeSquad(clubIndex) {
  const random = makeRandom(1000 + clubIndex * 77);
  const squad = [];
  const numbers = [1, 4, 5, 8, 6, 7, 9];
  for (let index = 0; index < 7; index += 1) {
    const first = FIRST[Math.floor(random() * FIRST.length)];
    const last = LAST_A[Math.floor(random() * LAST_A.length)] + LAST_B[Math.floor(random() * LAST_B.length)];
    squad.push({
      name: `${first} ${last}`,
      short: last,
      number: numbers[index],
      skin: SKINS[Math.floor(random() * SKINS.length)],
      hair: HAIR[Math.floor(random() * HAIR.length)],
      pace: 0.94 + random() * 0.1,
      shooting: 0.85 + random() * 0.2,
    });
  }
  return squad;
}
