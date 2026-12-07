const val=v=>v===null||v===undefined||v===''?'—':typeof v==='number'?v.toLocaleString('en-US',{maximumFractionDigits:4}):String(v);
function link(url,text){const a=document.createElement('a');try{const u=new URL(url);if(u.protocol!=='https:')return document.createTextNode(text);a.href=u.href;}catch{return document.createTextNode(text);}a.textContent=text;a.target='_blank';a.rel='noopener noreferrer';return a;}
const headers={'latest-price':['symbol','price','timestampMs','previousClose','changePct','coverage'],daily:['timestamp','open','high','low','close','volume'],intraday:['timestamp','open','high','low','close','volume','vwap'],fundamentals:['metric','value','unit','start','end','filed','priorYearValue','priorYearEnd','form','tag'],filings:['form','filingDate','reportDate','items','url'],news:['publishedAt','publisher','headline','sentiment','url'],macro:['date','y3m','y2','y10','y30'],inflation:['date','value','unit'],employment:['date','value','unit'],'short-interest':['date','shortShares','daysToCover','averageDailyVolume'],'short-volume':['date','shortVolume','totalVolume','providerRatio'],calendar:['date','exchange','name','status','open','close'],options:['contract','type','expiry','strike','volume','openInterest','iv','gamma','updatedAtNs'],trades:['timestampMs','price','size','exchange','correction'],quotes:['timestampMs','bid','ask','bidSize','askSize','exchange']};
function table(root,cols,rows){
  const t=document.createElement('table'),head=document.createElement('thead'),tr=document.createElement('tr');
  for(const c of cols){const th=document.createElement('th');th.textContent=c;tr.append(th);}head.append(tr);t.append(head);
  const body=document.createElement('tbody');for(const row of rows){const tr=document.createElement('tr');for(const c of cols){const td=document.createElement('td');const v=row[c];if(c==='url'&&v)td.append(link(v,'원문'));else td.textContent=c==='timestamp'||c==='timestampMs'?Number.isFinite(v)?new Date(v).toLocaleString('ko-KR',{timeZone:'America/New_York'})+' ET':'—':val(v);tr.append(td);}body.append(tr);}t.append(body);root.append(t);
}
export function mountData(root){
  if(!root)return;
  root.innerHTML=`<p class="eyebrow">ATLAS · DATA CONNECTIONS</p><h2>데이터 연결 센터</h2>
  <p class="muted">원본 제공사 API를 서버에서 조회합니다. 설정과 실제 수신은 다르며, 데이터 시점·출처·범위를 확인하세요. 최신 시세와 완료 일봉을 구분합니다. 무료 Market History 일봉은 정규장 완료 세션입니다. Massive 분봉은 별도 인증 필요. 거래·주문 기능 없음.</p>
  <div class="research-controls"><label>종목<input data-d="symbol" value="IONQ" maxlength="10"></label><label>조회 항목<select data-d="kind"></select></label><label>과거 ET 날짜<input type="date" data-d="date"></label><label>분봉 간격<select data-d="minutes"><option>1</option><option>5</option><option selected>15</option><option>60</option></select></label><button class="ghost-btn" data-d="load">실제 연결 데이터 조회</button><button class="ghost-btn" data-d="refresh">연결 설정 확인</button></div>
  <p data-d="status" role="status" class="muted">설정 확인 중…</p><div data-d="feeds" class="quant-table"></div><h3>원본 데이터</h3><div data-d="result" class="quant-table"></div>
  <p class="muted">사용자 권한이 확인된 개인용 배포에서만 라이선스 데이터 사용. 옵션·체결·호가의 일부 데이터로 전체 시장의 포지션이나 매수·매도 압력을 추정하지 않습니다. 공시 값은 실제 보고기간을 비교하고 IONQ 가이던스·organic growth·SkyWater 효과를 원문에서 확인해야 합니다.</p>`;
  const $=k=>root.querySelector('[data-d="'+k+'"]');
  const seen=new Map();let seq=0,config=[];
  const status=t=>$('status').textContent=t;
  async function get(params){const r=await fetch('/api/data?'+new URLSearchParams(params),{signal:AbortSignal.timeout(20000),cache:'no-store'});const x=await r.json();if(!r.ok)throw Error(x.error||'HTTP '+r.status);return x;}
  function renderConfig(){const box=$('feeds');box.replaceChildren();table(box,['항목','제공사','설정','실제 조회','범위'],config.map(f=>({'항목':f.label,'제공사':f.source,'설정':f.configured?'설정됨':'미설정 / 권한 필요','실제 조회':seen.get(f.kind)??'미검증','범위':f.note})));
  }
  async function refresh(){
    try{const r=await get({kind:'status'});config=r.feeds;const selected=$('kind').value;$('kind').replaceChildren(...config.filter(f=>headers[f.kind]).map(f=>{const o=document.createElement('option');o.value=f.kind;o.textContent=f.label;return o;}));if(config.some(f=>f.kind===selected))$('kind').value=selected;else $('kind').value='daily';renderConfig();status('설정 조회 성공 · 수신 여부는 항목별 조회로 검증');}catch(e){status('연결 상태 조회 실패: '+e.message);}
  }
  $('refresh').onclick=refresh;
  $('load').onclick=async()=>{
    const current=++seq,kind=$('kind').value,symbol=$('symbol').value.trim().toUpperCase(),date=$('date').value,minutes=$('minutes').value;const box=$('result');box.replaceChildren();status('원본 API 조회 중 · '+symbol+' / '+kind);
    try{
      const x=await get({kind,symbol,...(date?{date}:{}),minutes});if(current!==seq)return;
      const data=kind==='latest-price'?[x]:x.items??x.bars??[];seen.set(kind,(data.length?'수신 '+data.length+'건':'빈 응답')+' / '+new Date().toLocaleTimeString('ko-KR'));renderConfig();
      const p=document.createElement('p');p.textContent=[x.source,x.symbol,x.asOf??x.date,x.recency,x.adjustment,x.scope,x.note,x.truncated?'다음 페이지 존재':null,'수신 '+x.retrievedAt].filter(Boolean).join(' · ');if(x.url)p.append(' ',link(x.url,'출처'));box.append(p);
      if(!data.length){status('요청 범위 데이터 없음 · '+kind);return;}
      const display=data.slice(kind==='daily'||kind==='intraday'?-40:0,kind==='daily'||kind==='intraday'?undefined:40);table(box,headers[kind],display);status('실제 데이터 '+data.length+'건 수신 · 표 최대 40건 · '+(x.cached?'서버 캐시':'API 응답'));
    }catch(e){if(current!==seq)return;seen.set(kind,'실패: '+e.message);renderConfig();status('조회 실패: '+e.message+' · 대체값 없음');}
  };
  for(const k of ['symbol','kind','date','minutes'])$(k).onchange=()=>{++seq;$('result').replaceChildren();status('조건 변경 · 다시 조회하세요.');};
  refresh();
}
