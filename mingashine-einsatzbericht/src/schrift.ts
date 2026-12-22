import {loadFont} from '@remotion/fonts';
import {staticFile} from 'remotion';

export const SCHRIFT = 'Inter';

for (const gewicht of ['500', '600', '700', '800']) {
  loadFont({
    family: SCHRIFT,
    url: staticFile(`schrift/inter-${gewicht}.woff2`),
    weight: gewicht,
  });
}
