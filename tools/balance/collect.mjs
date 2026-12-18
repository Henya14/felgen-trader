/* Balance dataset: plays many whole games in the text mode, each with its own random setting of the dials (BAL in src/main.js),
 * its own skill and play style, and writes one CSV row per game. analyse.py then says which dial shifts what.
 *   node tools/balance/collect.mjs <url of the built game> <games> <out.csv> [first seed] [workers]
 * The server must also serve tools/robot.js at /tools/robot.js. Playwright is not a dependency of the game: set PLAYWRIGHT to its index.mjs. */
import {appendFileSync,existsSync,writeFileSync} from 'node:fs';
const [,,url,games='100',out='games.csv',first='1',workers='8']=process.argv;
const {chromium}=await import(process.env.PLAYWRIGHT||'playwright-core');
/* dial: [lowest, highest] */
export const DIALS={pay:[.75,1.25],rent:[.7,1.3],polish:[.5,1.6],crate:[.6,1.5],dealer:[.6,1.5],wage:[.5,1.8],safe:[.5,1.6],gamble:[.5,1.5],window:[.4,1.1],odds:[-.12,.15],
  weak:[0,.12],keke:[0,.2],kekep:[0,.3],mo:[0,.5],gap:[300,700],popcorn:[0,40],rival:[-15,15]};
const STYLES=['normal','normal','normal','normal','haendler','zocker','perfekt','sparer'],CREWS={none:null,moKeke:['promoter','cousine'],parts:['oemer','lotte','cousine'],show:['hanna','boris','airbrush']};
const rng=n=>{let a=n*2654435761>>>0;return ()=>{a=a+0x6D2B79F5|0;let t=Math.imul(a^a>>>15,1|a);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296;};};
const OUT=['win','end','week','fri1','fri2','cup1','cup2','cup3','sold','away','avgprice','talk','risky','house','racecash','error'];
const COL=['seed','style','crew','skill',...Object.keys(DIALS),...OUT];
if(!existsSync(out))writeFileSync(out,COL.join(',')+'\n');
const Q=Array.from({length:+games},(_,i)=>+first+i);let done=0;
await Promise.all(Array.from({length:+workers},async()=>{const b=await chromium.launch({headless:true,channel:'chrome'}); /* one browser per worker: in a shared one the games wait for each other */
  const ctx=await b.newContext({viewport:{width:1280,height:900}}); /* kept: the pictures stay in its cache */
  while(Q.length){const seed=Q.shift(),r=rng(seed),row={seed};
  row.style=STYLES[Math.floor(r()*STYLES.length)];row.crew=row.style==='normal'?Object.keys(CREWS)[Math.floor(r()*4)]:'own';row.skill=+(.3+.7*r()).toFixed(2);
  for(const [k,[lo,hi]] of Object.entries(DIALS))row[k]=k==='gap'||k==='popcorn'||k==='rival'?Math.round(lo+(hi-lo)*r()):+(lo+(hi-lo)*r()).toFixed(3);
  const opt={tactic:row.style,...(row.style==='normal'?row.crew==='none'?{crew:false}:{book:CREWS[row.crew]}:{})},bal=Object.keys(DIALS).map(k=>k+':'+row[k]).join(',');
  const p=await ctx.newPage();let err='';p.on('pageerror',e=>err=err||e.message);
  try{await p.goto(`${url}?text&slot=d${seed}&seed=${seed}&bot=${row.skill}&bal=${bal}`);await p.waitForFunction(()=>window.TXT);
    Object.assign(row,await Promise.race([new Promise((_,no)=>setTimeout(()=>no(new Error('timeout')),180000).unref()),p.evaluate(async({seed,opt})=>{await import('/tools/robot.js');const f=ROBOT(opt),L={cups:{},cu:{}};
      const [x]=await TXT.run(async({S,...c})=>{const B=S.bounce,k=S.customer;if(B&&B.state==='verdict')L.cups[S.week+(S.retry?'r':'')]=B.win?1:0;
        if(S.house){L.house=S.house.price;if(S.phase==='evening')L.race=S.cash;}
        if(k&&(k.step==='done'||k.step==='left'))L.cu[S.week+'-'+S.day+'-'+S.served]={sold:k.step==='done',max:k.max||0,talk:k.talk&&k.talk.done?k.max/k.talk.base:null,cards:k.talk?k.talk.log.map(t=>/\(\d+ %\)/.test(t)?1:0):[]};
        return f({S,...c});},{games:1,seed,maxWeek:4});
      const C=Object.values(L.cu),sold=C.filter(q=>q.sold),T=C.filter(q=>q.talk),K=C.flatMap(q=>q.cards),avg=(a,g)=>a.length?a.reduce((n,q)=>n+g(q),0)/a.length:'',fr=x.weeks.map(w=>w.cashFri);
      const end=/Haus/.test(x.ending)?'house':/Sterling/.test(x.ending)?'race':/Respekt/.test(x.ending)?'cup':/Pleite/.test(x.ending)?'broke':'other';
      return {win:end==='house'?1:0,end,week:x.week,fri1:fr[0]??'',fri2:fr[1]??'',cup1:L.cups['1']??'',cup2:L.cups['2']??'',cup3:L.cups['2r']??'',sold:sold.length,away:C.length-sold.length,avgprice:Math.round(avg(sold,q=>q.max)||0),
        talk:T.length?+avg(T,q=>q.talk).toFixed(3):'',risky:K.length?+avg(K,q=>q).toFixed(2):'',house:L.house??'',racecash:L.race??''};},{seed,opt})]));
  }catch(e){err=err||e.message.split('\n')[0];}
  row.error=err.replace(/[,\n"]/g,' ');appendFileSync(out,COL.map(k=>row[k]??'').join(',')+'\n');await p.close();if(++done%50===0)console.log(done+'/'+games);}await b.close();}));
console.log('done',done);
