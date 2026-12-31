
import {researchPlan,makeTracked,validPlan,verifyTracked,stateLabel} from './decision.js';
import {validateFeed,reportState,orderedCandidates,verificationStats} from '../daily/model.js';
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const fmt=(v,d=2)=>Number.isFinite(v)?v.toFixed(d):'—';
const price=v=>Number.isFinite(v)?'$'+fmt(v):'—';
const pct=v=>Number.isFinite(v)?(v>=0?'+':'')+fmt(v)+'%':'—';
const KEY='atlas.simple.plans.v1';
const tone=r=>r.status==='positive'?'positive':r.status==='caution'?'caution':'watch';
export function verdict(r,p){
 if(r.question.intent==='intraday')return '장중 확인 필요';
 if(r.question.intent==='exit')return '매도 조건 점검';
 if(r.question.intent==='holding')return '보유 조건 점검';
 return p?'조건부 진입 연구':r.status==='positive'?'상승 구조 확인':r.status==='caution'?'하락 위험 점검':'진입 조건 대기';
}
function chart(r,p){
 const rows=r.candles?.slice(-30)??[];
 if(rows.length<2)return '<p>캔들 자료 없음</p>';
 const levels=p?[[p.target,'목표','#ed9295'],[p.entry,'진입','#d9dee5'],[p.stop,'손절','#8ba8ff']]:[[r.resistance,'20일 고점','#ed9295'],[r.support,'20일 저점','#8ba8ff']];
 const hi=Math.max(...rows.map(b=>b.high),...levels.map(l=>l[0])),lo=Math.min(...rows.map(b=>b.low),...levels.map(l=>l[0])),span=hi-lo||hi*.02||1;
 const y=v=>16+(hi+span*.08-v)/(span*1.16)*164;
 const x=i=>12+i*210/(rows.length-1);
 const lines=levels.map(([v,label,color])=>'<line x1="8" x2="226" y1="'+y(v)+'" y2="'+y(v)+'" stroke="'+color+'" stroke-dasharray="3 3" opacity=".8"/><text x="232" y="'+(y(v)+3)+'" fill="'+color+'" font-size="9">'+esc(label)+' '+fmt(v)+'</text>').join('');
 const bars=rows.map((b,i)=>{const color=b.close>=b.open?'#e98286':'#7599ef';return '<line x1="'+x(i)+'" x2="'+x(i)+'" y1="'+y(b.high)+'" y2="'+y(b.low)+'" stroke="'+color+'"/><rect x="'+(x(i)-2)+'" y="'+Math.min(y(b.open),y(b.close))+'" width="4" height="'+Math.max(1,Math.abs(y(b.open)-y(b.close)))+'" fill="'+color+'" rx=".6"/>';}).join('');
 return '<svg viewBox="0 0 320 210" role="img" aria-label="최근 30개 완료 일봉과 연구 가격선">'+[.25,.5,.75].map(t=>'<path d="M8 '+(16+164*t)+' H226" stroke="#35383d" opacity=".6"/>').join('')+(p?'<rect x="8" y="'+y(p.target)+'" width="218" height="'+(y(p.entry)-y(p.target))+'" fill="#e98286" opacity=".07"/><rect x="8" y="'+y(p.entry)+'" width="218" height="'+(y(p.stop)-y(p.entry))+'" fill="#7599ef" opacity=".09"/>':'')+bars+lines+'<text x="8" y="202" fill="#a5aab1" font-size="9">'+esc(rows[0].date.slice(5))+'</text><text x="226" y="202" text-anchor="end" fill="#a5aab1" font-size="9">'+esc(rows.at(-1).date.slice(5))+'</text></svg>';
}
export function loadPlans(){try{const a=JSON.parse(localStorage.getItem(KEY)||'[]');return Array.isArray(a)?a.filter(x=>validPlan(x?.plan)).slice(-50):[];}catch{return [];}}
const save=a=>localStorage.setItem(KEY,JSON.stringify(a.slice(-50)));
const id=p=>[p.symbol,p.asOf,p.startDay,p.entry,p.stop,p.target,p.source,p.adjustment].join('|');
export function updateTracking(r){
 const records=loadPlans();let changed=false;
 for(const x of records)if(x.plan.symbol===r.question.symbol&&!['target','stopped','ambiguous','expired-open','not-triggered'].includes(x.result?.state)){x.result=verifyTracked(x.plan,r);x.checkedAt=new Date().toISOString();changed=true;}
 if(changed)try{save(records);}catch{}
 return records.filter(x=>x.plan.symbol===r.question.symbol).slice(-5).reverse();
}
function trackMarkup(rows){
 return rows.length?rows.map(x=>'<div class="simple-track-row"><div><b>'+esc(stateLabel[x.result?.state]||'진입 대기')+'</b><small>'+esc(x.plan.startDay)+' ET 저장 · '+(Number.isInteger(x.result?.days)?x.result.days:0)+'/5 거래일</small></div><span>'+price(x.plan.entry)+' → '+price(x.plan.target)+'</span></div>').join(''):'<p class="eval-small">아직 저장한 연구 계획이 없어요.</p>';
}
export function partialMarkup(q,data,reason){
 const rows=data.candles,priceNow=rows.at(-1).close,change=(priceNow/rows.at(-2).close-1)*100;
 const r={candles:rows,support:Math.min(...rows.slice(-20).map(b=>b.low)),resistance:Math.max(...rows.slice(-20).map(b=>b.high))};
 return '<div class="simple-heading"><div><span class="simple-eyebrow">'+esc(data.asOf)+' ET · 완료 일봉</span><h2>'+esc(q.name)+' <small>'+esc(q.symbol)+'</small></h2></div></div><div class="simple-verdict"><div><strong class="simple-judgment watch">시장 비교 미완료</strong><p>'+price(priceNow)+' · '+pct(change)+'<small> · 마지막 종가</small></p></div></div><p class="simple-summary">종목 일봉은 확인됐지만 시장 기준 데이터는 확인하지 못했어요. 기술 점수와 매매 계획은 표시하지 않습니다.</p><p class="eval-small">'+esc(reason)+'</p><section class="simple-section"><h3>실제 완료 일봉</h3>'+chart(r,null)+'</section><div class="eval-actions"><button data-e="again" type="button" class="eval-ghost">다시 평가</button><button data-e="connectData" type="button" class="eval-ghost">데이터 연결 확인</button></div>';
}
export function simpleMarkup(r){
 const p=researchPlan(r),t=tone(r),records=updateTracking(r);
 const factors=r.factors.map(f=>'<div class="simple-factor"><b>'+esc(f.label)+'</b><span>'+f.score+'/100</span><p>'+esc(f.detail)+'</p></div>').join('');
 return '<div class="simple-heading"><div><span class="simple-eyebrow">'+esc(r.asOf)+' ET · 완료 일봉</span><h2>'+esc(r.question.name)+' <small>'+esc(r.question.symbol)+'</small></h2></div><div class="desk-head-actions"><button type="button" class="eval-ghost" data-e="favorite" aria-pressed="false" aria-label="관심종목 저장">☆</button><button type="button" class="eval-ghost simple-share" data-e="share" aria-label="분석 카드 이미지 공유">공유</button></div></div>'+
 '<div class="simple-verdict"><div><strong class="simple-judgment '+t+'">'+esc(verdict(r,p))+'</strong><p>'+price(r.price)+' <span class="'+(r.change>=0?'simple-up':'simple-down')+'">'+pct(r.change)+'</span><small> · 마지막 종가</small></p></div><div class="simple-score"><small>일봉 기술 점수</small><b>'+r.score+'</b><small>확률 아님</small></div></div>'+
 '<p class="simple-summary">'+esc(r.summary)+'</p><div class="simple-quote-line" data-e="quoteInline" aria-live="polite">현재가 별도 조회 중</div>'+
 '<section class="simple-section"><h3>'+(p?'가정 진입 '+price(p.entry)+' · 목표 '+price(p.target):'다음에 확인할 가격')+'</h3><div class="simple-levels">'+(p?'<article class="target"><small>목표</small><b>'+price(p.target)+'</b><span>'+pct(p.upside)+'</span></article><article><small>가정 진입</small><b>'+price(p.entry)+'</b><span>손익비 '+fmt(p.rr,1)+':1</span></article><article class="stop"><small>무효화</small><b>'+price(p.stop)+'</b><span>'+pct(-p.downside)+'</span></article>':'<article><small>20일 저점</small><b>'+price(r.support)+'</b><span>지지 참고</span></article><article><small>마지막 종가</small><b>'+price(r.price)+'</b><span>실시간 아님</span></article><article><small>20일 고점</small><b>'+price(r.resistance)+'</b><span>저항 참고</span></article>')+'</div><p class="eval-small">'+(p?'일봉 상승 OTE 70.5% · 구조 저점 아래 0.1 ATR · 직전 20일 고점. 비용 전 2:1 이상, 위험폭 0.5~8% 조건. 실시간 매수 신호 아님.':'검증된 진입·목표·손절 조건이 부족해 매매 계획을 만들지 않았어요. 위 가격은 과거 구조 참고선입니다.')+'</p></section>'+
 '<section class="simple-section"><h3>가격 흐름 <small>일봉 · 실제 수신 OHLC</small></h3>'+chart(r,p)+'</section>'+
 '<details class="eval-detail simple-details"><summary>왜 이런 판단인가요?</summary>'+factors+'<p>일봉 OTE: '+(r.zone?price(r.zone[0])+' ~ '+price(r.zone[2])+' · 중심 '+price(r.zone[1]):'미확인')+' · RSI '+fmt(r.metrics.rsi14,1)+' · ATR '+fmt(r.metrics.atrPct,1)+'%</p><p>시장 20%, 추세 30%, 구조 20%, 거래량 10%, 위험 20%의 기술 점수. '+esc(r.source)+' · '+esc(r.adjustment)+' · '+r.bars+'개 일봉.</p></details>'+
 '<details class="eval-detail simple-details"><summary>실적·뉴스·위험 확인</summary><p>일봉 점수에는 최신 뉴스·실적·체결 VP가 반영되지 않았습니다. 원문을 따로 확인할 수 있어요.</p><button type="button" class="eval-ghost" data-e="contextFetch">최신 공시·뉴스 조회</button><div data-e="evidence" aria-live="polite"></div>'+r.warnings.map(w=>'<p>'+esc(w)+'</p>').join('')+'</details>'+
 '<section class="simple-section"><h3>연구 계획 추적</h3><div data-e="trackRows">'+trackMarkup(records)+'</div>'+(p?'<button type="button" class="eval-ghost" data-e="track">이 계획 기록하기</button>':'')+'<p class="eval-small">이 기기에 저장 · 다음 미국 거래일부터 최대 5개 완료 일봉으로 재평가 시 확인. 같은 봉의 순서는 미확정 처리하며 실제 체결·수익이 아닙니다.</p><p data-e="trackMsg" role="status" class="eval-small"></p></section>'+
 '<div class="eval-actions"><button type="button" data-e="again" class="eval-ghost">다시 평가</button><button type="button" data-e="advanced" class="eval-ghost">정밀 분석 →</button><button type="button" data-e="journalOpen" class="eval-ghost">전체 연구 기록 →</button></div><p class="eval-disclaimer">투자 연구용 · 자동 주문 없음 · 투자 자문가 아님</p>';
}
export function trackCurrent(r,root){
 const p=makeTracked(r);const msg=root.querySelector('[data-e="trackMsg"]');if(!p){msg.textContent='기록 가능한 연구 계획이 없어요.';return;}
 try{const records=loadPlans();if(!records.some(x=>id(x.plan)===id(p))){records.push({plan:p,result:{state:'waiting',days:0}});save(records);}
 root.querySelector('[data-e="trackRows"]').innerHTML=trackMarkup(updateTracking(r));msg.textContent='이 기기에 연구 계획을 기록했어요.';}catch{msg.textContent='기기 저장에 실패했어요.';}
}
export async function shareCard(r){
 const p=researchPlan(r),c=document.createElement('canvas');c.width=960;c.height=840;const g=c.getContext('2d');if(!g)throw Error('이미지 생성 불가');
 g.fillStyle='#111315';g.fillRect(0,0,c.width,c.height);
 const draw=(s,x,y,size=30,color='#f0f1f3',weight=500)=>{g.fillStyle=color;g.font=weight+' '+size+'px system-ui, sans-serif';g.fillText(String(s),x,y,840-x+60);};
 draw('ATLAS  /  RESEARCH',52,72,26,'#9aa5af',700);draw(r.question.symbol+' · '+r.question.name,52,144,40,'#f0f1f3',700);
 draw(verdict(r,p),52,224,52,'#e8c47a',750);draw('일봉 기술 점수 '+r.score+'/100 · 확률 아님',52,281,27);
 draw(r.asOf+' ET 완료 일봉 · 실시간 아님',52,335,25,'#a6aeb6');draw('종가 '+price(r.price)+'  '+pct(r.change),52,396,40);
 const boxes=p?[[ '목표',p.target,'#ed9295'],['가정 진입',p.entry,'#f0f1f3'],['무효화',p.stop,'#8ba8ff']]:[['20일 저점',r.support,'#8ba8ff'],['종가',r.price,'#f0f1f3'],['20일 고점',r.resistance,'#ed9295']];
 boxes.forEach(([label,val,color],i)=>{const x=52+i*292;g.fillStyle='#202329';g.fillRect(x,445,272,133);draw(label,x+16,486,25,'#b6bec6');draw(price(val),x+16,543,38,color,700);});
 draw(p?'비용 전 손익비 '+fmt(p.rr,2)+':1 · 일봉 연구 가정':'진입·목표·손절 미확정 · 참고 가격',52,640,29);draw('최신 뉴스·장중 수급 별도 확인 필요',52,699,25,'#a6aeb6');draw('자동매매 없음 · 수익 보장 없음',52,770,24,'#a6aeb6');
 const blob=await new Promise(resolve=>c.toBlob(resolve,'image/png'));if(!blob)throw Error('이미지 생성 실패');
 const file=new File([blob],'ATLAS-'+r.question.symbol+'.png',{type:'image/png'});
 if(navigator.canShare?.({files:[file]})){try{await navigator.share({files:[file],title:'ATLAS '+r.question.symbol});return;}catch(e){if(e.name==='AbortError')return;}}
 const url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download=file.name;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),3000);
}
function safeLink(s){try{const u=new URL(s);return u.protocol==='https:'&&!u.username&&!u.password?u.href:null;}catch{return null;}}
export async function loadEvidence(r,host,signal){
 host.textContent='공시와 뉴스 확인 중…';
 const results=await Promise.allSettled(['filings','news'].map(async kind=>{const res=await fetch('/api/data?'+new URLSearchParams({kind,symbol:r.question.symbol}),{cache:'no-store',signal:AbortSignal.any([signal,AbortSignal.timeout(10000)])});if(!res.ok)throw Error('HTTP '+res.status);const x=await res.json();if(x.kind!==kind||x.symbol!==r.question.symbol||x.source!==(kind==='filings'?'SEC EDGAR':'Massive')||!Array.isArray(x.items))throw Error('출처 불일치');return x;}));
 if(signal.aborted||!host.isConnected)return;
 host.innerHTML=results.map((res,i)=>{const name=i===0?'SEC 공시':'제공사 뉴스';if(res.status==='rejected')return '<p>'+name+' · 조회 실패 (연결/권한 확인)</p>';const rows=res.value.items.slice(0,5).map(x=>{const url=safeLink(x.url);if(!url)return '';return '<div class="simple-evidence"><a href="'+esc(url)+'" target="_blank" rel="noopener noreferrer">'+esc(x.headline||x.form||'원문')+'</a><small>'+esc(x.publishedAt||x.filingDate||'날짜 미확인')+'</small></div>';}).join('');return '<h4>'+name+'</h4>'+(rows||'<p>수신 항목 없음</p>');}).join('')+'<p>원문 목록이며 자동 호재 판정이나 기술 점수에 합산하지 않습니다.</p>';
}
export async function homeBrief(host){
 host.textContent='최신 저장 보고서 조회 중…';
 try{const res=await fetch('/daily-picks.json',{cache:'no-store',signal:AbortSignal.timeout(8000)});if(!res.ok)throw Error();const reports=validateFeed(await res.json()),r=reports[0],state=reportState(r),stats=verificationStats(reports);
 const labels={ready:'조건부 후보',watch:'관찰 후보',unavailable:'자료 부족 · 후보 미발행','no-candidate':'조건 충족 후보 없음',expired:'이전 거래일 보고서',pending:'저장 보고서 없음'};
 host.innerHTML='<div class="simple-home-head"><strong>'+esc(labels[state])+'</strong><small>'+esc(r?.session||'')+' ET</small></div>'+(r?'<p>'+esc(r.summary)+'</p>':'')+(r&&['ready','watch'].includes(state)?orderedCandidates(r).map(c=>'<button type="button" class="simple-home-pick" data-symbol="'+esc(c.symbol)+'"><b>'+esc(c.symbol)+'</b><span>'+c.score+'점 · '+(c.stance==='conditional'?'조건부':'관찰')+'</span></button>').join(''):'')+'<p class="eval-small">저장 이력 '+stats.total+'건 · 검증 '+stats.verified+'건 · 목표 '+stats.targets+'건 · 미확정 '+stats.uncertain+'건</p>';
 }catch{host.textContent='보고서를 불러오지 못했어요. 후보가 없다는 뜻은 아닙니다.';}
}
