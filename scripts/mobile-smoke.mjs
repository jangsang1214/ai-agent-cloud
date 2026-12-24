// Synthetic fixtures ONLY; no provider access, no strategy validation.
import {chromium} from 'playwright';
import assert from 'node:assert/strict';
const browser=await chromium.launch({headless:true});
const page=await browser.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true,deviceScaleFactor:2});
const errors=[];page.on('pageerror',e=>errors.push(e.message));
const date=new Intl.DateTimeFormat('en-CA',{timeZone:'America/New_York',year:'numeric',month:'2-digit',day:'2-digit'});
const now=Date.now(),d=new Date(now);d.setUTCHours(16,0,0,0);
let bars=[];for(let i=1;bars.length<100;i++){const t=d.getTime()-i*86400000,wd=new Date(t).getUTCDay();if(wd===0||wd===6)continue;const price=110-bars.length*.12;bars.unshift({timestamp:t,sessionDate:date.format(t),open:price-.1,high:price+.6,low:price-.6,close:price,volume:2000000});}
const payload=s=>({symbol:s,source:'market-history',adjustment:'raw',recency:'historical-completed',asOf:bars.at(-1).sessionDate,bars});
let failBenchmark=false;
await page.route('**/api/bars?**',async route=>{const symbol=new URL(route.request().url()).searchParams.get('symbol');if(failBenchmark&&symbol==='QQQ'){await route.fulfill({status:503,json:{error:'fixture missing benchmark'}});return;}await route.fulfill({json:payload(symbol)});});
await page.route('**/api/data?**',route=>route.fulfill({status:503,json:{error:'fixture data unavailable'}}));
await page.route('**/daily-picks.json',route=>route.fulfill({json:{schema:'atlas-daily-picks-v1',reports:[]}}));
try{
 await page.goto('http://127.0.0.1:4173',{waitUntil:'domcontentloaded'});
 await page.locator('#atlasQuestion').fill('아이온큐');
 await page.locator('[data-e="suggestions"] [data-symbol="IONQ"]').click();
 await page.locator('.simple-heading').waitFor();
 await page.locator('[data-e="favorite"]').click();
 assert.equal(await page.locator('[data-e="favorite"]').getAttribute('aria-pressed'),'true');
 await page.locator('[data-e="home"]').first().click();
 await page.locator('[data-e="dashboard"] [data-symbol="IONQ"]').first().waitFor();
 await page.locator('[data-journal]').click();
 await page.locator('[data-e="journal"]').waitFor();
 assert.match(await page.locator('[data-e="journal"]').innerText(),/매매 연구 기록/);
 await page.locator('.desk-mobile-nav [data-view="more"]').click();
 await page.locator('#moreView').waitFor();
 await page.locator('.desk-mobile-nav [data-view="daily"]').click();
 await page.locator('#dailyView').waitFor();
 await page.locator('.desk-mobile-nav [data-view="evaluation"]').click();
 await page.locator('[data-e="homePanel"]').waitFor();
 assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+2),'mobile viewport overflow');
 assert.deepEqual(errors,[]);
 console.log('PASS: mobile search, result, watchlist, home, journal, more, daily and viewport');
 // Reload clears the short cache; valid stock data with failed benchmark must show no score.
 failBenchmark=true;await page.reload({waitUntil:'domcontentloaded'});await page.locator('#atlasQuestion').fill('IONQ');await page.locator('[data-e="submit"]').click();await page.getByText('시장 비교 미완료',{exact:true}).waitFor();assert.equal(await page.locator('.simple-score').count(),0);
 console.log('PASS: missing benchmark retains actual-stock fixture chart without score');
}finally{await browser.close();}
