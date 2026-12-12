// Research-only pooled next-session direction model. No raw dataset is bundled.
export const FEATURES = ['return1','return5','return20','volatility20','relativeVolume20','dayRange'];
const day = 86400000;
const dateOK = x => typeof x === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(x) && Number.isFinite(Date.parse(x)) && new Date(x).toISOString().slice(0,10) === x;
const finite = n => typeof n === 'number' && Number.isFinite(n);
const mean = a => a.reduce((s,x)=>s+x,0)/a.length;
const sigmoid = z => 1/(1+Math.exp(-Math.max(-30,Math.min(30,z))));
const safeText = (x,max=120) => typeof x === 'string' && x.trim() === x && x.length>0 && x.length<=max && !/[\x00-\x1f]/.test(x);
const id = s => s.market+':'+s.exchange+':'+s.symbol;

export function validateDataset(input, {asOf, maxRows=250000}={}) {
  if (!dateOK(asOf)) throw Error('완료 세션 기준일이 필요합니다.');
  if (input?.schema !== 'atlas-equity-daily-v1' || !Array.isArray(input.series) || input.series.length===0) throw Error('지원하는 atlas-equity-daily-v1 JSON이 아닙니다.');
  let count=0; const seen=new Set();
  return input.series.map(s=>{
    if (!s || !/^[A-Z]{2}$/.test(s.market) || !safeText(s.exchange,40) || !safeText(s.symbol,40) || !/^[A-Z]{3}$/.test(s.currency) || s.kind!=='equity' || s.priceBasis!=='exchange-traded' || !['raw','split-adjusted'].includes(s.adjustment) || !safeText(s.source) || !safeText(s.license,240) || !Array.isArray(s.bars) || s.bars.length<2) throw Error('거래소 주식 일봉·종목·통화·출처·이용권한 메타데이터가 필요합니다 (CFD·ETF·지수 제외).');
    const key=id(s);
    if(seen.has(key)) throw Error('중복 종목: '+key);
    seen.add(key); count+=s.bars.length;
    if(count>maxRows) throw Error('허용 일봉 수를 초과했습니다. 로컬 CLI에서 분할 처리하세요.');
    const dates=new Set();
    const bars=s.bars.map(b=>{
      if(!b||!dateOK(b.date)||b.date>asOf||dates.has(b.date)||![b.open,b.high,b.low,b.close].every(x=>finite(x)&&x>0)||!finite(b.volume)||b.volume<0||b.high<Math.max(b.open,b.close)||b.low>Math.min(b.open,b.close)||b.high<b.low) throw Error('일봉 오류 또는 중복/미래 날짜: '+key);
      dates.add(b.date);return b;
    }).sort((a,b)=>a.date.localeCompare(b.date));
    return {...s,bars};
  });
}

export function buildExamples(series) {
  const rows=series.bars, examples=[];
  let segment=0, skipped=0;
  for(let i=0;i<rows.length;i++){
    const b=rows[i], previous=rows[i-1];
    if(b.volume===0 || (previous&&(previous.volume===0 || Date.parse(b.date)-Date.parse(previous.date)>7*day || b.open/previous.close<.7 || b.open/previous.close>1.4 || b.close/previous.close<.7 || b.close/previous.close>1.4))) {
      segment=i+(b.volume===0?1:0);skipped++;
    }
    if(i-segment<20 || i===rows.length-1)continue;
    const n=rows[i+1], ratio=n.open/b.close, closeRatio=n.close/b.close;
    if(n.volume===0||Date.parse(n.date)-Date.parse(b.date)>7*day||ratio<.7||ratio>1.4||closeRatio<.7||closeRatio>1.4)continue;
    const prev=rows.slice(i-20,i);
    const r=rows.slice(i-19,i+1).map((x,j)=>Math.log(x.close/prev[j].close));
    const avg=mean(r);
    const x=[Math.log(b.close/previous.close),Math.log(b.close/rows[i-5].close),Math.log(b.close/rows[i-20].close),Math.sqrt(mean(r.map(v=>(v-avg)**2))),Math.log(b.volume/mean(prev.map(v=>v.volume))),Math.log(b.high/b.low)];
    if(x.every(finite))examples.push({market:series.market,key:id(series),date:b.date,targetDate:n.date,x,y:n.close>b.close?1:0});
  }
  return {examples,skipped};
}

function evaluate(rows, fn, prior) {
  if(!rows.length)return null;
  let correct=0,baseCorrect=0,brier=0,baseBrier=0,up=0;
  for(const r of rows){const p=fn(r.x);correct+=Number(Number(p>=.5)===r.y);baseCorrect+=Number(Number(prior>=.5)===r.y);brier+=(p-r.y)**2;baseBrier+=(prior-r.y)**2;up+=r.y;}
  return {samples:rows.length,instruments:new Set(rows.map(r=>r.key)).size,accuracy:correct/rows.length,baselineAccuracy:baseCorrect/rows.length,brier:brier/rows.length,baselineBrier:baseBrier/rows.length,upRate:up/rows.length};
}

export function trainGlobalModel(input,{cutoff,asOf,maxRows=250000}={}) {
  if(!dateOK(cutoff)||!dateOK(asOf)||cutoff>=asOf)throw Error('학습 종료일은 검증 종료일보다 빨라야 합니다.');
  const series=validateDataset(input,{asOf,maxRows}), groups=series.map(s=>({s,...buildExamples(s)}));
  const prepared=groups.map(g=>({...g,train:g.examples.filter(x=>x.targetDate<=cutoff),test:g.examples.filter(x=>x.date>cutoff)}));
  // Eligibility depends only on at least 25 prior training observations per instrument.
  // No observations whose label crosses the cutoff; no tuning on the later test.
  const eligible=prepared.filter(g=>g.train.length>=25);
  const train=eligible.flatMap(g=>g.train), test=eligible.flatMap(g=>g.test);
  if(eligible.length<2||train.length<80||test.length<40)throw Error('학습/검증 표본 부족: 최소 2종목, 학습 80개·검증 40개 이상, 종목별 학습 25개가 필요합니다.');
  const weights=new Map(eligible.map(g=>[id(g.s),1/g.train.length]));
  const weighted=fn=>train.reduce((a,r)=>a+weights.get(r.key)*fn(r),0)/eligible.length;
  const mu=FEATURES.map((_,i)=>weighted(r=>r.x[i]));
  const scale=FEATURES.map((_,i)=>Math.max(1e-8,Math.sqrt(weighted(r=>(r.x[i]-mu[i])**2))));
  const transform=x=>x.map((v,i)=>Math.max(-8,Math.min(8,(v-mu[i])/scale[i])));
  const prior=weighted(r=>r.y), w=FEATURES.map(()=>0);
  let bias=Math.log(Math.max(.001,prior)/Math.max(.001,1-prior));
  const ztrain=train.map(r=>({x:transform(r.x),y:r.y,weight:weights.get(r.key)/eligible.length}));
  // Fixed hyperparameters, never selected using holdout performance.
  for(let epoch=0;epoch<100;epoch++){
    const grad=w.map(v=>.02*v);let gb=0;
    for(const r of ztrain){const e=(sigmoid(bias+r.x.reduce((s,x,i)=>s+x*w[i],0))-r.y)*r.weight;gb+=e;for(let i=0;i<w.length;i++)grad[i]+=e*r.x[i];}
    bias-=.1*gb;for(let i=0;i<w.length;i++)w[i]-=.1*grad[i];
  }
  const predict=x=>sigmoid(bias+transform(x).reduce((s,v,i)=>s+v*w[i],0));
  const overall=evaluate(test,predict,prior);
  const markets=[...new Set(series.map(s=>s.market))].sort().map(m=>{
    const all=prepared.filter(g=>g.s.market===m), ok=eligible.filter(g=>g.s.market===m), samples=test.filter(r=>r.market===m);
    const localTrain=ok.flatMap(g=>g.train);
    const localPrior=ok.length?mean(ok.map(g=>mean(g.train.map(r=>r.y)))):prior;
    return {market:m,exchanges:[...new Set(all.map(g=>g.s.exchange))],sources:[...new Set(all.map(g=>g.s.source))],availableInstruments:all.length,trainedInstruments:ok.length,bars:all.reduce((n,g)=>n+g.s.bars.length,0),trainSamples:localTrain.length,firstDate:all.map(g=>g.s.bars[0].date).sort()[0],lastDate:all.map(g=>g.s.bars.at(-1).date).sort().at(-1),metrics:evaluate(samples,predict,localPrior),status:ok.length?'sample-trained':'insufficient'};
  });
  return {schema:'atlas-global-model-v1',method:'L2 logistic regression',scope:'research-only; historical selected equity sample',cutoff,asOf,features:FEATURES,coverage:{markets:markets.filter(m=>m.trainedInstruments>0).length,receivedInstruments:series.length,trainedInstruments:eligible.length,bars:series.reduce((n,s)=>n+s.bars.length,0),trainSamples:train.length,testSamples:test.length,skippedBreaks:groups.reduce((n,g)=>n+g.skipped,0)},overall,markets,model:{bias,weights:w,mean:mu,scale,prior},sources:[...new Set(series.map(s=>s.source))],limitations:['선택된 표본이며 전 세계 상장 종목을 대표하지 않음','생존자·선택 편향 완전 제거 불가, 종목 간 상관으로 표본 독립성 제한','미조정 시세의 분할·배당·누락 거래일을 완전히 검증하지 못함','현지통화 가격 방향만 평가; 환율·배당·수수료·거래체결·뉴스 미반영','단일 시간 홀드아웃; 수익률/실거래 성과 아님. 신규 시장 예측 및 매매 신호 차단']};
}
