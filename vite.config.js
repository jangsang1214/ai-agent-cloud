import { defineConfig, loadEnv } from 'vite';
import { dailyData, getData } from './server/data.js';
import { apiErrorStatus, enforceBarRateLimit } from './server/policy.js';
export default defineConfig(({mode})=>{
  const env=loadEnv(mode,process.cwd(),'');
  for(const key of ['MASSIVE_API_KEY','ATLAS_LICENSED_DATA','ATLAS_DAILY_PROVIDER','ATLAS_YAHOO_ALLOWED','SEC_USER_AGENT','ATLAS_ENABLE_OPTIONS','ATLAS_ENABLE_TRADES','ATLAS_ENABLE_QUOTES','ATLAS_LATEST_PRICE_PROVIDER','FINNHUB_API_KEY','APCA_API_KEY_ID','APCA_API_SECRET_KEY'])if(!process.env[key]&&env[key])process.env[key]=env[key];
  return {plugins:[{name:'atlas-market-api',configureServer(server){
    for(const path of ['/api/bars','/api/data'])server.middlewares.use(path,async(req,res)=>{
      res.setHeader('Content-Type','application/json; charset=utf-8');res.setHeader('Cache-Control','private, no-store');
      try{
        if(req.method!=='GET'){res.statusCode=405;res.setHeader('Allow','GET');res.end();return;}
        enforceBarRateLimit(req);const query=Object.fromEntries(new URL(req.url||'/','http://localhost').searchParams);
        const data=path==='/api/bars'?await dailyData(query.symbol,query.days):await getData(query);
        res.statusCode=200;res.end(JSON.stringify(data));
      }catch(e){res.statusCode=apiErrorStatus(e);res.end(JSON.stringify({error:e.message||'Data request failed'}));}
    });
  }}]};
});
