import {loadFont} from '@remotion/fonts';
import {staticFile} from 'remotion';
import {SCHRIFT, SCHRIFT_MANGA} from './config';

for (const gewicht of ['500', '600', '700', '800']) {
  loadFont({
    family: SCHRIFT,
    url: staticFile(`schrift/inter-${gewicht}.woff2`),
    weight: gewicht,
  });
}

loadFont({family: SCHRIFT_MANGA, url: staticFile('schrift/bangers.woff2'), weight: '400'});
