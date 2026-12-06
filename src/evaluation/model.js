import { analyzeCandidate } from '../market/scanner.js';
import { clamp, pctChange, sma } from '../market/indicators.js';
import { structure } from '../market/researchSkills.js';

const BOOK = [
 ['IONQ','아이온큐','QQQ',['아이온큐','아이노큐','아이온q','ionq','ion q']],
 ['QLD','나스닥 100 2배 ETF','QQQ',['큐엘디','큐엘드','qld']],
 ['QQQ','나스닥 100 ETF','QQQ',['큐큐큐','qqq']],
 ['UPRO','S&P 500 3배 ETF','SPY',['유프로','upro']],
 ['TQQQ','나스닥 100 3배 ETF','QQQ',['티큐큐큐','tqqq']],
 ['SPY','S&P 500 ETF','SPY',['스파이','spy']],
 ['VOO','S&P 500 ETF','SPY',['voo','부우']],
 ['GOOGL','알파벳 A','QQQ',['구글','알파벳','알파벳 a','googl','google']],
 ['GOOG','알파벳 C','QQQ',['알파벳 c','goog']],
 ['NVDA','엔비디아','QQQ',['엔비디아','앤비디아','nvidia','nvda']],
 ['AAPL','애플','QQQ',['애플','apple','aapl']],
 ['TSLA','테슬라','QQQ',['테슬라','tesla','tsla']],
 ['MSFT','마이크로소프트','QQQ',['마이크로소프트','마소','microsoft','msft']],
 ['AMZN','아마존','QQQ',['아마존','amazon','amzn']],
 ['META','메타','QQQ',['메타','meta']],
 ['AMD','AMD','QQQ',['에이엠디','amd']],
 ['AVGO','브로드컴','QQQ',['브로드컴','avgo','broadcom']],
 ['PLTR','팔란티어','QQQ',['팔란티어','palantir','pltr']],
 ['ETN','이튼','SPY',['이튼','eaton','etn']],
 ['CEG','콘스텔레이션 에너지','SPY',['콘스텔레이션','컨스텔레이션','ceg']],
 ['PWR','콴타 서비스','SPY',['콴타','퀀타서비스','quanta services','pwr']],
 ['UNH','유나이티드헬스','SPY',['유나이티드헬스','유나이티드 헬스','unitedhealth','unh']],
 ['VRT','버티브','SPY',['버티브','vertiv','vrt']],
 ['LRCX','램리서치','QQQ',['램리서치','램 리서치','lam research','lrcx']],
 ['FIX','컴포트 시스템즈','SPY',['컴포트시스템즈','컴포트 시스템즈','fix']],
 ['RKLB','로켓랩','QQQ',['로켓랩','rocket lab','rklb']],
 ['RGTI','리게티','QQQ',['리게티','rigetti','rgti']],
 ['QBTS','디웨이브','QQQ',['디웨이브','디 웨이브','d-wave','qbts']],
 ['QUBT','퀀텀 컴퓨팅','QQQ',['퀀텀컴퓨팅','qubt']],
 ['MSTR','스트래티지','QQQ',['마이크로스트래티지','스트래티지','mstr']],
 ['COIN','코인베이스','QQQ',['코인베이스','coinbase','coin']],
 ['SMCI','슈퍼마이크로','QQQ',['슈퍼마이크로','smci']],
 ['HOOD','로빈후드','QQQ',['로빈후드','hood']],
 ['SOFI','소파이','QQQ',['소파이','sofi']],
 ['MU','마이크론','QQQ',['마이크론','micron','mu']],
 ['TSM','TSMC ADR','QQQ',['tsmc','대만반도체','tsm']],
 ['ASML','ASML ADR','QQQ',['asml','에이에스엠엘']],
 ['AMAT','어플라이드 머티어리얼즈','QQQ',['어플라이드','amat']],
 ['INTC','인텔','QQQ',['인텔','intel','intc']],
 ['NFLX','넷플릭스','QQQ',['넷플릭스','netflix','nflx']],
 ['COST','코스트코','SPY',['코스트코','costco','cost']],
 ['WMT','월마트','SPY',['월마트','walmart','wmt']],
 ['JPM','JP모건','SPY',['제이피모건','jp모건','jpm']],
 ['KO','코카콜라','SPY',['코카콜라','coca cola','ko']],
 ['LLY','일라이 릴리','SPY',['일라이릴리','일라이 릴리','릴리','lly']],
 ['NVO','노보 노디스크 ADR','SPY',['노보노디스크','노보 노디스크','nvo']],
 ['CRWD','크라우드스트라이크','QQQ',['크라우드스트라이크','crwd']],
 ['ORCL','오라클','QQQ',['오라클','oracle','orcl']],
 ['ANET','아리스타 네트웍스','QQQ',['아리스타','anet']],
 ['ARM','ARM ADR','QQQ',['암홀딩스','arm holdings','arm']],
 ['SHOP','쇼피파이','QQQ',['쇼피파이','shopify','shop']]
];
const pattern=/^[A-Z][A-Z0-9.-]{0,9}$/;
const meta=new Map(BOOK.map(([symbol,name,benchmark,aliases])=>[symbol,{symbol,name,benchmark,aliases}]));
const normalize=s=>String(s??'').normalize('NFKC').toLowerCase().trim();
const escapeRX=s=>s.replace(/[.*+?^$\x7b\x7d()|[\]\\]/g,'\\$&');
function aliasMatch(q,a){
  if(/[ㄱ-ㅎㅏ-ㅣ가-힣]/.test(a))return q.replace(/\s/g,'').includes(a.replace(/\s/g,''));
  return new RegExp('(^|[^a-z0-9.\\-])'+escapeRX(a)+'(?=$|[^a-z0-9.\\-])','i').test(q);
}
export function parseQuestion(input,{previousSymbol}={}){
  const q=normalize(input);
  if(!q||q.length>240)return {error:'종목 또는 질문을 240자 이내로 입력해 주세요.'};
  // Never infer a Korean or non-US listing from a company name that happens to look similar.
  if(/(?:코스피|코스닥|삼성전자|sk하이닉스|에스케이하이닉스|도쿄증권|홍콩증시|한국주식|국내주식)/.test(q)||/^\d{4,6}$/.test(q))return {error:'현재 빠른 평가는 미국 상장 주식·ETF만 지원합니다. 해외시장은 글로벌 학습 센터에서 확인하세요.'};
  const found=[];
  // Alphabet C is explicitly selected when the query specifies C; generic Google = GOOGL.
  for(const [symbol,entry] of meta){
    if(symbol==='GOOGL'&&/알파벳\s*c\b|\bgoog\b/.test(q))continue;
    if(entry.aliases.some(a=>aliasMatch(q,a)))found.push(symbol);
  }
  const direct=q.replace(/^\$/,'').toUpperCase();
  if(pattern.test(direct)&&!['BUY','SELL','STOCK','ETF','HELP','WHY','YES','NO','USD'].includes(direct)){
    if(!found.length)found.push(direct);
  }else{
    // Unknown ticker in Korean sentence, e.g. "ABCD 지금 어때?" or "$ABCD".
    const latin=[...String(input).matchAll(/(?:\$([A-Za-z][A-Za-z0-9.-]{0,9})|\b([A-Z][A-Z0-9.-]{0,9})\b)/g)].map(m=>(m[1]||m[2]).toUpperCase()).filter(x=>!['USD','ETF','CEO','IPO','AI','RSI','ICT','OTE','BOS','MSS','VP','BUY','SELL','NYSE','NASDAQ','FOMC','CPI'].includes(x));
    for(const x of latin)if(!found.includes(x)&&pattern.test(x)&&(!found.length||meta.has(x)||q.includes('$'+x.toLowerCase())))found.push(x);
  }
  if(!found.length&&pattern.test(previousSymbol||'')&&/^(?:(?:그럼|그러면|그 종목|방금 종목)\s*)?(?:(?:지금|오늘|내일|더|조금|좀)\s*)*(?:추매|추가\s*매수|매수|매도|보유|팔|살|사도|손절|익절|들어가|오를|전망|내일은)/.test(q))found.push(previousSymbol);
  if(found.length>1)return {error:'여러 종목이 감지됐어요. 먼저 평가할 종목을 선택하세요.',choices:[...new Set(found)]};
  if(found.length!==1)return {error:'종목을 찾지 못했어요. 미국 상장 종목명 또는 영문 티커를 입력해 주세요. 예: IONQ, NVDA'};
  const symbol=found[0], intent=/단타|스캘핑|당일|데이장|프리마켓|장중/.test(q)?'intraday':/매도|팔까|비중\s*축소|손절|익절/.test(q)?'exit':/추가\s*매수|추매|물타기|보유|평단|더\s*(?:살|사도)/.test(q)?'holding':/내일|예측|전망|목표|오를까|상승|하락/.test(q)?'outlook':'entry';
  return {symbol,name:meta.get(symbol)?.name||symbol,benchmark:meta.get(symbol)?.benchmark||'SPY',intent};
}
const dayFmt=new Intl.DateTimeFormat('en-CA',{timeZone:'America/New_York',year:'numeric',month:'2-digit',day:'2-digit'});
const validDay=d=>typeof d==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(d)&&Number.isFinite(Date.parse(d))&&new Date(d).toISOString().slice(0,10)===d;
const day=b=>dayFmt.format(b.timestamp);
function verified(payload,symbol, now){
  const today=dayFmt.format(now);
  if(payload?.symbol!==symbol||!['market-history','massive'].includes(payload.source)||!['raw','split-adjusted','adjusted'].includes(payload.adjustment)||payload.recency!=='historical-completed'||!validDay(payload.asOf)||payload.asOf>=today||Date.parse(today)-Date.parse(payload.asOf)>7*86400000||!Array.isArray(payload.bars)||payload.bars.length<61)throw Error('검증 가능한 최신 완료 일봉 61개 이상이 필요합니다.');
  const seen=new Set();
  const bars=payload.bars.map(b=>{
    if(!Number.isFinite(b?.timestamp)||b.timestamp>now||![b.open,b.high,b.low,b.close].every(v=>Number.isFinite(v)&&v>0)||!Number.isFinite(b.volume)||b.volume<=0||b.high<Math.max(b.open,b.close)||b.low>Math.min(b.open,b.close)||b.low>b.high)throw Error('불완전한 가격 또는 거래량 데이터입니다.');
    const date=day(b); if((b.sessionDate&&b.sessionDate!==date)||date>=today||seen.has(date))throw Error('중복 또는 미완료 세션이 포함되어 있습니다.');
    seen.add(date); return b;
  }).sort((a,b)=>a.timestamp-b.timestamp);
  if(day(bars.at(-1))!==payload.asOf)throw Error('데이터의 기준일이 일치하지 않습니다.');
  for(let i=Math.max(1,bars.length-61);i<bars.length;i++){
    const ratio=bars[i].open/bars[i-1].close;
    if(ratio<.65||ratio>1.5||bars[i].close/bars[i-1].close<.65||bars[i].close/bars[i-1].close>1.5)throw Error('분할 또는 큰 가격 단절이 있어 비교를 보류합니다.');
  }
  return bars.slice(-61);
}
const round=v=>Math.round(clamp(v));
export function evaluateStock(question,stock,benchmark,{now=Date.now()}={}){
  const a=verified(stock,question.symbol,now),b=verified(benchmark,question.benchmark,now);
  if(stock.source!==benchmark.source||stock.adjustment!==benchmark.adjustment||stock.asOf!==benchmark.asOf||a.some((row,i)=>day(row)!==day(b[i])))throw Error('종목과 기준 시장의 출처·기준일·세션이 일치하지 않습니다.');
  const scan=analyzeCandidate({ticker:question.symbol,bars:a,benchmarkBars:b,sectorBars:b,meta:{held:false,eventDays:99}});
  const m=scan.metrics, st=structure(a), prices=a.map(r=>r.close), price=prices.at(-1), change=pctChange(prices,1), rr=m.volumeRatio20;
  const signal=st.breakout&&!st.breakout.failed?st.breakout:null;
  const bullish=st.trend==='bull', bearish=st.trend==='bear';
  const structureScore=round(50+(bullish?16:bearish?-16:0)+(signal?(signal.direction==='bull'?1:-1)*(signal.retest?19:10):0));
  const volumeScore=round(50+Math.sign(change)*clamp((rr-1)*22,0,32));
  const factors=[
    {label:'시장 분위기',score:scan.scores.Market,weight:20,detail:question.benchmark+' 시장 추세'},
    {label:'추세·상대강도',score:scan.scores.Momentum,weight:30,detail:'20일 시장 대비 '+m.relativeStrength20.toFixed(1)+'%p'},
    {label:'가격 구조',score:structureScore,weight:20,detail:(bullish?'상승 구조':bearish?'하락 구조':'방향 혼조')+(signal?' · '+(signal.direction==='bull'?'상승':'하락')+' '+signal.kind+(signal.retest?' · 리테스트 확인':' · 리테스트 미확인'):' · 확정 돌파 없음')},
    {label:'거래량 확인',score:volumeScore,weight:10,detail:'최근 20일 평균 대비 '+rr.toFixed(2)+'배'},
    {label:'위험 안정성',score:scan.scores.Risk,weight:20,detail:'ATR '+m.atrPct.toFixed(1)+'% · 낮을수록 변동성 위험 감소'}
  ];
  const score=Math.round(factors.reduce((sum,f)=>sum+f.score*f.weight,0)/100);
  const zone=st.leg?.zone??null, inBullZone=st.leg?.direction==='bull'&&zone&&price>=zone[0]&&price<=zone[2];
  const bullGate=score>=65&&signal?.direction==='bull'&&signal.retest&&bullish&&m.relativeStrength20>0&&rr>=1.1&&scan.scores.Market>=50;
  const bearGate=score<45||signal?.direction==='bear'&&signal.retest;
  const status=bullGate?'positive':bearGate?'caution':'watch';
  let headline=bullGate?'일봉 상승 구조 확인':bearGate?'하락 위험 점검':'아직 혼조 · 조건 확인';
  if(question.intent==='intraday')headline='단타 진입: 장중 데이터 필요';
  const summary=bullGate?'일봉에서 구조·시장·거래량 조건 일부가 확인됐어요. 하지만 현재 장중 진입이나 매수 확정은 아닙니다.':bearGate?'추세 또는 위험 지표가 약해요. 보유·추매 결정 전에 추가 하락과 이벤트 위험을 확인하세요.':'현재 일봉만으로는 진입 조건이 충분히 확인되지 않았어요. 구조 돌파와 거래량을 함께 확인하세요.';
  const warnings=[];
  if(question.symbol==='IONQ')warnings.push('IONQ: 유기적 성장·연간 가이던스·SkyWater 통합·현금 소진·주식 희석은 최신 실적 원문 확인 필요.');
  if(['QLD','TQQQ','UPRO'].includes(question.symbol))warnings.push('일일 레버리지 ETF: 장기 배율 고정 아님. 변동성 복리·갭 위험 확인.');
  if(question.intent==='exit'||question.intent==='holding')warnings.push('보유 수량·평단·현금은 입력받지 않았으므로 개인별 매도·추가매수 판단은 하지 않습니다.');
  if(question.intent==='outlook')warnings.push('미래 상승 확률·목표 수익률이 아니라 과거 일봉의 기술 상태를 점수화했습니다.');
  return {question,score,status,headline,summary,factors,price,change,asOf:stock.asOf,source:stock.source,adjustment:stock.adjustment,bars:a.length,metrics:m,prices:prices.slice(-30),zone,zoneDirection:st.leg?.direction||null,inBullZone:Boolean(inBullZone),sweep:st.sweep?{direction:st.sweep.direction,level:st.sweep.level}:null,breakout:signal?{direction:signal.direction,kind:signal.kind,level:signal.level,retest:signal.retest}:null, support:Math.min(...a.slice(-20).map(x=>x.low)),resistance:Math.max(...a.slice(-20).map(x=>x.high)),warnings};
}
