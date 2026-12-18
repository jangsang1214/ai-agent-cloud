import test from 'node:test';
import assert from 'node:assert/strict';
import {dataStatus,getData,financialRows,filingRows,treasuryRows} from '../server/data.js';
import {massiveRequest} from '../server/massive.js';
test('unconfigured licensed feeds fail closed; public feeds do not claim verification',async()=>{
  delete process.env.MASSIVE_API_KEY;delete process.env.ATLAS_LICENSED_DATA;delete process.env.ATLAS_YAHOO_ALLOWED;
  const s=dataStatus().feeds;assert.equal(s.find(x=>x.kind==='news').configured,false);assert.equal(s.find(x=>x.kind==='macro').configured,true);
  assert.equal(s.find(x=>x.kind==='macro').lastCheck,null);
  await assert.rejects(getData({kind:'news',symbol:'IONQ'}),e=>e.statusCode===503);
  await assert.rejects(getData({kind:'daily',symbol:'IONQ'}),e=>e.statusCode===503);
  await assert.rejects(getData({kind:'unknown'}),e=>e.statusCode===400);
  await assert.rejects(massiveRequest('https://example.com','not-a-real-key'),e=>e.statusCode===502);
});
test('SEC factual rows keep duration, source filing date and missing metrics',()=>{
  const x=financialRows({facts:{'us-gaap':{Revenues:{units:{USD:[
    {val:100,start:'2025-01-01',end:'2025-09-30',filed:'2025-11-01',form:'10-Q'},
    {val:150,start:'2026-01-01',end:'2026-09-30',filed:'2026-11-01',form:'10-Q'},
    {val:99,start:'2026-07-01',end:'2026-09-30',filed:'2026-10-30',form:'10-Q'}
  ]}}}}});
  assert.equal(x.length,1);assert.equal(x[0].value,150);assert.equal(x[0].start,'2026-01-01');assert.equal(x[0].priorYearValue,100);assert.equal(x[0].filed,'2026-11-01');
});
test('SEC filing URLs constrained to valid accessions and primary docs',()=>{
  const x=filingRows({filings:{recent:{form:['8-K','4'],accessionNumber:['0001234567-26-000001','0001234567-26-000002'],primaryDocument:['release.htm','../../bad'],filingDate:['2026-11-05','2026-11-05']}}},'0001234567');
  assert.equal(x.length,1);assert.match(x[0].url,/https:\/\/www.sec.gov\/Archives\/edgar\/data\/1234567\/000123456726000001\/release.htm/);
});
test('Treasury XML preserves reported dates and missing maturity',()=>{
  const x=treasuryRows('<m:properties><d:NEW_DATE>2026-12-04T00:00:00</d:NEW_DATE><d:BC_2YEAR>3.5</d:BC_2YEAR><d:BC_10YEAR>4.1</d:BC_10YEAR><d:BC_30YEAR m:null="true"/></m:properties>');
  assert.deepEqual(x,[{date:'2026-12-04',y2:3.5,y10:4.1,y30:null,y3m:null}]);
});
test('news uses server authorization, no key in returned data, no fake material tag, caches repeat',async()=>{
  process.env.MASSIVE_API_KEY='fixture-key';process.env.ATLAS_LICENSED_DATA='true';
  const original=globalThis.fetch;let requests=0;
  globalThis.fetch=async(url,options)=>{requests++;assert.equal(new URL(url).host,'api.massive.com');assert.equal(options.headers.Authorization,'Bearer fixture-key');assert.equal(options.redirect,'error');return new Response(JSON.stringify({results:[{id:'1',title:'Example report',published_utc:'2026-12-04T15:00:00Z',article_url:'https://example.com/press',publisher:{name:'Example'},insights:[{ticker:'IONQ',sentiment:'positive'}]},{title:'unsafe',published_utc:'2026-12-04T00:00:00Z',article_url:'javascript:alert(1)'}]}));};
  try{
    const result=await getData({kind:'news',symbol:'IONQ'});assert.equal(result.items.length,1);assert.equal(result.items[0].sentiment,'positive');assert.equal(result.items[0].material,undefined);assert.ok(!JSON.stringify(result).includes('fixture-key'));assert.equal((await getData({kind:'news',symbol:'IONQ'})).cached,true);assert.equal(requests,1);
    await assert.rejects(getData({kind:'options',symbol:'IONQ'}),e=>e.statusCode===503);
  }finally{globalThis.fetch=original;delete process.env.MASSIVE_API_KEY;delete process.env.ATLAS_LICENSED_DATA;}
});
