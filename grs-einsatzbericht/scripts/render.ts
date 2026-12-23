import {parseArgs} from 'node:util';
import {bereiteVor} from './prepare';
import {rendereFilm} from './lib/film';
import {freierName, tagIso, zeigeFehler} from './lib/werkzeug';

const {values: optionen} = parseArgs({
  options: {
    /** z. B. --datum 22.12. */
    datum: {type: 'string'},
    /** halbe Aufloesung zum schnellen Pruefen */
    schnell: {type: 'boolean', default: false},
  },
});

const main = async () => {
  const start = Date.now();
  const video = await bereiteVor({datum: optionen.datum});
  const ort = video.titel.toLocaleLowerCase('de-DE').replace(/[^\p{L}\p{N}]+/gu, '-');
  const ziel = freierName(`einsatzbericht_${ort}_${tagIso()}${optionen.schnell ? '_vorschau' : ''}`);
  await rendereFilm({id: 'Einsatzbericht', inputProps: video, ziel, schnell: optionen.schnell, start});
};

main().catch(zeigeFehler);
