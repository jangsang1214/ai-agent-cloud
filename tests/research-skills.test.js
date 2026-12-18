import test from 'node:test';
import assert from 'node:assert/strict';
import { analyzeResearch, closedBars, evidence, ote, pivots, sizeLong, structure, volumeProfile } from '../src/market/researchSkills.js';

const at=Date.parse('2026-12-04T14:30:00Z');
const bar=(i,low=98,high=102)=>({timestamp:at+i*300000,closed:true,open:(low+high)/2,close:(low+high)/2,low,high,volume:1000});
const meta={symbol:'QLD',asOf:at+15*60000,session:'regular',timeframe:'5m',source:'licensed sample',exchange:'NYSE Arca',
 adjustment:'raw',instrumentCurrency:'USD',delayMinutes:0,authorizedForAnalysis:true};
const near=(a,b)=>assert.ok(Math.abs(a-b)<1e-9);
test('closed-only, missing price, duplicate and unfinished buckets rejected',()=>{
 const input=[bar(0),bar(0),bar(1),{...bar(2),closed:false},bar(3),{...bar(1),timestamp:at+1,low:null}];
 assert.deepEqual(closedBars(input,at+3*300000,'5m').map(a=>a.timestamp),[at+300000]);
});
test('OTE 62–79% with 70.5% center for both directions',()=>{
 const b=ote(100,120,'bull'),s=ote(100,120,'bear');
 [104.2,105.9,107.6].forEach((v,i)=>near(b[i],v));
 [112.4,114.1,115.8].forEach((v,i)=>near(s[i],v));
 assert.equal(ote(120,100,'bull'),null);
});
test('pivot requires two completed bars on either side',()=>{
 const input=[bar(0),bar(1),bar(2,96,103),bar(3),bar(4)];
 assert.deepEqual(pivots(input.slice(0,4)),[]);
 assert.deepEqual(pivots(input),[]); // ambiguous outside bar cannot establish pivot order
 const highOnly=[bar(0),bar(1),bar(2,98,103),bar(3),bar(4)];
 assert.deepEqual(pivots(highOnly).map(p=>[p.type,p.price,p.confirmed]),[['high',103,4]]);
 assert.equal(structure(input).leg,null); // two extrema in one bar do not form a completed leg
});
test('volume profile uses executed price and size, lower tie, contiguous 70% area',()=>{
 const pairs=[[99.25,20],[100.25,40],[101.25,20],[102.25,20]];
 const v=volumeProfile(pairs.map(([price,size])=>({price,size,timestamp:at+1})),{binWidth:1,start:at,end:at+10});
 near(v.poc,100.5); near(v.val,99); near(v.vah,102); near(v.coverage,.8);
 near(v.vwap,100.65);
 assert.equal(volumeProfile([{timestamp:at,close:100,volume:9}],{binWidth:1,start:at,end:at+10}),null);
});
test('unverified provenance and stale bars cannot yield a current setup',()=>{
 assert.equal(analyzeResearch({...meta,authorizedForAnalysis:false},meta.asOf).state,'unavailable');
 const r=analyzeResearch({...meta,bars:[bar(0),bar(1),bar(2)]},meta.asOf+3600000);
 assert.equal(r.state,'review');
 assert.equal(r.vp,null); assert.equal(r.vwap,null);
 assert.equal(r.historical,true); assert.equal(r.risk,null);
 assert.ok(r.blockers.some(x=>x.includes('과거')));
});
test('incomplete VP metadata cannot masquerade as actual session volume',()=>{
 const trades=[{price:101.25,size:10,timestamp:at+1}];
 const p={...meta,bars:[bar(0),bar(1),bar(2)],binWidth:.50,trades,tradeCoverage:'complete',tradeAdjustment:'raw',
  tradeVenue:'test consolidated feed',tradeFiltering:'eligible-corrected',tradeStart:at,tradeEnd:meta.asOf};
 assert.ok(analyzeResearch(p,meta.asOf).vp);
 assert.equal(analyzeResearch({...p,tradeCoverage:'partial'},meta.asOf).vp,null);
 assert.equal(analyzeResearch({...p,bars:[bar(1),bar(2)]},meta.asOf).vp,null);
});
test('notes accept only dated allowed issuer/regulator sources; cash caps size',()=>{
 const data={publishedAt:at,role:'macro',note:'calendar'};
 assert.equal(evidence([{...data,url:'https://www.bls.gov/schedule/'},{...data,url:'https://bls.gov.example.test/'}],at).length,1);
 assert.equal(evidence([{...data,publishedAt:at+1,url:'https://www.bls.gov/schedule/'}],at).length,0);
 assert.equal(sizeLong({entry:100,invalidation:95,riskUsd:50,cashUsd:550,reservedUsd:100,slippageUsd:1}),4);
 assert.equal(sizeLong({entry:100,invalidation:105,riskUsd:50,cashUsd:550}),null);
});
