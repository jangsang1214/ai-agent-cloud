import {trainGlobalModel} from './model.js';
self.onmessage=async ({data})=>{
  try {
    const input=JSON.parse(await data.file.text());
    self.postMessage({ok:true,report:trainGlobalModel(input,{cutoff:data.cutoff,asOf:data.asOf,maxRows:250000})});
  } catch(e){self.postMessage({ok:false,error:e.message});}
};
