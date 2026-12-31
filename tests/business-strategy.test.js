import {test} from 'node:test';
import assert from 'node:assert/strict';
import {baseline,emptyArm,simulate} from '../src/business/model.js';
import {forecast,requiredConversion,maxDisplacement,stress,priceGrid,riskSimulation,sensitivity36,sampleSize,meanSampleSize,cleanGrowth,cleanSource,checkEvidence,decide,redTeamReview,thresholdsDefault,growthDefaults} from '../src/business/strategy.js';
const near=(a,b,tol=.01)=>assert.ok(Math.abs(a-b)<tol,`${a} vs ${b}`);
const blank=()=>({x:{...baseline},growth:{...growthDefaults},thresholds:{...thresholdsDefault},plan:{},evidence:{a:emptyArm(),b:emptyArm(),c:emptyArm()},readiness:{}});
test('36 monthly and three annual rows reconcile cash flows, initial cost and peak funding',()=>{
 const f=forecast();assert.equal(f.rows.length,36);assert.equal(f.years.length,3);
 near(f.years.reduce((s,y)=>s+y.profit,0),f.total.profits);
 near(f.rows.reduce((s,m)=>s+m.operating,0)-f.x.setup,f.total.profits);
 near(f.total.peakFunding,-Math.min(-f.x.setup,...f.rows.map(m=>m.balance),0));
 for(const m of f.rows){near(m.operating,m.retained-m.displaced-m.spill-m.benefits-m.variable-m.cac-m.fixed);}
});
test('market ceiling counts distinct exposure only, never acquire after saturation',()=>{
 const f=forecast(baseline,{market:1000,reachGrowth:300});near(f.total.reach,1000);near(f.rows[1].reach,0);assert.ok(f.rows.at(-1).active<f.rows[0].active);
});
test('legacy first year reconciles given same spillover and zero benefit',()=>{
 near(forecast(baseline,{market:baseline.reach,spillPersistence:36,benefitCost:0},12).total.profits,simulate(baseline).total.profit);
});
test('explicit benefit cost is incremental and not excluded',()=>{
 const a=forecast(baseline,{benefitCost:0}),b=forecast(baseline,{benefitCost:1000});near(a.total.profits-b.total.profits,b.total.benefits);
 assert.ok(forecast(baseline,{spillPersistence:1}).total.loss<forecast(baseline,{spillPersistence:12}).total.loss);
});
test('zero discount equals cumulative cash proxy, zero budget exposes funding gap',()=>{
 const f=forecast(baseline,{discount:0,cashBudget:0});near(f.total.npv,f.total.profits);near(f.total.fundingGap,f.total.peakFunding);
});
test('reverse conversion and displacement break-even are actual solved thresholds',()=>{
 const c=requiredConversion(baseline,growthDefaults);assert.ok(c>0&&c<100);near(forecast({...baseline,conversion:c},growthDefaults,12).total.profits,0,.1);
 const k=maxDisplacement(baseline,growthDefaults);assert.ok(k>0);near(forecast({...baseline,cookieLoss:k},growthDefaults,12).total.profits,0);
 assert.equal(requiredConversion({...baseline,fixed:1e12},growthDefaults),null);
});
test('no paid subscribers means no displacement threshold; negative unit economics must not be approved',()=>{
 assert.equal(maxDisplacement({...baseline,paidConversion:0},growthDefaults),null);
 const p=blank();p.x.price=0;assert.equal(decide(p).level,'repair');
});
test('risk results reproducible and ordered, correlated shock bounded',()=>{
 const a=riskSimulation(baseline,growthDefaults,100,42),b=riskSimulation(baseline,growthDefaults,100,42);assert.deepEqual(a,b);assert.ok(a.p10<=a.median&&a.median<=a.p90&&a.downside>=0&&a.downside<=1);
 const fixed=riskSimulation({...baseline,uncertainty:0},growthDefaults,100);near(fixed.p10,forecast({...baseline,uncertainty:0},growthDefaults).total.profits);near(fixed.p10,fixed.p90);
});
test('scenarios, price sensitivity, and planning sample sizes',()=>{
 const s=stress(),prices=priceGrid();assert.ok(s[0].profits<s[1].profits&&s[1].profits<s[2].profits);assert.ok(prices[0].newSubscribers>prices.at(-1).newSubscribers);assert.ok(sensitivity36().length>10);
 assert.equal(sampleSize(3,5),1506);assert.equal(sampleSize(0,5),null);assert.ok(meanSampleSize(1000,100)>meanSampleSize(1000,200));
});
test('missing evidence and unsourced experiments cannot approve expansion',()=>{
 const p=blank();assert.ok(checkEvidence(p.evidence,p.thresholds,p.plan).every(g=>g.status==='미검증'));assert.equal(decide(p).level,'pilot');
 const a={...emptyArm(),n:1000,cookieMean:0,cookieSd:100,netMean:0,netSd:100,learningMean:0,learningSd:1};
 const b={...a,paid:100,renewEligible:100,renewed:90,cookieMean:-20,netMean:100,learningMean:2};
 p.evidence={a,b,c:{...b,netMean:300},priceB:9900,priceC:19900,source:'pilot',randomized:true};
 assert.equal(checkEvidence(p.evidence,p.thresholds,{}).find(g=>g.id==='H1').status,'탐색적 결과');
 p.plan={preregistered:true,date:'2026-12-08',window:'60일',outcome:'순기여이익',thresholds:{...p.thresholds}};
 assert.equal(checkEvidence(p.evidence,p.thresholds,p.plan).find(g=>g.id==='H1').status,'기준 충족');
 assert.equal(decide(p).level,'pilot');p.readiness={rights:'confirmed',costs:'confirmed',safety:'confirmed'};assert.equal(decide(p).level,'review');
 p.evidence.b.cookieMean=-1000;assert.equal(decide(p).level,'stop');
 p.thresholds.demand=4;assert.equal(checkEvidence(p.evidence,p.thresholds,p.plan).find(g=>g.id==='H1').status,'탐색적 결과');
});
test('source url safety, default unknown data, red team and bounded growth',()=>{
 assert.equal(cleanSource({url:'javascript:alert(1)'}).url,'');assert.equal(cleanSource({kind:'verified'}).kind,'candidate');
 assert.equal(cleanGrowth({market:-10,correlation:4}).market,0);assert.equal(cleanGrowth({correlation:4}).correlation,1);assert.equal(redTeamReview(blank()).length,6);
});
import {marketFunnel,tierForecast,defaultTiers} from '../src/business/strategy.js';
test('market funnel refuses unknown denominator and uses explicit comparable population',()=>{
 assert.equal(marketFunnel({}),null);
 const m=marketFunnel({population:1000000,segment:40,fit:50,channel:25,firstYear:50});
 near(m.target,400000);near(m.sam,200000);near(m.accessible,50000);near(m.year1,25000);
});
test('multi-tier allocation uses one acquisition pool, refuses shares not equal to 100',()=>{
 const a=tierForecast(baseline,growthDefaults,defaultTiers);
 assert.equal(a.valid,true);near(a.total.newSubscribers,forecast(baseline,growthDefaults).total.newSubscribers);
 assert.equal(tierForecast(baseline,growthDefaults,defaultTiers.map(t=>({...t,share:50}))).valid,false);
 near(a.total.profit,a.rows.reduce((s,r)=>s+r.operating,0)-baseline.setup);
});
test('identical-tier model reconciles single-price model and shared costs exactly once',()=>{
 const t=defaultTiers.map(v=>({...v,price:baseline.price,churn:baseline.churn,benefit:growthDefaults.benefitCost,loss:baseline.cookieLoss}));
 const a=tierForecast(baseline,growthDefaults,t),f=forecast(baseline,growthDefaults);
 near(a.total.profit,f.total.profits);near(a.total.gross,f.total.gross);near(a.total.loss,f.total.loss);
});
