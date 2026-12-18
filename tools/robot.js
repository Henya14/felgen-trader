/* Balance probe for the text mode (?text): an 'honest good player' algorithm. Not part of the game build.
 * Dev only: in the browser console of http://127.0.0.1:8731/?slot=rb&text run
 *   await import('/tools/robot.js'); await TXT.run(ROBOT(),{games:3,seed:1,maxWeek:6})
 * It decides with the game state (it is a balance probe, not a player test) and acts only through visible buttons. */
/* Characters (opt.tactic): each plays the same game in another way, to see whether one way of playing beats all others.
 *   haendler  lives off the dealer and the shop window: buys parts, sells spares, always a set in the window
 *   zocker    takes the boldest card every round, haggles once more, buys Mega crates, spends Respekt on extra customers
 *   perfekt   Sauber or better for everybody, sends customers away when too little fits, repaints and polishes
 *   sparer    no crew, no Mega crates, sells spares, saves Respekt for a free crate
 *   normal    the plain player with three parts per slot in stock: the one to compare with
 *   none      the original plain player, who buys too little (2 per slot) */
const TACTICS={haendler:{stock:3,market:1,sell:1,window:1,perk:['disc'],book:['oemer','lotte','cousine','promoter']},
  zocker:{stock:3,bold:1,perk:['cust'],book:['hanna','promoter','boris'],megaCash:.4},
  perfekt:{stock:3,top:1,paint:1,eil:1,perk:['kiste'],book:['schrauberin','airbrush','cousine','sigi']},
  normal:{stock:3},
  sparer:{crew:false,mega:false,sell:1,perk:['kiste']}};
window.ROBOT=(opt={})=>{opt={...(TACTICS[opt.tactic]||{}),...opt};let haggled='';const SK=['stern','lippe','cap','finish','size'],PC=t=>Math.round([10,45][t]*TXT.costMult()*TXT.bal.polish/10)*10;let priced=null,lastKey='',same=0;
  const lab=(A,re)=>A.findIndex(a=>re.test(a))+1,has=q=>[...document.querySelectorAll(q)].some(e=>!e.disabled&&e.checkVisibility({visibilityProperty:true,opacityProperty:true}));
  return async({view,actions:A,hasPrice,S})=>{
    const key=S.phase+'|'+(S.customer&&S.customer.step)+'|'+view.length+'|'+S.cash;if(key===lastKey){if(++same>25){window.__stuck=view.slice(-1500);return 'stop';}}else{same=0;lastKey=key;}
    const m=document.querySelector('#modal');
    if(!m.hidden){
      if(S.pack){const P=S.pack;if(P.take>=P.parts.length||P.pick.length>=P.take)return {act:'take'};
        const cnt=k=>S.parts.filter(p=>p.slot===k).length,val=p=>p.tier+(cnt(p.slot)===0?5:cnt(p.slot)===1?2:0); /* fill empty slots first */
        const best=P.parts.map((p,i)=>({p,i})).filter(x=>!P.pick.includes(x.i)).sort((a,b)=>val(b.p)-val(a.p))[0];return {act:'flip',id:best.i};}
      const ok=A.map((a,i)=>({a,i})).filter(x=>!/Unterschreiben|Würde|Wie spielt|Credits|Abbrechen/.test(x.a));
      const g=ok.find(x=>/Gisela/.test(x.a));if(g)return g.i+1;
      if(ok.length)return ok[0].i+1;return lab(A,/Würde/)||1;}
    const rentAmt=TXT.rentNow(),reserve=S.day>=3?rentAmt:rentAmt*.4;
    const setq=st=>Math.min(...SK.map(k=>st.parts[k].tier)),keep=S.day>=2?S.sets.slice().sort((a,b)=>setq(b)-setq(a)).find(st=>setq(st)>=2):null; /* the cup set: not sold from Wednesday on */
    /* select part p for slot k; null when it is already selected */
    const take=(k,p)=>S.sel[k]===p.id?null:has(`[data-act="pick"][data-id="${p.id}"]`)?{act:'pick',id:p.id}:{act:'tab',id:k};
    const slot=k=>S.parts.filter(p=>p.slot===k&&!p.keller).sort((a,b)=>b.tier-a.tier);
    if(S.phase==='morning'){
      if(opt.market&&!S.pack){ /* dealer: what a customer wants today or a slot needs, Gebraucht and Sauber only */
        const wish=new Set(((S.orders&&S.orders.list)||[]).flatMap(c=>[c.wish.stern,c.wish.size,c.wish.finish,c.wish.lippe,c.wish.spinner?'Spinner':null].filter(Boolean)));
        const i=(S.market||[]).findIndex((m,i)=>!m.sold&&m.p.tier<=2&&S.cash>reserve+m.price+60&&m.price<=80*TXT.costMult()&&wish.has(m.p.v)&&!S.parts.some(p=>p.slot===m.p.slot&&p.v===m.p.v)&&has(`[data-act="buy"][data-id="${i}"]`));
        if(i>=0)return {act:'buy',id:i};}
      /* from Wednesday: one Sauber set for Saturday, built before the shop opens */
      if(opt.cup!==false&&S.day>=2&&!keep&&SK.every(k=>S.sel[k]||S.parts.some(p=>p.slot===k))){
        const top=k=>S.parts.filter(p=>p.slot===k).sort((a,b)=>b.tier-a.tier)[0],cur=k=>S.sel[k]?S.parts.find(p=>p.id===S.sel[k]):top(k);
        const cost=SK.reduce((a,k)=>a+[55,45,0,0,0][cur(k).tier]*TXT.costMult(),0);
        if(S.cash>cost+(S.day>=3?rentAmt*.8:rentAmt*.3))for(const k of SK){const p=S.sel[k]&&S.parts.find(x=>x.id===S.sel[k]);
            if(!p||p.id!==top(k).id&&p.tier<2)return has(`[data-act="pick"][data-id="${top(k).id}"]`)?{act:'pick',id:top(k).id}:{act:'tab',id:k};
            if(p.tier<2)return has(`[data-act="polish"][data-id="${p.id}:${p.tier}"]`)?{act:'polish',id:p.id+':'+p.tier}:{act:'tab',id:k};
            if(k==='size')return {act:'build'};}}
      /* today's crate stock: a Mega when there's money, else Jumbo/Schrott while some slot has fewer than 2 parts */
      const low=SK.some(k=>S.parts.filter(p=>p.slot===k).length<(opt.stock||2)),cm=TXT.costMult(),buy=(k,min)=>{const i=(S.crates||[]).findIndex(x=>!x.sold&&x.k===k);
        return i>=0&&S.cash>reserve+min*cm&&has(`[data-act="crate"][data-id="${i}"]`)?{act:'crate',id:String(i)}:null;};
      const free=(S.crates||[]).findIndex(x=>!x.sold&&x.free);if(!S.pack&&free>=0&&has(`[data-act="crate"][data-id="${free}"]`))return {act:'crate',id:String(free)};
      const pickC=!S.pack&&((opt.mega!==false&&buy('mega',150*(opt.megaCash||1)))||(low&&((opt.jumbo!==false&&buy('jumbo',60))||buy('schrott',40))));if(pickC)return pickC;
      if(opt.window&&!S.window&&!S.pack){ /* a set for the window: a spare finished one, else one from parts every slot has twice */
        const w=S.sets.find(s=>s!==keep&&has(`[data-act="win"][data-id="${s.id}"]`)&&(S.sets.length>1||S.day<2));if(w)return {act:'win',id:w.id};
        if(SK.every(k=>slot(k).length>=3)){const wl=JSON.stringify(((S.orders&&S.orders.list)||[]).map(c=>c.wish)); /* parts nobody asks for today */
          for(const k of SK){const L=slot(k),a=take(k,L.find(p=>!wl.includes(JSON.stringify(p.v)))||L[0]);if(a)return a;}if(has('[data-act="build"]'))return {act:'build'};}}
      if(opt.sell&&!S.pack&&(S.day===4||S.cash<reserve))for(const k of SK){const L=slot(k);if(L.length<(S.cash<reserve?3:4))continue;const p=L[L.length-1]; /* worst spare first */
        const a=take(k,p);if(a)return a;if(has(`[data-act="sellpart"][data-id="${p.id}"]`))return {act:'sellpart',id:p.id};if(has(`[data-act="tab"][data-id="${k}"]`)&&!has(`[data-act="pick"][data-id="${p.id}"]`))return {act:'tab',id:k};}
      return {act:'open'};}
    if(S.phase==='customer'){const c=S.customer;if(!c)return 1;
      if(c.step==='arrive'){
        if(!has('[data-act="tab"]'))return {act:'fetch'};
        const W=TXT.wish(),vmin=TXT.minQ(),vask=TXT.minQ(),goal=opt.top?Math.max(2,vmin):vmin||2;
        const sc=st=>SK.reduce((a,k)=>a+(W[k]&&st.parts[k].v===W[k]?10:0)+st.parts[k].tier,0);
        const ready=S.sets.filter(st=>st!==keep&&setq(st)>=vmin).sort((a,b)=>sc(b)-sc(a))[0];
        /* plan the whole set first: which slots have a part, which would need the courier */
        const bestOf=k=>S.parts.filter(p=>p.slot===k).sort((a,b)=>((W[k]&&b.v===W[k]?10:0)+b.tier)-((W[k]&&a.v===W[k]?10:0)+a.tier))[0];
        if(vmin>2&&!ready&&(!S.crew.schrauberin||S.cash<reserve+400))return {act:'away'};
        if(opt.top&&!ready&&!S.sets.some(s=>s!==keep&&setq(s)>=2)&&S.cash>reserve){ /* too little fits: not my level, unless the rent is in danger */
          const n=Object.keys(W).length,hit=SK.filter(k=>W[k]&&(bestOf(k)&&bestOf(k).v===W[k]||k==='finish'&&S.crew.airbrush)).length;if(hit/n<.5&&!c.back)return {act:'away'};}
        const missing=SK.filter(k=>!S.sel[k]&&!bestOf(k));
        if(missing.length){const k=missing[0];
          if(!vmin&&has(`[data-act="keller"][data-id="${k}"]`))return {act:'keller',id:k};
          if(missing.length===1&&has(`[data-act="eil"][data-id="${k}"]`)&&(S.crew.sigi||S.cash>reserve+(opt.eil?80:200)))return {act:'eil',id:k};
          if(ready)return {act:'mount',id:ready.id};return {act:'away'};}
        /* a demanding customer: add up the polishing first, so money is never spent on a set that can't be finished */
        if(vmin&&!ready){const cost=SK.reduce((a,k)=>{const p=S.sel[k]?S.parts.find(x=>x.id===S.sel[k]):bestOf(k);let d=p&&p.keller?9999:0;for(let q=p?p.tier:0;q<vmin;q++)d+=q<2?PC(q):90;return a+d;},0);
          if(cost>c.budget*.8||S.cash<cost+reserve*.5)return {act:'away'};}
        if(ready&&sc(ready)>=SK.reduce((a,k)=>a+(W[k]&&bestOf(k)&&bestOf(k).v===W[k]?10:0),0)+5)return {act:'mount',id:ready.id};
        for(const k of SK){
          if(S.sel[k]){const p=S.parts.find(x=>x.id===S.sel[k]);if(p&&k==='finish'&&S.crew.airbrush&&W.finish&&p.v!==W.finish)return has(`[data-act="paint"][data-id="${p.id}"]`)?{act:'paint',id:p.id}:{act:'tab',id:k};
            if(p&&p.tier<goal&&(vmin||opt.polish||opt.top)&&!p.keller&&has(`[data-act="polish"][data-id="${p.id}:${p.tier}"]`)&&S.cash>(p.tier<vask?0:reserve*(opt.top?.6:1))+(p.tier<2?PC(p.tier):90))return {act:'polish',id:p.id+':'+p.tier};continue;}
          const best=bestOf(k);
          if(!has(`[data-act="pick"][data-id="${best.id}"]`))return {act:'tab',id:k};
          return {act:'pick',id:best.id};}
        return has('[data-act="build"]')?{act:'build'}:{act:'away'};} /* not good enough for this customer and no money to polish */
      if(c.step==='spin'){if(has('#bgo'))return 'Beat starten';return {act:'toHaggle'};}
      if(c.step==='haggle'){
        if(c.talk&&!c.talk.done&&opt.bold){ /* the biggest possible win, whatever the chance */
          const win=A.map(a=>/Chance/.test(a)?+((a.match(/Klappt: \+?(\d+)\s?\$(?: bis \+?(\d+))?/i)||[]).slice(1).filter(Boolean).pop()||1):0),top=Math.max(...win);if(top>0)return win.indexOf(top)+1;const z=A.findIndex(a=>/Sicher|zählt doppelt|Geduld \+1|Ohne Risiko/.test(a));return z+1||1;}
        if(c.talk&&!c.talk.done){const i=A.findIndex(a=>/Sicher: zahlt/.test(a));if(i>=0)return i+1;const ch=A.map(a=>/Chance (\d+)/.test(a)?+a.match(/Chance (\d+)/)[1]:0),top=Math.max(...ch);if(top>=55)return ch.indexOf(top)+1;const z=A.findIndex(a=>/Geduld \+1|Ohne Risiko|zählt doppelt/.test(a));return (z>=0?z:ch.indexOf(top))+1;} /* three rounds, no way out */
        const hk=S.week+'-'+S.day+'-'+S.served;
        if(c.counter&&opt.bold&&c.patience>=2&&haggled!==hk&&hasPrice){haggled=hk;priced='bold';return 'preis '+Math.round(c.counter*1.1/10)*10;}
        if(c.counter&&priced==='bold'){priced='x';return {act:'offer'};}
        if(c.counter)return {act:'counter'};
        if(hasPrice){const mm=view.match(/(?:schätzt|flüstert): (\d+)\s?\$ bis (\d+)/),want=mm?+mm[2]:null;
          if(want&&priced!==want+'|'+S.served){priced=want+'|'+S.served;return 'preis '+want;}return {act:'offer'};}
        return 1;}
      priced=null;
      if(has('[data-act="bagopen"]'))return {act:'bagopen'};
      return {act:'next'};}
    if(S.phase==='evening'){
      /* race night: buy the house, or lose it */
      if(has('[data-act="house"]'))return {act:'house'};if(has('[data-act="giveUp"]'))return {act:'giveUp'};
      if(S.day===4&&S.rentW!==S.week)return {act:'rent'};
      if(S.week>=2&&S.batt<1&&S.cash>(S.day===4?260:rentAmt*.6+250)&&has('[data-act="batt"]'))return {act:'batt'};
      for(const k of opt.perk||[])if(!S.pack&&!(S.perkNext&&S.perkNext[k])&&has(`[data-act="rshop"][data-id="${k}"]`))return {act:'rshop',id:k};
      /* crew for tomorrow (opt.crew=false: none): book in this order while the money stays above next rent's share */
      if(opt.crew!==false){const nB=Object.keys(S.book||{}).length,cm=TXT.costMult();
        const base=opt.book?opt.book.map(k=>[k,50]):[['promoter',55],['cousine',50]],list=S.cup==='you'&&!opt.book?[['schrauberin',65],...base]:base; /* opt.book: only these, to measure one crew member; Ivy for the VIPs */
        for(const [k,w] of list){
          if(nB<3&&!S.book[k]&&S.cash>rentAmt*.5+w*cm+150&&has(`[data-act="book"][data-id="${k}"]`))return {act:'book',id:k};}}
      if(S.day===4){
        /* no set for Saturday: cellar parts if a slot is empty, then build one at the bench */
        if(!S.sets.length){if(has('[data-act="ekeller"]'))return {act:'ekeller'};
          if(has('[data-act="ebuild"]'))return {act:'ebuild'};
          for(const k of SK){if(S.sel[k])continue;const best=S.parts.filter(p=>p.slot===k).sort((a,b)=>b.tier-a.tier)[0];if(!best)break;
            if(!has(`[data-act="pick"][data-id="${best.id}"]`))return {act:'tab',id:k};return {act:'pick',id:best.id};}
          return {act:'build'};}
        return {act:'toBounce'};}
      return {act:'sleep'};}
    if(S.phase==='bounce'){for(const a of ['bStart','bSwitch','bVerdict','newWeek']){if(has(`[data-act="${a}"]`))return {act:a};}
      return lab(A,/Weiter|Antreten|Urteil|Neue Woche/)||1;}
    return 1;};};
/* the evening build view has to be left before paying rent */
window.ROBOT=(r=>opt=>{const f=r(opt),vis=q=>[...document.querySelectorAll(q)].some(e=>!e.disabled&&e.checkVisibility({visibilityProperty:true,opacityProperty:true}));
  return async ctx=>ctx.S.phase==='evening'&&(ctx.S.sets.length||ctx.S.day!==4)&&document.querySelector('#modal').hidden&&vis('[data-act="eback"]')?{act:'eback'}:f(ctx);})(window.ROBOT);
