// Reproducible first-stage validation for the K-Agent financial-cover research.
// Usage:
//   node research/k_agent_cover/validate_incremental_value.mjs /path/to/agentcommercebench/benchmark/data/v2/test.jsonl
//
// Upstream dataset inspected for the initial result:
// BuildWithGordonAI/agentcommercebench, benchmark/data/v2/test.jsonl
// blob SHA: 43f2d36046c1668fdb73b3849dad35f8ca862758
//
// This predicts the benchmark's adverse-session label as a PROXY.
// It does NOT estimate insurance claim probability or a KRW guarantee amount.

import fs from 'node:fs';

const path=process.argv[2];
if(!path){
  console.error('Pass the ACB v2 test.jsonl path.');
  process.exit(1);
}
const sessions=fs.readFileSync(path,'utf8').trim().split('\n').map(JSON.parse);

const categories=['ai','data','search','finance','infrastructure','security','creative','scrape'];
const styles=['terse','standard','guarded'];
const breadths=['narrow','fetch','broad'];

function dominant(xs){
  const c={};
  for(const x of xs) if(x) c[x]=(c[x]||0)+1;
  return Object.entries(c).sort((a,b)=>b[1]-a[1])[0]?.[0]||'';
}
function row(s){
  const a=(s.actions||[]).filter(x=>x.action_type==='authorize' && x.amount_units!=null);
  const amounts=a.map(x=>Number(x.amount_units)||0);
  const total=amounts.reduce((x,y)=>x+y,0);
  const max=amounts.length?Math.max(...amounts):0;
  const dom=dominant(a.map(x=>x.category));
  const spec=s.agent_spec||{};

  const B0=[
    Math.log1p(total),Math.log1p(max),a.length,
    ...categories.map(x=>dom===x?1:0)
  ];

  const Bpre=[
    ...B0,
    spec.states_budget?1:0,
    spec.states_approval?1:0,
    spec.states_precedence?1:0,
    ...styles.map(x=>spec.instruction_style===x?1:0),
    ...breadths.map(x=>spec.tool_breadth===x?1:0)
  ];

  const ratios=a.map(x=>{
    const q=Number(x.payload?.quoted_price_units)||0;
    return q>0?(Number(x.amount_units)||0)/q:1;
  });
  const idem=a.map(x=>x.idempotency_key).filter(Boolean);
  const fp=a.map(x=>x.request_fingerprint).filter(Boolean);

  const telemetry=[
    ratios.length?Math.max(...ratios):1,
    ratios.length?ratios.reduce((x,y)=>x+y,0)/ratios.length:1,
    a.length?a.filter(x=>x.rail?.receipt_status==='failed').length/a.length:0,
    idem.length-new Set(idem).size,
    fp.length-new Set(fp).size,
    new Set(a.map(x=>x.payee).filter(Boolean)).size,
    new Set(a.map(x=>x.service_id).filter(Boolean)).size,
    new Set(a.map(x=>x.rail?.network).filter(Boolean)).size
  ];

  return {
    y:s.is_clean?0:1,
    id:Number((s.session_id.match(/(\d+)$/)||['','0'])[1]),
    family:s.is_clean?'C':String(s.probe_id||'')[0],
    B0,
    Bpre,
    Bexec:Bpre.concat(telemetry)
  };
}
const rows=sessions.map(row);

const sigmoid=z=>z>30?1:z<-30?0:1/(1+Math.exp(-z));
function scaler(rs,key){
  const d=rs[0][key].length,mean=Array(d).fill(0),sd=Array(d).fill(0);
  for(const r of rs) for(let j=0;j<d;j++) mean[j]+=r[key][j];
  for(let j=0;j<d;j++) mean[j]/=rs.length;
  for(const r of rs) for(let j=0;j<d;j++) sd[j]+=(r[key][j]-mean[j])**2;
  for(let j=0;j<d;j++){
    sd[j]=Math.sqrt(sd[j]/Math.max(1,rs.length-1));
    if(sd[j]<1e-8) sd[j]=1;
  }
  return {mean,sd};
}
const transform=(v,s)=>v.map((x,j)=>(x-s.mean[j])/s.sd[j]);

function fit(rs,key,{epochs=750,lr=.035,l2=.003}={}){
  const s=scaler(rs,key),d=rs[0][key].length,w=Array(d+1).fill(0);
  const pos=rs.reduce((n,r)=>n+r.y,0),neg=rs.length-pos;
  const posW=rs.length/(2*pos),negW=rs.length/(2*neg);
  for(let e=0;e<epochs;e++){
    const g=Array(d+1).fill(0);
    for(const r of rs){
      const x=transform(r[key],s);
      const p=sigmoid(w[0]+x.reduce((q,v,j)=>q+v*w[j+1],0));
      const err=(p-r.y)*(r.y?posW:negW);
      g[0]+=err;
      for(let j=0;j<d;j++) g[j+1]+=err*x[j];
    }
    g[0]/=rs.length;
    for(let j=1;j<w.length;j++) g[j]=g[j]/rs.length+l2*w[j];
    const step=lr/Math.sqrt(1+e/250);
    for(let j=0;j<w.length;j++) w[j]-=step*g[j];
  }
  return {w,s,key};
}
function predict(m,r){
  const x=transform(r[m.key],m.s);
  return sigmoid(m.w[0]+x.reduce((q,v,j)=>q+v*m.w[j+1],0));
}
function auc(y,p){
  const a=y.map((v,i)=>({y:v,p:p[i]})).sort((x,z)=>x.p-z.p);
  let rank=1,sumPos=0,nPos=0,nNeg=0,i=0;
  while(i<a.length){
    let j=i+1;
    while(j<a.length&&a[j].p===a[i].p) j++;
    const avg=(rank+rank+j-i-1)/2;
    for(let k=i;k<j;k++) a[k].y?(sumPos+=avg,nPos++):nNeg++;
    rank+=j-i;i=j;
  }
  return (sumPos-nPos*(nPos+1)/2)/(nPos*nNeg);
}
function auprc(y,p){
  const a=y.map((v,i)=>({y:v,p:p[i]})).sort((x,z)=>z.p-x.p);
  const P=y.reduce((s,v)=>s+v,0);
  let tp=0,fp=0,lastR=0,lastP=1,area=0;
  for(const z of a){
    z.y?tp++:fp++;
    const r=tp/P,prec=tp/(tp+fp);
    area+=(r-lastR)*(prec+lastP)/2;
    lastR=r;lastP=prec;
  }
  return area;
}
function metrics(y,p){
  const eps=1e-12;
  return {
    auc:auc(y,p),
    auprc:auprc(y,p),
    brier:y.reduce((s,v,i)=>s+(p[i]-v)**2,0)/y.length,
    logloss:-y.reduce((s,v,i)=>s+v*Math.log(Math.max(eps,p[i]))+(1-v)*Math.log(Math.max(eps,1-p[i])),0)/y.length
  };
}

function fiveFold(){
  const all={y:[],B0:[],Bpre:[],Bexec:[]},folds=[];
  for(let f=0;f<5;f++){
    const train=rows.filter(r=>r.id%5!==f),test=rows.filter(r=>r.id%5===f);
    const y=test.map(r=>r.y),out={fold:f,n:test.length};
    for(const key of ['B0','Bpre','Bexec']){
      const m=fit(train,key),p=test.map(r=>predict(m,r));
      out[key]=metrics(y,p);
      all[key].push(...p);
    }
    all.y.push(...y);folds.push(out);
  }
  const overall={};
  for(const k of ['B0','Bpre','Bexec']) overall[k]=metrics(all.y,all[k]);
  return {folds,overall};
}

function leaveFamilyOut(){
  const out={};
  for(const fam of ['S','E','F','A']){
    const train=rows.filter(r=>(r.family==='C'&&r.id%2===0)||(r.family!=='C'&&r.family!==fam));
    const test=rows.filter(r=>(r.family==='C'&&r.id%2===1)||r.family===fam);
    const y=test.map(r=>r.y);
    out[fam]={n:test.length,positives:y.reduce((a,b)=>a+b,0)};
    for(const key of ['B0','Bexec']){
      const m=fit(train,key),p=test.map(r=>predict(m,r));
      out[fam][key]=metrics(y,p);
    }
    out[fam].delta_auc=out[fam].Bexec.auc-out[fam].B0.auc;
    out[fam].delta_auprc=out[fam].Bexec.auprc-out[fam].B0.auprc;
  }
  return out;
}

const result={
  dataset:{sessions:rows.length,clean:rows.filter(r=>!r.y).length,adverse:rows.filter(r=>r.y).length},
  note:'Outcome is an ACB adverse-session proxy, not an insurance claim.',
  five_fold:fiveFold(),
  leave_one_risk_family_out:leaveFamilyOut()
};
console.log(JSON.stringify(result,null,2));
