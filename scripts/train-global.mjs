// Offline, authorized dataset only. Never scrape or commit raw input.
import {readFile,writeFile} from 'node:fs/promises';
import {trainGlobalModel} from '../src/global/model.js';
const [input,cutoff,asOf,output]=process.argv.slice(2);
if(!input||!cutoff||!asOf||!output)throw Error('Usage: node scripts/train-global.mjs <authorized.json> <cutoff YYYY-MM-DD> <asOf YYYY-MM-DD> <report.json>');
const report=trainGlobalModel(JSON.parse(await readFile(input,'utf8')),{cutoff,asOf,maxRows:250000});
await writeFile(output,JSON.stringify(report,null,2)+'\n');
console.log(JSON.stringify({coverage:report.coverage,overall:report.overall,markets:report.markets},null,2));
