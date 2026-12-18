/* Balance runs in headless Chromium: several seeds at once, each in its own tab and save slot. Not part of the game build.
 * Needs the dev server (npx vite --host 127.0.0.1 --port 8731) and playwright-core (PW=path to it, default: the energiewende copy).
 *   node tools/botrun.mjs --seeds 1-10 --weeks 6 --par 5 [--out bot.json] [--url http://127.0.0.1:8731] [--opt '{"mega":false}'] [--q 'rent=250,350&costg=.1']  (opt goes to ROBOT)
 * Prints one row per seed (cash every Friday before rent, ending) and writes them as JSON. */
import {writeFileSync} from 'node:fs';
const arg=(k,d)=>{const i=process.argv.indexOf('--'+k);return i>0?process.argv[i+1]:d;};
const range=s=>s.split(',').flatMap(p=>{const [a,b]=p.split('-').map(Number);return b?Array.from({length:b-a+1},(_,i)=>a+i):[a];});
const seeds=range(arg('seeds','1-10')),weeks=+arg('weeks',6),par=+arg('par',5),url=arg('url','http://127.0.0.1:8731'),out=arg('out',''),opt=JSON.parse(arg('opt','{}')),q=arg('q','');
const PW=process.env.PW||'/Users/henrikelo/projs/energiewende/web/node_modules/playwright-core/index.mjs';
const {chromium}=await import(PW);
const browser=await chromium.launch({headless:true,channel:'chrome'}) /* the installed Google Chrome: no browser download */;
const ctx=await browser.newContext({viewport:{width:1280,height:900}});
const res=[],queue=[...seeds],t0=Date.now();
async function one(seed){const page=await ctx.newPage();const slot='bot'+seed;
  page.on('pageerror',e=>console.error(`[seed ${seed}] ${e.message}`));
  await page.goto(`${url}/?text&slot=${slot}&seed=${seed}${q?'&'+q:''}`);await page.waitForFunction(()=>window.TXT);
  const a=Date.now();
  const r=await page.evaluate(async({seed,weeks,opt})=>{await import('/tools/robot.js?v='+Date.now());
    const [x]=await TXT.run(ROBOT(opt),{games:1,seed,maxWeek:weeks});
    Object.keys(localStorage).filter(k=>k.endsWith('-bot'+seed)).forEach(k=>localStorage.removeItem(k)); /* no test saves left behind */
    return x;},{seed,weeks,opt});
  r.secs=Math.round((Date.now()-a)/1000);await page.close();return r;}
await Promise.all(Array.from({length:Math.min(par,seeds.length)},async()=>{while(queue.length){const s=queue.shift();const r=await one(s);res.push(r);
  console.log(`seed ${String(s).padStart(3)} | ${r.weeks.map(w=>String(w.cashFri??'-').padStart(5)).join(' ')} | ${r.ending} (Woche ${r.week}) | ${r.secs}s`);}}));
await browser.close();
res.sort((a,b)=>a.seed-b.seed);
console.log(`${res.length} runs in ${Math.round((Date.now()-t0)/1000)} s`);
if(out)writeFileSync(out,JSON.stringify(res,null,1));
