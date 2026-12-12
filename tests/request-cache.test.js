import test from 'node:test';
import assert from 'node:assert/strict';
import {createBarCache} from '../src/evaluation/requestCache.js';
import {trackingInput} from '../src/evaluation/model.js';
const sample=s=>({symbol:s,recency:'historical-completed',bars:Array.from({length:30},()=>({}))});
test('coalesces simultaneous requests and caches only a bounded time',async()=>{
 let calls=0,t=Date.parse('2026-12-11T15:00:00Z');const get=createBarCache(async s=>{calls++;return sample(s)},{now:()=>t});
 await Promise.all([get('IONQ'),get('IONQ')]);assert.equal(calls,1);await get('IONQ');assert.equal(calls,1);t+=61000;await get('IONQ');assert.equal(calls,2);
});
test('one cancelled client cannot cancel another; failures are not cached',async()=>{
 let calls=0,release;const get=createBarCache((s)=>{calls++;return new Promise(r=>release=()=>r(sample(s)))});
 const a=new AbortController();const p=get('SPY',a.signal),q=get('SPY');await Promise.resolve();a.abort();await assert.rejects(p);release();await q;assert.equal(calls,1);
 let fails=0;const bad=createBarCache(async()=>{fails++;throw Error('429')});await assert.rejects(bad('SPY'));await assert.rejects(bad('SPY'));assert.equal(fails,2);
});
test('tracking rejects invalid data independently of the benchmark',()=>{assert.throws(()=>trackingInput('IONQ',{symbol:'QQQ'}));});
