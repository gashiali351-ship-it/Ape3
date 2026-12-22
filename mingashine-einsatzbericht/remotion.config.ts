import {Config} from '@remotion/cli/config';

// Nur fuer die Vorschau (npm run vorschau). Der fertige Render laeuft ueber scripts/render.ts.
Config.setPublicDir('build/public');
Config.setEntryPoint('src/index.ts');
