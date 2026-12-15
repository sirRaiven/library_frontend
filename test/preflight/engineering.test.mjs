import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {setTimeout as sleep} from 'node:timers/promises';
import {createPollingLifecycle} from '../../app/utils/visible-polling.ts';
import {formatValue,escapeHtml,fileSafe,totalRows} from '../../app/utils/report-export/shared.ts';
import {readDesignCss} from '../../scripts/read-design-css.mjs';
const read=p=>readFileSync(new URL('../../'+p,import.meta.url),'utf8');
test('report formatting is preserved after module extraction',()=>{
 assert.equal(formatValue(null),'');assert.equal(formatValue(1234,'number'),'1,234');assert.equal(formatValue(12.345,'percent'),'12.35%');assert.equal(formatValue('unparseable','date'),'unparseable');assert.equal(fileSafe(' Library / Report '),'library-report');assert.equal(escapeHtml('<a href="x">&'), '&lt;a href=&quot;x&quot;&gt;&amp;');assert.deepEqual(totalRows({rows:[{a:1}],totalRow:{a:2}}),[{a:1},{a:2}]);
});
test('format-specific exports remain lazy and print stays available',()=>{const p=read('app/composables/useLibraryReportExport.ts');for(const n of ['pdf','docx','xlsx'])assert.ok(p.includes(`await import("~/utils/report-export/${n}")`));assert.ok(p.includes('previewAndPrint'));assert.match(read('app/utils/report-export/pdf.ts'),/import\("jspdf"\)/);assert.match(read('app/utils/report-export/docx.ts'),/import\("docx"\)/);assert.match(read('app/utils/report-export/xlsx.ts'),/loadExcelJs\(\)/)});
test('polling lifecycle starts once, suppresses hidden polling, and disposes timers and listeners',async()=>{
 const originalWindow=globalThis.window, originalDocument=globalThis.document;let id=0,calls=0;const timers=new Map(),listeners=new Set();
 globalThis.window={setInterval(fn){timers.set(++id,fn);return id},clearInterval(i){timers.delete(i)}};globalThis.document={visibilityState:'hidden',addEventListener(_,fn){listeners.add(fn)},removeEventListener(_,fn){listeners.delete(fn)}};
 try{const lifecycle=createPollingLifecycle();const task=async()=>{calls++};lifecycle.start(task,()=>true,1000);lifecycle.start(task,()=>true,1000);assert.equal(timers.size,1);assert.equal(listeners.size,1);await sleep(0);assert.equal(calls,0);globalThis.document.visibilityState='visible';for(const listener of listeners)listener();await sleep(0);assert.equal(calls,1);lifecycle.stop();lifecycle.stop();assert.equal(timers.size,0);assert.equal(listeners.size,0);for(let i=0;i<100;i++){lifecycle.start(task,()=>true,1000);lifecycle.stop()}await sleep(0);assert.equal(timers.size,0);assert.equal(listeners.size,0);assert.equal(calls,1)}finally{globalThis.window=originalWindow;globalThis.document=originalDocument}
});
test('CSS entry keeps library imports first and the established cascade markers in order',()=>{const entry=read('app/assets/css/main.css');assert.ok(entry.startsWith('@import "tailwindcss";\n@import "@nuxt/ui";'));const css=readDesignCss();const markers=['SNCBT Library Design System v2','Product canvas:','SNC-LIBIS component styles','Member portal refinement','Readability pass:'];let last=-1;for(const marker of markers){const i=css.indexOf(marker);assert.ok(i>last,marker);last=i}assert.ok(!css.includes('@import "./layers/'))});
