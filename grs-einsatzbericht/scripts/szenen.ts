import {parseArgs} from 'node:util';
import {SZENEN} from '../src/szenen3d/szenen';
import {rendere3d, STANDARD_GL, type Gl} from './lib/rendern3d';
import {zeigeFehler} from './lib/werkzeug';

/**
 * Rendert die animierten 3D-Szenen nach input/ki/<name>.mp4.
 *   npm run szenen                     alle
 *   npm run szenen -- klingeln tuer    nur diese
 */
const {values, positionals} = parseArgs({
  allowPositionals: true,
  options: {
    /** Bilder pro Frame fuer Kantenglaettung und Bewegungsunschaerfe */
    proben: {type: 'string', default: '6'},
    /** Wie viele Clips gleichzeitig */
    parallel: {type: 'string'},
    skala: {type: 'string', default: '1'},
    gl: {type: 'string', default: STANDARD_GL},
  },
});

rendere3d(positionals.length ? positionals : Object.keys(SZENEN), {
  proben: Number(values.proben),
  parallel: values.parallel ? Number(values.parallel) : undefined,
  skala: Number(values.skala),
  gl: values.gl as Gl,
}).catch(zeigeFehler);
