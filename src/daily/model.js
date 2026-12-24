export const SCHEMA='atlas-daily-picks-v1';
const dateOK=d=>typeof d==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(d)&&Number.isFinite(Date.parse(d))&&new Date(d).toISOString().slice(0,10)===d;
const str=(x,max=600)=>typeof x==='string'&&x.trim().length>0&&x.length<=max;
const positive=x=>Number.isFinite(x)&&x>0;
const timeOK=x=>typeof x==='string'&&/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{1,3})?Z$/.test(x)&&Number.isFinite(Date.parse(x));
const states=['ready','watch','no-candidate','unavailable'];
const outcomes=['not-triggered','target1','target2','stopped','ambiguous','unresolved'];
export function nyClock(now=Date.now()){
  const p=Object.fromEntries(new Intl.DateTimeFormat('en-US',{timeZone:'America/New_York',year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',hourCycle:'h23'}).formatToParts(now).map(x=>[x.type,x.value]));
  return {date:p.year+'-'+p.month+'-'+p.day,minutes:Number(p.hour)*60+Number(p.minute)};
}
export function safeSource(x){
  if(!str(x?.title,150)||typeof x?.url!=='string'||x.url.length>600)return false;
  try{const u=new URL(x.url);return u.protocol==='https:'&&!u.username&&!u.password&&!u.search&&!u.hash&&u.hostname.includes('.');}catch{return false;}
}
export function riskReward(l){
  if(l===null)return null;
  if(!l||!['entryLow','entryHigh','stop','target1','target2'].every(k=>positive(l[k]))||!(l.stop<l.entryLow&&l.entryLow<=l.entryHigh&&l.entryHigh<l.target1&&l.target1<=l.target2))return null;
  return (l.target1-l.entryHigh)/(l.entryHigh-l.stop);
}
function validCandidate(c,r,now){
  if(!c||!(/^[A-Z][A-Z0-9.-]{0,9}$/).test(c.symbol)||!Number.isInteger(c.score)||c.score<0||c.score>100||!['watch','conditional'].includes(c.stance)||!str(c.thesis)||!str(c.risk)||!str(c.trigger)||!Array.isArray(c.sources)||c.sources.length<1||c.sources.length>5||!c.sources.every(safeSource))return false;
  if(c.levels!==null&&riskReward(c.levels)===null)return false;
  if(c.stance==='conditional'&&(r.status!=='ready'||c.score<70||c.sources.length<2||new Set(c.sources.map(x=>new URL(x.url).hostname)).size<2||!(riskReward(c.levels)>=1.5)))return false;
  const v=c.verification;
  if(v!==null&&(!v||!outcomes.includes(v.state)||!str(v.note,350)||!timeOK(v.checkedAt)||Date.parse(v.checkedAt)>now+300000||Date.parse(v.checkedAt)<=Date.parse(r.generatedAt)||!safeSource(v.source)||nyClock(Date.parse(v.checkedAt)).date<r.session|| (nyClock(Date.parse(v.checkedAt)).date===r.session&&nyClock(Date.parse(v.checkedAt)).minutes<960)||c.stance!=='conditional'))return false;
  return true;
}
export function validateFeed(feed,now=Date.now()){
  if(feed?.schema!==SCHEMA||!Array.isArray(feed.reports)||feed.reports.length>30)throw Error('추천 데이터 형식 불일치');
  const seen=new Set();
  for(const r of feed.reports){
    if(!r||!dateOK(r.session)||seen.has(r.session)||!timeOK(r.generatedAt)||Date.parse(r.generatedAt)>now+300000||nyClock(Date.parse(r.generatedAt)).date!==r.session||!states.includes(r.status)||!str(r.coverage,350)||!str(r.summary)||!(r.scanned===null||Number.isSafeInteger(r.scanned)&&r.scanned>=0&&r.scanned<=100000)||!Array.isArray(r.candidates)||r.candidates.length>3)throw Error('날짜·조회 범위 또는 보고서 형식 불일치');
    if(['unavailable','no-candidate'].includes(r.status)&&r.candidates.length)throw Error('상태와 후보 불일치');
    if(r.status==='watch'&&!r.candidates.length)throw Error('관찰 후보 누락');
    if(!r.candidates.every(c=>validCandidate(c,r,now))||new Set(r.candidates.map(c=>c.symbol)).size!==r.candidates.length)throw Error('후보 검증 실패');
    const clock=nyClock(Date.parse(r.generatedAt));
    if(r.status==='ready'&&(!r.candidates.some(c=>c.stance==='conditional')||clock.minutes<240||clock.minutes>=570))throw Error('장전 시각 또는 조건 충족 후보 누락');
    seen.add(r.session);
  }
  return [...feed.reports].sort((a,b)=>b.session.localeCompare(a.session));
}
export function reportState(r,now=Date.now()){
  const c=nyClock(now);
  if(!r)return 'pending';
  if(r.session!==c.date||c.minutes>=960)return 'expired';
  return r.status;
}
export function orderedCandidates(r){
  return [...r.candidates].sort((a,b)=>Number(b.stance==='conditional')-Number(a.stance==='conditional')||b.score-a.score);
}
export function verificationStats(reports){
  const entries=reports.flatMap(r=>r.candidates.filter(c=>c.stance==='conditional'));
  const stats={total:entries.length,verified:0,targets:0,stopped:0,notTriggered:0,uncertain:0};
  for(const c of entries){
    const s=c.verification?.state;
    if(['target1','target2','stopped','not-triggered'].includes(s))stats.verified++;
    if(['target1','target2'].includes(s))stats.targets++;
    else if(s==='stopped')stats.stopped++;
    else if(s==='not-triggered')stats.notTriggered++;
    else stats.uncertain++;
  }
  return stats;
}
