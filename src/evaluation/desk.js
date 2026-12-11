
import {catalog,searchCatalog} from './catalog.js';
import {validPlan,stateLabel} from './decision.js';
const symbolOK=s=>typeof s==='string'&&/^[A-Z][A-Z0-9.-]{0,9}$/.test(s);
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const nameOf=s=>catalog.find(x=>x.symbol===s)?.name||s;
const price=x=>Number.isFinite(x)?'$'+x.toFixed(2):'—';
const KEY='atlas.home.v2';
export const TERMINAL=new Set(['target','stopped','ambiguous','expired-open','not-triggered']);
export function normalizeSymbols(a,limit=12){return Array.isArray(a)?[...new Set(a.filter(symbolOK))].slice(0,limit):[];}
export function readPrefs(storage){try{const p=JSON.parse(storage.getItem(KEY)||'{}');return {favorites:normalizeSymbols(p.favorites,30),recent:normalizeSymbols(p.recent,12)};}catch{return {favorites:[],recent:[]};}}
export function putPrefs(storage,p){try{storage.setItem(KEY,JSON.stringify({favorites:normalizeSymbols(p.favorites,30),recent:normalizeSymbols(p.recent)}));return true;}catch{return false;}}
export function suggestions(q){return typeof q==='string'&&q.trim()&&q.length<=60?searchCatalog(q.trim()).slice(0,6):[];}
export function trackingSummary(records){
 const rows=Array.isArray(records)?records.filter(x=>validPlan(x?.plan)):[];
 const count=state=>rows.filter(x=>x.result?.state===state).length;
 return {total:rows.length,targets:count('target'),stopped:count('stopped'),uncertain:count('ambiguous')+count('unresolved'),expired:count('expired-open')+count('not-triggered'),active:rows.filter(x=>!TERMINAL.has(x.result?.state)).length};
}
export function pendingSymbols(records,limit=4){return normalizeSymbols(records.filter(x=>validPlan(x?.plan)&&!TERMINAL.has(x.result?.state)).sort((a,b)=>(String(a.checkedAt||'')).localeCompare(String(b.checkedAt||''))).map(x=>x.plan.symbol),limit);}
function ticker(s){return '<button type="button" class="desk-symbol" data-symbol="'+esc(s)+'"><b>'+esc(s)+'</b><small>'+esc(nameOf(s))+'</small><span aria-hidden="true">›</span></button>';}
export function dashboardMarkup(p,records){
 const st=trackingSummary(records);
 return '<section class="desk-card"><div class="simple-home-head"><h2>관심종목</h2><small>이 기기 · '+p.favorites.length+'개</small></div><p class="eval-small">분석 화면의 ☆ 버튼으로 종목을 저장하세요.</p><div class="desk-symbols">'+(p.favorites.length?p.favorites.map(ticker).join(''):'<p class="eval-small">저장한 관심종목이 없어요.</p>')+'</div></section>'+
 '<section class="desk-card"><div class="simple-home-head"><h2>최근 분석</h2><small>최대 12개</small></div><div class="desk-symbols">'+(p.recent.length?p.recent.map(ticker).join(''):'<p class="eval-small">종목을 분석하면 여기에 표시돼요.</p>')+'</div></section>'+
 '<section class="desk-card"><div class="simple-home-head"><h2>내 매매 연구 기록</h2><button type="button" class="eval-ghost" data-e="journalOpen">전체 보기</button></div><div class="desk-stats"><div><small>기록</small><b>'+st.total+'</b></div><div><small>목표 도달</small><b>'+st.targets+'</b></div><div><small>손절 도달</small><b>'+st.stopped+'</b></div></div><p class="eval-small">추적 대상 '+st.active+'건 · 미확정 '+st.uncertain+'건 · 모의 조건이며 실수익 아님.</p></section>';
}
export function journalMarkup(records){
 const st=trackingSummary(records);
 return '<div class="simple-home-head"><h2>매매 연구 기록</h2><button type="button" class="eval-ghost" data-e="home">홈으로</button></div><p class="eval-small">저장일 이후 최대 5개 완료 일봉. 실제 주문·체결이 아니며 기기 밖으로 전송하지 않습니다.</p><div class="desk-stats"><div><small>전체 기록</small><b>'+st.total+'</b></div><div><small>목표 도달</small><b>'+st.targets+'</b></div><div><small>손절 도달</small><b>'+st.stopped+'</b></div></div><div class="desk-journal-actions"><button type="button" class="eval-submit" data-e="journalRefresh" '+(st.active?'':'disabled')+'>미완료 기록 검증</button><span>최대 4종목씩 · 조회 한도 시 중단</span></div><p class="eval-small" role="status" data-e="journalStatus"></p>'+
 (records.length?[...records].reverse().map(x=>'<article class="desk-plan"><div class="simple-home-head"><button class="desk-plan-title" type="button" data-symbol="'+esc(x.plan.symbol)+'">'+esc(x.plan.symbol)+' · '+esc(nameOf(x.plan.symbol))+' ›</button><small>'+esc(stateLabel[x.result?.state]||'진입 대기')+'</small></div><div class="simple-levels"><article><small>진입</small><b>'+price(x.plan.entry)+'</b></article><article class="target"><small>목표</small><b>'+price(x.plan.target)+'</b></article><article class="stop"><small>손절 기준</small><b>'+price(x.plan.stop)+'</b></article></div><p class="eval-small">'+esc(x.plan.startDay)+' ET · '+(Number.isInteger(x.result?.days)?x.result.days:0)+'/5 거래일 · '+esc(x.plan.source)+'</p></article>').join(''):'<p>아직 연구 계획이 없어요. 조건을 충족한 종목의 분석 카드에서 기록할 수 있습니다.</p>');
}
export function suggestionMarkup(q){return suggestions(q).map(x=>'<button type="button" class="desk-symbol" data-symbol="'+esc(x.symbol)+'"><b>'+esc(x.symbol)+'</b><small>'+esc(x.name)+'</small><span aria-hidden="true">›</span></button>').join('');}
