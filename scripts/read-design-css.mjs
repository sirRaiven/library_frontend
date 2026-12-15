import {readFileSync} from 'node:fs';
import {resolve,dirname} from 'node:path';
export function readDesignCss(entry = resolve('app/assets/css/main.css')) {
  return readFileSync(entry,'utf8').replace(/^@import "(\.\/layers\/[a-z-]+\.css)";\r?\n/gm, (_match,relative) => readFileSync(resolve(dirname(entry),relative),'utf8'));
}
