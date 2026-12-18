// Short memory-only completed-bar cache. No stale response across ET date changes.
// Each caller can cancel independently; failed requests are never cached.
export function createBarCache(fetcher,{now=Date.now,ttl=60000,max=12}={}){
 const items=new Map(),inflight=new Map();
 const date=t=>new Intl.DateTimeFormat('en-CA',{timeZone:'America/New_York',year:'numeric',month:'2-digit',day:'2-digit'}).format(t);
 return async function get(symbol,signal){
  if(signal?.aborted)throw signal.reason;
  const key=date(now())+':'+symbol,old=items.get(key);
  if(old&&old.until>now())return old.value;
  let req=inflight.get(key);
  if(!req||req.controller.signal.aborted){
   const controller=new AbortController();
   req={controller,users:0,promise:null};
   const current=req;
   current.promise=Promise.resolve().then(()=>fetcher(symbol,controller.signal)).then(value=>{
    if(!controller.signal.aborted&&value?.symbol===symbol&&value.recency==='historical-completed'&&Array.isArray(value.bars)&&value.bars.length>=30){
      items.set(key,{value,until:now()+ttl});while(items.size>max)items.delete(items.keys().next().value);
    }
    return value;
   }).finally(()=>{if(inflight.get(key)===current)inflight.delete(key);});
   inflight.set(key,current);
  }
  req.users++;
  return new Promise((resolve,reject)=>{
   let finished=false;
   const finish=(cb,v)=>{if(finished)return;finished=true;signal?.removeEventListener('abort',abort);req.users--;if(req.users===0&&inflight.get(key)===req&&!req.controller.signal.aborted)req.controller.abort();cb(v);};
   const abort=()=>finish(reject,signal.reason);
   req.promise.then(v=>finish(resolve,v),e=>finish(reject,e));
   if(signal?.aborted)abort();else signal?.addEventListener('abort',abort,{once:true});
  });
 };
}
