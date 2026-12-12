import { scanUniverse } from './scanner.js';
import {catalog,SCAN_GROUPS} from '../evaluation/catalog.js';

const defaultConfig = {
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
  const response = await fetch(url,{signal:AbortSignal.timeout(20000)});
  const payload = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(payload.error || `Failed to load ${symbol}`);
  if (!Array.isArray(payload.bars) || payload.bars.length < 61) throw new Error(`Not enough bars for ${symbol}`);
  return payload;
}

export function scanSymbols(value){
  const symbols=[...new Set((Array.isArray(value)?value:String(value??'').split(/[\s,;]+/)).map(x=>String(x).trim().toUpperCase()).filter(Boolean))];
  if(!symbols.length||symbols.length>8||symbols.some(x=>!/^[A-Z][A-Z0-9.-]{0,9}$/.test(x)))throw Error('미국 상장 티커를 1~8개 입력하세요.');
  return symbols;
}
const categoryBenchmarks={
 '반도체·AI':'QQQ','소프트웨어·인터넷':'QQQ','양자·고변동':'QQQ','전력·에너지·인프라':'SPY',
 '산업·우주·방산':'SPY','금융·핀테크':'SPY','헬스케어·바이오':'SPY','소비재·리테일·통신':'SPY','부동산·소재':'SPY'
};
export async function loadLiveUniverse({ days = 100, fetcher=fetchBars, symbols=SCAN_GROUPS[0].symbols, onProgress=()=>{} } = {}) {
  const stockSymbols=scanSymbols(symbols);
  const config=Object.fromEntries(stockSymbols.map(symbol=>{
    if(defaultConfig[symbol])return [symbol,defaultConfig[symbol]];
    const entry=catalog.find(x=>x.symbol===symbol),benchmark=categoryBenchmarks[entry?.category]||entry?.benchmark||'SPY';
    return [symbol,{sector:benchmark+' 기준',sectorSymbol:benchmark,held:false,thesis:(entry?.name||symbol)+' · 시장 대용 기준지수 '+benchmark+' 대비 기술 분석. 기업 뉴스와 재무는 별도 확인.'}];
  }));
  const sectorSymbols = [...new Set(Object.values(config).map((item) => item.sectorSymbol))];
  const requested = [...new Set(['SPY', ...sectorSymbols, ...stockSymbols])];

  // The documented recent-history endpoint is rate-limited, so load
  // sequentially and rely on the server/CDN cache instead of bursting requests.
  onProgress({completed:0,total:requested.length,symbol:'SPY'});
  const provenance=await fetcher('SPY',days);
  const barsBySymbol={SPY:provenance.bars},failed=new Map();
  const dateKey=b=>b.sessionDate??new Intl.DateTimeFormat('en-CA',{timeZone:'America/New_York',year:'numeric',month:'2-digit',day:'2-digit'}).format(b.timestamp);
  const reference=provenance.bars.slice(-61).map(dateKey).join('|');
  if(provenance.bars.length<61)throw Error('SPY 완료 일봉 부족');
  let completed=1;
  for(const symbol of requested.filter(x=>x!=='SPY')){
    onProgress({completed,total:requested.length,symbol});
    try{
      const p=await fetcher(symbol,days);
      if(p.source!==provenance.source||p.adjustment!==provenance.adjustment||p.asOf!==provenance.asOf||p.bars.length<61||p.bars.slice(-61).map(dateKey).join('|')!==reference)throw Error('출처·조정·기준일 또는 61일 정렬 불일치');
      barsBySymbol[symbol]=p.bars;
    }catch(e){failed.set(symbol,e.message||'조회 실패');}
    completed++;
  }
  onProgress({completed,total:requested.length,symbol:null});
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
    requestedCount:stockSymbols.length,
    caveat: '요청 '+stockSymbols.length+'개 / 평가 '+comparable.length+'개 · '+provenance.source+' · '+provenance.asOf+' ET · '+provenance.adjustment+' · '+provenance.bars.length+'개 완료 일봉 · 실시간 아님. '+(provenance.note||'')+' · 재료/기업체력/밸류는 중립(50).'+(excluded.length?' · 제외: '+excluded.join(', '):'')
  };
}
