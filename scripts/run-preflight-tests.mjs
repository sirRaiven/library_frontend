import {readdirSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import path from 'node:path';
import {spawnSync} from 'node:child_process';
const root=fileURLToPath(new URL('../',import.meta.url));
const files=['phase1','preflight'].flatMap(dir=>readdirSync(path.join(root,'test',dir)).filter(name=>/\.test\.mjs$/.test(name)).sort().map(name=>path.join('test',dir,name)));
const result=spawnSync(process.execPath,['--experimental-strip-types','--test',...files],{cwd:root,stdio:'inherit'});if(result.error)throw result.error;process.exit(result.status??1);
