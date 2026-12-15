import test from 'node:test';
import assert from 'node:assert/strict';
import {createCheckoutAttempt} from '../../app/utils/checkout-attempt.ts';
test('checkout form retains key after uncertainty and rotates on change or explicit clear',()=>{
 let n=0;const attempt=createCheckoutAttempt(()=>new Uint8Array(16).fill(++n));
 const payload={member:'synthetic',copies:['a'],due:'2026-12-15'};
 const key=attempt.key(payload);assert.match(key,/^[a-f0-9]{32}$/);assert.equal(attempt.key({...payload}),key);assert.equal(n,1);
 const changed=attempt.key({...payload,copies:['b']});assert.notEqual(changed,key);assert.equal(n,2);
 attempt.clear();assert.notEqual(attempt.key(payload),key);assert.equal(n,3);
});
test('checkout forms are isolated; malformed randomness fails closed',()=>{
 const a=createCheckoutAttempt(()=>new Uint8Array(16).fill(1));const b=createCheckoutAttempt(()=>new Uint8Array(16).fill(2));
 assert.notEqual(a.key({}),b.key({}));assert.throws(()=>createCheckoutAttempt(()=>new Uint8Array(1)).key({}),/Unable/);
});
