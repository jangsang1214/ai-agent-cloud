import { getData } from '../server/data.js';
import { enforceBarRateLimit, apiErrorStatus } from '../server/policy.js';
export default async function handler(req,res){
  res.setHeader('Cache-Control','private, no-store');
  if(req.method!=='GET'){res.setHeader('Allow','GET');return res.status(405).json({error:'Method not allowed'});}
  try{enforceBarRateLimit(req);const value=await getData(req.query);return res.status(200).json(value);}
  catch(e){return res.status(apiErrorStatus(e)).json({error:e.message||'Data request failed'});}
}
