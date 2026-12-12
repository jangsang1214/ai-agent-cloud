import test from 'node:test';
import assert from 'node:assert/strict';
import {validateFeed,reportState,orderedCandidates,riskReward,verificationStats,nyClock,safeSource} from '../src/daily/model.js';
const session='2026-12-07',generatedAt='2026-12-07T11:30:00Z',now=Date.parse('2026-12-07T12:00:00Z');
const candidate={symbol:'TEST',score:81,stance:'conditional',thesis:'Synthetic test only',risk:'Synthetic risk',trigger:'Synthetic condition',levels:{entryLow:10,entryHigh:10.1,stop:9.5,target1:11.2,target2:12},sources:[{title:'Example',url:'https://example.com/a'},{title:'Example two',url:'https://example.org/b'}],verification:null};
const report={session,generatedAt,status:'ready',coverage:'Synthetic fixture scope',scanned:100,summary:'Synthetic fixture',candidates:[candidate]};
const feed=r=>({schema:'atlas-daily-picks-v1',reports:[r]});
test('valid empty feed is pending, current report is ready and expiration uses ET',()=>{
  assert.deepEqual(validateFeed({schema:'atlas-daily-picks-v1',reports:[]},now),[]);
  assert.equal(reportState(null,now),'pending');
  assert.deepEqual(validateFeed(feed(report),now),[report]);
  assert.equal(reportState(report,now),'ready');
  assert.equal(reportState(report,Date.parse('2026-12-07T21:00:00Z')),'expired');
  assert.equal(reportState(report,Date.parse('2026-12-08T12:00:00Z')),'expired');
  assert.equal(nyClock(now).minutes,420);
});
test('do not accept future reports, duplicates, date mismatches, unknown states or non-premarket ready',()=>{
  for(const r of [
    {...report,generatedAt:'2026-12-07T13:00:00Z'},
    {...report,session:'2026-12-08'},
    {...report,status:'invented'},
    {...report,generatedAt:'2026-12-07T03:00:00Z'},
    {...report,generatedAt:'2026-12-07T05:01:00Z'},
    {...report,candidates:[]},
    {...report,status:'no-candidate'},
    {...report,scanned:-1}
  ])assert.throws(()=>validateFeed(feed(r),now));
  assert.throws(()=>validateFeed({schema:'atlas-daily-picks-v1',reports:[report,report]},now));
});
test('only qualified candidates with conservative 1.5R, evidence and safe links get active status',()=>{
  assert.ok(riskReward(candidate.levels)>1.5);
  assert.equal(riskReward({...candidate.levels,stop:11}),null);
  assert.equal(safeSource({title:'bad',url:'javascript:alert(1)'}),false);
  assert.equal(safeSource({title:'bad',url:'https://user:pass@example.com/a'}),false);
  assert.equal(safeSource({title:'bad',url:'https://example.com/a?apiKey=secret'}),false);
  for(const c of [{...candidate,score:69},{...candidate,levels:null},{...candidate,levels:{...candidate.levels,target1:10.2}},{...candidate,sources:[candidate.sources[0]]},{...candidate,sources:[candidate.sources[0],{title:'same domain',url:'https://example.com/b'}]}])assert.throws(()=>validateFeed(feed({...report,candidates:[c]}),now));
  const watch={...candidate,symbol:'XYZ',stance:'watch',score:99,levels:null};
  assert.equal(orderedCandidates({...report,candidates:[watch,candidate]})[0].symbol,'TEST');
  assert.doesNotThrow(()=>validateFeed(feed({...report,status:'watch',candidates:[watch]}),now));
});
test('verification can only be recorded after the regular close, and unresolved paths are not wins',()=>{
  const checkedAt='2026-12-07T21:20:00Z',end=Date.parse(checkedAt)+500;
  const v={state:'ambiguous',note:'Cannot determine sequence',checkedAt,source:{title:'Example',url:'https://example.com/history'}};
  assert.throws(()=>validateFeed(feed({...report,candidates:[{...candidate,verification:v}]}),now));
  const amended=validateFeed(feed({...report,candidates:[{...candidate,verification:v}]}),end);
  assert.deepEqual(verificationStats(amended),{total:1,verified:0,targets:0,stopped:0,notTriggered:0,uncertain:1});
  assert.equal(verificationStats([{...report,candidates:[{...candidate,verification:{...v,state:'target1'}}]}]).targets,1);
  assert.throws(()=>validateFeed(feed({...report,candidates:[{...candidate,verification:{...v,checkedAt:'2026-12-07T12:00:00Z'}}]}),end));
});
