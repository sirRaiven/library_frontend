import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import ts from 'typescript';
const source = readFileSync(new URL('../../app/utils/viewport-loading.ts', import.meta.url), 'utf8');
const code = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 } }).outputText;
const { createViewportLoading, registerViewportLoading, trackViewportRead } = await import('data:text/javascript;base64,'+Buffer.from(code).toString('base64'));
const fixture = (t) => {
  t.mock.timers.enable({ apis: ['setTimeout'] });
  const changes = [];
  const loading = createViewportLoading(value => changes.push(value), 150, 12000);
  return { loading, changes, tick: ms => t.mock.timers.tick(ms) };
};
test('startup visible immediately; closes once ready', t => {
  const { loading, changes } = fixture(t);
  loading.begin(true); assert.deepEqual(changes, [true]);
  loading.finish(); assert.deepEqual(changes, [true,false]);
});
test('fast navigation never shows splash', t => {
  const { loading, changes, tick } = fixture(t);
  loading.begin(); tick(149); loading.finish(); tick(12000);
  assert.deepEqual(changes, []);
});
test('slow navigation waits for captured reads to settle', t => {
  const { loading, changes, tick } = fixture(t);
  loading.begin(); const a=loading.track(), b=loading.track();
  loading.finish(); tick(150); assert.deepEqual(changes,[true]);
  a(); a(); assert.deepEqual(changes,[true]); b(); assert.deepEqual(changes,[true,false]);
});
test('safety timeout releases overlay even if a read never resolves', t => {
  const { loading, changes, tick } = fixture(t);
  loading.begin(true); loading.track(); loading.finish(); tick(12000);
  assert.deepEqual(changes,[true,false]);
});
test('stale completion and stale readiness cannot end a newer route', t => {
  const { loading, changes, tick } = fixture(t);
  const old=loading.begin(true); const done=loading.track();
  loading.begin(); const current=loading.track();
  done(); loading.finish(old); tick(1000); assert.deepEqual(changes,[true]);
  loading.finish(); current(); assert.deepEqual(changes,[true,false]);
});
test('failed navigation clears timers', t => {
  const { loading, changes, tick } = fixture(t);
  loading.begin(); loading.stop(); tick(12000); assert.deepEqual(changes,[]);
});
test('polling, writes and later background requests do not hold splash', t => {
  const { loading, changes } = fixture(t);
  const app={}; registerViewportLoading(app,loading); loading.begin(true);
  trackViewportRead(app,'/api/notification-center/summary');
  trackViewportRead(app,'/api/student-portal/notifications');
  trackViewportRead(app,'/api/system-monitoring/session/start');
  trackViewportRead(app,'/api/library/checkout','POST');
  loading.finish(); trackViewportRead(app,'/api/books');
  assert.deepEqual(changes,[true,false]);
});
test('application read tracking is isolated, and finally releases on failure', async t => {
  const { loading, changes } = fixture(t);
  const app={}; registerViewportLoading(app,loading); loading.begin(true);
  trackViewportRead({},'/api/books');
  const release=trackViewportRead(app,'/api/books'); loading.finish();
  assert.deepEqual(changes,[true]);
  await assert.rejects(async()=>{try { throw Error('offline'); } finally { release(); }});
  assert.deepEqual(changes,[true,false]);
});
