import './researchPanel.css';
import { analyzeResearch, profiles, structure } from './market/researchSkills.js';
import { mountSupplement } from './trading/supplement.js';

const fmt = (n,d=2) => Number.isFinite(n)?n.toFixed(d):'—';
const stamp=(n,tz)=>Number.isFinite(n)?new Intl.DateTimeFormat('ko-KR',{
  timeZone:tz,dateStyle:'short',timeStyle:'short'
}).format(n):'—';
const sessionNames={ regular:'정규장',pre:'프리마켓',post:'시간외',overnight:'데이마켓(제공 거래소 기준)' };
const roleNames={ macro:'거시', fundamentals:'기업', flow:'수급·이벤트',bull:'강세 검토',bear:'약세 검토',risk:'위험' };
const fday = new Intl.DateTimeFormat('en-CA',{timeZone:'America/New_York',year:'numeric',month:'2-digit',day:'2-digit'});
const clockET = new Intl.DateTimeFormat('en-GB',{timeZone:'America/New_York',hour:'2-digit',minute:'2-digit',hourCycle:'h23'});
const dateKey = (v)=>fday.format(v);
export function completedDaily(rows, now=Date.now()) {
  if (!Array.isArray(rows)) return [];
  const today=dateKey(now), closePassed=clockET.format(now)>='16:15';
  return rows.filter(x=>x && Number.isFinite(x.timestamp) && x.timestamp<=now && dateKey(x.timestamp)<=today &&
    (dateKey(x.timestamp)<today||closePassed) && [x.open,x.high,x.low,x.close].every(v=>Number.isFinite(v)&&v>0) &&
    Number.isFinite(x.volume) && x.volume>0).sort((a,b)=>a.timestamp-b.timestamp);
}
const marketSymbol = (value)=>String(value).trim().toUpperCase();

export function mountResearch(root) {
  if(!root) return;
  root.innerHTML=`
    <p class="eyebrow">ATLAS · 읽기 전용</p>
    <h2>QLD · IONQ · 단타 리서치</h2>
    <p class="muted">공개 일봉과 직접 가져온 장중 자료를 분리합니다. 과거 분봉·공시·뉴스 API는 데이터 연결 센터에서 확인할 수 있습니다. 실시간 진입·자동 주문은 지원하지 않습니다.</p>
    <div class="research-controls">
      <label>분석 모드 <select data-r="profile"><option>QLD</option><option>IONQ</option><option value="DAY">단타</option><option value="WATCH">6종목 이벤트</option></select></label>
      <label data-r="symbolLabel" hidden>종목 <input data-r="symbol" value="QQQ" maxlength="10" autocomplete="off"></label>
      <label data-r="watchLabel" hidden>감시 종목 <select data-r="watch"><option>ETN</option><option>GOOGL</option><option>CEG</option><option>PWR</option><option>UNH</option><option>IONQ</option></select></label>
      <button class="ghost-btn" data-r="daily" type="button">실제 일봉 조회</button>
      <label>장중 데이터 JSON <input data-r="file" type="file" accept=".json,application/json"></label>
    </div>
    <p data-r="focus"></p><div class="research-sources" data-r="links"></div>
    <p data-r="dailyOut" role="status"></p>
    <div class="research-result" data-r="output" aria-live="polite"></div>
`;
  const el=(key)=>root.querySelector('[data-r="'+key+'"]');
  const activeSymbol=()=>el('profile').value==='DAY'?marketSymbol(el('symbol').value):el('profile').value==='WATCH'?el('watch').value:el('profile').value;
  const activeProfile=()=>profiles[el('profile').value];
  const supplement=mountSupplement(root, {symbol:activeSymbol, mode:()=>el('profile').value});
  let result=null,sequence=0,fileSequence=0;
  function profile() {
    ++sequence; ++fileSequence; result=null;
    el('file').value=''; el('dailyOut').textContent=''; el('symbolLabel').hidden=el('profile').value!=='DAY'; el('watchLabel').hidden=el('profile').value!=='WATCH'; supplement.reset();
    const p=activeProfile();
    el('focus').textContent=p.focus;
    el('links').replaceChildren(...p.sources.map(([text,url])=>{
      const a=document.createElement('a'); a.textContent=text; a.href=url; a.rel='noreferrer noopener'; a.target='_blank';return a;
    }));
    render();
  }
  function line(box, head, body) {
    const div=document.createElement('p'), label=document.createElement('strong');
    label.textContent=head+' '; div.append(label,document.createTextNode(body)); box.append(div);
  }
  function render() {
    const box=el('output');box.replaceChildren();
    supplement.snapshot(result?.snapshot??null,result?.state==='conditional'?result.risk:null);
    if(!result){
      line(box,'장중 판정 보류','일봉은 현재가가 아닙니다. 장중 자료가 없으면 OTE 타점·VWAP·VP·실시간 진입을 표시하지 않습니다.');
      return;
    }
    const r=result, s=r.intraday, v=r.vp;
    line(box,r.state==='conditional'?'조건부 진입 검토':'현재 진입 확인 안 됨','개인용 리서치이며 실제 주문은 실행되지 않습니다.');
    if(r.last){
      const x=r.snapshot;
      line(box,'데이터',x.symbol+' · '+x.exchange+' · USD · '+x.source+' · '+sessionNames[x.session]+' · '+x.timeframe+
        ' · 지연 '+fmt(x.delayMinutes,0)+'분 · '+x.adjustment+' · '+stamp(x.asOf,'America/New_York')+' ET / '+stamp(x.asOf,'Asia/Seoul')+' KST');
      line(box,'마지막 마감 봉','$'+fmt(r.last.close)+' · 봉 시작 '+stamp(r.last.timestamp,'America/New_York')+' ET');
      for (const [label,st] of [['장중',s],['1시간',r.hourly]]) {
        if(!st?.leg?.zone) {line(box,label,'확정 스윙·OTE 없음');continue;}
        const {low,high,zone,direction}=st.leg;
        line(box,label,(direction==='bull'?'상승':'하락')+' · L '+fmt(low.price)+' ('+stamp(low.time,'America/New_York')+
          ') / H '+fmt(high.price)+' ('+stamp(high.time,'America/New_York')+
          ') · OTE '+fmt(zone[0])+'~'+fmt(zone[2])+' / 70.5% '+fmt(zone[1]));
      }
      line(box,'스윕·구조·리테스트',(s.sweep?s.sweep.direction+' '+fmt(s.sweep.level):'스윕 없음')+' · '+
        (s.breakout?s.breakout.kind+' '+fmt(s.breakout.level)+' / '+(s.breakout.failed?'유지 실패':s.breakout.retest?'유지 확인':'미확인'):'종가 돌파 없음'));
      line(box,'거래량·상대강도','20세션 대비 '+fmt(r.rvol)+'× · 매칭 벤치마크 '+fmt(r.rs)+'%p');
      line(box,'실제 VP·VWAP',v?'POC '+fmt(v.poc)+' · VAH '+fmt(v.vah)+' · VAL '+fmt(v.val)+' · VWAP '+fmt(v.vwap)+
        ' · HVN '+(v.hvn.map(n=>fmt(n)).join(', ')||'없음')+' · LVN '+(v.lvn.map(n=>fmt(n)).join(', ')||'없음')+
        ' · 구간 폭 '+fmt(x.binWidth)+' · '+x.tradeVenue:'체결 데이터 미확인. OHLCV로 대체하지 않음.');
      if(v&&s.leg?.zone){
        const [lo,,hi]=s.leg.zone;
        line(box,'OTE·VP 겹침',Math.max(lo,v.val)<=Math.min(hi,v.vah)?'OTE와 70% 가치구간이 겹칩니다.':'겹치지 않습니다.');
      }
      line(box,'상승 시나리오',r.risk?'기준 '+fmt(r.risk.reference)+' / 무효화 '+fmt(r.risk.invalidation)+
        ' / 구조 목표 '+fmt(r.risk.target)+' / 손익비 '+fmt(r.risk.rr):'다음 스윕과 종가 돌파, 리테스트 확인');
      line(box,'중립·하락',r.negative?'하락 구조 확인. 기존 상승 가정 재평가.':'조건 미충족 또는 무효화 가격 이탈 시 재평가.');
    }
    if(r.blockers.length) line(box,'다음 확인',r.blockers.join(' · '));
    for (const n of r.notes) {
      const a=document.createElement('a');
      a.href=n.url; a.target='_blank';a.rel='noopener noreferrer';a.textContent='원문';
      const div=document.createElement('p');
      div.append(document.createTextNode(roleNames[n.role]+' (가져온 메모) · '+stamp(n.publishedAt,'Asia/Seoul')+' KST · '+n.note+' '),a);box.append(div);
    }
    if(!r.notes.length) line(box,'펀더멘털·거시·수급','최신 원문 메모 없음. 점수를 채워 넣지 않았습니다.');

  }
  el('profile').addEventListener('change',profile);
  el('symbol').addEventListener('change',profile);
  el('watch').addEventListener('change',profile);
  el('symbol').addEventListener('input',()=>{++sequence;++fileSequence;result=null;el('dailyOut').textContent='';el('file').value='';supplement.reset();render();});
  el('daily').addEventListener('click',async()=>{
    const symbol=activeSymbol(), bench=activeProfile().benchmark, seq=++sequence;
    if(!/^[A-Z][A-Z0-9.-]{0,9}$/.test(symbol)){ el('dailyOut').textContent='미국 종목 기호를 입력하세요.';return;}
    el('dailyOut').textContent='일봉 조회 중…';
    const get=async(t)=>{
      const res=await fetch('/api/bars?symbol='+encodeURIComponent(t)+'&days=220',{signal:AbortSignal.timeout(20000)});
      if(!res.ok) throw new Error('API 오류');
      const a=await res.json(), bars=completedDaily(a.bars);
      if(a.symbol!==t||bars.length<22) throw new Error('일봉 약 1개월 필요');
      return {a,bars};
    };
    try {
      const {a,bars:b}=await get(symbol);
      const {bars:peer}= symbol===bench ? {bars:b} : await get(bench).catch(()=>({bars:[]}));
      if(seq!==sequence) return;
      supplement.daily(b,peer,a.source);
      const latest=b.at(-1), leg=structure(b).leg, pairs=new Map(peer.map(x=>[dateKey(x.timestamp),x.close]));
      const then=b.at(-21);
      const rs=pairs.get(dateKey(latest.timestamp))&&pairs.get(dateKey(then.timestamp))
        ? 100*(latest.close/then.close-pairs.get(dateKey(latest.timestamp))/pairs.get(dateKey(then.timestamp))):null;
      el('dailyOut').textContent=symbol+' · '+dateKey(latest.timestamp)+' ET · 일봉 참고 종가 $'+fmt(latest.close)+
        ' · '+String(a.source||'출처 미표기')+' · '+String(a.adjustment||'조정 미확인')+' · '+b.length+'개 · '+bench+' 대비 20일 '+fmt(rs)+'%p · '+
        (leg?.zone?'일봉 '+(leg.direction==='bull'?'상승':'하락')+' OTE '+fmt(leg.zone[0])+'~'+fmt(leg.zone[2])+' (70.5% '+fmt(leg.zone[1])+')':'완료된 일봉 스윙 없음')+
        ' · 실시간 현재가 아님';
    } catch { if(seq===sequence) el('dailyOut').textContent='실제 일봉을 확인하지 못했습니다. 연습 가격으로 대체하지 않습니다.'; }
  });
  el('file').addEventListener('change',async()=>{
    const file=el('file').files?.[0], symbol=activeSymbol(), n=++fileSequence;
    result=null; supplement.snapshot(null,null);
    if(!file){render();return;}
    try{
      if(file.size>20*1024*1024) throw new Error('파일은 20MB 이하여야 합니다.');
      const data=JSON.parse(await file.text());
      if(n!==fileSequence) return;
      if(!data||typeof data!=='object'||data.symbol!==symbol) throw new Error('선택한 종목과 파일 symbol이 일치해야 합니다.');
      if(data.benchmarkSymbol!==activeProfile().benchmark) data.benchmarkBars=[];
      result={...analyzeResearch(data),snapshot:data};
      render();
    }catch(e){
      if(n!==fileSequence)return;
      el('output').textContent=e instanceof SyntaxError?'올바른 JSON 파일이 아닙니다.':e.message;
  
    }
  });
  profile();
}
