import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from "node:url";
import { normalizeStrapiOrigin } from '../../config/strapi-origin.mjs';
const read = p => readFileSync(new URL('../../'+p, import.meta.url), 'utf8');
test('development and same-origin API URLs', () => {
  for (const val of ['', ' ', undefined]) assert.equal(normalizeStrapiOrigin(val), '');
  assert.equal(normalizeStrapiOrigin(' http://localhost:1337/ '),'http://localhost:1337');
  assert.equal(normalizeStrapiOrigin('http://192.168.1.3:1337'), 'http://192.168.1.3:1337');
  assert.equal(normalizeStrapiOrigin('https://API.Example.edu:443/'), 'https://api.example.edu');
});
test('reject ambiguous origins, credentials and URL paths', () => {
  for (const val of ['/api','//','//example.edu','https://example.edu/api','https://example.edu/../','https://example.edu?','https://example.edu/#','https://user:pass@example.edu','https://example.edu\\api','ftp://example.edu','https://']) assert.throws(() => normalizeStrapiOrigin(val), /NUXT_PUBLIC_STRAPI_URL/);
});
test('production uses HTTPS or same-origin', () => {
  assert.throws(() => normalizeStrapiOrigin('http://localhost:1337',{requireHttps:true}), /HTTPS/);
  assert.equal(normalizeStrapiOrigin('',{requireHttps:true}), '');
  assert.equal(normalizeStrapiOrigin('https://api.example.edu',{requireHttps:true}), 'https://api.example.edu');
});
test('production CLI shares validation and process environment overrides file', () => {
  const script = new URL('../../scripts/verify-production-env.mjs', import.meta.url);
  for(const [value,status] of [['',0],['https://api.example.edu',0],['http://localhost:1337',1],['//',1]]) {
    const r=spawnSync(process.execPath,[fileURLToPath(script)],{env:{...process.env,NUXT_PUBLIC_STRAPI_URL:value},encoding:'utf8'});
    assert.equal(r.status,status,r.stderr);
  }
});
test('manifest and lock agree; browser export dependency is nonoptional', () => {
  const p=JSON.parse(read('package.json')), l=JSON.parse(read('package-lock.json'));
  for (const key of ['dependencies','devDependencies','engines']) assert.deepEqual(p[key],l.packages[''][key]);
  assert.equal(p.dependencies['regenerator-runtime'],'0.13.11');
  assert.equal(l.packages['node_modules/regenerator-runtime'].version,'0.13.11');
  assert.notEqual(l.packages['node_modules/regenerator-runtime'].optional,true);
});
test('obsolete report page redirects without loading the old report feature', () => {
  assert.match(read('app/pages/librarian/reports.vue'),/navigateTo\("\/librarian\/dashboard"/);
  assert.doesNotMatch(read('app/pages/librarian/reports.vue'),/useLibraryReports/);
  assert.match(read('nuxt.config.ts'),/"\/librarian\/reports":\s*\{ redirect:/);
  assert.ok(existsSync(new URL('../../app/pages/admin/reports.vue', import.meta.url)));
});
