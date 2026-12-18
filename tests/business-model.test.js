import {test} from 'node:test';
import assert from 'node:assert/strict';
import {baseline,sanitize,simulate,scenario,sensitivity,priceTest,uncertainty,wilson,emptyArm,validate} from '../src/business/model.js';
const near=(a,b)=>assert.ok(Math.abs(a-b)<.001,`${a} !== ${b}`);
const bare={reach:1200,existing:0,conversion:100,paidConversion:0,price:1000,churn:0,deduction:0,variable:0,cac:0,fixed:0,setup:0,cookieLoss:0,spillover:0};
test('cohort acquisition counts unique annual reach; gross reconciles',()=>{
 const r=simulate(bare);near(r.total.active,1200);near(r.total.gross,7800000);near(r.total.profit,7800000);near(r.total.newSubscribers,1200);
});
test('100% monthly churn yields only current month cohort',()=>near(simulate({...bare,churn:100}).total.active,100));
test('existing payer loss and spillover do not double count',()=>{
 const r=simulate({...bare,existing:100,paidConversion:50,cookieLoss:200,spillover:100});
 near(r.monthly[0].loss,15000);near(r.monthly[11].loss,180000);
});
test('ledger reconciles fixed and setup costs',()=>{
 const r=simulate(baseline);near(r.total.profit,r.total.retained-r.total.loss-r.total.costs-r.x.setup);
 assert.ok(simulate({...baseline,cookieLoss:5000}).total.profit<r.total.profit);
});
test('zero acquisition not mistaken for profitable project',()=>{
 const r=simulate({...baseline,conversion:0,paidConversion:0});near(r.total.gross,0);assert.ok(r.total.profit<0);assert.equal(r.payback,null);
});
test('declared scenario changes and bounded inputs',()=>{
 assert.equal(sanitize({conversion:200,churn:-1}).conversion,100);assert.equal(sanitize({conversion:200,churn:-1}).churn,0);
 assert.ok(simulate(scenario(baseline,-1)).total.profit<simulate(baseline).total.profit);
 assert.ok(simulate(scenario(baseline,1)).total.profit>simulate(baseline).total.profit);
});
test('price sensitivity and deterministic uncertainty calculations',()=>{
 const p=priceTest(baseline);assert.ok(p[0].newSubscribers>p.at(-1).newSubscribers);
 const u=uncertainty(baseline);assert.deepEqual(u,uncertainty(baseline));assert.ok(u.p10<=u.median&&u.median<=u.p90&&u.positive>=0&&u.positive<=1);
 assert.ok(sensitivity(baseline).length>=10);
});
test('invalid and missing counts never get an interval',()=>{
 assert.equal(wilson(101,100),null);assert.equal(wilson('',100),null);assert.equal(wilson(2,0),null);
 assert.ok(wilson(0,100).high>0);assert.ok(wilson(50,100).low<.5);
});
test('missing evidence never counts as verified',()=>assert.ok(validate({}).every(g=>g.status==='미검증')));
test('experimental gates need randomized, source and adequate data',()=>{
 const a={...emptyArm(),n:1000,cookieMean:0,cookieSd:100,netMean:0,netSd:100,learningMean:0,learningSd:1};
 const b={...a,paid:100,renewEligible:100,renewed:90,cookieMean:-20,netMean:100,learningMean:2};
 const c={...b,netMean:300};
 const e={a,b,c,priceB:9900,priceC:19900,source:'pilot',randomized:true};
 assert.ok(validate(e).slice(0,6).every(g=>g.status==='기준 충족'));
 assert.ok(validate({...e,randomized:false}).every(g=>g.status==='미검증'));
 assert.equal(validate({...e,b:{...b,cookieMean:-300}})[2].status,'기준 미달');
 assert.equal(validate({...e,b:{...b,paid:1001}})[0].status,'미검증');
});
