import { scanUniverse } from './scanner.js';

const config = {
  QLD: { sector:'NASDAQ', sectorSymbol:'QQQ', held:false, thesis:'나스닥100 일일 2배 ETF. 장기 수익률 2배 보장 없음; 갭·변동성 복리와 현금 관리.' },
  LRCX: { sector:'SEMI', sectorSymbol:'SOXX', held:false, thesis:'반도체 장비주. 무료 일봉 모드에서는 가격·거래량 기반 기술 신호를 계산합니다.' },
  IONQ: { sector:'QUANTUM', sectorSymbol:'QTUM', held:true, thesis:'양자컴퓨팅 고변동 포지션. 무료 일봉 모드에서는 가격·거래량 기반 기술 신호를 계산합니다.' },
  PWR: { sector:'POWER', sectorSymbol:'PAVE', held:false, thesis:'전력·인프라 후보. 무료 일봉 모드에서는 가격·거래량 기반 기술 신호를 계산합니다.' },
  VRT: { sector:'POWER', sectorSymbol:'PAVE', held:false, thesis:'데이터센터 전력·냉각 후보. 무료 일봉 모드에서는 가격·거래량 기반 기술 신호를 계산합니다.' },
  FIX: { sector:'POWER', sectorSymbol:'PAVE', held:false, thesis:'데이터센터·기계설비 인프라 후보. 무료 일봉 모드에서는 가격·거래량 기반 기술 신호를 계산합니다.' }
};

async function fetchBars(symbol, days = 220) {
  const url = new URL('/api/bars', window.location.origin);
  url.searchParams.set('symbol', symbol);
  url.searchParams.set('days', String(days));
  const response = await fetch(url);
  const payload = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(payload.error || `Failed to load ${symbol}`);
  if (!Array.isArray(payload.bars) || payload.bars.length < 61) throw new Error(`Not enough bars for ${symbol}`);
  return payload;
}

export async function loadLiveUniverse({ days = 220, fetcher=fetchBars } = {}) {
  const stockSymbols = Object.keys(config);
  const sectorSymbols = [...new Set(Object.values(config).map((item) => item.sectorSymbol))];
  const symbols = [...new Set(['SPY', ...sectorSymbols, ...stockSymbols])];

  // The documented recent-history endpoint is rate-limited, so load
  // sequentially and rely on the server/CDN cache instead of bursting requests.
  const provenance=await fetcher('SPY',days);
  const barsBySymbol={SPY:provenance.bars},failed=new Map();
  const dateKey=b=>b.sessionDate??new Intl.DateTimeFormat('en-CA',{timeZone:'America/New_York',year:'numeric',month:'2-digit',day:'2-digit'}).format(b.timestamp);
  const reference=provenance.bars.slice(-61).map(dateKey).join('|');
  if(provenance.bars.length<61)throw Error('SPY 완료 일봉 부족');
  for(const symbol of symbols.filter(x=>x!=='SPY')){
    try{
      const p=await fetcher(symbol,days);
      if(p.source!==provenance.source||p.adjustment!==provenance.adjustment||p.asOf!==provenance.asOf||p.bars.length<61||p.bars.slice(-61).map(dateKey).join('|')!==reference)throw Error('출처·조정·기준일 또는 61일 정렬 불일치');
      barsBySymbol[symbol]=p.bars;
    }catch(e){failed.set(symbol,e.message||'조회 실패');}
  }
  const comparable=stockSymbols.filter(t=>barsBySymbol[t]&&barsBySymbol[config[t].sectorSymbol]);
  const excluded=stockSymbols.filter(t=>!comparable.includes(t)).map(t=>t+' ('+(failed.get(t)??'업종 기준 '+config[t].sectorSymbol+' 미확인')+')');
  if(!comparable.length)throw Error('비교 가능한 완료 일봉 종목 없음: '+excluded.join(', '));
  const market={benchmark:barsBySymbol.SPY,sectors:Object.fromEntries(comparable.map(t=>[config[t].sector,barsBySymbol[config[t].sectorSymbol]])),stocks:Object.fromEntries(comparable.map(t=>[t,barsBySymbol[t]]))};

  const meta = Object.fromEntries(Object.entries(config).map(([ticker, item]) => [ticker, {
    sector: item.sector,
    held: item.held,
    catalyst: 50,
    quality: 50,
    value: 50,
    eventDays: 99,
    thesis: item.thesis
  }]));

  return {
    stocks: scanUniverse({ market, meta }),
    source: provenance.source+' · EOD',
    caveat: provenance.source+' · '+provenance.asOf+' ET · '+provenance.adjustment+' · '+provenance.bars.length+'개 완료 일봉 · 실시간 아님. '+(provenance.note||'')+' · 재료/기업체력/밸류는 중립(50).'+(excluded.length?' · 제외: '+excluded.join(', '):'')
  };
}
