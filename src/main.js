import './style.css';
import {iconize} from './icons.js';
/* ---------- helpers ---------- */
const $=s=>document.querySelector(s);
const rnd=(a,b)=>a+Math.random()*(b-a);
const pick=a=>a[Math.floor(Math.random()*a.length)];
const r10=x=>Math.max(10,Math.round(x/10)*10);
/* ?text: the game as a text screen for fast strategy tests (an AI agent or an algorithm, see TXT at the end).
   A virtual clock replaces real time, so story scenes and the bot-played mini-games finish in milliseconds. No sound.
   ?seed=N makes the dice repeatable, so two strategies can play the same week. */
const TEXT=new URLSearchParams(location.search).has('text');
const LAB=new URLSearchParams(location.search).has('lab'); /* ?lab: the mechanics lab, every minigame on its own */
const VC=TEXT?(()=>{let now=0,id=1;const q=[];
  const add=(fn,ms,args,rep,raf)=>{ms=Math.max(0,+ms||0);q.push({id:id++,at:now+ms,fn,args,rep:rep?Math.max(1,ms):0,raf});return id-1;};
  const clr=i=>{const k=q.findIndex(t=>t.id===i);if(k>=0)q.splice(k,1);};
  const real={st:setTimeout.bind(window),now:Date.now.bind(Date)};
  window.setTimeout=(fn,ms,...a)=>add(fn,ms,a,false);window.setInterval=(fn,ms,...a)=>add(fn,ms,a,true);
  window.clearTimeout=window.clearInterval=clr;
  window.requestAnimationFrame=fn=>add(()=>fn(now),16,[],false,true);window.cancelAnimationFrame=clr;
  const D0=Date.now();performance.now=()=>now;Date.now=()=>D0+now;
  HTMLMediaElement.prototype.play=function(){return Promise.resolve();};
  /* CSS animations run on real time: jump them to their end state, or a card can still be see-through when the clock has moved on */
  document.head.insertAdjacentHTML('beforeend','<style>*,*::before,*::after{animation-duration:0s!important;animation-delay:0s!important;transition-duration:0s!important;transition-delay:0s!important}</style>');
  const anim0=Element.prototype.animate; /* the same for el.animate(): finish at once (endless ones run a single round) */
  Element.prototype.animate=function(k,o){const opt=typeof o==='object'&&o?{...o}:{};opt.duration=0;opt.delay=0;opt.endDelay=0;if(!isFinite(opt.iterations))opt.iterations=1;
    const a=anim0.call(this,k,opt);try{a.finish();}catch(e){}return a;};window.AudioContext=window.webkitAudioContext=undefined;
  const sd=parseInt(new URLSearchParams(location.search).get('seed'));
  const seed=n=>{let a=n>>>0;Math.random=()=>{a=a+0x6D2B79F5|0;let t=Math.imul(a^a>>>15,1|a);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296;};};
  if(isFinite(sd))seed(sd);
  return {seed,real,get now(){return now;},busy:()=>q.some(t=>t.raf),
    advance(ms){const end=now+ms;for(let n=0;n<20000;n++){let t=null;for(const x of q)if(!t||x.at<t.at||(x.at===t.at&&x.id<t.id))t=x;if(!t||t.at>end)break;
      now=t.at;if(t.rep)t.at+=t.rep;else q.splice(q.indexOf(t),1);try{typeof t.fn==='function'&&t.fn(...t.args);}catch(e){console.error(e);}}now=end;}};})():null;
/* ?bot[=skill]: for play-test agents whose clicks are too slow for the rhythm games (?text turns it on at .9, like a practised player) */
const BOT=(()=>{const q=new URLSearchParams(location.search).get('bot');if(q==null)return TEXT?{skill:.9}:null;const v=parseFloat(q);return {skill:isFinite(v)?Math.min(1,Math.max(0,v)):.75};})();
const money=x=>Math.round(x).toLocaleString('de-DE')+'\u00a0$'; // no line break between number and $
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));

/* ---------- data ---------- */
const DAYS=['Montag','Dienstag','Mittwoch','Donnerstag','Freitag'];
const TIERS=['Schrott','Gebraucht','Sauber','Bling','Legendär'];
const TCOL=['#a0522d','#7d7d7d','#1f9e8f','#d99a00','#d4148a'];
const QMULT=[.3,.6,1,1.3,1.6]; /* Bling +30 %, Legendär +60 % over Sauber: Ice is a bonus, not the whole economy (play-test r4: Bling sets sold 2.2–2.6× Sauber) */
const GROW=.1,weekMult=()=>1+GROW*(S.week-1); /* how much richer customers (and the courier) get each week */
const ZONE=[.15,.15,.15,.15,.15]; // the same aim for every set: bad rims wobble, they are not harder to test
const WOB=[9,6,3.5,2,1];
const RENT=[700,1300,1600,1900,2300,2800,3500,4400]; /* bots (12 runs each, 2026-12-18): at 250/750 everyone had 4-8x the first rent; at 700/1300 one in six needs Gisela, from 900 on half go broke. Later weeks only matter for old saves */
const RENTOLD=[250,750,900,1100,1300,1700,2300,3000]; /* games started before the new rent keep the one they planned with (no S.rv) */
/* ?text balance knobs (bot runs only): &rent=250,350,... replaces the rent curve, &costg=.25 the weekly cost growth, &house=3000 the highest house price, &gap=600 what the race Monday has to earn */
const TQ=TEXT?new URLSearchParams(location.search):null;if(TQ&&TQ.get('rent'))RENT.splice(0,RENT.length,...TQ.get('rent').split(',').map(Number));
/* The dials of the balance. Players always get these values; only the text mode may turn them (?text&bal=pay:1.1,odds:.05), for tools/balance.
   Factors (1 = as designed): pay = what customers bring, rent, polish, crate, dealer, wage, safe / gamble = what those cards win (gamble 1.1: Henrik wants a small edge for the brave;
   the dataset says +.1 lifts the customer's limit by about 2 points and does not measurably change who wins).
   Absolute: odds (added to every gamble's chance), weak (start drop per missing wish), keke / kekep (Keke: extra on sales / added chance),
   mo (Mo: richer customers), gap (the house above your cash), popcorn (points off in the rematch), rival (points for Sterling in every Bounce-Off). */
const BAL={pay:1,rent:1,polish:1,crate:1,dealer:1,wage:1,safe:1,gamble:1.1,odds:0,weak:.05,keke:.1,kekep:.15,mo:.3,gap:480,popcorn:20,rival:0};
if(TQ&&TQ.get('bal'))TQ.get('bal').split(',').forEach(x=>{const [k,v]=x.split(':');if(k in BAL&&isFinite(+v))BAL[k]=+v;});
if(BAL.rent!==1)RENT.forEach((r,i)=>RENT[i]=Math.round(r*BAL.rent/10)*10);
const BUILDING=TQ&&+TQ.get('house')||3000; /* the most the house can cost */
/* The race (Akt 4): the police leave at most 65 % of the cash and never more than BUILDING-RACEGAP; on Monday the landlord asks
   for what is left plus RACEGAP. So the house always costs about one good Monday more than you have, for rich and poor alike. */
const RACEGAP=BAL.gap;
const POLISH=[10,45,160,400];
/* Wages, polishing and crates grow with the week as fast as the customers' budgets (GROW). It was .25: costs outran income, and
   0 of 10 bot runs bought the house in 6 weeks (Henrik, 2026-12-18: 10 %). */
const COSTG=TQ&&TQ.get('costg')?+TQ.get('costg'):GROW;
const costMult=()=>1+COSTG*(S.week-1);
const polishFull=t=>r10(POLISH[t]*costMult()*BAL.polish),polishCost=t=>S.crew.schrauberin?r10(polishFull(t)/2):polishFull(t);
const wage=k=>r10(CREW[k].wage*costMult()*BAL.wage);
const CREWMAX=3; /* Ice 160 a part: a Bling set costs 800 on top */
const SLOTS={stern:['Stern',['Wire','Star','Mesh']],lippe:['Lippe',['Flach','Tief','Bodenlos']],cap:['Nabendeckel',['Logo','Spinner']],finish:['Finish',['Chrom','Gold','Candy']],size:['Größe',['13"','18"','26"']]};
const SK=Object.keys(SLOTS);
const FIN={Chrom:'#d6dde3',Gold:'#f4b400',Candy:'#e0218a'};
const GEMS=['#e0115f','#1565ff','#00b36b','#9b59ff','#ffb300','#eafaff'];
const TYPES={
 og:{name:'Lowrider-OG',stern:'Wire',size:'13"',lippe:'Bodenlos',budget:230,car:"'64er Lowrider",col:'#5b3a8c',candy:'#d81b9c',hi:'Yo. Mein Schlitten braucht Liebe. Und Felgen. Vor allem Felgen.'},
 cabrio:{name:'Cabrio-Cruiser',stern:'Star',size:'13"',lippe:'Tief',budget:260,car:"'63er Cabrio",col:'#1f7a7a',candy:'#ff3f6c',hi:'Dach? Brauch ich nicht. Ich brauch Felgen, die man von oben aus dem Hubschrauber sieht.'},
 donk:{name:'Donk-Fahrer',stern:'Star',size:'26"',lippe:'Flach',budget:320,car:'Riesen-Donk',col:'#2f5d9e',candy:'#00a8ff',hi:'Ich will, dass man meine Felgen aus dem Weltall sieht.'},
 tuner:{name:'Tuner-Kid',stern:'Mesh',size:'18"',lippe:'Tief',budget:200,car:'Tiefer Kompakter',col:'#3c7a3c',candy:'#00d26a',hi:'Mesh oder nix. Und mach schnell, meine Mutter braucht das Auto um sechs.'}};
const NAMES=['Big Dieter','Yung Jürgen','Old-School-Olaf',"Lil' Uwe",'MC Hanspeter','Ice-Kalle','DJ Kevin-Justin','Ronny Rims','Gerd „Der Hammer“','Mo-Money-Moritz'];
const VIPS=['Chantal Chrome','Tante Gisela','Diamant-Doris','Bling-Brigitte'];
const CREW={
 cousine:{name:'Ka-Ching Keke',role:'Feilsch-Profi',cost:300,wage:40,busy:'ist morgen auf der Hochzeit ihrer Cousine',col:'#e0218a',ini:'K',desc:'Deine <b>Zock-Karten klappen öfter (+15 % Chance)</b>. Holt bei jedem Verkauf <b>10 % extra</b> raus und flüstert dir, was der Kunde wirklich zahlen kann. Fängt Bestechung beim Bounce-Off ab.',lines:['Ich hätte mehr rausgeholt. Aber okay, für dich.','Der schwitzt. Der zahlt. Glaub mir.','Familienrabatt gibt es nicht. Nicht mal für Familie.']},
 promoter:{name:'Megaphone Mo',role:'Promoter',cost:250,wage:45,busy:'flyert morgen in der Nachbarstadt',col:'#ff6b00',ini:'M',desc:'<b>3 statt 2 Kunden</b>, und alle bringen <b>30 % mehr Geld</b> mit. Beatboxt, wenn Sterling den Lautsprecher sabotiert.',lines:['MEGAFON-DURCHSAGE: HIER GIBT ES FELGEN!!!','Ich hab Flyer auf alle Laternen geklebt. Auch auf ein Polizeiauto.','Die ganze Straße redet über uns. Gut. Glaube ich.']},
 airbrush:{name:'Candy Paint Cleo',role:'Lackierkabine',cost:350,wage:35,busy:'lackiert morgen einen Eiswagen',col:'#8338ec',ini:'C',desc:'Lackiert dein Finish <b>gratis</b> um: Chrom → Gold → Candy. Stimmt die Farbe, zahlt der Kunde <b>20 % extra</b>. Lackiert Sterlings Fake-Plakate um.',lines:['Das schreit nach Candy. ALLES schreit nach Candy.','Ich hab aus Versehen die Katze lackiert. Sieht aber gut aus.','Kunst kommt von Können. Und von Lack.']},
 sigi:{name:'Schrauber-Sigi',role:'Schnell-Schrauber',cost:0,wage:40,busy:'liegt morgen unter einem Traktor',col:'#5a6b7a',ini:'S',desc:'Der <b>Eilkurier ist gratis</b>: jedem Kunden ein Wunschteil, sofort. Sigi kennt jeden Fahrer persönlich.',lines:['Früher haben wir Felgen mit der Hand gegossen. Mit DER Hand.','Ich bin schneller fertig als du mit Gucken.','Schraube locker? Bei mir nie. Bei dir vielleicht.']},
 hanna:{name:'Hype-Hanna',role:'Influencerin',cost:0,wage:45,busy:'dreht morgen ein Video im Freibad',col:'#ff7eb6',ini:'H',desc:'<b>3 statt 2 Kunden</b> (zusammen mit Mo bleibt es bei 3). Ihr Video läuft: alle bringen <b>20 % mehr Geld</b> mit.',lines:['Leute, LINK IN BIO! Also... die Werkstatt.','Das Licht hier ist eine Katastrophe. Ich lieb’s.','12.000 Views in einer Stunde. Drei davon meine Mama.']},
 boris:{name:'Bass-Boris',role:'Soundsystem',cost:0,wage:40,busy:'beschallt morgen eine Hochzeit',col:'#2b3a67',ini:'B',desc:'Beim Hydraulik-Beat triffst du <b>viel leichter</b>, und jeder Treffer bringt <b>4 $ Trinkgeld</b>.',lines:['Spürst du das? Das ist der Bass. Oder dein Magen.','Lauter? Lauter geht immer.','Mein Ghettoblaster hat mehr Watt als dein Kühlschrank.']},
 lotte:{name:'Lager-Lotte',role:'Lageristin',cost:0,wage:35,busy:'macht morgen Inventur. Bei sich zu Hause',col:'#6b8e23',ini:'L',desc:'Aus jeder Kiste nimmst du <b>ein Teil mehr</b> mit, und es ist eins mehr zur Auswahl.',lines:['Ich hab die Schrauben nach Glanz sortiert.','Wer hat den Nabendeckel neben die Lippen gelegt?! WER?','Ordnung ist das halbe Felgenleben.']},
 oemer:{name:'Onkel Ömer',role:'Schrotthändler',cost:0,wage:35,busy:'ist morgen auf dem Flohmarkt',col:'#8b5a2b',ini:'Ö',desc:'Schenkt dir morgens eine <b>Mega-Kiste</b> und stellt eine Kiste mehr auf den Schrottplatz.',lines:['Für dich? Sonderpreis. Für alle anderen auch.','Die Kiste hier war mal bei einem Rapper im Keller.','Schrott ist nur Gold, das noch nicht weiß, dass es Gold ist.']},
 schrauberin:{name:'Ice Wrench Ivy',role:'Ice & Juwelen',cost:400,wage:65,busy:'hat morgen Zahnarzt',col:'#00a3a3',ini:'I',desc:'<b>Polieren zum halben Preis</b>, und als Einzige bis Bling (Ice) und Legendär (Juwelen). Wischt Sterlings Öl weg.',lines:['Ich hör am Klang, dass das eiert. Ich hör auch, dass du Hunger hast.','Diamanten sind wie Schrauben. Nur teurer.','Gib mir zehn Minuten und das Ding blendet Flugzeuge.']}};
const POPS={
 morning:['Früher haben wir Felgen mit der Zahnbürste poliert. Mit MEINER Zahnbürste.','Kauf billig, verkauf teuer. Und sag deiner Mutter nicht, was die Miete kostet.','Ich spür’s in der Hüfte: Heute kommen Kunden.','Ein Satz ist nur so gut wie sein schlechtestes Teil. Wie diese Familie.'],
 mountAll:['VOLLTREFFER! Ich hab Tränen in den Augen. Oder Bremsenreiniger.','Genau so war’s bestellt. Du hast zugehört. Von wem hast du das? Nicht von mir.'],
 mountHalf:['Passt so halb. Wie meine Hose seit Weihnachten.','Geht so. Der Kunde sagt nix, aber sein Auto ist enttäuscht.'],
 mountBad:['Kind. Das passt wie Socken in Sandalen.','Hast du überhaupt auf die Sprechblase geguckt? Die ist RIESIG.'],
 spinPerfect:['Läuft wie ein Plattenspieler! Wie 1994!','Butterweich. Ich hab Gänsehaut auf der Glatze.'],
 spinGood:['Läuft. Nicht schön, aber läuft. Wie ich.'],
 spinMiss:['Das eiert mehr als dein Onkel auf der Hochzeit.','Wenn das Ding auf die Autobahn kommt, ruf ich vorher die Versicherung an.'],
 cheap:['Du verschenkst Felgen?! Sind wir die Caritas?!','Respekt kriegst du. Miete zahlt der Respekt aber nicht.'],
 fair:['Fairer Deal. Respekt, Kind. RESPEKT.','So macht man das. Die Leute kommen wieder. Mit Cousins.'],
 greedy:['Gierig. Aber die Miete ist auch gierig.','Hast du gerade einen Kunden über den Tisch gezogen? ...Ich bin nicht stolz. Ein bisschen.'],
 leave:['Und weg ist er. Wie mein Haaransatz.','Zu Chrome-Chain. ZU CHROME-CHAIN. Ich brauch einen Stuhl.'],
 reveal:['Unter dem Rost: WAS IST DAS?! Ich muss mich setzen.','JACKPOT! Ich hab’s gewusst. Hab ich nicht. Aber JACKPOT!'],
 ice:['Ice drauf! Ich brauch meine Sonnenbrille. Die von der Beerdigung.','Das funkelt so, die Nachbarn denken, wir haben ’ne Disco.'],
 jewel:['RUBINE. SAPHIRE. EIN PIMP-CUP. Ich ruf deine Mutter an. Sie soll sich setzen.','Das ist keine Felge mehr. Das ist ein Kronjuwel mit Ventil.']};
const CUST={
 laugh:['HAHAHA! Für den Preis kauf ich mir ’nen Bauernhof.','Bro. BRO. Nein.','Ich lach so laut, dass mein Auto hupt.'],
 sweat:['*schwitzt sichtbar* ...das ist viel Geld, Mann.','Meine Oma hat weniger für ihr Haus bezahlt. 1972, aber trotzdem.'],
 close:['Hmm... fast. Fast, fast.','Du bist nah dran. Ich spür’s in meinem Portemonnaie.'],
 greedy:['Autsch. Okay. Aber nur, weil die so glänzen.','Mein Konto weint. Mein Auto lacht. Deal.','Das war mein Urlaub. Egal. Deal.','Puh. Sag meiner Familie nichts.'],
 fair:['Fairer Deal! Ich erzähl’s der ganzen Straße!','So macht man Geschäfte. Hand drauf.','Passt. Ich schick dir meinen Cousin vorbei.','Fair. Da kann man nicht meckern. Und ich meckere gern.'],
 cheap:['WAS?! Für den Preis? Gekauft! Bevor du’s dir anders überlegst!','So wenig?! Ist da was faul? Egal, gekauft!','Schnell, gib her! Ich hätte viel mehr gezahlt!'],
 leave:['Ich geh zu Chrome-Chain. Die haben wenigstens Klimaanlage.','Weißt du was? Ich fahr weiter auf Felgen aus Pappe.']};

/* ---------- art style: "code" (drawn in SVG) or "gemini" (Henrik's concept art) ---------- */
const store={get(k){try{return localStorage.getItem(k);}catch(e){return null;}},set(k,v){try{localStorage.setItem(k,v);}catch(e){}}};
const ART='gemini'; // mixed style: Gemini art for people, code for cars, rims and effects
const FIG={pops:'pops',cousine:'keke',promoter:'mo',airbrush:'cleo',schrauberin:'ivy',sterling:'sterling',spin:'spin',sigi:'sigi',hanna:'hanna',boris:'boris',lotte:'lotte',oemer:'oemer',bulle:'bulle',azubi:'azubi'};
/* Poses per figure (Henrik's two Gemini sheets). A mood a figure has no picture for shows idle. */
const BASEM='idle hyped sad smug shock angry talk think',NEWM='idle hyped sad smug shock talk think work';
const FMOOD={sigi:NEWM,hanna:NEWM,boris:NEWM,lotte:NEWM,oemer:NEWM,pops:BASEM+' faint cry laugh',spin:BASEM+' laugh',keke:BASEM+' money',mo:BASEM+' yell',cleo:BASEM+' spray',ivy:BASEM+' polish',sterling:BASEM.replace(' think','')+' cash',bulle:'idle talk whistle cash laugh',azubi:'idle cash'};
const FACE={};('cleo_angry R cleo_shock L cleo_spray R cleo_talk L cust_chantal R cust_chantal_happy R cust_chantal_laugh L cust_chantal_leave R cust_chantal_shock R cust_chantal_talk L '+
 'cust_dieter_angry R cust_dieter_laugh R cust_dieter_leave R cust_dieter_shock R cust_dieter_talk L cust_gisela_angry L cust_gisela_leave L cust_gisela_talk R cust_juergen_angry L cust_juergen_leave L cust_juergen_talk L '+
 'cust_olaf_leave L cust_olaf_talk L ivy_angry R ivy_idle R ivy_polish R ivy_talk L keke_angry R keke_money R keke_smug R keke_talk R mo_angry L mo_hyped R mo_idle R mo_shock L mo_smug R mo_talk L mo_yell R '+
 'pops_angry L pops_sad L pops_talk R spin_talk L spin_think R sterling_talk L spin_angry R spin_hyped R spin_idle R spin_smug R spin_sad L '+
 'cust_benny_laugh L cust_benny_talk L cust_dj_laugh R cust_dj_talk L cust_erik_laugh R cust_heinz_laugh L cust_heinz_talk L cust_hubert_laugh R cust_hubert_talk L '+
 'cust_ilona_laugh R cust_ilona_talk L cust_mario_laugh R cust_mario_talk L cust_rosi_laugh L cust_rosi_talk L cust_sabine_laugh R cust_sabine_talk L '+
 'cust_sven_laugh R cust_sven_talk R cust_tanja_laugh R cust_tanja_talk L '+
 'cust_benny_leave R cust_dj_leave R cust_erik_leave R cust_heinz_leave R cust_hubert_leave R cust_ilona_leave R cust_mario_leave R cust_rosi_leave R cust_sabine_leave R cust_sven_leave R cust_tanja_leave R').split(' ').forEach((v,i,a)=>{if(i%2)FACE[a[i-1]]=v;});
/* Henrik's second Gemini round (emotion sheets): which way each new picture gestures, measured when the sheets were cut. '' = straight ahead. */
const NEWFACE={"boris_hyped":"L","boris_idle":"L","boris_sad":"L","boris_shock":"L","boris_smug":"L","boris_talk":"","boris_think":"L","boris_work":"R","cleo_hyped":"","cleo_idle":"L","cleo_sad":"R","cleo_shock":"L","cleo_smug":"L","cleo_spray":"R","cleo_talk":"L","cleo_think":"L","cust_baron_angry":"","cust_baron_happy":"","cust_baron_laugh":"R","cust_baron_pleased":"R","cust_baron_shock":"R","cust_baron_skeptic":"R","cust_baron_talk":"R","cust_baron_think":"R","cust_benny_angry":"","cust_benny_happy":"L","cust_benny_laugh":"L","cust_benny_pleased":"L","cust_benny_shock":"L","cust_benny_skeptic":"L","cust_benny_talk":"L","cust_benny_think":"","cust_chantal_angry":"L","cust_chantal_happy":"L","cust_chantal_laugh":"","cust_chantal_pleased":"","cust_chantal_shock":"","cust_chantal_skeptic":"L","cust_chantal_talk":"L","cust_chantal_think":"L","cust_chrom_angry":"L","cust_chrom_happy":"L","cust_chrom_laugh":"L","cust_chrom_pleased":"R","cust_chrom_shock":"R","cust_chrom_skeptic":"L","cust_chrom_talk":"R","cust_chrom_think":"L","cust_dieter_angry":"","cust_dieter_happy":"","cust_dieter_laugh":"","cust_dieter_pleased":"L","cust_dieter_shock":"L","cust_dieter_skeptic":"L","cust_dieter_talk":"L","cust_dieter_think":"L","cust_dj_angry":"","cust_dj_happy":"L","cust_dj_laugh":"R","cust_dj_pleased":"L","cust_dj_shock":"","cust_dj_skeptic":"R","cust_dj_talk":"L","cust_dj_think":"","cust_doris_angry":"","cust_doris_happy":"","cust_doris_laugh":"","cust_doris_pleased":"R","cust_doris_shock":"R","cust_doris_skeptic":"R","cust_doris_talk":"R","cust_doris_think":"R","cust_erik_angry":"","cust_erik_happy":"R","cust_erik_laugh":"R","cust_erik_pleased":"R","cust_erik_shock":"R","cust_erik_skeptic":"R","cust_erik_talk":"","cust_erik_think":"R","cust_gisela_angry":"","cust_gisela_happy":"","cust_gisela_laugh":"","cust_gisela_pleased":"R","cust_gisela_shock":"R","cust_gisela_skeptic":"R","cust_gisela_talk":"R","cust_gisela_think":"R","cust_heinz_angry":"","cust_heinz_happy":"L","cust_heinz_laugh":"R","cust_heinz_pleased":"","cust_heinz_shock":"L","cust_heinz_skeptic":"R","cust_heinz_talk":"L","cust_heinz_think":"R","cust_hubert_angry":"R","cust_hubert_happy":"R","cust_hubert_laugh":"","cust_hubert_pleased":"L","cust_hubert_shock":"L","cust_hubert_skeptic":"","cust_hubert_talk":"L","cust_hubert_think":"","cust_ilona_angry":"L","cust_ilona_happy":"L","cust_ilona_laugh":"L","cust_ilona_pleased":"","cust_ilona_shock":"L","cust_ilona_skeptic":"L","cust_ilona_talk":"L","cust_ilona_think":"L","cust_juergen_angry":"","cust_juergen_happy":"R","cust_juergen_laugh":"L","cust_juergen_pleased":"R","cust_juergen_shock":"L","cust_juergen_skeptic":"R","cust_juergen_talk":"L","cust_juergen_think":"","cust_kapitaen_angry":"","cust_kapitaen_happy":"R","cust_kapitaen_laugh":"","cust_kapitaen_pleased":"R","cust_kapitaen_shock":"R","cust_kapitaen_skeptic":"","cust_kapitaen_talk":"R","cust_kapitaen_think":"R","cust_mario_angry":"","cust_mario_happy":"L","cust_mario_laugh":"L","cust_mario_pleased":"L","cust_mario_shock":"L","cust_mario_skeptic":"L","cust_mario_talk":"L","cust_mario_think":"","cust_mogul_angry":"L","cust_mogul_happy":"L","cust_mogul_laugh":"L","cust_mogul_pleased":"R","cust_mogul_shock":"R","cust_mogul_skeptic":"","cust_mogul_talk":"L","cust_mogul_think":"","cust_olaf_angry":"","cust_olaf_happy":"L","cust_olaf_laugh":"","cust_olaf_pleased":"L","cust_olaf_shock":"L","cust_olaf_skeptic":"L","cust_olaf_talk":"L","cust_olaf_think":"L","cust_rosi_angry":"L","cust_rosi_happy":"L","cust_rosi_laugh":"L","cust_rosi_pleased":"L","cust_rosi_shock":"L","cust_rosi_skeptic":"L","cust_rosi_talk":"L","cust_rosi_think":"L","cust_sabine_angry":"R","cust_sabine_happy":"R","cust_sabine_laugh":"R","cust_sabine_pleased":"R","cust_sabine_shock":"","cust_sabine_skeptic":"","cust_sabine_talk":"L","cust_sabine_think":"R","cust_sultan_angry":"","cust_sultan_happy":"","cust_sultan_laugh":"","cust_sultan_pleased":"","cust_sultan_shock":"R","cust_sultan_skeptic":"","cust_sultan_talk":"","cust_sultan_think":"","cust_sven_angry":"","cust_sven_happy":"","cust_sven_laugh":"R","cust_sven_pleased":"R","cust_sven_shock":"","cust_sven_skeptic":"","cust_sven_talk":"R","cust_sven_think":"R","cust_tanja_angry":"R","cust_tanja_happy":"","cust_tanja_laugh":"R","cust_tanja_pleased":"","cust_tanja_shock":"L","cust_tanja_skeptic":"R","cust_tanja_talk":"L","cust_tanja_think":"R","hanna_hyped":"","hanna_idle":"","hanna_sad":"R","hanna_shock":"L","hanna_smug":"R","hanna_talk":"","hanna_think":"L","hanna_work":"R","ivy_hyped":"R","ivy_idle":"R","ivy_polish":"R","ivy_sad":"R","ivy_shock":"R","ivy_smug":"R","ivy_talk":"R","ivy_think":"L","keke_hyped":"","keke_idle":"L","keke_money":"L","keke_sad":"","keke_shock":"","keke_smug":"L","keke_talk":"L","keke_think":"L","lotte_hyped":"R","lotte_idle":"R","lotte_sad":"R","lotte_shock":"R","lotte_smug":"R","lotte_talk":"R","lotte_think":"R","lotte_work":"R","mo_hyped":"L","mo_idle":"","mo_sad":"R","mo_shock":"R","mo_smug":"R","mo_talk":"R","mo_think":"","mo_yell":"","oemer_hyped":"R","oemer_idle":"R","oemer_sad":"","oemer_shock":"R","oemer_smug":"R","oemer_talk":"R","oemer_think":"R","oemer_work":"R","pops_hyped":"R","pops_idle":"R","pops_laugh":"","pops_sad":"L","pops_shock":"R","pops_smug":"","pops_talk":"R","pops_think":"","sigi_hyped":"L","sigi_idle":"R","sigi_sad":"L","sigi_shock":"R","sigi_smug":"R","sigi_talk":"R","sigi_think":"L","sigi_work":"R","spin_hyped":"","spin_idle":"R","spin_laugh":"","spin_sad":"L","spin_shock":"R","spin_smug":"R","spin_talk":"L","spin_think":"L","sterling_angry":"","sterling_cash":"L","sterling_hyped":"R","sterling_idle":"R","sterling_sad":"L","sterling_shock":"L","sterling_smug":"","sterling_talk":""};
for(const k in NEWFACE){if(NEWFACE[k])FACE[k]=NEWFACE[k];else delete FACE[k];}
/* Pops' other faces look right like his idle one: without an entry they were never mirrored, so Pops turned around between lines */
/* every face needs its direction, or a figure turns around when its mood changes; frontal pictures stay unlisted (they look the same mirrored) */
Object.assign(FACE,{bulle_idle:'R',bulle_talk:'R',bulle_whistle:'R',bulle_cash:'R',bulle_laugh:'R',azubi_idle:'R',azubi_cash:'R',pops_smug:'R',pops_cry:'R',pops_laugh:'R',pops_think:'R',boris_talk:'R',cust_baron_angry:'L',cust_baron_happy:'L',cust_benny_think:'L',cust_chantal_laugh:'R',cust_chantal_pleased:'R',cust_chantal_shock:'R',cust_dieter_laugh:'R',cust_dj_think:'L',cust_doris_angry:'L',cust_doris_happy:'R',cust_erik_angry:'L',cust_erik_talk:'R',cust_hubert_laugh:'L',cust_hubert_think:'L',cust_ilona_pleased:'R',cust_juergen_angry:'R',cust_juergen_think:'R',cust_kapitaen_skeptic:'L',cust_mario_think:'L',cust_mogul_skeptic:'R',cust_mogul_think:'R',cust_olaf_laugh:'L',cust_sabine_shock:'R',cust_sabine_skeptic:'L',cust_sultan_laugh:'L',cust_sultan_pleased:'L',cust_sultan_skeptic:'L',cust_sultan_talk:'R',cust_sultan_think:'L',cust_sven_angry:'R',cust_sven_happy:'R',cust_sven_shock:'R',cust_sven_skeptic:'R',cust_tanja_happy:'R',cust_tanja_pleased:'R',hanna_hyped:'R',hanna_idle:'R',hanna_talk:'R',keke_sad:'R',keke_shock:'R',mo_idle:'R',mo_think:'R',mo_yell:'R',oemer_sad:'R',sterling_smug:'L'});
/* Mirror a picture when it looks away from where it should: figures on the left look right, figures on the right look left. */
const mir=(src,want)=>{const f=FACE[src.slice(4,-5)];return want&&f&&f!==want?' mir':'';};
/* Faces change without a gap: every face of a figure loads as soon as the figure shows up (the pictures stay referenced, so they stay in memory),
   and swapPic keeps the old face on screen until the new one is ready. Picture and mirror change in the same step. */
const PICS=new Map(),pic=src=>{let p=PICS.get(src);if(!p){p=new Image();p.src=src;PICS.set(src,p);}return p;},picReady=src=>{const p=pic(src);return p.complete&&p.naturalWidth>0;};
const WARMED=new Set(),warmPics=(f,srcs)=>{if(TEXT||WARMED.has(f))return;WARMED.add(f);srcs().forEach(pic);};
function swapPic(el,src,flip,done){el._next=src;const go=()=>{if(el._next!==src)return; /* a newer face has been asked for */if(el.getAttribute('src')!==src)el.setAttribute('src',src);el.classList.toggle('mir',!!flip);done&&done();};
  if(TEXT||el.getAttribute('src')===src||picReady(src))go();else pic(src).decode().then(go,go);}
function figSrc(who,mood='idle'){const f=FIG[who];warmPics(f,()=>FMOOD[f].split(' ').map(m=>`art/${f}_${m}.webp`));return `art/${f}_${FMOOD[f].split(' ').includes(mood)?mood:'idle'}.webp`;}
const SHOWN={};
const figImg=(who,mood='idle',cls='fig',want)=>{let m='';if(cls==='fig'){if(SHOWN[who]!==undefined&&SHOWN[who]!==mood)m=' m-'+mood;SHOWN[who]=mood;}const src=figSrc(who,mood);return `<img class="${cls}${m}${mir(src,want)}" src="${src}" alt="" decoding="sync">`;};
const MOODS={morning:'idle',mountAll:'hyped',mountHalf:'smug',mountBad:'angry',spinPerfect:'hyped',spinGood:'smug',spinMiss:'sad',cheap:'angry',fair:'smug',greedy:'smug',leave:'sad',reveal:'hyped',ice:'hyped',jewel:'hyped'};
const MOODTXT=[[/legt sich|Keller|Null Umsatz|Rost unter dem Rost|schämt|Schaukel|einfach nicht mehr da|\.\.\.$/,'sad'],[/weint|mein Kind|Ich lieb dich|Bremsenreiniger aus den Augen/,'cry'],[/HAHA|Hahaha|lach/,'laugh'],[/Weihnachten|Unterboden küssen/,'hyped'],[/STERLING LUX angerufen|Aussetzen\?!/,'shock'],[/GEFÜHL/,'angry'],[/Batterien|schätze/,'smug']];
function moodOf(t){for(const k in MOODS)if(POPS[k]&&POPS[k].includes(t))return MOODS[k];for(const [re,m] of MOODTXT)if(re.test(t))return m;return 'talk';}
/* Customer figures: the five customers from the concept sheet. Other names fall back by car type. */
/* Customers (Henrik's Gemini sheets). Five have an extra standing picture (idle); the rest use "talk" when they arrive. */
const ROSTER=[
 {f:'dieter',name:'Big Dieter',type:'donk'},{f:'olaf',name:'Old-School-Olaf',type:'og'},{f:'juergen',name:'Yung Jürgen',type:'tuner'},
 {f:'rosi',fem:1,name:'Oma Rosi',type:'cabrio',hi:'Junge, mein Impala ist älter als deine Eltern. Das Dach hab ich 1987 verloren. Vermisst hab ich’s nie.'},
 {f:'heinz',name:'Bauer Heinz',type:'og',hi:'Mein Traktor hat Speichen. Mein Lowrider kriegt bessere. Aus Prinzip.'},
 {f:'erik',name:'Excel-Erik',type:'cabrio',hi:'Ich hab eine Tabelle gemacht. Preis pro Glanz-Einheit. Du liegst über dem Durchschnitt.'},
 {f:'benny',name:'Bandana-Benny',type:'donk',hi:'Yo! Mein Donk ist so hoch, ich brauch ’ne Leiter. Mach die Felgen größer als mein Ego.'},
 {f:'mario',name:'Muskel-Mario',type:'donk',hi:'Ich stemme 200 Kilo. Die Felgen sollen aussehen, als ob sie mehr stemmen.'},
 {f:'sabine',fem:1,name:'Schwester Sabine',type:'tuner',hi:'Ich hab 20 Minuten Pause, dann Nachtschicht. Mach schnell und mach’s schön.'},
 {f:'dj',name:'DJ Kurbelwelle',type:'tuner',hi:'Meine Anlage hat mehr Watt als dein Laden. Die Felgen müssen im Takt glänzen.'},
 {f:'tanja',fem:1,name:'Turbo-Tanja',type:'tuner',hi:'Null auf hundert in vier Sekunden. Felgenwechsel bitte in drei.'},
 {f:'sven',name:'Schnauzer-Sven',type:'tuner',hi:'Ey, ich wohn hier um die Ecke. Gib mir Nachbarschaftspreis, Digga.'}];
const VIPR=[{f:'chantal',fem:1,name:'Chantal Chrome'},{f:'gisela',fem:1,name:'Tante Gisela'},
 {f:'ilona',fem:1,name:'Immobilien-Ilona',hi:'*am Telefon* Ja, Schatz, ich kauf nur kurz Felgen. Nein, nicht billig. Nie billig.'},
 {f:'baron',name:'Baron von Blech',hi:'Mein Stammbaum ist länger als deine Straße. Meine Felgen sollen das auch zeigen.'},
 {f:'doris',fem:1,name:'Diamant-Doris',hi:'Der Pudel will Gold. Ich will Gold. So einig waren wir uns selten.'},
 {f:'mogul',name:'Lil’ Mogul',hi:'Ich bin 17 und hab drei Plattenverträge. Mach mir Felgen, die man im Video sieht.'},
 {f:'chrom',fem:1,name:'Frau Dr. Chrom',hi:'Ich bin Zahnärztin. Ich erkenne Glanz, wenn ich ihn sehe. Bitte weit aufmachen: die Werkstatt.'},
 {f:'kapitaen',name:'Kapitän Kurbel',hi:'Meine Yacht hat Chrom. Mein Wagen braucht mehr Chrom. Leinen los!'},
 {f:'sultan',name:'Sultan of Sound',hi:'*telefoniert auf zwei Handys* Ja. Nein. Felgen. GOLD. Ich ruf zurück.'},
 {f:'hubert',name:'Hochwürden Hubert',hi:'Der Herr hat gesagt: Hubert, deine Felgen sind eine Sünde. Ich hörte, hier steht der Pimp-Cup.'}];
const IDLEPIC=new Set(['dieter','gisela','juergen','chantal','olaf']);
const CFIG={'Big Dieter':'dieter','Tante Gisela':'gisela','Yung Jürgen':'juergen','Chantal Chrome':'chantal','Old-School-Olaf':'olaf'};
const CTYPE={og:'olaf',donk:'dieter',tuner:'juergen',cabrio:'olaf'};
/* One mood value drives the face from mounting to the end, so it only moves step by step:
   how well the set fits, plus how spendabel beat and talk made the customer (c.max against c.base). */
function moodVal(c){if(!c.base||!c.m)return 0;
  const fit=[-1,-.5,0,.6,1][c.q]+(c.m.all?.5:c.m.ratio<.4?-1.5:c.m.ratio<.75?-.7:-.2);return fit+((c.max||c.base)/c.base-1)*6;}
const FACES=['angry','skeptic','talk','pleased','happy','laugh'];
function moodFace(c){const v=moodVal(c);return v<=-2?'angry':v<=-.75?'skeptic':v<.5?'talk':v<1.1?'pleased':v<1.75?'happy':'laugh';}
/* the face follows the mood one step per event (mount, beat, each card): no jumps from laughing to shocked */
function faceStep(c){const k=Math.round(c.max||c.base||0)+'|'+(c.q||0)+'|'+(c.m?c.m.ratio:0);
  if(c.fk!==k){c.fk=k;const t=FACES.indexOf(moodFace(c));c.fi=c.fi==null||!FACES[c.fi]?clamp(t,1,3):clamp(t,c.fi-1,c.fi+1);}return FACES[c.fi];}
function custMood(c){if(c.step==='left')return 'leave';
  /* a sale never ends angry: a price at the limit makes them sweat, a cheap one makes them laugh */
  if(c.step==='done')return CUST.cheap.includes(c.msg)?'laugh':CUST.greedy.includes(c.msg)||(c.m&&c.m.ratio<.6)||c.q<=1?'skeptic':c.m&&c.m.all&&c.q>=2?'happy':'pleased'; /* at the limit or a junk set: skeptical, not shocked */
  /* reactions to a named price: way too high is not funny for them */
  for(const [k,m] of [['laugh','shock'],['sweat','skeptic'],['close','think']])if(CUST[k].includes(c.msg))return m;
  return c.step==='arrive'?(c.mood||'idle'):faceStep(c);}
const NOLEAVE=new Set(['baron','doris','mogul','chrom','kapitaen','sultan']); /* new VIPs: no walking-away picture, they leave skeptical */
const custSrc=c=>{const f=c.fig||CFIG[c.name]||CTYPE[c.type];let m=custMood(c);if(m==='idle')m='talk';if(m==='leave'&&NOLEAVE.has(f))m='skeptic';return `art/cust_${f}${m==='idle'?'':'_'+m}.webp`;};
/* widest pose of each customer (width / height): the picture box keeps this shape, so a new face never moves the car or the bubble */
const CUSTW={baron:.58,benny:.77,chantal:.64,chrom:.48,dieter:.84,dj:.63,doris:.56,erik:.69,gisela:.72,heinz:.76,hubert:.57,ilona:.59,juergen:.57,kapitaen:.63,mario:.92,mogul:.53,olaf:.63,rosi:.65,sabine:.68,sultan:.62,sven:.59,tanja:.6};
const custFig=c=>c.fig||CFIG[c.name]||CTYPE[c.type];
let CUSTPIC=null; /* the face on screen: {f, src, flip}. UI state, never saved */
const custWant=c=>c.step==='left'?'L':'R';
/* <img> for the customer: while a new face is still loading it starts with the one shown so far; custSwap() then brings in the new one */
function custImg(c,cls){const f=custFig(c),src=custSrc(c);warmPics('cust_'+f,()=>[...FACES,'shock','think',...(NOLEAVE.has(f)?[]:['leave'])].map(m=>`art/cust_${f}_${m}.webp`));
  const old=!TEXT&&CUSTPIC&&CUSTPIC.f===f&&!picReady(src)?CUSTPIC:{f,src,flip:!!mir(src,custWant(c))};CUSTPIC=old;
  return `<img class="${cls}${old.flip?' mir':''}" src="${old.src}" style="aspect-ratio:${CUSTW[f]||.7}" alt="" decoding="sync">`;}
function custSwap(el,c,src=custSrc(c)){const f=custFig(c),flip=!!mir(src,custWant(c));swapPic(el,src,flip,()=>{CUSTPIC={f,src,flip};});}
let NEXTING=false; /* the leaving car is on screen; a second click must not skip a customer */
/* The customer flow is a row of screens. VIEW only says whether the "Felge holen" screen is open while a
   customer waits; it is UI state, never saved, and falls back to the scene as soon as the step or customer changes. */
let VIEW='scene',VIEWC=null;
function curView(){const c=S.customer;
  if(S.phase==='evening'&&VIEW==='ebuild')return 'build';
  if(S.phase!=='customer'||!c)return S.phase;
  if(VIEWC!==c||c.step!=='arrive'){VIEWC=c;VIEW='scene';}
  return VIEW;}
let LASTCUST='',DROVE=null,LEFTC=null;const custReactOnce=c=>{const s=custSrc(c);if(DROVE!==c)return 'walkin';if(s===LASTCUST)return '';LASTCUST=s;return custReact(c);};
const driveIn=c=>{if(DROVE===c)return '';DROVE=c;LASTCUST=custSrc(c);return ' drivein';};
function custReact(c){for(const [k,cl] of [['laugh','shake'],['sweat','sweat'],['close','shake'],['leave','leave'],['fair','jump'],['cheap','jump'],['greedy','jump']])if(CUST[k].includes(c.msg))return cl;return '';}
const PIV={hop:'24.1% 75.6%',V:'24.1% 75.6%',H:'75.9% 75.6%'};
/* the pivot sits on the axle of this car shape (Donk 96, Og 102, Tuner 104 …), not on one fixed height for all */
const pivAt=(el,k)=>{const sv=el.closest&&el.closest('svg')||el.querySelector&&el.querySelector('svg'),wy=sv&&+sv.dataset.wy;return wy?`${k==='H'?258:82}px ${wy}px`:PIV[k];};
/* the family lowrider is always show-ready (paint, flames, neon, plate); how good your set is shows on the rims */
const famCar=(q,rim)=>carSVG('og',Math.max(3,q),rim,'',S.paint||'lila',{fam:1,acc:hoodAcc('you')});
const LUXRIM=Object.fromEntries([['stern','Wire'],['lippe','Tief'],['cap','Spinner'],['finish','Gold'],['size','26"']].map(([slot,v])=>[slot,{slot,v,tier:3,hidden:false}]));
const PARTYRIM=Object.fromEntries(Object.entries(LUXRIM).map(([k,p])=>[k,{...p,tier:4}])); /* the house is paid, the car wears legendary gold */
const carArt=(type,lv,rim,id='',paint,ex)=>carSVG(type,lv,rim,id,paint,ex);
/* ---------- sound: synthesized with Web Audio, no files. Starts on the first tap (browsers require a gesture). ---------- */
const SND={on:store.get('felgen-sound')!=='off',ctx:null,nb:null,w:null};
function ac(){if(!SND.ctx){const C=window.AudioContext||window.webkitAudioContext;if(!C)return null;SND.ctx=new C();SND.master=SND.ctx.createGain();SND.master.gain.value=.45;SND.master.connect(SND.ctx.destination);loadSamples();}
  if(SND.ctx.state==='suspended')SND.ctx.resume();return SND.ctx;}
/* Beat-game tuning: tempo, how long a pose holds, and a volume per channel. The defaults are the game's;
   only ?lab reads saved tweaks, so trying things out there never changes a real game. OUTBUS routes every sound
   made inside onBus() through that channel's gain. */
const TUNE0={bpm:92,hold:.42,drums:1,bass:1,lead:1,pads:1};
const TUNE=Object.assign({},TUNE0,(()=>{try{return LAB?JSON.parse(store.get('felgen-tune')||'{}'):{};}catch(e){return {};}})());
let OUTBUS=null;
const tbus=k=>{const c=SND.ctx;if(!c)return null;SND.tb=SND.tb||{};let g=SND.tb[k];if(!g){g=c.createGain();g.connect(SND.master);SND.tb[k]=g;}g.gain.value=TUNE[k];return g;};
/* the dance song is scheduled ahead as a whole: to stop it, its buses are cut off and made anew next time */
const beatHush=()=>['drums','bass','lead'].forEach(k=>{const g=SND.tb&&SND.tb[k];if(g){g.disconnect();delete SND.tb[k];}});
const onBus=(k,f)=>{OUTBUS=tbus(k);try{f();}finally{OUTBUS=null;}};
function tone(f,d,o={}){o.out=o.out||OUTBUS||SND.master;const c=SND.ctx,t=c.currentTime+(o.at||0),os=c.createOscillator(),g=c.createGain();os.type=o.type||'square';os.frequency.setValueAtTime(f,t);
  if(o.slide)os.frequency.exponentialRampToValueAtTime(Math.max(20,f+o.slide),t+d);g.gain.setValueAtTime(0,t);g.gain.linearRampToValueAtTime(o.vol??.2,t+.005);g.gain.exponentialRampToValueAtTime(.001,t+d);
  os.connect(g).connect(o.out);os.start(t);os.stop(t+d+.03);}
function noise(d,o={}){const c=SND.ctx,t=c.currentTime+(o.at||0);if(!SND.nb){const b=c.createBuffer(1,c.sampleRate,c.sampleRate),x=b.getChannelData(0);for(let i=0;i<x.length;i++)x[i]=Math.random()*2-1;SND.nb=b;}
  const s=c.createBufferSource(),f=c.createBiquadFilter(),g=c.createGain();s.buffer=SND.nb;f.type=o.type||'bandpass';f.frequency.setValueAtTime(o.freq||1200,t);if(o.sweep)f.frequency.exponentialRampToValueAtTime(o.sweep,t+d);
  g.gain.setValueAtTime(o.vol??.3,t);g.gain.exponentialRampToValueAtTime(.001,t+d);s.connect(f).connect(g).connect(o.out||OUTBUS||SND.master);s.start(t);s.stop(t+d+.03);}
const SFX={
  cash(){tone(1318,.09,{vol:.12});tone(1760,.3,{vol:.12,at:.08});noise(.18,{freq:7000,vol:.12,type:'highpass',at:.02});},
  bling(){[1568,2093,2637,3136].forEach((f,i)=>tone(f,.22,{type:'triangle',vol:.13,at:i*.06}));},
  clonk(){tone(190,.14,{vol:.18,slide:-110});noise(.09,{freq:900,vol:.25});},
  squeak(){tone(1700,.1,{type:'triangle',vol:.1,slide:700});tone(1900,.1,{type:'triangle',vol:.1,slide:700,at:.12});},
  spray(){noise(.55,{freq:6000,vol:.18,type:'highpass'});},
  brrt(at=0){for(let i=0;i<6;i++)tone(95,.035,{type:'sawtooth',vol:.16,at:at+i*.045});},
  pump(){tone(75,.14,{type:'sine',vol:.55,slide:-35});noise(.2,{freq:2600,vol:.16,type:'highpass',at:.04});},
  pssh(at=0){noise(.16,{freq:3200,vol:.2,type:'highpass',at});},
  bonk(v=1){tone(150,.2,{type:'sine',vol:.55*v,slide:-95});noise(.07,{freq:320,vol:.35*v});},
  card(){noise(.06,{freq:2600,vol:.2});tone(900,.04,{type:'triangle',vol:.05,slide:400});},
  crack(){noise(.35,{freq:1600,sweep:250,vol:.6});tone(95,.3,{type:'sine',vol:.45,slide:-50});setTimeout(()=>noise(.12,{freq:3000,vol:.3}),70);},
  rattle(k=0){for(let n=0;n<2+k;n++)tone(150+40*k+rnd(-20,20),.06,{vol:.12+.04*k,slide:-60,at:n*.07});noise(.08,{freq:700,vol:.15+.05*k});},
  boom(){noise(1,{freq:900,sweep:80,vol:.7,type:'lowpass'});tone(70,.7,{type:'sine',vol:.6,slide:-45});},
  good(){tone(880,.1,{vol:.12});tone(1320,.18,{vol:.12,at:.08});},
  bad(){tone(210,.28,{type:'sawtooth',vol:.13,slide:-70});},
  wobble(){[300,230,300,230].forEach((f,i)=>tone(f,.12,{type:'triangle',vol:.16,at:i*.1}));},
  laugh(){[0,1,2].forEach(i=>tone(440-i*35,.09,{vol:.1,at:i*.13,slide:-70}));},
  fanfare(){[523,659,784,1047].forEach((f,i)=>tone(f,i===3?.55:.14,{vol:.12,at:i*.14}));},
  sad(){[392,370,349,330].forEach((f,i)=>tone(f,i===3?.8:.3,{type:'triangle',vol:.16,at:i*.33,slide:i===3?-40:0}));},
  kick(at=0){tone(150,.16,{type:'sine',vol:.65,slide:-115,at});},
  cheer(){[0,.12,.3].forEach(a=>noise(1.5,{freq:1100,vol:.28,at:a}));tone(1600,.35,{type:'sine',vol:.08,slide:900,at:.2});tone(1500,.3,{type:'sine',vol:.08,slide:800,at:.7});},
  boo(){noise(1.3,{freq:380,vol:.45,type:'lowpass'});tone(130,1.1,{type:'sawtooth',vol:.07,slide:-30});},
  /* metronome: a bright wooden click, because laptop and phone speakers swallow the deep kick */
  click(hi=false,at=0){tone(hi?1760:1180,.07,{type:'triangle',vol:.55,at});tone(hi?3520:2360,.03,{type:'square',vol:.12,at});},
  /* count-in (4 beats) plus freestyle (n beats), all put on the audio clock at once: no beat can come late, and they sit exactly where the presses are judged */
  metro(beat,n,blind){for(let i=0;i<4+n;i++){if(blind&&i>=3)break;const at=i*beat;SFX.click(i%4===0,at);SFX.kick(at);if(i>=3){SFX.hat(at+beat/2);if(i%2)SFX.clap(at);}}},
  hat(at=0){noise(.04,{freq:8500,vol:.12,type:'highpass',at});},
  /* beat pads: short and punchy, so a press feels like a hit, not a sound effect */
  tick(){tone(2600,.035,{type:'triangle',vol:.07});},
  bass(f,at=0,d=.3){tone(f,d,{type:'sine',vol:.35,at});tone(f*2,d*.6,{type:'triangle',vol:.06,at});},
  whistle(f,at=0,d=.5){tone(f,d,{type:'sine',vol:.055,at,slide:f*.03});},
  clap(at=0){noise(.12,{freq:1700,vol:.4,at});noise(.05,{freq:5000,vol:.15,type:'highpass',at});}};
/* Recorded sounds (Freesound, all CC0; see CREDITS.md). Loaded once the audio context exists; until a buffer is ready,
   or if loading fails, every sound falls back to its synthesized version, so the game never goes silent. */
/* Arrival horns: Henrik's candidates from Freesound (CREDITS.md). Which ones rotate is picked in the soundcheck and stored. */
const HLIB=[['s_cucaracha','La-Cucaracha-Hupe','csnmedia'],['s_h01','Fahrradhupe „Honk!“','Breviceps'],['s_h02','Auto: zweimal Hupen','AmishRob'],['s_h03','’36 Chevy Truck Horn','bone666138'],
 ['s_h04','Klaxon „Ahooga“','Mastersoundboy2005'],['s_h05','Clown-Hupe','inplay'],['s_h06','Industrie-Lufthorn','mcpable'],['s_h07','DJ-Airhorn','pfranzen'],['s_h08','DJ scratcht','florianreichelt'],
 ['s_h09','8-Bit-Rap „Yeah!“','MoldyMelodies'],['s_h10','Hip-Hop-Beat + „Hey“','TheFlakesMaster'],['s_h11','„YO!!!“','exotonestudio'],['s_h12','„Yeah Boy“','mokasza'],
 ['s_h13','Airhorn Hype','zar.265'],['s_h14','„Yeah!“ gerufen','tonsil5'],['s_h15','808-Boom','Snapper4298']];
const HORNSEL=(()=>{try{const a=JSON.parse(store.get('felgen-horns')||'null');if(Array.isArray(a))return new Set(a);}catch(e){}return new Set(HLIB.map(h=>h[0]));})();
const SAMP={},SNAMES=[...HLIB.map(h=>h[0]).filter(n=>n!=='s_cucaracha'),'s_wrench1','s_wrench2','s_pump1','s_pump2','s_pump3','s_cruise','s_register','s_cheer','s_cucaracha','s_scratch','s_boing1','s_boing3','s_boing2','s_whoosh1','s_whoosh2','s_whoosh3','s_trombone'];
function loadSamples(){if(SND.loading||!SND.ctx)return;SND.loading=true;
  SNAMES.forEach(n=>fetch('audio/'+n+'.mp4').then(r=>{if(!r.ok)throw new Error(r.status);return r.arrayBuffer();}).then(b=>SND.ctx.decodeAudioData(b)).then(buf=>{SAMP[n]=buf;}).catch(()=>{}));}
function samp(n,o={}){const b=SAMP[n],c=SND.ctx;if(!b||!c)return false;const s=c.createBufferSource(),g=c.createGain();s.buffer=b;s.playbackRate.value=o.rate||1;g.gain.value=o.vol??1;s.connect(g).connect(OUTBUS||SND.master);const t0=c.currentTime+(o.at||0);
  /* dur cuts a sample short with a quick fade, so fast pads don't pile up into mush */
  if(o.dur){g.gain.setValueAtTime(o.vol??1,t0+o.dur*.6);g.gain.linearRampToValueAtTime(0,t0+o.dur);s.start(t0,0,o.dur);}else s.start(t0);return true;}
const BOING={mode:store.get('felgen-boing')||'datei'};
const SYN={...SFX};
let lastHorn=-1;
Object.assign(SFX,{
  cash(){samp('s_register',{vol:.75})||SYN.cash();},
  brrt(at=0){samp(pick(['s_wrench1','s_wrench2']),{at,vol:.7})||SYN.brrt(at);},
  pump(){samp(pick(['s_pump1','s_pump2','s_pump3']),{vol:1.1})||SYN.pump();},
  padV(){samp('s_pump2',{vol:.7,rate:1.3,dur:.18})||SYN.pump();tone(392,.16,{type:'triangle',vol:.12});},
  padH(){samp('s_pump3',{vol:.8,rate:.7,dur:.2})||SYN.pssh();tone(196,.18,{type:'triangle',vol:.14});},
  padJ(){samp('s_pump1',{vol:1.4,rate:.5,dur:.2});SYN.kick();},
  bonk(v=1){if(BOING.mode==='datei'&&samp(v>.6?'s_boing2':'s_boing1',{vol:.45+.55*v}))return;SYN.bonk(v);},
  bonk1(){if(BOING.mode==='datei'&&samp('s_boing3',{vol:.8}))return;SYN.bonk(.45);}, /* Schrott card: one real single boing (magnuswaker, CC0) */
  wobble(){if(BOING.mode==='datei'&&samp('s_boing2',{vol:.8,rate:.85}))return;SYN.wobble();},
  cheer(){samp('s_cheer',{vol:.75})||SYN.cheer();},
  fail(){samp('s_scratch',{vol:.85})||SYN.bad();},
  trombone(){samp('s_trombone',{vol:.9})||SYN.sad();},
  pop(){tone(620,.05,{type:'sine',vol:.14,slide:520});},
  whoosh(){samp(pick(['s_whoosh1','s_whoosh2','s_whoosh3']),{vol:.35});},
  /* A customer drives up: engine rumble plus a horn. VIPs always get La Cucaracha; everyone else rotates, never the same one twice in a row. */
  arrive(vip){samp('s_cruise',{vol:.45});if(vip){samp('s_cucaracha',{vol:.7,at:.5})||SFX.horn(.5);return;}
    const on=HLIB.map(h=>h[0]).filter(n=>HORNSEL.has(n)&&SAMP[n]);
    if(!on.length){let i;do{i=Math.floor(Math.random()*HORNS.length);}while(i===lastHorn);lastHorn=i;HORNS[i](.5);return;}
    let n;do{n=pick(on);}while(on.length>1&&n===lastHorn);lastHorn=n;samp(n,{vol:.7,at:.5});},
  horn(at=0){[0,.22].forEach(d=>{tone(392,.16,{type:'square',vol:.12,at:at+d});tone(494,.16,{type:'square',vol:.09,at:at+d});});},
  airhorn(at=0){[0,.28,.56].forEach((d,i)=>{tone(i===2?415:440,i===2?.6:.2,{type:'sawtooth',vol:.12,at:at+d});tone(i===2?622:660,i===2?.6:.2,{type:'sawtooth',vol:.08,at:at+d});});},
  clown(at=0){tone(330,.12,{type:'square',vol:.13,slide:120,at});tone(300,.18,{type:'square',vol:.13,slide:-90,at:at+.16});}});
const HORNS=[at=>SFX.horn(at),at=>SFX.airhorn(at),at=>SFX.clown(at)];
/* Music: shop = laid-back boom-bap, bounce = harder 100 BPM. Steps are scheduled ~150 ms ahead on the audio clock so timers can jitter. */
const MUS={on:store.get('felgen-music')!=='off',song:null,timer:null,step:0,next:0};
const N={D1:36.71,F1:43.65,G1:49,Ab1:51.91,Bb1:58.27,C2:65.41,D2:73.42,G3:196,Bb3:233.1,D4:293.7,F3:174.6,A3:220};
const SONGS={
  shop:{bpm:86,vol:.5,kick:[0,7,10],snare:[4,12],hat:[0,2,4,6,8,10,12,14],bass:[[[0,'G1'],[3,'G1'],[6,'Bb1'],[10,'F1'],[12,'G1']],[[0,'D1'],[3,'D1'],[6,'F1'],[10,'Ab1'],[12,'G1']]]},
  bounce:{bpm:100,vol:.6,kick:[0,3,8,10,11],snare:[4,12],hat:'all',stab:true,bass:[[[0,'G1'],[8,'G1'],[10,'Bb1'],[14,'F1']],[[0,'D2'],[8,'C2'],[10,'Bb1'],[14,'G1']]]}};
function musTick(){const c=SND.ctx,sg=SONGS[MUS.song];if(!c||!sg)return;const sp=60/sg.bpm/4,out=SND.mus;
  while(MUS.next<c.currentTime+.15){const st=MUS.step%16,bar=Math.floor(MUS.step/16),at=Math.max(0,MUS.next-c.currentTime),sw=st%2?sp*.2:0;
    if(sg.kick.includes(st))tone(140,.2,{type:'sine',vol:.85,slide:-100,at,out});
    if(sg.snare.includes(st)){noise(.17,{freq:1800,vol:.5,at,out});tone(190,.09,{type:'triangle',vol:.22,at,out});}
    if(sg.hat==='all'||sg.hat.includes(st))noise(.035,{freq:9000,type:'highpass',vol:st%4===2?.2:.1,at:at+sw,out});
    const b=sg.bass[bar%2].find(x=>x[0]===st);if(b){tone(N[b[1]],sp*2.8,{type:'sine',vol:.55,at,out});tone(N[b[1]]*2,sp*2.2,{type:'triangle',vol:.16,at,out});}
    if(sg.stab&&(st===0||st===7)&&bar%2===0)['G3','Bb3','D4'].forEach(n=>tone(N[n],.16,{vol:.05,at,out}));
    MUS.next+=sp;MUS.step++;}}
function codeStop(){clearInterval(MUS.timer);MUS.timer=null;MUS.song=null;}
function codeStart(name){if(!name||!SND.ctx){codeStop();return;}if(MUS.song===name&&MUS.timer)return;
  codeStop();if(!SND.mus){SND.mus=SND.ctx.createGain();SND.mus.connect(SND.master);}SND.mus.gain.value=SONGS[name].vol*.55;
  MUS.song=name;MUS.step=0;MUS.next=SND.ctx.currentTime+.08;MUS.timer=setInterval(musTick,30);}
/* Music files (see CREDITS.md) play through one <audio> element per track, so long tracks stream instead of being decoded into memory.
   A playlist keeps playing across re-renders; it only changes when the game moves to a scene with a different playlist. */
const MLIST={
  title:{t:['m_shop_lowrider','m_shop_gfunk'],vol:.5,code:'shop'}, /* main menu: always opens with Lowrider Gang */
  shop:{t:['m_shop_urban'],vol:.42,code:'shop'},
  street:{t:['m_shop_lowrider','m_shop_gfunk','m_shop_funkedup','m_shop_funkloop','m_shop_lofi'],shuffle:true,vol:.42,code:'shop'},
  bounce:{t:['m_cup_ganxta','m_cup_hey','m_cup_hey'],vol:.5,code:'bounce'},
  party:{t:['m_shop_lowrider','m_shop_gfunk','m_shop_funkedup'],vol:.5,code:'bounce'},
  credits:{t:['m_shop_gfunk','m_shop_funkedup'],vol:.5,code:'bounce'},
  over:{t:['m_funeral'],once:true,delay:5300,vol:.55}};
let mtok=0;
/* one fade per element at a time: a newer fade cancels the older one, so a fade-out and a fade-in never fight over the volume */
function fadeEl(a,to,ms,done){const id=a._fade=(a._fade||0)+1,from=a.volume,t0=performance.now();(function f(){if(a._fade!==id)return;const k=Math.min(1,(performance.now()-t0)/ms);a.volume=Math.max(0,Math.min(1,from+(to-from)*k));if(k<1)requestAnimationFrame(f);else done&&done();})();}
function musicStop(ms=1500){codeStop();mtok++;const a=MUS.el;MUS.el=null;MUS.list=null;if(a){if(document.hidden)a.pause();else fadeEl(a,0,ms,()=>a.pause());}}
const XFADE=2500,LIVE=new Set(); /* every song that may be sounding, the current one and those fading out */
function listOf(name){return name&&name.startsWith('pv:')?{t:[name.slice(3)],once:true,vol:.5}:MLIST[name];}
function musicStart(name){
  if(!name||!MUS.on||!SND.on){musicStop();return;}
  if(document.hidden){LIVE.forEach(a=>{a.pause();if(a!==MUS.el)LIVE.delete(a);});codeStop();return;} /* also songs that were just fading out: fades stand still in a hidden tab */
  if(MUS.list===name){if(MUS.el&&MUS.el.paused&&!MUS.done){const a=MUS.el;a.play().then(()=>MUS.el===a?fadeEl(a,listOf(name).vol,800):a.pause()).catch(()=>{});} /* fade up: a song the browser blocked at first still stands at volume 0 */if(MUS.code&&SND.ctx)codeStart(MUS.code);return;}
  const swap=!!(MUS.el&&!MUS.el.paused);musicStop(swap?XFADE:1500);const L=listOf(name);if(!L)return;MUS.list=name;MUS.done=false;MUS.code=null;MUS.i=0;
  MUS.order=L.shuffle?L.t.slice().sort(()=>Math.random()-.5):L.t.slice();const my=++mtok;
  const next=cross=>{if(my!==mtok)return;if(L.once&&MUS.i>=MUS.order.length){MUS.done=true;MUS.el=null;return;}
    const a=new Audio('audio/'+MUS.order[MUS.i%MUS.order.length]+'.mp4');MUS.i++;a.volume=0;MUS.el=a;LIVE.add(a);a.onpause=()=>{if(MUS.el!==a)LIVE.delete(a);};
    a.onended=()=>{if(MUS.el===a)next();};
    /* the next track overlaps the end of this one instead of starting after a gap */
    if(!L.once)a.ontimeupdate=()=>{if(MUS.el!==a||a._x||!a.duration||a.duration-a.currentTime>XFADE/1000)return;a._x=1;fadeEl(a,0,XFADE,()=>a.pause());next(true);};
    a.onerror=()=>{if(my!==mtok||MUS.el!==a)return;MUS.el=null;if(L.code){MUS.code=L.code;codeStart(L.code);}};
    /* play() answers only when the file has loaded: a song that was replaced meanwhile stays silent, or two would play at once */
    a.play().then(()=>MUS.el!==a?a.pause():fadeEl(a,L.vol,cross||(swap&&MUS.i===1)?XFADE:1500)).catch(()=>{});};
  if(L.delay)setTimeout(next,L.delay);else next();}
function musicFor(){if(TITLE)return 'title';if(!S)return null;if(S.phase==='intro')return null;if(S.phase==='bounce')return S.bounce&&S.bounce.state==='switch'?null:'bounce';if(S.phase==='customer'&&S.customer&&S.customer.step==='spin'&&!S.customer.spinRes)return null;
  if(S.phase==='ending')return S.ending&&/Akt [45]: Das Haus/.test(S.ending.title)?'party':'over';return S.phase==='morning'?'shop':'street';}
document.addEventListener('visibilitychange',()=>musicStart(musicFor()));
function confetti(n=90){for(let i=0;i<n;i++){const d=document.createElement('i');d.className='conf';d.style.left=rnd(0,100)+'vw';d.style.background=pick(['#ffd23f','#ff3fa4','#00e5ff','#2fbf71','#8338ec','#fff']);
  d.style.animationDuration=rnd(1.8,3.2).toFixed(2)+'s';d.style.animationDelay=rnd(0,.7).toFixed(2)+'s';d.style.setProperty('--x',rnd(-90,90).toFixed(0)+'px');document.body.appendChild(d);setTimeout(()=>d.remove(),4300);}}
/* The street stage for the Bounce-Off: wall, lights, crowd (customers + Sterling + the crew member who counters), boombox, and the cheat made visible. */
function streetDeco(B,scene){
  const ch=B&&B.cheat,unc=ch&&!B.countered;
  const wall=ch&&ch.k==='poster'?`<div class="poster${B.countered?' fixed':''}">${B.countered?'STERLING TRÄGT TOUPET':'DIESE FELGEN SIND GEKLAUT!'}</div>`:'<div class="graf">FELGEN 4 LIFE</div>';
  const lights='<div class="lights">'+Array.from({length:12},(_,i)=>`<i style="animation-delay:${(i%4)*.3}s;background:${['#ffd23f','#ff3fa4','#00e5ff','#2fbf71'][i%4]}"></i>`).join('')+'</div>';
  const all=[...ROSTER,...VIPR].map(r=>r.f),off=(S.week*5)%all.length;
  const fm=i=>scene==='verdict'&&B?(B.win?['laugh','happy'][i%2]:['skeptic','shock'][i%2]):['happy','talk','pleased'][i%3];
  const fans=Array.from({length:6},(_,i)=>all[(off+i)%all.length]).map((c,i)=>`<img class="cf" style="animation-delay:${(i*.13).toFixed(2)}s;animation-duration:${(.5+.08*(i%3)).toFixed(2)}s" src="art/cust_${c}_${fm(i)}.webp" alt="">`);
  if(scene!=='verdict')fans.splice(0,0,figImg('sterling','smug','cf st-ster'));
  if(ch&&B.countered)fans.splice(3,0,figImg(ch.crew,'hyped','cf'));
  return `<div class="st-wall">${lights}${wall}</div><div class="st-walk"></div><div class="crowd">${fans.join('')}</div><div class="boombox${ch&&ch.k==='speaker'&&unc?' broken':''}"><i></i><i></i></div>${ch&&ch.k==='oil'&&unc&&scene==='hop'?'<div class="oil">ÖL</div>':''}`;
}
function play(n,...a){if(!SND.on)return;if(!ac())return;try{SFX[n](...a);}catch(e){}}
/* Spin-test whir: one oscillator whose pitch follows the RPM. Stopped whenever the stage re-renders. */
function whir(level){if(!SND.on||!SND.ctx)return;const c=SND.ctx;if(!SND.w){const o=c.createOscillator(),f=c.createBiquadFilter(),g=c.createGain();o.type='sawtooth';f.type='lowpass';f.frequency.value=900;g.gain.value=0;o.connect(f).connect(g).connect(SND.master);o.start();SND.w={o,g};}
  SND.w.o.frequency.setTargetAtTime(45+level*420,c.currentTime,.05);SND.w.g.gain.setTargetAtTime(level>.03?.07*Math.min(1,level+.2):0,c.currentTime,.06);}
function stopWhir(){if(SND.w){try{SND.w.o.stop();}catch(e){}SND.w=null;}}
['pointerdown','pointerup'].forEach(t=>document.addEventListener(t,()=>{if(SND.on){ac();musicStart(musicFor());}})); /* pointerup too: on a touch screen only lifting the finger allows sound */
/* Comic words: pop out where the action happens, float up and fade.
   where: 'here' (the button just clicked), a CSS selector (looked up after the next render) or a DOMRect. */
let LASTR=null;
const STAR=(()=>{const pt=(r1,r2,n)=>Array.from({length:n*2},(_,i)=>{const a=i/(n*2)*Math.PI*2,r=i%2?r2:r1;return `${(Math.cos(a)*r).toFixed(1)},${(Math.sin(a)*r*.8).toFixed(1)}`;}).join(' ');
  return `<polygon points="${pt(50,30,14)}" fill="#ffd23f" stroke="#000" stroke-width="3" stroke-linejoin="round"/><polygon points="${pt(36,22,14)}" fill="#ff4d4d"/>`;})();
function pow(where,text,o={}){const go=()=>{const el=typeof where==='string'&&where!=='here'?document.querySelector(where):null;
    const r=where==='here'?LASTR:el?el.getBoundingClientRect():where;if(!r)return;
    const d=document.createElement('div');d.className='pow'+(o.burst?' burst':'');d.innerHTML=o.burst?`<svg viewBox="-50 -50 100 100" preserveAspectRatio="none">${STAR}</svg><span>${text}</span>`:text;
    const len=o.burst?9:text.length,sz=Math.min(o.size||34,(innerWidth-24)/(len*.62)),half=Math.min(innerWidth/2,(o.burst?100:sz*len*.31)+12);
    const x=r.left+r.width*(o.fx??.5),y=r.top+r.height*(o.fy??.3);
    d.style.left=(scrollX+clamp(x,half,innerWidth-half))+'px';d.style.top=(scrollY+y)+'px';
    d.style.setProperty('--c',o.color||'#ffd23f');d.style.setProperty('--s',sz.toFixed(0)+'px');d.style.setProperty('--r',(o.rot??rnd(-14,14)).toFixed(0)+'deg');d.style.setProperty('--dx',(o.dx??rnd(-30,30)).toFixed(0)+'px');
    document.body.appendChild(d);setTimeout(()=>d.remove(),o.burst?1600:1250);};
  setTimeout(go,o.delay||40);}
function crewMood(m){Object.keys(CREW).forEach(k=>{if(S.crew[k])(S.moods=S.moods||{})[k]=m;});}

/* ---------- save game: every render writes the run to this browser ---------- */
/* ?slot=x gives a separate save game (for testing several runs side by side); the normal game has no slot. */
const SLOT=LAB?'lab':(new URLSearchParams(location.search).get('slot')||'').replace(/[^a-z0-9]/gi,'').slice(0,12); /* the lab never touches the real save */
const SAVE='felgen-trader-save-v1'+(SLOT?'-'+SLOT:'');
const saveGame=()=>store.set(SAVE,JSON.stringify({S,uid}));
/* Play-time clock: counts a second only while the tab is visible and someone touched the game in the last 30 s,
   so a game left open overnight doesn't count. Per week in S.stats.wk, so we learn how long a week really takes. */
let lastInput=Date.now();['pointerdown','keydown'].forEach(t=>addEventListener(t,()=>{lastInput=Date.now();},true));
setInterval(()=>{if(BOT||LAB||!S||!S.stats||document.hidden||Date.now()-lastInput>30000||S.phase==='ending'||S.phase==='intro')return;
  S.stats.ms=(S.stats.ms||0)+1000;const w=S.stats.wk=S.stats.wk||{};w[S.week]=(w[S.week]||0)+1000;if(S.stats.ms%15000===0)saveGame();},1000);
const mins=ms=>Math.max(1,Math.round((ms||0)/60000));
function loadGame(){try{const d=JSON.parse((store.get(SAVE)||'null').replaceAll('Extra tief','Bodenlos')); /* old saves: lip renamed */if(d&&d.S&&d.S.window){d.S.sets.push(d.S.window);d.S.window=null;} /* old saves: a set left in the shop window goes back to the Lager */return d&&d.S?d:null;}catch(e){return null;}}

/* ---------- state ---------- */
let TITLE=false; /* true while the main menu is open: no game is loaded yet, S is empty */
let S, uid=1, token=0, keyHold=null, keyAct=null;
function newGame(){SEEN.clear();PRAC=null;
  uid=1;
  S={rv:2,cash:250,respekt:0,week:1,day:0,phase:'intro',served:0,parts:[],sets:[],boxes:[],market:[],
     crew:{cousine:false,promoter:false,airbrush:false,schrauberin:false},customer:null,sel:{},moods:{},
     haiMet:false,haiNo:false,cup:'rival',batt:0,today:{sold:0,earned:0},stats:{sold:0,earned:0},bubbles:{},bounce:null,ending:null,acts:{},tips:{}};
  const starter={}; SK.forEach(k=>starter[k]=mkPart(k,{stern:'Wire',lippe:'Flach',cap:'Logo',finish:'Chrom',size:'13"'}[k],k==='lippe'?0:1,false));
  S.sets.push({id:uid++,parts:starter});
  /* the parts lie on the Werkbank right away (no box to unpack): one per slot, so a full set can be built, plus a few extra */
  SK.forEach(k=>S.parts.push(mkPart(k,null,Math.random()<.5?0:1,false)));
  for(let i=0;i<4;i++){const k=pick(SK);S.parts.push(mkPart(k,null,rollTier(.1),false));}
  genMarket();
  say('pops','Kind! Komm her! Ich muss dir was sagen...');
  render();
  intro();
}
function mkPart(slot,v,tier,hidden){return {id:uid++,slot,v:v||pick(SLOTS[slot][1]),tier,hidden:!!hidden};}
/* Legendär is a rare find with its own small chance (leg), never the tail of a lucky roll: a good crate or high
   Respekt moves the lower tiers only. (Play-test: Mega-Kisten gave 1–3 Legendär each and won the house in week 2.) */
function rollTier(shift=0,leg=.005){if(Math.random()<leg)return 4;const x=Math.random()+shift+Math.min(.08,S.respekt*.005);return x<.5?0:x<.8?1:x<.97?2:3;}
const allParts=set=>SK.map(k=>set.parts[k]);
const setQ=set=>Math.min(...allParts(set).map(p=>p.tier));
const setKnown=set=>allParts(set).every(p=>!p.hidden);
/* keyboard hints only where there is a keyboard and a mouse */
const KB=()=>matchMedia('(hover: hover) and (pointer: fine)').matches,kb=t=>KB()?t:'';
/* The courier costs about twice the dealer (a Gebraucht part is ~40 $ there) and comes once per customer:
   it rescues one missing part, it must not replace morning shopping. Pops' Keller covers the truly broke. */
const eilFull=()=>r10(80*weekMult()),eilCost=()=>S.crew.sigi?0:eilFull();
const eilUsed=c=>!!c.eil;
const nSets=n=>`${n} ${n===1?'Satz':'Sätze'}`;
/* rent due this Friday, plus what Tante Gisela lent last time (×1.5) */
const rentOf=w=>(!S||S.rv?RENT:RENTOLD)[Math.min(w-1,RENT.length-1)];
const rent=()=>!S?rentOf(1):/* main menu: no game loaded */rentOf(S.week)+(S.loan&&S.week>=S.loanWeek?S.loan:0);
/* Thursday and Friday: no finished set in the Lager means Sterling wins Saturday without a fight */
const satWarn=()=>S.day>=3&&S.day<=4&&!bestSet()&&S.rentW!==S.week?`<div class="tipbox">🏆 <b>Samstag ist Bounce-Off.</b> Heb gute Teile auf: Freitagabend baust du dein Auto dafür.</div>`:'';
/* The must-win Saturday: say early (from Wednesday) what is still missing. Sauber + 4 batteries wins most of the time, Schrott never. */
const cupNeeds=()=>{if(!mustWin()||S.phase==='bounce')return '';const b=bestSet(),ok1=!!b&&setQ(b)>=2,ok2=S.batt>=1;if(S.day<2||S.day>4||(ok1&&ok2))return '';
  return `<div class="warnbox"><b>🏆 ${S.retry?'Letzte Chance! Die Revanche':'Samstag'} musst du gewinnen, sonst ist das Spiel vorbei.</b> Pops rät:<br>${ok1?'✅':S.phase==='evening'&&S.day===4?'❌':'🔧'} dein Auto in <b>Sauber</b> oder besser${ok1?'':S.phase==='evening'&&S.day===4?' (bau es heute Abend)':' (baust du Freitagabend)'}<br>${ok2?'✅':'❌'} mindestens <b>${BATT[1].n} Batterien</b>${ok2?'':' (abends bei „Hydraulik“)'}</div>`;};
const rentWarn=()=>S.day===4&&S.rentW!==S.week&&S.cash<rent()?`<div class="warnbox"><b>🏠 Miete heute Abend: ${money(rent())}.</b> Dir fehlen noch <b>${money(rent()-S.cash)}</b>.</div>`:'';
/* Week 2: the cup must be won (Respekt gone = game over). S.house={price,w} exists from Monday after the raid on: that Monday decides. */
const mustWin=()=>S.week>=2&&!S.house;
/* One second try: the first lost must-win cup leads to a rematch on Sunday (S.retry), with an evening at the bench before it. Losing that one ends the game. */
const cupDay=()=>S.retry&&mustWin()?'Sonntag':'Samstag';
const raceDay=()=>!!S.house&&S.week===S.house.w&&S.day===0;
/* Who pays more wants more. purse: 0 tight (takes Schrott), 1 normal (from Gebraucht), 2 fat (from Sauber); VIPs from Bling, for nearly double the money.
   Only Ivy polishes up to Bling, so she has time every evening while the cup is with us. On race day VIPs take Sauber: that day was planned
   before anybody could book Ivy for it. One rule (minQ) for chips, buttons and actions. Customers from older saves have no purse: they take everything. */
const VIPPAY=1.8,PURSE=[1,1.4,2],PURSETXT=['💰 knapp','💰💰 normal','💰💰💰 dick'];
/* The car tells the wallet: rust bucket = tight, clean car = normal, tuned car = fat (VIPs: 4). Same order as PURSE. */
const CARLV=[[0],[1,2],[3]],CARTXT=['Rostlaube','Gepflegtes Auto','Getuntes Auto'];
const rollPurse=()=>{const r=Math.random();return S.week===1?(S.day===0?(r<.6?0:1):r<.5?0:r<.92?1:2):r<.4?0:r<.82?1:2;}; /* the first day knows no fat wallets: there is nothing to serve them with yet */
const minQ=c=>!c?0:c.vip?(raceDay()?2:3):c.purse||0,tooPoor=(c,q)=>q<minQ(c);
/* morning: the VIP of the day, while there is still time to polish */
const vipHint=()=>{const c=todaysOrders().find(x=>x.vip);if(!c)return '';return `<div class="warnbox viphint">👑 <b>Heute kommt ein VIP: ${c.name}.</b> Zahlt fast das Doppelte, aber jedes Teil muss mindestens <b>${TIERS[minQ(c)]}</b> sein.${raceDay()?'':S.crew.schrauberin?' Ivy ist da und poliert bis Bling!':' Dafür brauchst du Ivy: heute Abend buchen. Ein VIP kommt morgen nochmal.'}</div>`;};
/* what the customer wants, as the same pink ♥ badge at the arrival and in the workbench's order box. sp = the part picked for it, if any */
const wishChip=(k,v,{own='',sp=null}={})=>`<span class="chip wish ${sp?(sp.v===v?'ok':'no'):''}">${sp?(sp.v===v?'✓':'✗'):'♥'} ${SLOTS[k][0]}: ${v}${own}</span>`;
const minChip=c=>!c?'':minQ(c)?`<span class="chip vipchip">${c.vip?'👑':'💰'.repeat(c.purse+1)} Jedes Teil mindestens ${TIERS[minQ(c)]}</span>`:'<span class="chip okchip">💰 Nimmt auch Schrott</span>';
/* morning: how many of today's customers want which quality */
const purseHint=()=>{const L=todaysOrders().filter(c=>!c.vip),n=q=>L.filter(c=>minQ(c)===q).length;return `<div class="tipbox">👛 <b>Heute ${custPerDay()===1?'kommt 1 Kunde':`kommen ${custPerDay()} Kunden`}:</b> ${[0,1,2].filter(n).map(q=>`${n(q)}× ${PURSETXT[q]} (${q?'ab '+TIERS[q]:'nimmt auch Schrott'})`).join(' · ')}</div>`;};
/* Sterling offers twice the price, but his money comes from Zürich. rivalWay: 0..1, how far his driver is. */
const NIGHT=120,rivalBid=()=>S.house.bid||S.house.price*2,nightLeft=()=>S.house.left??NIGHT;
const nightOn=()=>!!S&&S.phase==='evening'&&raceDay()&&!S.house.bid&&S.cash>=S.house.price; /* you could pay, he is not here yet: the clock runs */
const rivalWay=()=>S.phase==='evening'?(nightOn()?.8+.2*(1-nightLeft()/NIGHT):1):.5+.3*(S.phase==='customer'?clamp((S.served-1)/custPerDay(),0,1):0);
const clock=s=>{s=Math.max(0,Math.ceil(s));return Math.floor(s/60)+':'+String(s%60).padStart(2,'0');};
const haiOffer=()=>r10(Math.max(BUILDING*(.25+.08*S.week),(BUILDING-S.cash)*.6)); /* tempting when you're far from the house, small change when you're rich */
/* Two customers a day (players: three made the game drag on). Mo or Hanna bring a third, both together still three: the second one brings money. The Respekt perk always adds one. */
const day1=()=>S.week===1&&S.day===0; /* the first day teaches: one customer, crates only, no crew yet */
const custPerDay=()=>day1()?1:2+(S.crew.promoter||S.crew.hanna?1:0)+(S.perkToday&&S.perkToday.cust?1:0);
/* Today's customers are decided in the morning (and saved), so the order board can show their wishes before the shop opens.
   Perks bought with Respekt the evening before start here. */
function todaysOrders(){const k=S.week+'-'+S.day;if(S.orders&&S.orders.k===k)return S.orders.list;
  S.perkToday=S.perkNext?{...S.perkNext}:null;S.perkNext=null;
  const list=Array.from({length:custPerDay()},(_,i)=>genCustomer(S.cup==='you'&&i===0));
  /* yesterday's sent-away customers come back first (after a VIP); each takes a slot, so the day doesn't get longer */
  const at=list[0]&&list[0].vip?1:0,back=(S.back||[]).slice(0,list.length-at);S.back=[];list.splice(at,back.length,...back);
  S.orders={k,list};return S.orders.list;}
/* Budget in words, plus what a matching clean set would roughly bring (base x 1.44 for all wishes met at "Sauber"). */
const budgetTxt=c=>{const ref=c.ref||TYPES[c.type].budget*weekMult(),r=c.budget/ref,w=c.purse!=null?PURSETXT[c.purse]:r>1.5?PURSETXT[2]:r<.95?PURSETXT[0]:PURSETXT[1];return `${c.vip?'🚗 VIP-Schlitten, ':c.purse!=null?`🚗 ${CARTXT[c.purse]}, `:''}Geldbeutel: <b>${w}</b> · ein passender Satz in <i>${TIERS[Math.max(2,minQ(c))]}</i> bringt etwa ${money(r10(c.budget*1.44*QMULT[Math.max(2,minQ(c))]))}`;};
/* After mounting: what this set is worth to this customer, before beat and talk change it. */
const warnTxt=c=>`${claimP(c.m)?` <b class="risk">⚠️ ${Math.round(claimP(c.m)*100)} % Risiko, dass ${c.fem?'sie':'er'} morgen reklamiert. Und ${c.fem?'sie':'er'} erzählt’s rum: morgen zahlen alle etwas weniger.</b>`:''}`;
const setTxt=c=>{const ok=c.m.c.filter(x=>x.ok).length;return `Dieser Satz (passt ${ok}/${c.m.c.length}, ${TIERS[c.q]}) bringt ohne Show um die <b>${money(c.baseHint||r10(c.base))}</b>, mit gutem Beat und Sprüchen bis etwa <b>${money(r10((c.baseHint||c.base)*1.6))}</b>.${warnTxt(c)}`;};
/* The day's vibe: what today's customers want, pooled and shuffled, without names or counts per person.
   Hot = wanted by two or more, so it's worth building for; a lone wish shows as a quiet chip. */
/* How many of a part you own: known loose parts plus the ones already in ready sets (unrevealed ??? parts don't count). */
const ownCount=(slot,v)=>S.parts.filter(p=>p.slot===slot&&p.v===v).length+S.sets.filter(st=>st.parts[slot]&&st.parts[slot].v===v).length;
/* the board's entries: label -> [slot, value, how many want it]; top 7, the crate cards mark exactly these */
function vibeList(L){const n={},at={};L.forEach(o=>Object.entries(wishSlots(o.wish)).forEach(([k,v])=>{const b=k==='lippe'?'Lippe '+v:v;n[b]=(n[b]||0)+1;at[b]=[k,v];}));
  return Object.keys(n).sort((a,b)=>n[b]-n[a]||(a<b?-1:1)).slice(0,7).map(k=>[k,...at[k],n[k]]);}
const hotTag=(m,p)=>{const c=m.get(p.slot+':'+p.v);return c>=2?'<span class="bp-hot" title="Heute gefragt: mehrere wollen das">🔥</span>':c?'<span class="bp-hot bp-want" title="Heute gefragt">📋</span>':'';}; /* same rule as the board's 🔥 */
const hotMap=()=>new Map(S.phase==='morning'||S.phase==='customer'?vibeList(todaysOrders()).map(([b,k,v,c])=>[k+':'+v,c]):[]);
function vibes(L){const n={},at={};vibeList(L).forEach(([b,k,v,c])=>{n[b]=c;at[b]=[k,v];});
  const keys=Object.keys(n);
  /* each chip says how many you already have, so you see what to buy without clicking through the Werkbank */
  return keys.map(k=>{const h=ownCount(...at[k]);return `<span class="vibe ${n[k]>=2?'hot':''}">${n[k]>=2?'🔥 ':''}${k} <b class="own ${h?'':'none'}">${h?`hast ${h}`:'fehlt'}</b></span>`;}).join('');}
const wishBits=w=>[w.stern,w.size,w.finish,w.lippe?'Lippe '+w.lippe:null,w.spinner?'Spinner':null].filter(Boolean);

/* ---------- drawing ---------- */
function spark(x,y,s,d,c='#fff'){return `<path class="tw" style="animation-delay:${d}s" d="M${x} ${y-s}L${x+s*.25} ${y-s*.25}L${x+s} ${y}L${x+s*.25} ${y+s*.25}L${x} ${y+s}L${x-s*.25} ${y+s*.25}L${x-s} ${y}L${x-s*.25} ${y-s*.25}Z" fill="${c}" stroke="#000" stroke-width=".4"/>`;}
function gem(x,y,r,c){return `<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="${r}" fill="${c}" stroke="#000" stroke-width=".5"/><circle cx="${(x-r*.35).toFixed(1)}" cy="${(y-r*.35).toFixed(1)}" r="${(r*.35).toFixed(2)}" fill="#fff" opacity=".85"/>`;}
/* Top-level cars wear one gold thing on the hood. Each customer always brings the same one (hash of the figure),
   so the street gets variety: a pimp cane, a golden apple, a golden bottle, a crown, a huge diamond, a big ruby. */
const ACC=['cane','apple','bottle','crown','diamond','ruby'];
/* the five VIPs each get their own; anyone else on a top car gets one by hash */
const VIPACC={baron:'cane',chantal:'diamond',ilona:'ruby',gisela:'crown',doris:'bottle'};
const accOf=c=>{if(c&&VIPACC[c.fig])return VIPACC[c.fig];const k=String(c&&(c.fig||c.name)||'');let h=0;for(const ch of k)h=(h*31+ch.charCodeAt(0))>>>0;return ACC[h%ACC.length];};
/* There is only one Pimp-Cup: it rides on the hood of whoever holds it (S.cup). The other one drives his own ornament:
   we a golden rim, Sterling a golden shark. Customers never carry the cup. */
const hoodAcc=who=>(S.cup==='you')===(who==='you')?'cup':who==='you'?'felge':'hai';
const GOLD='fill="#ffd23f" stroke="#000" stroke-width="1.4"';
function accSVG(k){switch(k){
  case 'cane':return `<path d="M289 60L299 38" stroke="#000" stroke-width="4.4" stroke-linecap="round"/><path d="M289 60L299 38" stroke="#ffd23f" stroke-width="2.4" stroke-linecap="round"/><path d="M299 38q3-6 8-3q3 3-1 6" fill="none" stroke="#000" stroke-width="4"/><path d="M299 38q3-6 8-3q3 3-1 6" fill="none" stroke="#ffd23f" stroke-width="2"/><circle cx="298" cy="41" r="2.2" fill="#fff" stroke="#000" stroke-width="1"/>`;
  case 'apple':return `<circle cx="295" cy="52" r="7" ${GOLD}/><path d="M295 45q1-4 3-5" stroke="#000" stroke-width="1.6" fill="none"/><path d="M297 42q5-3 7 1q-4 2-7-1z" fill="#2fbf71" stroke="#000" stroke-width="1"/><circle cx="292" cy="49" r="1.6" fill="#fff" opacity=".9"/>`;
  case 'bottle':return `<rect x="290" y="45" width="11" height="15" rx="3" ${GOLD}/><rect x="293.5" y="37" width="4" height="9" ${GOLD}/><rect x="292" y="35" width="7" height="3" rx="1" fill="#d4148a" stroke="#000" stroke-width="1"/><rect x="291.5" y="49" width="8" height="5" fill="#d4148a"/><path d="M292 47v10" stroke="#fff" stroke-width="1.2" opacity=".8"/>`;
  case 'crown':return `<path d="M286 58L286 46L291 51L295.5 42L300 51L305 46L305 58Z" ${GOLD}/><circle cx="295.5" cy="54" r="1.8" fill="#ff3fa4" stroke="#000" stroke-width=".8"/><circle cx="289.5" cy="55" r="1.3" fill="#00e5ff"/><circle cx="301.5" cy="55" r="1.3" fill="#00e5ff"/>`;
  case 'diamond':return `<path d="M285 47L289 41H303L307 47L296 61Z" fill="#dff8ff" stroke="#000" stroke-width="1.4"/><path d="M285 47H307M289 41L292.5 47L296 41L299.5 47L303 41M292.5 47L296 61L299.5 47" fill="none" stroke="#5bc8e6" stroke-width="1"/><path d="M290 43l2 3" stroke="#fff" stroke-width="1.6"/>`;
  case 'ruby':return `<path d="M288 46L293 40H299L304 46L304 53L299 60H293L288 53Z" fill="#e0115f" stroke="#000" stroke-width="1.4"/><path d="M291.5 47L294 44H298L300.5 47V52L298 55H294L291.5 52Z" fill="#ff4d8d" stroke="#8a0a3a" stroke-width=".8"/><path d="M290.5 45.5l2.5-3" stroke="#fff" stroke-width="1.6"/>`;
  case 'felge':return `<rect x="290" y="57" width="12" height="4" rx="1" ${GOLD}/><circle cx="296" cy="45" r="13" ${GOLD}/><circle cx="296" cy="45" r="9.2" fill="#3a2a00" stroke="#000" stroke-width="1"/>${[0,1,2,3,4].map(i=>`<path transform="rotate(${i*72} 296 45)" d="M294.2 45L293.4 36.2H298.6L297.8 45Z" fill="#ffd23f" stroke="#000" stroke-width=".7"/>`).join('')}<circle cx="296" cy="45" r="2.8" fill="#ff3fa4" stroke="#000" stroke-width="1"/><path d="M286 41q2-5 6-6.6" stroke="#fff" stroke-width="1.8" fill="none" stroke-linecap="round"/>`;
  case 'hai':return `<rect x="289" y="57" width="13" height="4" rx="1" ${GOLD}/><path d="M295 58V50" stroke="#000" stroke-width="4"/><path d="M295 58V50" stroke="#ffd23f" stroke-width="2"/><path d="M274 34L281 43Q287 37 293 37L296 27L302 37.5Q312 39 318 46L308 47.5L315 50Q306 55 296 53L291 58L289 51.5Q284 50 281 47L273 54L276 44Z" ${GOLD} stroke-linejoin="round"/><path d="M308 47.5L309.5 50L311 48.2L312.5 50.2" fill="#fff" stroke="#000" stroke-width=".7"/><circle cx="307" cy="43" r="1.6" fill="#ff2b4e" stroke="#000" stroke-width=".7"/><path d="M298 42q-2 3 0 6M295 42q-2 3 0 6" stroke="#000" stroke-width=".9" fill="none"/>`;
  default:return `<g transform="translate(280 26) scale(.76)">${cupSVG(30).replace(/<\/?svg[^>]*>/g,'')}</g>`;}}
function cupSVG(px=34){return `<svg viewBox="0 0 40 50" width="${px}" height="${px*1.25}"><path d="M6 5H34Q34 26 20 28Q6 26 6 5Z" fill="#f4b400" stroke="#000" stroke-width="1.5"/><rect x="17.5" y="28" width="5" height="10" fill="#f4b400" stroke="#000" stroke-width="1.2"/><ellipse cx="20" cy="42" rx="11" ry="4" fill="#f4b400" stroke="#000" stroke-width="1.5"/>${gem(12,11,2.6,GEMS[0])}${gem(20,14,3,GEMS[1])}${gem(28,11,2.6,GEMS[2])}${gem(20,42,2,GEMS[3])}<rect x="6" y="4" width="28" height="3" fill="#eafaff" stroke="#000" stroke-width=".6"/>${spark(33,5,4,0)}${spark(8,30,3,.5)}</svg>`;}
function rimInner(p){
  const R={'13"':27,'18"':33,'26"':40}[p.size.v], lip={'Flach':3,'Tief':6,'Bodenlos':9}[p.lippe.v];
  const fill=FIN[p.finish.v], inner=R-lip, hid=SK.some(k=>p[k].hidden);
  const T=k=>p[k].hidden?1:p[k].tier;
  let s=`<circle r="48" fill="#1d1d1d"/><circle r="44" fill="none" stroke="#3a3a3a" stroke-width="2" stroke-dasharray="3 4"/>`;
  s+=`<circle r="${R}" fill="${fill}" stroke="#000" stroke-width="1.5"/><circle r="${inner}" fill="#2b2b2b" stroke="#000" stroke-width="1"/>`;
  // finish tier extras: gold dust / rainbow flakes
  if(T('finish')>=3){for(let i=0;i<10;i++){const a=i*2.4,rr=inner+lip/2;s+=`<circle cx="${(Math.cos(a)*rr).toFixed(1)}" cy="${(Math.sin(a)*rr).toFixed(1)}" r="1" fill="${T('finish')>=4?GEMS[i%5]:'#fff3b0'}"/>`;}}
  // spokes
  const sc=p.finish.v==='Candy'?'#ff8fcf':fill, tipGem=T('stern')>=4, goldSp=T('stern')>=3;
  /* Wire: 40 hair-thin spokes in two tones around a chrome hub ring, reads as a fine sunburst even when small. */
  if(p.stern.v==='Wire'){const c2=p.finish.v==='Candy'?'#b0407e':p.finish.v==='Gold'?'#a87a00':'#8f99a3';for(let i=0;i<40;i++){const a=i/40*Math.PI*2,b=a+(i%2?.22:-.22);s+=`<line x1="${(Math.cos(b)*9).toFixed(1)}" y1="${(Math.sin(b)*9).toFixed(1)}" x2="${(Math.cos(a)*inner).toFixed(1)}" y2="${(Math.sin(a)*inner).toFixed(1)}" stroke="${i%2?c2:(goldSp?'#ffd24a':sc)}" stroke-width=".8"/>`;}s+=`<circle r="10" fill="none" stroke="${goldSp?'#ffd24a':sc}" stroke-width="2.4"/><circle r="10" fill="none" stroke="#000" stroke-width=".6"/>`;}
  /* Star: one bold, solid five-point star filling the rim face. */
  else if(p.stern.v==='Star'){const pt=f=>Array.from({length:10},(_,j)=>{const a=j/10*Math.PI*2,r=(j%2?inner*.38:inner-1)*f;return `${(Math.cos(a)*r).toFixed(1)},${(Math.sin(a)*r).toFixed(1)}`;}).join(' ');s+=`<polygon points="${pt(1)}" fill="${goldSp?'#ffd24a':sc}" stroke="#000" stroke-width="1.6" stroke-linejoin="round"/><polygon points="${pt(.62)}" fill="none" stroke="#000" stroke-opacity=".35" stroke-width="1" stroke-linejoin="round"/>`;}
  else{for(let i=0;i<12;i++){const a=i/12*Math.PI*2,b=a+2.2;s+=`<line x1="${(Math.cos(a)*inner).toFixed(1)}" y1="${(Math.sin(a)*inner).toFixed(1)}" x2="${(Math.cos(b)*inner).toFixed(1)}" y2="${(Math.sin(b)*inner).toFixed(1)}" stroke="${goldSp?'#ffd24a':sc}" stroke-width="1.6"/>`;}}
  if(tipGem){const n=p.stern.v==='Star'?5:8;for(let i=0;i<n;i++){const a=i/n*Math.PI*2+(p.stern.v==='Wire'?.5:0);s+=gem(Math.cos(a)*(inner-3),Math.sin(a)*(inner-3),2.2,GEMS[i%5]);}}
  // lip: ice (tier 3) or rainbow jewels (tier 4)
  if(T('lippe')>=3){const n=16;for(let i=0;i<n;i++){const a=i/n*Math.PI*2;s+=gem(Math.cos(a)*(R-lip/2),Math.sin(a)*(R-lip/2),Math.max(1.6,lip/2.6),T('lippe')>=4?GEMS[i%GEMS.length]:'#eafaff');}}
  // cap
  const capR=p.cap.v==='Spinner'?8:6.5;
  if(p.cap.v==='Spinner'){for(let i=0;i<3;i++){const a=i/3*Math.PI*2;s+=`<path d="M0 0L${(Math.cos(a)*inner*.85).toFixed(1)} ${(Math.sin(a)*inner*.85).toFixed(1)}L${(Math.cos(a+.35)*inner*.7).toFixed(1)} ${(Math.sin(a+.35)*inner*.7).toFixed(1)}Z" fill="${T('cap')>=3?'#ffd24a':'#e8e8e8'}" stroke="#000" stroke-width="1"/>`;}}
  s+=`<circle r="${capR}" fill="${T('cap')>=3?'#f4b400':fill}" stroke="#000" stroke-width="1.2"/>`;
  if(T('cap')>=4){ // the Pimp-Cup emblem with a big ruby
    s+=`<path d="M-4 -4H4Q4 1 0 1.6Q-4 1 -4 -4Z" fill="#fff3b0" stroke="#000" stroke-width=".5"/><rect x="-.7" y="1.6" width="1.4" height="2.2" fill="#fff3b0"/><rect x="-2.6" y="3.6" width="5.2" height="1.2" fill="#fff3b0"/>${gem(0,-2,1.4,GEMS[0])}`;
    for(let i=0;i<8;i++){const a=i/8*Math.PI*2;s+=gem(Math.cos(a)*(capR+2),Math.sin(a)*(capR+2),1.3,GEMS[i%5]);}
  }else if(T('cap')>=3){for(let i=0;i<8;i++){const a=i/8*Math.PI*2;s+=gem(Math.cos(a)*(capR+1.5),Math.sin(a)*(capR+1.5),1.2,'#eafaff');}}
  else{s+=`<text y="2.2" font-size="6" text-anchor="middle" font-family="Impact" fill="#000">${p.cap.v==='Spinner'?'':'P'}</text>`;}
  // rust for junk parts
  if(!hid&&SK.some(k=>p[k].tier===0)){[[-14,10,4],[12,-16,3],[18,12,3.5],[-10,-18,2.5]].forEach(([x,y,r])=>s+=`<circle cx="${x}" cy="${y}" r="${r}" fill="#8b4513" opacity=".75"/>`);}
  return s;
}
function rimSVG(p,px=70,id=''){
  const hid=SK.some(k=>p[k].hidden), q=Math.min(...SK.map(k=>p[k].hidden?1:p[k].tier));
  let sp='';
  if(!hid&&q>=3){sp=spark(-30,-34,7,0)+spark(34,-20,6,.4)+spark(28,32,7,.8)+(q>=4?spark(-36,26,8,.2,'#ffe3f4')+spark(0,-46,6,.6,'#e3f0ff'):'');}
  return `<svg viewBox="-50 -50 100 100" width="${px}" height="${px}" ${id?`id="${id}"`:''}><g class="rot">${rimInner(p)}</g>${sp}${hid?'<circle r="48" fill="#777" opacity=".55"/><text y="12" font-size="34" text-anchor="middle" font-family="Impact" fill="#fff" stroke="#000" stroke-width="1.5">?</text>':''}</svg>`;
}
/* One part on its own, drawn so you see at a glance what it is (in crates and at the dealer):
   Stern = the spokes, Lippe = the lip band, Nabendeckel = a big hub cap, Finish = a paint swatch, Größe = the number.
   Rust spots on Schrott, sparkles from Bling up, like the full rim. */
function partIcon(p,px=70){
  if(p.hidden||p.slot==='stern')return rimSVG(withPH({[p.slot]:p}),px);
  const k=p.slot,v=p.v,T=p.tier,tire='<circle r="48" fill="#1d1d1d"/><circle r="44" fill="none" stroke="#3a3a3a" stroke-width="2" stroke-dasharray="3 4"/>';
  let g='';
  if(k==='lippe'){const w={'Flach':5,'Tief':11,'Bodenlos':18}[v]||8;
    g=tire+`<circle r="38" fill="#2b2b2b" stroke="#000" stroke-width="1.5"/><circle r="${38-w/2}" fill="none" stroke="#ffd23f" stroke-width="${w}"/><circle r="38" fill="none" stroke="#000" stroke-width="1.5"/><circle r="${38-w}" fill="none" stroke="#000" stroke-width="1.5"/><path d="M${-38} 0h${w}" stroke="#ff3fa4" stroke-width="2.5"/>`;}
  else if(k==='cap'){g=`<circle r="44" fill="#c9d1d6" stroke="#000" stroke-width="2"/><circle r="34" fill="#eef3f6" stroke="#000" stroke-width="1.5"/>`+
    (v==='Spinner'?[0,1,2].map(i=>`<path transform="rotate(${i*120})" d="M0 -6Q22 -30 36 -14Q20 -18 6 0Z" fill="#ffd23f" stroke="#000" stroke-width="1.5"/>`).join('')+'<circle r="8" fill="#555" stroke="#000" stroke-width="1.5"/>'
     :'<text y="13" font-size="38" text-anchor="middle" font-family="Luckiest Guy,Impact" fill="#e0218a" stroke="#000" stroke-width="1.5">P</text>');}
  else if(k==='finish'){const c=FIN[v]||'#ccc';g=`<circle r="44" fill="${c}" stroke="#000" stroke-width="2"/><path d="M-30 -14A33 33 0 0 1 -6 -32" stroke="#fff" stroke-width="7" stroke-linecap="round" fill="none" opacity=".75"/><circle cx="22" cy="20" r="5" fill="#fff" opacity=".5"/>`;}
  else if(k==='size'){const r={'13"':26,'18"':34,'26"':44}[v]||34;g=`<circle r="${r}" fill="none" stroke="#1d1d1d" stroke-width="9"/><text y="11" font-size="${v==='26"'?30:28}" text-anchor="middle" font-family="Luckiest Guy,Impact" fill="#1d1d1d">${v}</text>`;}
  if(T===0)g+='<circle cx="-22" cy="18" r="6" fill="#8b4513" opacity=".8"/><circle cx="24" cy="-16" r="4.5" fill="#8b4513" opacity=".75"/><circle cx="10" cy="28" r="3" fill="#8b4513" opacity=".7"/>';
  const sp=T>=3?spark(-30,-34,7,0)+spark(34,-20,6,.4)+(T>=4?spark(-36,26,8,.2,'#ffe3f4'):''):'';
  return `<svg viewBox="-50 -50 100 100" width="${px}" height="${px}">${g}${sp}</svg>`;}
/* The car gets hotter with the rim tier, like the concept stages: rusty primer -> paint -> chrome+whitewalls -> candy+flames+neon -> gold+gems+cup.
   Pistons sit behind the body: they only show when the hydraulics lift the body off the wheels. */
const CARSH={
 og:{shape:'M14 90L14 76Q15 67 30 65L104 61L126 39Q131 35 140 35L206 35Q214 35 220 41L244 61L310 64Q325 66 326 77L326 90Q326 98 317 98L23 98Q14 98 14 90Z',
  win:'<path d="M135 41L151 40L151 59L116 60Z" fill="#9fd3ff" stroke="#000" stroke-width="2"/><path d="M158 40L205 40Q212 40 217 46L232 59L158 59Z" fill="#9fd3ff" stroke="#000" stroke-width="2"/><path d="M164 44L178 44L168 56M124 56L136 44" stroke="#fff" stroke-width="2.2" fill="none" opacity=".8"/>',ws:.37,wy:102,lift:0,ar:19},
 /* Cabrio: the og body without a roof: flat beltline, raked windshield, bench seats and wheel in the open */
 cabrio:{roofless:true,shape:'M14 90L14 76Q15 67 30 65L104 61L244 61L310 64Q325 66 326 77L326 90Q326 98 317 98L23 98Q14 98 14 90Z',
  win:'<path d="M120 61L120 44Q120 39 125 39L143 39Q148 39 148 44L148 61Z" fill="#f4e6d0" stroke="#000" stroke-width="2"/><path d="M176 61L176 44Q176 39 181 39L197 39Q202 39 202 44L202 61Z" fill="#f4e6d0" stroke="#000" stroke-width="2"/><path d="M124 46L144 46M124 52L144 52M180 46L198 46M180 52L198 52" stroke="#c9b28f" stroke-width="1.6"/><ellipse cx="214" cy="54" rx="4" ry="9" fill="none" stroke="#000" stroke-width="2.6" transform="rotate(20 214 54)"/><path d="M244 61L226 36L221 36L236 61Z" fill="#9fd3ff" stroke="#000" stroke-width="2" stroke-linejoin="round"/><path d="M237 56L227 41" stroke="#fff" stroke-width="2" opacity=".8"/>',ws:.37,wy:102,lift:0,ar:19},
 /* Riesen-Donk: tall boxy 80s sedan, lifted high on big wheels */
 donk:{shape:'M16 88L16 64Q16 56 26 56L100 54L116 26Q119 22 126 22L224 22Q231 22 234 26L252 54L314 56Q324 56 324 64L324 88Q324 96 316 96L24 96Q16 96 16 88Z',
  win:'<path d="M124 28L166 28L166 51L108 52Z" fill="#9fd3ff" stroke="#000" stroke-width="2"/><path d="M172 28L224 28L240 51L172 51Z" fill="#9fd3ff" stroke="#000" stroke-width="2"/><path d="M180 33L194 33L184 47M122 47L134 33" stroke="#fff" stroke-width="2.2" fill="none" opacity=".8"/>',ws:.5,wy:96,lift:-18,ar:22},
 /* Tiefer Kompakter: short hatchback, slammed */
 tuner:{shape:'M24 90L24 70Q26 56 46 46L80 32Q85 30 92 30L194 32Q204 33 212 40L246 61L306 64Q320 66 320 76L320 90Q320 98 312 98L32 98Q24 98 24 90Z',
  win:'<path d="M90 36L140 36L140 58L62 58Q70 46 90 36Z" fill="#9fd3ff" stroke="#000" stroke-width="2"/><path d="M146 36L194 37Q202 38 208 44L224 58L146 58Z" fill="#9fd3ff" stroke="#000" stroke-width="2"/><path d="M156 41L170 41L160 54M84 54L100 40" stroke="#fff" stroke-width="2.2" fill="none" opacity=".8"/>',ws:.34,wy:104,lift:5,ar:18}};
/* Hydraulics as a telescope: the fat cylinder stands on the axle, the chrome rod with its red coil hangs from the body.
   At rest the body and wheel hide both; when the body tips up (up to ~48 px at the far end) the rod slides out of the cylinder,
   so you see what lifts the car instead of a body floating over its wheels. */
/* Cylinder top stays at axle −32: that is below the hood/trunk line of every body (lowest: Tuner at ~67), so at rest nothing pokes out.
   The rod (axle −30 … +16) hangs from the body; at the full 48 px tip its lower end just reaches the cylinder top. */
const PISTON_CYL=(x,wy)=>`<g><rect x="${x-12}" y="${wy-32}" width="24" height="34" rx="4" fill="#3a3f44" stroke="#000" stroke-width="2.4"/><rect x="${x-8}" y="${wy-30}" width="5" height="30" fill="#9aa4ab" opacity=".7"/>${[wy-28,wy-12].map(y=>`<rect x="${x-13.5}" y="${y}" width="27" height="5" rx="2" fill="#e0201b" stroke="#000" stroke-width="1.4"/>`).join('')}</g>`;
const PISTON_ROD=(x,wy)=>`<g><rect x="${x-6}" y="${wy-30}" width="12" height="46" rx="4" fill="#eef3f6" stroke="#000" stroke-width="2"/><path d="M${x-2.5} ${wy-28}v40" stroke="#fff" stroke-width="2.6"/><polyline points="${Array.from({length:9},(_,i)=>`${x+(i%2?12:-12)},${wy-30+i*5}`).join(' ')}" fill="none" stroke="#ff3b30" stroke-width="3.6" stroke-linejoin="round"/></g>`;
/* Paint jobs for Bling and Legendär cars: neon glows, flake sparkles like real metal-flake lowriders.
   hi = the colour of the flakes. Each customer brings one (c.paint); older saves without it keep the type's candy/gold. */
const PAINTS={neonpink:{n:'Neon-Pink',c:'#ff1fb4',neon:1,flames:1},neongreen:{n:'Neon-Grün',c:'#3dff3a',neon:1},neonorange:{n:'Neon-Orange',c:'#ff7a00',neon:1},
 elektro:{n:'Elektro-Blau',c:'#18a8ff',neon:1,flames:1},lila:{n:'Lila Flake',c:'#b493ff',flake:1,hi:'#ffffff'},purple:{n:'Purple Flake',c:'#6a1fb8',flake:1,hi:'#e9d4ff'},
 rose:{n:'Rosé Flake',c:'#ff86c8',flake:1,hi:'#ffffff'},teal:{n:'Teal Flake',c:'#12b3a8',flake:1,hi:'#e6fffd'},gold:{n:'Gold Flake',c:'#f2b10a',flake:1,hi:'#fffbe0'}};
let PAINTN=0;
function carSVG(type,lv,rim,id='',pj,ex){
  const blk=type==='sterling',T=TYPES[type]||TYPES.og,SH=blk?CARSH.og:CARSH[type]||CARSH.og; lv=clamp(lv,0,4);
  const PJ=!blk&&lv>=3&&PAINTS[pj]||null; /* the customer's paint job shows once the car is Bling or better */
  const paint=blk?'#1d1d24':lv===0?'#8a8378':lv<=2?T.col:PJ?PJ.c:lv===3?T.candy:'#f2b10a', chrome=lv>=2||blk, cr='#eef3f6';
  const wheel=(x,cls)=>`<g class="${cls}"><g transform="translate(${x} ${SH.wy}) scale(${SH.ws})">${rim?`<g class="rot">${rimInner(rim)}</g>`:`<g class="rot"><circle r="48" fill="#1d1d1d"/><circle r="29" fill="${lv===0&&!blk?'#7a6a58':'#9aa2a6'}" stroke="#000" stroke-width="2.5"/>${[0,1,2,3,4].map(i=>{const a=i/5*6.283;return `<circle cx="${(Math.cos(a)*15).toFixed(1)}" cy="${(Math.sin(a)*15).toFixed(1)}" r="2.6" fill="#333"/>`;}).join('')}<circle r="9" fill="#555" stroke="#000" stroke-width="1.5"/>${blk?'':'<circle cx="-12" cy="14" r="6" fill="#8b4513" opacity=".8"/><circle cx="16" cy="-10" r="4.5" fill="#8b4513" opacity=".75"/><circle cx="6" cy="20" r="3" fill="#8b4513" opacity=".7"/><path d="M-26 -6q4 -8 10 -6" stroke="#000" stroke-width="1.5" fill="none" opacity=".5"/>'}</g>`}${chrome?'<circle r="44" fill="none" stroke="#f6f6f6" stroke-width="6"/>':''}</g></g>`;
  let body=`<path d="${SH.shape}" fill="${paint}" stroke="#000" stroke-width="3.5" stroke-linejoin="round"${PJ&&PJ.neon?` style="filter:drop-shadow(0 0 5px ${PJ.c}) drop-shadow(0 0 10px ${PJ.c})"`:''}/>`;
  if(PJ&&PJ.flake){const n=++PAINTN; /* metal flake: a fine dot pattern plus a top-down sheen, clipped to the body shape */
    body+=`<defs><pattern id="fk${n}" width="6" height="6" patternUnits="userSpaceOnUse"><circle cx="1.2" cy="1.6" r=".75" fill="${PJ.hi}" opacity=".85"/><circle cx="4.4" cy="4.6" r=".6" fill="${PJ.hi}" opacity=".6"/><circle cx="4.6" cy="1" r=".4" fill="#fff" opacity=".9"/><circle cx="2" cy="4.8" r=".35" fill="#000" opacity=".2"/></pattern><linearGradient id="sh${n}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff" stop-opacity=".55"/><stop offset=".4" stop-color="#fff" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity=".28"/></linearGradient></defs><path d="${SH.shape}" fill="url(#fk${n})"/><path d="${SH.shape}" fill="url(#sh${n})"/><path d="${SH.shape}" fill="none" stroke="#000" stroke-width="3.5" stroke-linejoin="round"/>`;} /* outline again on top of the flakes */
  if(lv===0&&!blk) body+=`<path d="M156 63L234 64L236 95L156 95Z" fill="#b0a99c"/><path d="M58 74q6-6 13 0t10 4q-8 7-14 2t-9-6z" fill="#8b4513" opacity=".75"/><circle cx="252" cy="72" r="5" fill="#8b4513" opacity=".7"/><circle cx="294" cy="83" r="3.5" fill="#8b4513" opacity=".7"/><circle cx="112" cy="86" r="4" fill="#8b4513" opacity=".6"/>`;
  if(lv===3&&!blk&&(!PJ||PJ.flames)) body+=`<path d="M323 68L323 93L250 93Q228 91 206 86Q230 83 242 79Q218 77 196 70Q226 69 244 71Q228 62 214 55Q250 60 270 66Z" fill="#ff7a00" stroke="#000" stroke-width="2" stroke-linejoin="round"/><path d="M321 72L321 90L254 90Q238 88 224 85Q244 82 252 78Q234 76 220 72Q242 71 256 73Q246 66 238 62Q262 66 276 71Z" fill="#ffd400"/>`;
  if(lv===4&&!blk){for(let i=0;i<26;i++)body+=`<circle cx="${30+(i*53)%285}" cy="${68+(i*17)%26}" r="1.1" fill="#fff8d0"/>`;}
  body+=`<path d="M16 84L324 84L324 90Q324 96 317 96L23 96Q16 96 16 90Z" fill="#000" opacity=".16"/>`;
  body+=[82,258].map(x=>`<path d="M${x-SH.ar} 98A${SH.ar} ${SH.ar} 0 0 1 ${x+SH.ar} 98Z" fill="#141414" stroke="#000" stroke-width="2"/>`).join('');
  body+=SH.win;
  if(blk){const n=++PAINTN;body+=`<defs><clipPath id="st${n}"><rect x="150" y="39" width="60" height="22"/></clipPath></defs><g clip-path="url(#st${n})"><image href="art/sterling_smug.webp" x="138" y="39" width="84" height="105" preserveAspectRatio="xMidYMin meet"/></g>`;} /* he drives his own car, so he is not in the crowd on his turn (.rivturn) */
  body+=`<path d="M154 62L154 95M236 64L238 95" stroke="#000" stroke-width="1.4" opacity=".55"/><rect x="140" y="67" width="9" height="2.6" rx="1" fill="#ddd" stroke="#000" stroke-width=".8"/>`;
  body+=`<rect x="14" y="70" width="6" height="9" rx="1.5" fill="#e0201b" stroke="#000" stroke-width="1"/><circle cx="321" cy="73" r="4" fill="#fff6c2" stroke="#000" stroke-width="1.2"/>`;
  if(chrome) body+=`<path d="M30 77L310 77" stroke="#000" stroke-width="5" stroke-linecap="round"/><path d="M30 77L310 77" stroke="${cr}" stroke-width="2.6" stroke-linecap="round"/><path d="M58 66L40 24" stroke="#000" stroke-width="1.6"/>`;
  if(lv===4&&!blk){for(let i=0;i<12;i++)body+=gem(118+i*14,84,2.6,GEMS[i%GEMS.length]);body+=accSVG(ex&&ex.acc);}
  const bc=chrome?cr:'#7d7a74';
  body+=`<rect x="8" y="86" width="22" height="7" rx="3" fill="${bc}" stroke="#000" stroke-width="1.5"/><rect x="310" y="86" width="24" height="7" rx="3" fill="${bc}" stroke="#000" stroke-width="1.5"/>`;
  body+=`<path d="M32 69L104 65M246 65L308 68${SH.roofless?'':'M142 38L204 38'}" stroke="#fff" stroke-width="2.4" stroke-linecap="round" opacity="${chrome?.8:.3}"/>`;
  if(lv===4&&!blk) body+=spark(60,52,8,0)+spark(200,22,9,.4)+spark(300,34,7,.8)+spark(120,28,6,.2);
  /* VIP cars: everything a lowrider can wear. Gold pinstripe, a gold chain on the mirror, a VIP plate, double underglow */
  const vip=ex&&ex.vip&&!blk;
  if(vip) body+=`<path d="M34 73Q170 66 306 73" fill="none" stroke="#000" stroke-width="4.6"/><path d="M34 73Q170 66 306 73" fill="none" stroke="#ffd23f" stroke-width="2.4"/><path d="M40 80Q170 74 300 80" fill="none" stroke="#ffd23f" stroke-width="1.2" stroke-dasharray="6 4"/>`
    +`<path d="M236 52q-6 14 2 22q8 -8 2 -22" fill="none" stroke="#ffd23f" stroke-width="2.2"/><circle cx="240" cy="75" r="3.4" fill="#ffd23f" stroke="#000" stroke-width="1"/>`
    +`<rect x="312" y="74" width="22" height="11" rx="2" fill="#fff" stroke="#000" stroke-width="1.6"/><text x="323" y="83" font-size="8" font-weight="bold" text-anchor="middle" font-family="Impact,sans-serif" fill="#d4148a">VIP</text>`;
  /* show cars of the Bounce-Off: ours in gold, Sterling's in white gold with a spoiler and far too much self-confidence */
  const show=blk?{a:'#f4e3a1',b:'#ff2b4e',t:'LUX 1'}:ex&&ex.fam?{a:'#ffd23f',b:'#00e5ff',t:'POPS'}:null;
  if(show){body+=`<path d="M34 72Q170 64 306 72" fill="none" stroke="#000" stroke-width="4.2"/><path d="M34 72Q170 64 306 72" fill="none" stroke="${show.a}" stroke-width="2.2"/><path d="M40 82Q170 88 300 82" fill="none" stroke="${show.b}" stroke-width="1.8" stroke-dasharray="10 5"/>`
    +`<rect x="306" y="75" width="31" height="12" rx="2" fill="#fff" stroke="#000" stroke-width="1.6"/><text x="321.5" y="84.4" font-size="9" font-weight="bold" text-anchor="middle" font-family="Impact,sans-serif" fill="#111">${show.t}</text>`
    +`<path d="M236 50q-5 10 1 17" fill="none" stroke="${show.a}" stroke-width="1.8"/>`+spark(64,60,7,.2)+spark(200,32,7,.9)+spark(300,66,6,1.5);
    if(blk)body+=`<path d="M22 66L18 50L62 47L60 53L30 56L33 65Z" fill="#1d1d24" stroke="#000" stroke-width="2.5" stroke-linejoin="round"/><path d="M20 51L61 48.5" stroke="${show.a}" stroke-width="2.4" stroke-linecap="round"/>`+accSVG(hoodAcc('rival'))
      +[0,1,2].map(i=>`<text x="${118+i*62}" y="80" font-size="9" font-weight="bold" font-family="Impact,sans-serif" fill="${show.a}">$</text>`).join('');
    else if(lv<4)body+=accSVG(ex.acc);}
  const gc=blk?'#ff2b4e':PJ?PJ.c:lv>=4?'#ff3fa4':'#e040fb';
  const glow=lv>=3?`<ellipse class="glow" cx="170" cy="119" rx="150" ry="9" fill="${gc}"/>${vip?`<ellipse class="glow" cx="170" cy="121" rx="170" ry="13" fill="${gc==='#ff3fa4'?'#00e5ff':'#ff3fa4'}" opacity=".55" style="animation-delay:.6s"/>`:''}`:'';
  if(PJ&&PJ.flake) body+=spark(70,72,6,.1)+spark(150,70,5,.7)+spark(232,74,6,1.3)+spark(296,72,5,.4); /* flakes catch the light */
  return `<svg class="carsvg lv${blk?0:lv}" viewBox="0 0 340 135" data-wy="${SH.wy}" ${id?`id="${id}"`:''} style="width:100%;overflow:visible"><ellipse cx="170" cy="120" rx="158" ry="6" fill="#000" opacity=".18"/>${glow}${[82,258].map((x,i)=>`<g class="cyl${i?'f':'r'}">${PISTON_CYL(x,SH.wy)}</g>`).join('')}<g class="body">${[82,258].map(x=>PISTON_ROD(x,SH.wy)).join('')}${SH.lift?`<g transform="translate(0 ${SH.lift})">${body}</g>`:body}</g>${wheel(82,'wr')}${wheel(258,'wf')}</svg>`;
}
const partLabel=p=>`${p.v} · <span class="tier" style="color:${p.hidden?'#555':TCOL[p.tier]}">${p.hidden?'???':TIERS[p.tier]}</span>`;
/* What parts and sets are worth outside a haggle. The dealer buys loose parts back cheap (Pops' Keller parts: nothing).
   Whole sets only go to customers: the shop window is for the Pimp-Cup alone. */
const ANKAUF=[10,20,45,90,180]; /* about 40 % of the dealer's price: selling a spare part is a real option */
const partSell=p=>p.keller?0:ANKAUF[p.tier];
const hotSet=()=>{const h=new Set();todaysOrders().forEach(o=>Object.entries(wishSlots(o.wish)).forEach(([k,v])=>h.add(k+':'+v)));return h;};
const qLabel=set=>setKnown(set)?`<span class="tier" style="color:${TCOL[setQ(set)]}">${TIERS[setQ(set)]}</span>`:'<span class="tier">???</span>';

/* ---------- bubbles / fx / modal ---------- */
const GF=[[/\bDer (schwitzt|zahlt|kommt)/g,'Die $1'],[/\bder zahlt/g,'die zahlt'],[/weg ist er\b/g,'weg ist sie'],[/Erzähl ihm/g,'Erzähl ihr']];
function say(who,t,mood){if(S.phase==='customer'&&S.customer&&S.customer.fem)GF.forEach(([a,b])=>t=t.replace(a,b));S.bubbles[who]=t;(S.moods=S.moods||{})[who]=mood||(who==='pops'?moodOf(t):pick(['talk','talk','smug','hyped']));if(document.getElementById('game'))renderSides();}
function crewSay(){const h=SK&&Object.keys(CREW).filter(k=>S.crew[k]);if(h.length&&Math.random()<.6){const k=pick(h);say(k,pick(CREW[k].lines));}}
function fx(t,c){const d=document.createElement('div');d.className='fx';d.textContent=t;if(c)d.style.color=c;document.body.appendChild(d);setTimeout(()=>d.remove(),1300);}
function modal(html,btns){play('whoosh');sctok++;$('#modal').classList.remove('story','cops');$('#mbox').classList.remove('rollbox','pausebox');$('#mbox').onclick=null;$('#mbox').innerHTML=`<div class="mscroll">${html}</div>`+(btns.length?`<div class="row" style="margin-top:14px">${btns.map((b,i)=>`<button class="${b.cls||''}" data-mb="${i}">${b.label}</button>`).join('')}</div>`:'');$('#modal').hidden=false;
  $('#mbox').querySelectorAll('[data-mb]').forEach(el=>el.onclick=()=>{$('#modal').hidden=true;btns[+el.dataset.mb].fn&&btns[+el.dataset.mb].fn();if($('#modal').hidden&&QUEUE.length)QUEUE.shift()();});}
const QUEUE=[];
/* ---- Feedback: same Cloudflare server and database as Energiewende, marked source "felgen-trader".
   One id per message: a retry after a failure sends the same id and the server stores it only once;
   a second click while sending joins the running request. The text stays until the server said ok. */
const FB_URL='https://energiewende-feedback.henrikeloe.workers.dev';
const FB_CATS=[{k:'idea',l:'💡 Idee',h:'Was würde das Spiel besser machen?'},{k:'bug',l:'🐛 Fehler',h:'Etwas geht nicht oder sieht falsch aus'},{k:'balance',l:'⚖️ Zu leicht / zu schwer',h:'Geld, Preise, Kunden, Tempo'}];
const FB={cat:'',text:'',id:'',idFor:'',busy:null,state:'idle',msg:''};
/* The claude.ai preview may not talk to other servers; only the website (GitHub Pages) and the local dev server can. */
const fbOnline=()=>/^(127\.0\.0\.1|localhost)$/.test(location.hostname)||location.hostname.endsWith('github.io');
const fbChars=t=>[...t].length;
const fbBlock=()=>!FB.cat?'Wähl oben, worum es geht.':fbChars(FB.text.trim())<3?'Schreib ein paar Worte.':fbChars(FB.text)>2000?`Zu lang: höchstens 2000 Zeichen (jetzt ${fbChars(FB.text)}).`:'';
function fbSend(){
  if(FB.busy)return FB.busy;
  if(fbBlock())return Promise.resolve();
  const m=JSON.stringify([FB.cat,FB.text]);
  if(!FB.id||FB.idFor!==m){FB.id=[...crypto.getRandomValues(new Uint8Array(16))].map(b=>b.toString(16).padStart(2,'0')).join('');FB.idFor=m;}
  const body=JSON.stringify({id:FB.id,category:FB.cat,text:FB.text.trim(),source:'felgen-trader',day:S?Math.min(99,(S.week-1)*5+Math.min(S.day,4)+1):1,mode:'',version:(S?`W${S.week} ${(DAYS[S.day]||'Sa').slice(0,2)} ${S.phase}`:'Hauptmenü').slice(0,20)});
  FB.state='sending';
  const ctrl=new AbortController(),tm=setTimeout(()=>ctrl.abort(),15000);
  FB.busy=fetch(FB_URL,{method:'POST',headers:{'Content-Type':'application/json'},body,signal:ctrl.signal}).then(async r=>{
    if(r.status===200){FB.id='';FB.idFor='';FB.text='';FB.cat='';FB.state='sent';play('cash');return;} /* stored: only now forget text and id */
    let why='Fehler '+r.status;try{why=(await r.json()).error||why;}catch(e){}
    FB.state='err';FB.msg=r.status===429?'Gerade zu viele Nachrichten. Warte kurz, dein Text bleibt hier.':'Der Server hat abgelehnt: '+why;
  }).catch(()=>{FB.state='err';FB.msg='Keine Verbindung. Dein Text bleibt hier, versuch es gleich nochmal.';})
   .finally(()=>{clearTimeout(tm);FB.busy=null;fbPaint();});
  fbPaint();
  return FB.busy;
}
function fbPaint(){
  const box=$('#mbox .fbox');if(!box)return;
  box.querySelectorAll('.fbcat').forEach(b=>b.classList.toggle('on',b.dataset.k===FB.cat));
  const ta=box.querySelector('textarea');if(ta&&ta.value!==FB.text)ta.value=FB.text;
  const why=fbBlock(),line=box.querySelector('.fbline'),go=box.querySelector('.fbgo');
  const [t,col]=FB.busy?['Wird gesendet …','#555']:FB.state==='sent'&&!FB.text?['✅ Danke! Dein Feedback ist angekommen.','#1f7a3f']:FB.state==='err'?[FB.msg,'#b3261e']:why?[why,'#777']:[`${fbChars(FB.text)} / 2000 Zeichen`,'#777'];
  line.textContent=t;line.style.color=col;go.disabled=!!why||!!FB.busy;go.textContent=FB.busy?'Sendet …':'Abschicken!';
}
function feedback(){
  if(FB.state!=='err'&&!FB.busy)FB.state='idle';
  modal(`<h2 style="margin-top:0">💬 Feedback an die Crew</h2>${fbOnline()?`<div class="fbox">
    <p style="margin:0 0 8px">Was ist dir aufgefallen? Wir lesen jede Nachricht. Mitgeschickt wird nur, wo du im Spiel bist (Woche, Tag), nichts Persönliches.</p>
    <div class="fbcats">${FB_CATS.map(c=>`<button class="fbcat" data-k="${c.k}" title="${c.h}">${c.l}</button>`).join('')}</div>
    <textarea maxlength="2400" rows="5" placeholder="Zum Beispiel: Am Mittwoch wollte der Donk-Fahrer 26 Zoll, aber der Händler hatte nie welche."></textarea>
    <div class="fbline"></div>
    <div class="row" style="justify-content:flex-end;gap:8px;margin-top:8px"><button class="ghost fbclose">Schließen</button><button class="go fbgo">Abschicken!</button></div></div>`
   :`<p>Hier in der Claude-Vorschau darf das Spiel leider nichts verschicken. Feedback geht in der <b>Website-Version</b> des Spiels.</p><div class="row" style="justify-content:flex-end"><button class="go fbclose">Okay</button></div>`}`,[]);
  const box=$('#mbox');
  box.querySelector('.fbclose').onclick=()=>{$('#modal').hidden=true;if(QUEUE.length)QUEUE.shift()();};
  if(!fbOnline())return;
  box.querySelectorAll('.fbcat').forEach(b=>b.onclick=()=>{FB.cat=b.dataset.k;if(FB.state!=='err')FB.state='idle';play('clonk');fbPaint();});
  const ta=box.querySelector('textarea');ta.oninput=()=>{FB.text=ta.value;if(FB.state==='sent')FB.state='idle';fbPaint();};
  box.querySelector('.fbgo').onclick=()=>fbSend();
  fbPaint();setTimeout(()=>ta.focus(),50);
}
const rcost=r=>r.k==='cust'?r.cost+2*(S.kumpelN||0):r.cost;
const RSHOP=[{k:'cust',n:'Ein Kumpel mehr',t:'Morgen kommt ein Kunde extra. Wird jedes Mal teurer.',cost:4,once:true},{k:'disc',n:'Händler-Rabatt',t:'Morgen ist beim Händler alles 30 % billiger.',cost:2,once:true},{k:'kiste',n:'Pops’ Geheimkiste',t:'Eine Jumbo-Kiste, sofort und gratis.',cost:6}]; // scenes waiting until the open window is closed

/* ---------- story scenes: comic panels with figures, caption boxes and speech bubbles ---------- */
const SPK={pops:'POPS',du:'DU',sterling:'STERLING LUX',keke:'KEKE',mo:'MO',cleo:'CLEO',ivy:'IVY',bulle:'WACHTMEISTER KLÜNGEL',azubi:'AZUBI KNÖLLCHEN',vermieter:'VERMIETER'}; /* the landlord has no figure, only a voice */
const FIGKEY={du:'spin',keke:'cousine',mo:'promoter',cleo:'airbrush',ivy:'schrauberin'};
/* A story scene plays like a comic: the figures stand on top, then the captions and speech bubbles pop in one after another.
   Each line can change faces: [who, text, {who:mood,...}]. Tapping the scene shows the next bubble at once; the buttons appear after the last one. */
/* P5: typing effect. Text appears letter by letter (short pause after . ! ?); a tap on it finishes it at once.
   Bot and text mode, and reduced motion, show it whole. TYPED remembers what each bubble already showed, so a re-render doesn't retype it. */
const TYPED={};
function typeIn(el,ms=22,onDone){const nodes=[],w=document.createTreeWalker(el,NodeFilter.SHOW_TEXT,{acceptNode:n=>n.parentElement&&n.parentElement.closest('.notype')?NodeFilter.FILTER_REJECT:NodeFilter.FILTER_ACCEPT});let n;while((n=w.nextNode()))nodes.push([n,n.textContent]);
  let fin=false,ni=0,ci=0,t=null;
  const end=()=>{if(fin)return;fin=true;clearTimeout(t);nodes.forEach(([nd,tx])=>nd.textContent=tx);el.classList.remove('typing');el.removeEventListener('pointerdown',end);onDone&&onDone();};
  if(BOT||ms<=0||matchMedia('(prefers-reduced-motion: reduce)').matches){end();return {finish:end,get done(){return true;}};}
  nodes.forEach(([nd])=>nd.textContent='');el.classList.add('typing');el.addEventListener('pointerdown',end);
  const step=()=>{if(fin)return;if(!el.isConnected){end();return;}while(ni<nodes.length&&ci>=nodes[ni][1].length){ni++;ci=0;}if(ni>=nodes.length){end();return;}
    const [nd,tx]=nodes[ni];ci++;nd.textContent=tx.slice(0,ci);const ch=tx[ci-1];t=setTimeout(step,ch===' '?ms*.5:/[.!?…]/.test(ch)?ms*7:ms);};
  step();return {finish:end,get done(){return fin;}};}
const typeNew=(el,key)=>{if(!el)return;const t=el.textContent;if(!t||TYPED[key]===t)return;TYPED[key]=t;typeIn(el,10);};
let sctok=0;
const SEEN=new Set(); // scene titles already played in this browser session
/* Story pictures: the Pimp-Cup is with whoever holds it (S.cup), Sterling or Pops. */
const withCup=(who,img)=>who===(S.cup==='you'?'pops':'sterling')?`<span class="hascup ${who}">${img}<i class="hc">${cupSVG(40)}</i></span>`:img;
function scene(title,figs,lines,btns){
  figs=[...figs].sort((a,b)=>(b[0]==='du')-(a[0]==='du'));
  const ids=figs.map(f=>f[0]),cur={};
  const look={};figs.forEach(([w],k)=>look[w]=k===0?'R':'L');
  const im=(w,m)=>{const src=figSrc(FIGKEY[w]||w,m);return `<img id="scf-${w}" class="${mir(src,look[w]).trim()}" src="${src}" alt="">`;};
  figs.forEach(([w,m])=>cur[w]=m);
  const side=w=>{const k=ids.indexOf(w);return k<0?'':k===0?'':k===ids.length-1?'r':'c';};
  const all=lines.map(([w,t],k)=>w?`<div class="sc-say sc-l ${side(w)} ${w==='sterling'?'s':''}" id="scl-${k}"><b class="notype">${SPK[w]||w.toUpperCase()}:</b> ${t}</div>`:`<div class="sc-cap sc-l" id="scl-${k}">${t}</div>`).join('');
  modal(`<h2>${title}</h2><div class="sc-figs">${figs.map(([w,m],k)=>/Pimp-Cup$/.test(title)?im(w,m,k):withCup(w,im(w,m,k))).join('')}</div><div id="scbody">${all}</div><p class="muted sc-hint" id="schint">Tippen = schneller</p>`,btns);
  $('#modal').classList.add('story');
  const my=++sctok,box=$('#mbox'),row=box.lastElementChild;row.style.visibility='hidden';
  const setMood=(w,m)=>{const el=$('#scf-'+w);if(!el||cur[w]===m)return;cur[w]=m;const src=figSrc(FIGKEY[w]||w,m);swapPic(el,src,mir(src,look[w]));};
  let i=0,timer=null,typing=null;
  const done=()=>{row.style.visibility='';const h=$('#schint');if(h)h.style.visibility='hidden';box.onclick=null;};
  const show=()=>{if(my!==sctok||$('#modal').hidden)return;clearTimeout(timer);
    if(typing&&!typing.done){typing.finish();return;} /* first tap: finish the line that is still typing */
    if(i>=lines.length){done();return;}
    const k=i++,[w,t,moods]=lines[k];
    if(moods)Object.entries(moods).forEach(([q,m])=>setMood(q,m));
    const el=$('#scl-'+k);el.classList.add('on');play('pop');el.scrollIntoView({block:'nearest',behavior:'smooth'});
    const plain=t.replace(/<[^>]+>/g,'');
    /* the reading pause starts when the line is fully typed */
    typing=typeIn(el,14,()=>{if(my!==sctok)return;clearTimeout(timer);timer=setTimeout(show,i>=lines.length?500:BOT?250:Math.min(2600,Math.max(900,plain.length*16)));});};
  box.onclick=e=>{if(e.target.closest('button'))return;show();};
  /* Coming back to a scene (e.g. from "Wie spielt man?") or reduced motion: everything at once, no replay. */
  if(SEEN.has(title)||matchMedia('(prefers-reduced-motion: reduce)').matches){lines.forEach(([w,t,moods],k)=>{if(moods)Object.entries(moods).forEach(([q,m])=>setMood(q,m));$('#scl-'+k).classList.add('on');});i=lines.length;done();return;}
  SEEN.add(title);setTimeout(show,450+Math.max(0,darkTill-performance.now()));} /* after a night the first line waits until the screen is open again */
/* Akt 2: before the first Bounce-Off. Pops explains why the cup matters. */
function actCup(then){scene('Akt 2: Der Pimp-Cup',[['pops','idle'],['du','idle']],[
  ['','Freitagabend. Pops holt eine Schuhschachtel vom Schrank. Darin: ein Foto von 1994. Pops, jung, mit Schnauzer, neben einem Pokal aus purem Gold.',{pops:'smug'}],
  ['pops','Der Pimp-Cup, Kind. Der Wanderpokal der Straße. Ich hab ihn sieben Jahre in Folge gehalten. Die Front so hoch, die Tauben haben Miete gezahlt.',{pops:'hyped',du:'shock'}],
  ['du','Und wo ist er jetzt?',{du:'think'}],
  ['pops','Bei Sterling Lux. Seit drei Jahren. Gekauft, nicht gehüpft. Seine Jury trägt seine Anzüge.',{pops:'angry'}],
  ['pops','Wer den Cup im Schaufenster hat, zu dem kommen die VIPs. Hol ihn heim. Morgen. Samstag. BOUNCE-OFF.',{pops:'talk'}],
  ['du',`Morgen?! Ich hab ${({2:'zwei',4:'vier',6:'sechs',8:'acht'})[BATT[S.batt].n]} Batterien und ${(()=>{const b=bestSet();return !b?'nicht mal einen fertigen Satz':setQ(b)<=0?'einen Satz aus Schrott':'genau einen Satz'})()}!`,{du:'shock'}],
  ['pops','Ich hatte damals eine Batterie und Mut. Okay, und drei Batterien. Aber vor allem Mut.',{pops:'smug',du:'smug'}]],
  [{label:'Auf zum Bounce-Off!',cls:'go',fn:fromScene(then)}]);}
/* Samstagnacht, week 2: the corrupt police take a share and let Sterling go. The money is already gone (raid()), the scene only tells it. */
function actRaid(){const r=S.raid||{take:0,left:S.cash},n=S.retry?'Sonntagnacht':'Samstagnacht';scene(n+': Die Razzia',[['pops','hyped'],['du','hyped'],['bulle','idle'],['azubi','idle'],['sterling','smug']],[
  ['',n+'. Der Cup glänzt, die Straße feiert. Dann: Blaulicht. Wachtmeister Klüngel steigt aus. Seine Armbanduhr kostet mehr als sein Streifenwagen.',{pops:'shock',du:'shock'}],
  ['bulle','N’Abend. Unerlaubtes Hüpfen. Überhöhte Höhe. Und der Pokal da hat keinen TÜV.',{bulle:'talk',pops:'angry'}],
  ['du','Sterling ist doch auch gehüpft! Er steht genau DA!',{du:'angry',bulle:'idle'}],
  ['bulle','Der Herr Lux? Wo? Ich seh hier keinen Herrn Lux. Der war den ganzen Abend zu Hause.',{bulle:'whistle'}],
  ['sterling','Huhu!',{sterling:'hyped',pops:'angry'}],
  ['azubi','Chef, er winkt aber ...'],
  ['bulle',`Ruhe, Knöllchen. Tüte auf! Für euch macht das ${money(r.take)}. Bar. Quittungen sind leider aus.`,{bulle:'talk',sterling:'smug',du:'shock'}],
  ['',`💸 <b>Die Polizei nimmt ${money(r.take)} mit.</b> In der Kasse bleiben ${money(r.left)}.`,{bulle:'cash',azubi:'cash',pops:'sad',du:'sad'}],
  ['azubi','Ist das ... Beweismaterial, Chef?'],
  ['bulle','Das ist mein neuer Pool, Knöllchen.',{bulle:'laugh',sterling:'cash',du:'angry'}],
  ['pops','Den Cup haben sie uns gelassen, Kind. Den Cup. Und den Respekt. Den Rest holen wir uns zurück.',{pops:'talk',du:'think'}]],
  [{label:'Weiter',cls:'go',fn:fromScene(()=>dark('🌅','Montag','Woche '+S.week,()=>told('raid')))}]);$('#modal').classList.add('cops');}
/* Akt 4, Monday after the raid: the landlord sells, tonight, to whoever has the money. The cup was won (else the game is over), so Sterling is hurt either way. */
function actRace(){const pr=S.house.price,twice=(S.cupStreak||0)>1,gap=pr-S.cash;scene('Akt 4: Wettlauf ums Haus',[['pops','idle'],['du','idle'],['sterling','angry']],[
  ['',twice?'Montag. Sterling Lux steht in der Tür. Er hat Augenringe. Teure Augenringe.':'Montag. Sterling Lux steht in der Tür. In seinem Büro ist jetzt ein Regal leer. Man sieht es ihm an.',{pops:'smug',du:'smug'}],
  ['sterling',twice?'ZWEIMAL. Zweimal habt ihr mich vor der ganzen Straße blamiert. Mein Therapeut hat jetzt selbst einen Therapeuten!':'Ihr habt mir MEINEN Cup weggehüpft. Vor allen Leuten. Meine Mutter war da. Sie hat für EUCH geklatscht!',{sterling:'angry'}],
  ['du','Und dann hast du uns die Bullen auf den Hals gehetzt.',{du:'angry'}],
  ['sterling','Welche Bullen? Ich war den ganzen Abend zu Hause.',{sterling:'smug',pops:'angry'}],
  ['','Hinter ihm schiebt sich der Vermieter rein. Unterm Arm ein Schild: ZU VERKAUFEN.',{pops:'shock',du:'shock'}],
  ['vermieter',`Ich geh in Rente. Mallorca. Das Haus muss weg, und zwar heute. ${money(pr)}. Wer sie mir heute Abend zuerst auf den Tresen legt, kriegt es.`],
  ['sterling',`Dann wird das hier meine Mall. ${money(pr)}? Ich hab das Doppelte. Es liegt nur leider in Zürich. Mein Fahrer ist schon unterwegs. Um Mitternacht ist er hier.`,{sterling:'cash'}],
  ...(gap<=0?[['pops','Kind. Das HABEN wir. Verlier es heute bloß nicht!',{pops:'hyped',du:'hyped'}]]
    :[...(S.raid&&S.raid.take>=gap?[['pops','Mit dem Geld, das uns Klüngel abgenommen hat, hätten wir es JETZT kaufen können!',{pops:'angry',du:'sad'}]]:[]),
      ['pops',`Uns fehlen ${money(gap)}. Und wir haben einen Tag. Verkauf, Kind. Verkauf, als gäb’s keinen Dienstag.`,{pops:'talk',du:'think'}]]),
  ['',`🏁 <b>HEUTE ENTSCHEIDET SICH ALLES.</b> Hab heute Abend ${money(pr)} in der Kasse und kauf das Haus. Sonst kauft es Sterling. Oben siehst du zwei Balken: Grün ist dein Geld, Rot ist Sterlings Fahrer.`],
  ['du','Laden auf.',{du:'angry',pops:'hyped'}]],
  [{label:'Los geht’s!',cls:'go',fn:()=>{told('race');if($('#modal').hidden)goalGlow('house','WETTLAUF!');}}]);}
/* Story scenes that still have to be told, oldest first. They sit in the save, so a reload in the middle of a scene tells it again instead of losing it.
   Money and goals change before the scene opens: telling a scene twice never pays or takes twice. */
/* The rematch is already set up (rematch()) when this scene opens; it only tells it. */
function actRetry(){scene('Sterling hat Mitleid',[['pops','sad'],['du','sad'],['sterling','hyped']],[
  ['','Samstagnacht. Die Straße lacht. Sterling Lux lacht am lautesten. Er muss sich an seinem Auto festhalten.'],
  ['sterling','HAHAHA! Das war dein HÜPFEN? Ich dachte, dir ist der Motor abgesoffen!',{sterling:'hyped',du:'angry'}],
  ['sterling','Ich hab meiner Oma ein Video geschickt. Sie ist 94. Sie sagt, sie hüpft höher. Im Rollstuhl.',{sterling:'smug',pops:'angry'}],
  ['du','Das war nur ... der Wind.',{du:'sad'}],
  ['sterling','Du bist so mies, das zählt gar nicht als Sieg. Das ist mir peinlich. Für DICH. Weißt du was? Ich schenk dir eine zweite Chance. Morgen. Sonntag. Ich bring Popcorn mit. Und Oma.',{sterling:'cash',du:'shock',pops:'shock'}],
  ['pops','(zieht dich zur Seite) Kind. Nimm das L.',{pops:'think',du:'think'}],
  ['du','Das WAS?',{du:'shock'}],
  ['pops','Das L! Die Niederlage! Sagt man doch so, oder? Einmal verlieren: Schwamm drüber. Aber verlieren wir ZWEIMAL, gegen eine OMA, dann sind Respekt und Kundschaft weg. Dann brauchen wir den Laden gar nicht mehr aufzumachen.',{pops:'sad'}],
  ['sterling','Na? Kommt da noch was? Oma wird müde.',{sterling:'smug',du:'angry'}]],
  [{label:'Das L nehmen',cls:'ghost',fn:actNoL},{label:'REVANCHE!',cls:'go',fn:actRevenge}]);}
/* "Take the L" is no real way out: the scene says so and leads to the rematch. The story key stays in the save until the last button, so a reload starts at Sterling's offer again. */
function actNoL(){scene('Das L nehmen?',[['pops','sad'],['du','sad'],['sterling','smug']],[
  ['du','Okay. Wir nehmen das L.',{du:'sad'}],
  ['','<b>❌ Option nicht verfügbar.</b> Du hast einen Ruf zu verteidigen.'],
  ['pops','Was heißt hier nicht verfügbar?! Ich hab’s doch gerade vorgeschlagen!',{pops:'shock'}],
  ['','Auf der anderen Straßenseite macht ein Achtjähriger dein Hüpfen nach. Die Leute klatschen. Für ihn.',{sterling:'hyped',du:'shock'}],
  ['du','... Nein. Das lass ich nicht auf mir sitzen. Kein L. Nicht heute.',{du:'angry'}],
  ['pops','Na schön. Dann aber richtig, Kind.',{pops:'hyped'}]],
  [{label:'REVANCHE!',cls:'go',fn:actRevenge}]);}
function actRevenge(){scene('Revanche!',[['pops','hyped'],['du','angry'],['sterling','hyped']],[
  ['du','Sterling! Morgen. Sonntag. Und sag deiner Oma, sie soll sich anschnallen.',{du:'angry'}],
  ['sterling','Hihi. Er glaubt an sich. Wie süß.',{sterling:'hyped'}],
  ['',`🔁 <b>LETZTE CHANCE: Sonntag ist Revanche.</b> Du hast noch einen Abend: Bau einen besseren Satz, kauf Batterien, buch eine Crew. Verlierst du wieder, ist das Spiel vorbei.`]],
  [{label:'Dem zeig ich’s!',cls:'go',fn:()=>told('retry')}]);}
const STORY={retry:()=>actRetry(),hai:()=>hai(),raid:()=>actRaid(),race:()=>actRace()};
/* why somebody has no time tomorrow: another excuse every day, so the list does not read the same all week */
const BUSY2={cousine:['verhandelt morgen mit dem Finanzamt. Das Finanzamt weint','tauscht morgen Geschenke um. Die der anderen'],promoter:['hat morgen Hausverbot in der Bücherei','sucht morgen seine Stimme'],
 airbrush:['malt morgen einem Dackel Flammen auf','lackiert morgen ihre eigene Haustür. Zum neunten Mal'],sigi:['sucht morgen den 10er-Schlüssel','hat morgen Rücken'],hanna:['entschuldigt sich morgen online für das Video von gestern','hat morgen kein WLAN und muss weinen'],
 boris:['hat morgen Termin bei den Nachbarn. Alle Nachbarn','lässt morgen seine Ohren nachschauen'],lotte:['sortiert morgen ihre Sortierkästen','sucht morgen das Teil, das sie gestern einsortiert hat'],oemer:['verkauft morgen seinem Schwager ein Auto. Dem Schwager gehört es schon','trinkt morgen Tee. Geschäftlich'],schrauberin:['repariert morgen den Zahnarztstuhl','bringt morgen einem Azubi bei, was ein Hammer ist']};
const busyOf=k=>{const L=[CREW[k].busy,...(BUSY2[k]||[])];return L[(S.week*5+S.day+k.length)%L.length];};
const DAYEND=['Ich hab schon schlechtere Tage gesehen. 1997 zum Beispiel. Ganz 1997.','Ich hab’s dreimal gezählt. Einmal, weil’s schön war.','Das riecht nach Geld. Oder nach Bremsenreiniger.','Nicht ausgeben! Okay, für Currywurst. Nur für Currywurst.','Davon kauf ich mir ’ne neue Zahnbürste. Die alte war auf den Felgen.','Ich leg’s unters Kopfkissen. Neben den Schraubenschlüssel.','Dein Opa wär stolz. Der hat nie so viel verdient. Der war Bäcker.']; /* one per evening, so no line comes back within a week */
function tellStory(){while(S.story&&S.story.length&&!STORY[S.story[0]])S.story.shift(); /* scenes that no longer exist, in older saves */
  const k=(S.story||[])[0];if(k&&STORY[k])STORY[k]();else if(LAB&&LABO.flow)flowGo(1);else showClaims();}
function told(k,go=true){if(S.story&&S.story[0]===k)S.story.shift();saveGame();if(go)tellStory();}
function goalGlow(id,t){setTimeout(()=>{const h=document.querySelector(`#hud [data-id=${id}]`);if(h){h.classList.add('goal');pow(h.getBoundingClientRect(),t,{size:26});setTimeout(()=>h.classList.remove('goal'),6000);}},400);}

/* ---------- flow ---------- */
function intro(){scene('Akt 1: Die Mahnung',[['pops','faint'],['du','idle']],[
  ['','Die Werkstatt. 30 Jahre Familienbetrieb. Pops liegt dramatisch auf dem Boden. In der einen Hand eine Mahnung, in der anderen eine halbe Currywurst.'],
  ['pops',`Kind... 30 Jahre... Felgen... *hust*... Freitag ist Miete fällig. ${money(rentOf(1))}.`,{pops:'faint'}],
  ['du','Pops?! POPS!',{du:'shock'}],
  ['','Er steht wieder auf. Es geht ihm gut. Er wollte nur, dass du zuhörst.',{pops:'laugh',du:'angry'}],
  ['pops','Können wir nicht zahlen, sind wir raus. Nach 30 Jahren.',{pops:'angry',du:'shock'}],
  ['du','Dann verkaufen wir eben Felgen. Viele Felgen.',{du:'think'}]],
[{label:'Ich übernehme den Laden!',cls:'go',fn:howto},{label:'Credits',cls:'ghost',fn:()=>credits(intro)}]);}
/* The whole game on one card, before the first click (players did not get what to do) */
const HOW=()=>[['📦','Teile holen','Kisten aufmachen'],['🔧','Felge bauen','Wie der Kunde sie will'],['💬','Verkaufen','Gut reden, mehr Geld'],['🏠',`Freitag: ${money(rent())}`,'Miete schaffen!']];
const howCard=()=>`<div class="how">${HOW().map(([i,t,u],k)=>`<div><i>${i}</i><b>${k+1}. ${t}</b><span>${u}</span></div>`).join('')}</div>`;
function howto(){modal(`<h2>So geht’s</h2>${howCard()}`,[{label:'Los geht’s!',cls:'go',fn:()=>{S.phase='morning';say('pops','Ein Satz steht schon im Lager, Kind. Der Erste kommt gleich!');render();}}]);}
function help(back){modal(`<h2>So geht’s</h2>${howCard()}
<ul class="rules"><li><b>Wünsche:</b> Je mehr passt, desto mehr zahlt der Kunde. Bei „egal“ nimmst du irgendein Teil.</li>
<li><b>Qualität:</b> Das schlechteste Teil zählt. Polieren macht es besser.</li>
<li><b>Geldbeutel:</b> 💰 nimmt auch Schrott, 💰💰 will mindestens Gebraucht, 💰💰💰 mindestens Sauber.</li>
<li><b>Reden:</b> 3 Fragen, 3 Karten. „↩ passt“ beantwortet die Frage. Grün klappt immer, Gelb ist Risiko, Rot ist gelogen.</li>
<li><b>Geduld ❤️:</b> Ist sie leer, fährt der Kunde weg, und du verlierst 1 Respekt.</li>
<li><b>Wegschicken:</b> Er kommt morgen wieder, aber nur einmal.</li>
<li><b>Samstag:</b> Bounce-Off um den Pimp-Cup. Dein Auto dafür baust du am Freitagabend.</li>
<li><b>👑 VIPs</b> kommen, wenn du den Cup hast. Sie wollen nur Bling, und so hoch poliert nur Ivy.</li></ul>
<p class="muted">Mehr wissen? Tipp im Spiel auf ein gelbes ❓.</p>`,[{label:'Verstanden',cls:'go',fn:back},{label:'Soundcheck',cls:'ghost',fn:()=>soundcheck(()=>help(back))},{label:'Credits',cls:'ghost',fn:()=>credits(()=>help(back))}]);}
/* Soundcheck: hear every sound and track, and pick which boing the hop and the wobbly rim use. */
const SC=[['Kasse (Verkauf)','cash'],['Schlagschrauber (Montieren, Satz bauen)','brrt'],['Hydraulik-Pumpe (Hop)','pump'],['Landung klein','bonk',.3],['Landung groß','bonk',1],['Felge eiert (Spin-Test)','wobble'],
  ['Kunde fährt vor (zufällige Hupe)','arrive',false],['VIP fährt vor (La Cucaracha)','arrive',true],['Schlecht gelaufen (Scratch)','fail'],['Jubel der Straße','cheer'],['Swoosh (Fenster, Karten)','whoosh'],['Game Over (Posaune)','trombone']];
const MT=[['Urban Shop','m_shop_urban'],['Lowrider Gang','m_shop_lowrider'],['G Funk I','m_shop_gfunk'],['Funked Up','m_shop_funkedup'],['Funk Game Loop','m_shop_funkloop'],['Funky Hip Hop Lofi Jam','m_shop_lofi'],['HEY (Bounce-Off)','m_cup_hey'],['Ganxta (Bounce-Off)','m_cup_ganxta'],['Funeral March (Game Over)','m_funeral']];
function soundcheck(back){ac();
  const bb=m=>`<button class="sm ${BOING.mode===m?'go':'ghost'}" data-act="boing" data-id="${m}">${m==='datei'?'Boing (Freesound)':'Bonk (aus Code)'}</button>`;
  modal(`<h2>Soundcheck</h2><p class="muted">${SND.on?'':'<b>Ton ist aus.</b> '}Klick ▶ zum Anhören.</p>
  <h3>Boing für Hop-Landung und eiernde Felge</h3><div class="row" id="boingrow">${bb('datei')}${bb('code')}</div>
  <h3>Sounds</h3><div class="sc-grid">${SC.map((r,i)=>`<button class="sm ghost" data-act="sc" data-id="${i}">▶</button><span>${r[0]}</span>`).join('')}</div>
  <h3>Hupen beim Vorfahren</h3><p class="muted">Haken = kommt in die Auswahl. Pro Kunde wird zufällig eine gewählt, nie zweimal hintereinander die gleiche. VIPs bekommen immer La Cucaracha.</p>
  <div class="sc-grid hg">${HLIB.map(([n,t,by])=>`<button class="sm ghost" data-act="hp" data-id="${n}">▶</button><label><input type="checkbox" data-act="hsel" data-id="${n}" ${HORNSEL.has(n)?'checked':''}> ${t} <span class="muted">· ${by}</span></label>`).join('')}</div>
  <h3>Musik</h3><div class="sc-grid">${MT.map(([n,f])=>`<button class="sm ghost" data-act="pv" data-id="${f}">▶</button><span>${n}</span>`).join('')}<button class="sm bad" data-act="pv" data-id="">■</button><span>Musik stoppen</span></div>`,
  [{label:'Fertig',cls:'go',fn:()=>{musicStart(musicFor());back&&back();}}]);}
/* A crate drawing for the shop and the opening: wood for scrap, bigger for jumbo, gold trim and glow for mega. */
function crateSVG(k,px){const m=k==='mega',j=k==='jumbo',w=m?'#c48a2c':'#a0703c',e=m?'#ffd23f':'#6b4423';
  return `<svg viewBox="-50 -50 100 100" width="${px}" height="${px}">${m?'<circle r="46" fill="#ffd23f" opacity=".35"/>':''}<rect x="${j||m?-40:-34}" y="-26" width="${j||m?80:68}" height="58" rx="4" fill="${w}" stroke="#000" stroke-width="3"/><path d="M${j||m?-40:-34} -8h${j||m?80:68}M${j||m?-40:-34} 12h${j||m?80:68}" stroke="${e}" stroke-width="3"/><path d="M${j||m?-36:-30} -24l${j||m?72:60} 54" stroke="${e}" stroke-width="4"/><rect x="${j||m?-44:-38}" y="-36" width="${j||m?88:76}" height="14" rx="3" fill="${m?'#e0a92e':'#8b5a2b'}" stroke="#000" stroke-width="3"/><text y="${m?-40:-40}" font-size="13" text-anchor="middle" font-family="Impact" fill="#000">${m?'★ MEGA ★':j?'JUMBO':''}</text><circle cx="-8" cy="20" r="3" fill="#000"/><circle cx="10" cy="-2" r="3" fill="#000"/></svg>`;}
/* The dealer's 4 parts: 1-2 of them are on today's board (wanted by several first), the rest random, then shuffled.
   Today's customers are decided first, so the board and the dealer agree. */
function genMarket(){genCrates();{const old=['cousine','promoter','airbrush','schrauberin'],pool=S.week>1?Object.keys(CREW):old;S.avail=pool.slice().sort(()=>Math.random()-.5).slice(0,S.week>1?5:3);if(S.cup==='you'&&!S.avail.includes('schrauberin'))S.avail[S.avail.length-1]='schrauberin';}S.book=S.book||{};const L=todaysOrders(),want=vibeList(L),hot=want.filter(w=>w[3]>=2),cold=want.filter(w=>w[3]<2);
  const pool=[...hot.sort(()=>Math.random()-.5),...cold.sort(()=>Math.random()-.5)],n=Math.min(pool.length,1);
  const tier=()=>Math.random()<.12?3:Math.random()<.45?2:1,price=t=>r10([0,35,85,200][t]*BAL.dealer*rnd(.8,1.25));
  S.market=[];pool.slice(0,n).forEach(([b,k,v])=>{const t=tier();S.market.push({p:mkPart(k,v,t,false),price:price(t)});});
  while(S.market.length<4){const t=tier();S.market.push({p:mkPart(pick(SK),null,t,false),price:price(t)});}
  S.market.sort(()=>Math.random()-.5);
  /* the dealer hears the gossip too: a 🔥 part (wanted by several) costs +25 %, so parts you kept are still the cheaper way */
  const onBoard=new Set(hot.map(([b,k,v])=>k+':'+v));S.market.forEach(m=>{if(onBoard.has(m.p.slot+':'+m.p.v)){m.price=r10(m.price*1.25);m.hot=true;}}); /* 🔥 only, same rule as the board */
  /* Händler-Rabatt bought last evening: todaysOrders discounts the market it finds, which may be yesterday's; the new one gets it here */
  if(S.perkToday&&S.perkToday.disc&&!S.perkToday.discDone){S.market.forEach(m=>m.price=r10(m.price*.7));S.perkToday.discDone=true;}}
function genCustomer(vip){
  /* Nobody comes twice in a row: the last four faces are skipped. */
  const recent=S.recentCust||[],busy=new Set([...(S.back||[]).map(x=>x.fig),...(S.gossip||[]).map(x=>x.who)]);const pool=(vip?VIPR:ROSTER).filter(r=>!recent.includes(r.f)&&!busy.has(r.f)&&!busy.has(r.name));const who=pick(pool.length?pool:(vip?VIPR:ROSTER));
  S.recentCust=[who.f,...recent].slice(0,4);
  const tk=who.type||pick(Object.keys(TYPES)),T=TYPES[tk];
  const wish={stern:T.stern,size:T.size,finish:pick(['Chrom','Gold','Candy']),spinner:Math.random()<.4,lippe:Math.random()<.65?(Math.random()<.75?T.lippe:pick(SLOTS.lippe[1])):null};
  const purse=vip?2:rollPurse();
  let b=T.budget*BAL.pay*weekMult()*(1+.01*Math.min(S.respekt,20))*(S.crew.promoter?1+MOPLUS:1)*(S.crew.hanna?1+HANNAPLUS:1)*(vip?VIPPAY:PURSE[purse])*rnd(.9,1.1);
  if(S.haiNo&&S.respekt<5)b*=.9;
  b*=gosMult(); /* gossip today */
  const old={};SK.forEach(k=>old[k]=mkPart(k,null,0,false));
  if(day1()&&!vip)Object.assign(wish,{stern:'Wire',size:'13"',finish:'Chrom',lippe:null,spinner:false}); /* the very first customer wants the set that is already in the Lager: the first sale simply works */
  const name=ART==='gemini'?who.name:vip?pick(VIPS):pick(NAMES);
  return {purse,ref:T.budget*weekMult(),carLv:vip?4:pick(CARLV[purse]),paint:pick(Object.keys(PAINTS)),vip:!!vip,fem:!!who.fem,name,fig:who.f,type:tk,wish,budget:b,patience:3,step:'arrive',set:null,old,oldLv:Math.random()<.5?0:1,msg:who.hi||(vip?'Ich hab gehört, hier steht der Pimp-Cup. Ich kauf nur bei Champions. Geld spielt keine Rolle.':T.hi)};
}
const wishSlots=w=>{const o={stern:w.stern};if(w.lippe)o.lippe=w.lippe;o.size=w.size;o.finish=w.finish;if(w.spinner)o.cap='Spinner';return o;};
function matchInfo(set,w){const c=[{k:'Stern: '+w.stern,ok:set.parts.stern.v===w.stern},{k:'Größe: '+w.size,ok:set.parts.size.v===w.size},{k:'Finish: '+w.finish,ok:set.parts.finish.v===w.finish}];
  if(w.lippe)c.push({k:'Lippe: '+w.lippe,ok:set.parts.lippe.v===w.lippe});
  if(w.spinner)c.push({k:'Spinner!',ok:set.parts.cap.v==='Spinner'});const ok=c.filter(x=>x.ok).length;return {c,ratio:ok/c.length,all:ok===c.length};}
/* ---------- Reklamation, comeback, Gerede ----------
   A set that misses most wishes may come back next morning (risk shown before the sale).
   A sent-away customer returns the next day with more money; sending him away again loses him and Respekt.
   What customers tell the street moves the next day's budgets. */
const claimP=m=>!m||m.ratio>=.6?0:m.ratio<.4?.6:.35;
const riskTxt=m=>{const p=claimP(m);return p?`<span class="risk">⚠️ Reklamation ${Math.round(p*100)} %</span>`:'';};
const GOS={junk:{m:-.08,t:(n,f)=>`${n} erzählt rum: „Bei denen kriegst du Schrott.“`},
  claim:{m:-.1,t:(n,f)=>`${n} hat reklamiert. Das ganze Viertel weiß es.`},
  gone:{m:-.05,t:(n,f)=>`${n}: „Zweimal weggeschickt! Nie wieder!“`},
  good:{m:.05,t:(n,f)=>`${n} schwärmt von ${f?'ihren':'seinen'} neuen Felgen.`}};
const gossip=(k,who,fem)=>{(S.gossipNext=S.gossipNext||[]).push({k,who,fem:!!fem});};
const gosMult=()=>S.gossip&&S.gossip.length?clamp(1+S.gossip.reduce((a,x)=>a+GOS[x.k].m,0),.9,1.15):1; /* bad gossip costs at most 10 % */
const LATER=['Okay. Ich komm morgen wieder. Dann will ich was sehen!','Morgen. Gleiche Zeit. Enttäusch mich nicht.','Ich dreh ’ne Runde. Bis morgen. Bau mir was Richtiges.'];
/* the customer as he comes back: same wish, car and money (no bonus: sending away was a free scouting trick), fresh patience */
const backCopy=c=>({...JSON.parse(JSON.stringify({vip:c.vip,fem:c.fem,name:c.name,fig:c.fig,type:c.type,paint:c.paint,wish:c.wish,old:c.old,oldLv:c.oldLv,carLv:c.carLv})),
  budget:c.budget,purse:c.purse,ref:c.ref,patience:3,step:'arrive',set:null,back:true,msg:`Da bin ich wieder. Hast du jetzt, was ich will?`});
/* Morning: due claims and yesterday's gossip are taken out of the save first, then applied, so a second call
   (double click, reload in between) finds nothing left to apply. */
function morningNews(){S.bubbles={}; /* yesterday's whispers (Keke's price range) are old news */const due=S.claims||[],g=S.gossipNext||[];S.claims=[];S.gossipNext=[];const hits=[];
  due.forEach(x=>{if(Math.random()>=x.p)return;const back=Math.min(S.cash,Math.round(x.price/2));S.cash-=back;S.respekt=Math.max(0,S.respekt-1);hits.push({...x,back});
    const j=g.find(y=>y.k==='junk'&&y.who===x.name);if(j)j.k='claim';else g.push({k:'claim',who:x.name,fem:x.fem});});
  S.gossip=g;S.claimNews=hits.length?hits:null;}
function showClaims(){const L=S.claimNews;if(!L)return;S.claimNews=null;saveGame();
  const go=()=>modal(`<h2>📢 Reklamation!</h2>${L.map(x=>`<div class="claim">${ART==='gemini'?`<img src="art/cust_${x.f}_angry.webp" alt="">`:''}<div><b>${x.name}</b> steht vor der Tür: „Die Dinger passen null zu meinem Auto! Ich will mein Geld zurück!“<br>${x.back?`Du zahlst <b>${money(x.back)}</b> zurück (die Hälfte)`:'Deine Kasse ist leer, du kannst nichts zurückzahlen. Das macht es nicht besser'}, <b>Respekt −1</b>. Und das Viertel redet.</div></div>`).join('')}<div class="tipbox">💡 Ein Satz, der kaum zu den Wünschen passt, kann zurückkommen. <b>Vor dem Verkauf steht das Risiko dran: ⚠️.</b></div>`,[{label:'Nie wieder Schrott.',cls:'go'}]);
  if($('#modal').hidden)go();else QUEUE.push(go);}
function nextCustomer(){
  if(S.served>=custPerDay()){toEvening();return;}
  S.served++;S.customer=todaysOrders()[S.served-1]||genCustomer(S.cup==='you'&&S.served===1);play('arrive',S.customer.vip);if(S.customer.vip){fx('VIP-KUNDE!');play('fanfare');if(S.crew.promoter)say('promoter','VIP IM HAUS!!! ROTER TEPPICH!!! Wir haben keinen. EGAL!!!','yell');}render();
}
function toEvening(){S.phase='evening';S.customer=null;S.crewLast={...(S.crewLast||{}),...(S.today.crew||{})};
  /* the walk-in buys the window set: taken out first, then paid, so it can only sell once */
  say('pops',S.today.earned>0?`${money(S.today.earned)} heute. ${DAYEND[(S.week*5+S.day)%DAYEND.length]}`:'Null Umsatz. Ich geh mal kurz in den Keller und schrei.');crewSay();if(S.day===3&&!S.acts.cup)say('pops','Samstag ist Bounce-Off, Kind. Morgen Abend erzähl ich dir, warum. Heb einen guten Satz auf!','smug');render();}
function endWeek(raid){S.week++;S.day=0;S.phase='morning';S.served=0;S.today={sold:0,earned:0};S.bounce=null;morningNews();
  S.story=S.story||[];
  if(raid){S.house={price:clamp(Math.ceil((S.cash+RACEGAP)/50)*50,RACEGAP,BUILDING),w:S.week};S.acts.race=true;S.story.push('raid','race');} /* after morningNews: a claim this morning lowers the price too */
  else{if(!S.haiMet){S.haiMet=true;S.story.push('hai');}}
  genMarket();say('pops',pick(POPS.morning));render();tellStory();}
/* Back to the evening before the cup (rent stays paid, S.rentW). Flag, phase and scene change in one step, so a double click or reload never gives a second rematch. */
function rematch(){S.retry=true;S.phase='evening';S.day=4;S.bounce=null;S.crew={};S.book={};S.today={sold:0,earned:0};S.story=(S.story||[]).concat('retry');VIEW='scene';say('pops','Er bringt seine OMA mit, Kind. Wir dürfen nicht verlieren.');render();tellStory();}
/* The raid takes the money and starts the race in one step with the new week (one save), so it can only happen once. */
function raid(){const left=Math.max(0,Math.min(S.cash,r10(S.cash*.65),BUILDING-RACEGAP)),take=S.cash-left;S.cash=left;S.raid={take,left};endWeek(true);}
/* Akt 3, Monday of week 2, whoever won the cup: the rent triples and Sterling offers the devil's deal. The house is not for sale yet. */
function hai(){const won=S.cup==='you';scene('Akt 3: Sterling Lux',[['pops','idle'],['du','idle'],['sterling','smug']],[
  ...(won?[['','Montag. Der Pimp-Cup ist daheim. Pops poliert ihn. Seit gestern. Er hat ihm einen Namen gegeben: „Uschi“.',{pops:'smug',du:'smug'}],
    ['pops','Du hast die Ehre dieser Familie zurückgehüpft, Kind. Ich ruf deine Tante an. Alle Tanten.',{pops:'cry',du:'hyped'}],
    ['','Es klingelt. Es ist keine Tante. Es ist ein Brief vom Vermieter. Pops liest ihn. Pops liest ihn nochmal. Pops setzt sich auf einen Reifen.',{pops:'shock',du:'think'}]]
   :[['','Montag. Ein Brief vom Vermieter. Pops liest ihn. Pops liest ihn nochmal. Pops setzt sich auf einen Reifen.',{pops:'shock',du:'think'}]]),
  ['pops',`Die Miete, Kind. Ab jetzt ${money(rentOf(2))}. Letzte Woche waren es ${money(rentOf(1))}!`,{pops:'sad',du:'shock'}],
  ['',`Die Tür geht auf. ${won?'Sterling Lux, der Typ, dem du gerade den Pimp-Cup abgenommen hast.':'Sterling Lux. Unterm Arm: der Pimp-Cup. Er hat ihn extra mitgebracht.'} Sein Anzug kostet mehr als die Werkstatt. Es riecht nach Rasierwasser und Gentrifizierung.`,{pops:'angry'}],
  ...(won?[['sterling','Glückwunsch zum Cup. Wirklich. Süß. Ich hab ihn eh nur als Zahnputzbecher benutzt.',{sterling:'smug',du:'smug'}],
    ['du','Und warum zuckt dann dein Auge?',{du:'laugh'}],
    ['sterling','Das ist ein sehr TEURES Auge!',{sterling:'angry',pops:'laugh'}]]
   :[['sterling','Na, gut geschlafen ohne Pimp-Cup? Ich schon. Er lag neben mir. Wir haben gefrühstückt.',{sterling:'hyped',du:'angry'}],
    ['du','Diesen Samstag holen wir ihn.',{du:'angry'}],
    ['sterling','Das hat dein Pops vor drei Jahren auch gesagt. Wortwörtlich. Mit derselben Kappe.',{sterling:'smug',pops:'sad'}]]),
  ['','Er sieht den Brief. Er hebt ihn auf. Er liest ihn. Er lächelt mit allen Zähnen.',{sterling:'smug',pops:'angry',du:'shock'}],
  ['sterling',`Oh. ${money(rentOf(2))}? Im Monat? Ach. In der WOCHE. Das tut mir ja so leid. Ich helf euch gern da raus.`,{sterling:'talk'}],
  ['sterling',`Du gibst mir den Laden, mit allem Drum und Dran. Ich geb dir ${money(haiOffer())}. Heute. Unterschreib einfach hier unten.`,{sterling:'cash',du:'think'}],
  ['','Der Vertrag ist aus schwarzem Leder. Er ist warm. Im Kleingedruckten steht „Seele: optional“.',{du:'shock'}],
  ['pops','(flüstert) Kind. Wenn du das unterschreibst, bin ich nicht enttäuscht. Ich bin dann einfach nicht mehr da. Emotional.',{pops:'sad',du:'sad'}]],
[{label:`Unterschreiben (${money(haiOffer())})`,cls:'bad',fn:sellOut},{label:'RAUS AUS MEINEM LADEN!',cls:'go',fn:()=>{told('hai',false);S.haiNo=true;S.respekt+=2;fx('RESPEKT +2');say('pops','DAS ist mein Kind! *wischt sich Bremsenreiniger aus den Augen*');render();goalGlow('rent','MIETE ×3!');
  modal(`<h2>„Wir sehen uns Samstag.“</h2><p><b>STERLING LUX:</b> „${won?'Dann hol ich mir den Cup zurück':'Dann nehm ich euch auch noch den Rest'}. Und wer diesen Samstag verliert, über den lacht die Straße. <b>Für immer.</b>“</p>
  <p>🎯 <b>DEIN ZIEL DIESE WOCHE:</b><br>1. Freitag <b>${money(rent())}</b> Miete zahlen.<br>2. Samstag den <b>Pimp-Cup ${won?'verteidigen':'gewinnen'}</b>. Verlierst du, ist dein Respekt weg, und das Spiel ist vorbei. Pops rät: ein <b>Sauber</b>-Satz und <b>${BATT[1].n} Batterien</b>.</p>
  <div class="warnbox">🦈 <b>Chrome-Chain macht jetzt DIREKT GEGENÜBER auf.</b> Billigfelgen, Klimaanlage, ein Maskottchen im Felgenkostüm. <b>Kunden zahlen jetzt 10 % weniger, außer du hast 5 Respekt oder mehr</b> (du hast ${S.respekt}).</div>`,[{label:'Bring it on.',cls:'go',fn:tellStory}]);}}]);}
function sellOut(){S.cash+=haiOffer();S.bubbles={pops:'...'};end('Würde: 0',`<p>Du unterschreibst. Der Kuli ist aus Gold. Sterling Lux nimmt ihn wieder mit.</p>
<p>Pops nimmt langsam seine Kappe ab, die er 30 Jahre lang getragen hat, und setzt sie Sterling Lux auf. „Hier. Du hast ja jetzt eh alles.“</p>
<p>Die Nachbarn drehen sich um. Der Dönermann dreht sich um. Sogar der Dönerspieß dreht sich um. (Der dreht sich immer. Aber diesmal mit Verachtung.)</p>
<p>Sechs Monate später. Chrome Plaza Mall, Ebene 2, zwischen Brezelstand und Handyhüllen: der <b>Felgen-Kiosk</b>. Du trägst ein Polo-Shirt. Dein Namensschild sagt: <i>„Hi! Wie darf ich Ihren Tag verchromen?“</i></p>
<p>Pops kommt jeden Sonntag vorbei. Kauft eine Brezel. Schaut dich an. Seufzt. Geht.</p>`,'#ff4d4d',{label:'Würde',val:'0'});}
function bankrupt(){end('Pleite, aber mit Würde',`<p>Der Gerichtsvollzieher klebt einen Kuckuck auf die Hebebühne. Pops klebt einen zweiten daneben, „damit der erste nicht so allein ist“.</p>
<p><b>POPS:</b> „Wir sind pleite, Kind. Aber wir sind nicht verkauft.“</p>
<p>Am Sonntag eröffnet ihr einen Felgenstand auf dem Flohmarkt. Ein Tisch. Drei Felgen. Ein Pops, der jedem erzählt, dass du sein Kind bist.</p>`,'#7d7d7d',{label:'Würde',val:'100'});}
/* Week 2, cup lost: no Respekt, no shop. */
function noRespect(){S.respekt=0;end('Respekt: 0',`<p style="font-size:24px"><b>Zweimal verloren. Einmal davon gegen einen Mann, der seine Oma mitgebracht hat.</b></p>
<p>Montag. Laden auf. Kein Kunde. Dienstag kommt einer. Er will nur wissen, wo Chrome-Chain ist. Mittwoch kommt er nochmal, um zu lachen.</p>
<p><b>Niemand kauft Felgen bei Verlierern.</b> Kein Respekt, keine Kunden. Keine Kunden, keine Kohle. Die ${money(S.cash)} in der Kasse reichen für die Schulden und eine halbe Currywurst.</p>
<p><b>STERLING LUX:</b> „Ich hab dir eine zweite Chance GESCHENKT. Und du hast sie auch noch verloren.“ Er trinkt Kaffee aus dem Pimp-Cup. Mit Hafermilch. Oma winkt.</p>
<p><b>POPS:</b> „Ich hab gesagt, nimm das L, Kind. Jetzt haben wir zwei.“ Er dreht das Schild um. <b>Geschlossen.</b> Für immer.</p>`,'#ff4d4d',{label:'Würde',val:'0'});}
/* Race lost: midnight, Sterling has the money first. */
/* late: you had the money but let the clock run out, and Sterling offers more */
function lostHouse(late){const pr=S.house.price,bid=rivalBid();end('Sterling war schneller',`<p>Mitternacht. Sterling Lux legt ${money(bid)} auf den Tresen. In glatten, gebügelten Scheinen, frisch aus Zürich. Der Vermieter muss nicht mal zählen.</p>
${late?`<p>Du hattest das Geld. ${money(S.cash)}, zwei Minuten lang. <b>Du hast nur nicht gekauft.</b> Jetzt bietet Sterling mehr.</p>`:`<p>Euch haben <b>${money(Math.max(0,pr-S.cash))}</b> gefehlt.</p>`}
<p>Pops schraubt das Ladenschild ab. Es hing da 30 Jahre. Dahinter ist die Wand noch lila.</p>
<p><b>POPS:</b> „Die Werkstatt kann er haben. Den hier nicht.“ Er klemmt sich den Pimp-Cup unter den Arm. Draußen hupt jemand. Es ist die ganze Straße. Sie hat einen Anhänger dabei.</p>`,'#ff8a3d',{label:'Würde',val:'93'});}
/* Monday night: the clock only runs while the player sees it (no hidden tab, no open window, no tip by Pops). The rest time is in the save, so a reload neither resets it nor lets it run on.
   At zero the higher offer wins: either the shop is lost, or the player has more than Sterling and may still outbid him. Off in text mode, where bots have no clock. */
let nightT=0;
function nightTick(){const now=performance.now(),dt=Math.min(1,(now-nightT)/1000);nightT=now;if(TEXT||!nightOn()||document.hidden||$('#tourblock')||!$('#modal').hidden||($('#labmenu')&&!$('#labmenu').hidden))return;
  const H=S.house,a=Math.ceil(nightLeft());H.left=Math.max(0,nightLeft()-dt);const z=Math.ceil(H.left);
  if(H.left<=0){rivalArrives();return;}
  if(z===a)return;saveGame();const t=$('#nclock'),w=rivalWay()*100+'%';if(t){t.textContent=clock(z);t.closest('.racebox').classList.toggle('hot',z<=30);}
  document.querySelectorAll('#nbar,#hud .bar.riv b').forEach(x=>x.style.width=w);if(z<=10)play('tick');}
setInterval(nightTick,200);
function rivalArrives(){const H=S.house,bid=H.price*2;if(S.cash<=bid){lostHouse(true);return;}
  H.bid=bid;H.price=Math.min(S.cash,bid+50);say('pops','Er bietet das Doppelte. Aber wir haben MEHR, Kind!','hyped');render();fx('ÜBERBIETE IHN!');play('bonk1');}
function buyHouse(){const pr=S.house.price,bid=S.house.bid;S.cash-=pr;say('pops','Unser Haus. Dreißig Jahre Miete. Und jetzt: unser Haus. Ich muss mich setzen.','cry');setTimeout(()=>{confetti(140);play('cheer');play('fanfare');},300);end('Akt 5: Das Haus gehört euch',`<p>${bid?'Mitternacht':'Kurz vor Mitternacht'}. Du knallst ${money(pr)} auf den Tresen des Vermieters. Größtenteils in Fünfern. Er braucht zwei Tage zum Zählen.</p>
<p>${bid?`Sterling Lux steht daneben, mit vier Koffern und ${money(bid)}. Es reicht nicht. Es hat noch nie nicht gereicht.`:'Um Mitternacht kommt Sterling Lux mit vier Koffern aus Zürich. Er hat das Doppelte dabei. Es nützt ihm nichts.'} Er bleibt in der Tür stehen, wirft seinen Salat auf den Boden und brüllt.</p>
<p>Samstag: <b>Block-Party</b>. Die ganze Straße ist da: jeder Kunde, die ganze Crew, sogar die Oma mit dem Cabrio. Alle hüpfen. Mittendrin, auf dem höchsten Podest: der <b>Pimp-Cup</b>. Sogar der Dönerspieß dreht sich vor Freude.</p>
<p><b>POPS:</b> „Kind. Ich war nie enttäuscht von dir. Okay, einmal. 2009. Du weißt, warum. Aber heute? Heute bin ich stolz.“ Er weint. Er sagt, es ist Bremsenreiniger.</p>`,'#2fbf71',{label:'Würde',val:'∞'});}
/* In-game credits as a movie roll. Lists only what is really in the game; the picked-but-unused assets are thanked by name. */
const CR_IN=[
 ['Konzeptkunst und Figuren-Posen','gemalt mit Gemini (Google)'],
 ['Das Icon im Browser-Tab','eigenes Bild, extra für dieses Spiel'],
 ['Code','geschrieben mit Claude (Anthropic)'],
 ['Autos, Felgen, Comic-Wörter, Straße','im Code gezeichnet (SVG)'],
 ['Musik','„Funk Game Loop“ Kevin MacLeod (<a href="https://incompetech.com" target="_blank" rel="noopener">incompetech.com</a>) · Licensed under Creative Commons: By Attribution 4.0 License'],
 ['Musik','„Ganxta“ und „HEY“ (Loop Box #1) · Of Far Different Nature · CC-BY 4.0'],
 ['Musik','„Funeral March (8-bit)“ · jkfite01 · CC-BY 3.0'],
 ['Musik (danke!)','„Urban Shop“ MintoDog (CC0) · „Funky Hip Hop Lofi Jam“ omfgdude (CC0) · „Funked Up“ Joth (CC0) · „Lowrider Gang“ Colt_Fingaz und „G Funk I“ HarmonixHub (Pixabay)'],
 ['Sounds (danke! alle CC0, Freesound)','sevenbsb (Schlagschrauber) · nick121087 (Hydraulik) · clubmydia+ (Kasse) · Krizin (Jubel) · csnmedia (La-Cucaracha-Hupe) · simkiott (Scratch) · sdroliasnick (Boing) · sramse (Swoosh) · kirbydx (Posaune)'],
 ['Hupen','„’36 Chevy Truck Horn“ bone666138 · „Yeah Boy“ mokasza · beide CC-BY 4.0, Freesound'],
 ['Hupen (danke! CC0, Freesound)','Breviceps · AmishRob · Mastersoundboy2005 · inplay · mcpable · pfranzen · florianreichelt · MoldyMelodies · TheFlakesMaster · exotonestudio · zar.265 · tonsil5 · Snapper4298'],
 ['Weitere Sounds und Ersatz-Musik','im Code erzeugt (Web Audio)'],
 ['Schrift „Luckiest Guy“','Astigmatic · <a href="https://fonts.google.com/specimen/Luckiest+Guy" target="_blank" rel="noopener">Google Fonts</a> · Apache License 2.0']];
const CRL=[{"sec": "Musik", "items": [{"t": "Funk Game Loop", "u": "https://incompetech.com/music/royalty-free/index.html?isrc=USUAN1100839", "by": "Kevin MacLeod", "lic": "CC-BY 4.0", "licu": "https://creativecommons.org/licenses/by/4.0/", "use": "", "note": "„Funk Game Loop“ Kevin MacLeod (incompetech.com) · Licensed under Creative Commons: By Attribution 4.0 License"}, {"t": "HEY, Ganxta (Loop Box #1)", "u": "https://opengameart.org/content/loop-box-1-beats-for-rpg-platformers-visual-novels-adventure-puzzle-games-simulators-menu", "by": "Of Far Different Nature", "lic": "CC-BY 4.0", "licu": "https://creativecommons.org/licenses/by/4.0/", "use": ""}, {"t": "Funeral March (8-bit)", "u": "https://opengameart.org/content/funeral-march-8-bit", "by": "jkfite01", "lic": "CC-BY 3.0", "licu": "https://creativecommons.org/licenses/by/3.0/", "use": ""}]}, {"sec": "Musik (Danke!)", "items": [{"t": "Urban Shop", "u": "https://opengameart.org/content/urban-shop", "by": "MintoDog", "lic": "CC0", "licu": "https://creativecommons.org/publicdomain/zero/1.0/", "use": ""}, {"t": "Funked Up", "u": "https://opengameart.org/content/funked-up", "by": "Joth", "lic": "CC0", "licu": "https://creativecommons.org/publicdomain/zero/1.0/", "use": ""}, {"t": "Lowrider Gang", "u": "https://pixabay.com/music/beats-colt-fingaz-lowrider-gang-403801/", "by": "Colt_Fingaz", "lic": "Pixabay Content License", "licu": "https://pixabay.com/service/license-summary/", "use": ""}, {"t": "G Funk I", "u": "https://pixabay.com/music/beats-g-funk-i-277088/", "by": "HarmonixHub", "lic": "Pixabay Content License", "licu": "https://pixabay.com/service/license-summary/", "use": ""}, {"t": "Funky Hip Hop Lofi Jam", "u": "https://opengameart.org/content/funky-hip-hop-lofi-jam", "by": "omfgdude", "lic": "CC0", "licu": "https://creativecommons.org/publicdomain/zero/1.0/", "use": ""}]}, {"sec": "Sounds (alle CC0, Freesound)", "items": [{"t": "Air Impact Wrench", "u": "https://freesound.org/people/sevenbsb/sounds/349398/", "by": "sevenbsb", "lic": "CC0", "licu": "https://creativecommons.org/publicdomain/zero/1.0/", "use": ""}, {"t": "Hydraulics", "u": "https://freesound.org/people/nick121087/sounds/342463/", "by": "nick121087", "lic": "CC0", "licu": "https://creativecommons.org/publicdomain/zero/1.0/", "use": ""}, {"t": "old cash register open and close with a bing", "u": "https://freesound.org/people/clubmydia+/sounds/584168/", "by": "clubmydia+", "lic": "CC0", "licu": "https://creativecommons.org/publicdomain/zero/1.0/", "use": ""}, {"t": "Crowd Cheer 5", "u": "https://freesound.org/people/Krizin/sounds/651646/", "by": "Krizin", "lic": "CC0", "licu": "https://creativecommons.org/publicdomain/zero/1.0/", "use": ""}, {"t": "La cucaracha car Horn", "u": "https://freesound.org/people/csnmedia/sounds/388276/", "by": "csnmedia", "lic": "CC0", "licu": "https://creativecommons.org/publicdomain/zero/1.0/", "use": ""}, {"t": "record_scratch", "u": "https://freesound.org/people/simkiott/sounds/43404/", "by": "simkiott", "lic": "CC0", "licu": "https://creativecommons.org/publicdomain/zero/1.0/", "use": ""}, {"t": "cartoon-sound-double-boing", "u": "https://freesound.org/people/sdroliasnick/sounds/731261/", "by": "sdroliasnick", "lic": "CC0", "licu": "https://creativecommons.org/publicdomain/zero/1.0/", "use": ""}, {"t": "Boing 2", "u": "https://freesound.org/people/magnuswaker/sounds/540790/", "by": "magnuswaker", "lic": "CC0", "licu": "https://creativecommons.org/publicdomain/zero/1.0/", "use": ""}, {"t": "Whoosh set 2", "u": "https://freesound.org/people/sramse/sounds/342983/", "by": "sramse", "lic": "CC0", "licu": "https://creativecommons.org/publicdomain/zero/1.0/", "use": ""}, {"t": "wah wah sad trombone", "u": "https://freesound.org/people/kirbydx/sounds/175409/", "by": "kirbydx", "lic": "CC0", "licu": "https://creativecommons.org/publicdomain/zero/1.0/", "use": ""}]}, {"sec": "Hupen (Freesound)", "items": [{"t": "Honk! (Vintage Bicycle Horn)", "u": "https://freesound.org/people/Breviceps/sounds/468441/", "by": "Breviceps", "lic": "CC0", "licu": "https://creativecommons.org/publicdomain/zero/1.0/", "use": ""}, {"t": "Car horn beep beep two beeps honk honk", "u": "https://freesound.org/people/AmishRob/sounds/423990/", "by": "AmishRob", "lic": "CC0", "licu": "https://creativecommons.org/publicdomain/zero/1.0/", "use": ""}, {"t": "'36 Chevy Truck Horn", "u": "https://freesound.org/people/bone666138/sounds/198837/", "by": "bone666138", "lic": "CC-BY 4.0", "licu": "https://creativecommons.org/licenses/by/4.0/", "use": ""}, {"t": "Mini Klaxon Horn \"Ahooga\" sound", "u": "https://freesound.org/people/Mastersoundboy2005/sounds/719876/", "by": "Mastersoundboy2005", "lic": "CC0", "licu": "https://creativecommons.org/publicdomain/zero/1.0/", "use": ""}, {"t": "Clown_Horn.mp3", "u": "https://freesound.org/people/inplay/sounds/251611/", "by": "inplay", "lic": "CC0", "licu": "https://creativecommons.org/publicdomain/zero/1.0/", "use": ""}, {"t": "Industrial Air Horn", "u": "https://freesound.org/people/mcpable/sounds/131930/", "by": "mcpable", "lic": "CC0", "licu": "https://creativecommons.org/publicdomain/zero/1.0/", "use": ""}, {"t": "DJ airhorn sound", "u": "https://freesound.org/people/pfranzen/sounds/528807/", "by": "pfranzen", "lic": "CC0", "licu": "https://creativecommons.org/publicdomain/zero/1.0/", "use": ""}, {"t": "DJ Scratching a record", "u": "https://freesound.org/people/florianreichelt/sounds/683321/", "by": "florianreichelt", "lic": "CC0", "licu": "https://creativecommons.org/publicdomain/zero/1.0/", "use": ""}, {"t": "8-bit Rap Vocal - Yeah!", "u": "https://freesound.org/people/MoldyMelodies/sounds/784431/", "by": "MoldyMelodies", "lic": "CC0", "licu": "https://creativecommons.org/publicdomain/zero/1.0/", "use": ""}, {"t": "Hip Hop Beat #2 + Hey", "u": "https://freesound.org/people/TheFlakesMaster/sounds/404017/", "by": "TheFlakesMaster", "lic": "CC0", "licu": "https://creativecommons.org/publicdomain/zero/1.0/", "use": ""}, {"t": "YO!!!.aif", "u": "https://freesound.org/people/exotonestudio/sounds/416412/", "by": "exotonestudio", "lic": "CC0", "licu": "https://creativecommons.org/publicdomain/zero/1.0/", "use": ""}, {"t": "Yeah Boy", "u": "https://freesound.org/people/mokasza/sounds/810190/", "by": "mokasza", "lic": "CC-BY 4.0", "licu": "https://creativecommons.org/licenses/by/4.0/", "use": ""}, {"t": "Air Horn Hype.wav", "u": "https://freesound.org/people/zar.265/sounds/581334/", "by": "zar.265", "lic": "CC0", "licu": "https://creativecommons.org/publicdomain/zero/1.0/", "use": ""}, {"t": "Shouting Yeah.wav", "u": "https://freesound.org/people/tonsil5/sounds/416843/", "by": "tonsil5", "lic": "CC0", "licu": "https://creativecommons.org/publicdomain/zero/1.0/", "use": ""}, {"t": "boom.wav", "u": "https://freesound.org/people/Snapper4298/sounds/157245/", "by": "Snapper4298", "lic": "CC0", "licu": "https://creativecommons.org/publicdomain/zero/1.0/", "use": ""}]}, {"sec": "Schrift", "items": [{"t": "Luckiest Guy (font)", "u": "https://fonts.google.com/specimen/Luckiest+Guy", "by": "Astigmatic", "lic": "Apache 2.0", "licu": "https://www.apache.org/licenses/LICENSE-2.0", "use": "Comic words (BONK, KA-CHING, KABOOM …) and big titles. In the game since milestone 3: font"}]}, {"sec": "Danke! Vorauswahl für Grafiken (noch nicht im Spiel)", "items": [{"t": "Comic explosion (Kaboom)", "u": "https://opengameart.org/content/comic-explosion-kaboom", "by": "Lucas Beyer", "lic": "CC-BY 3.0", "licu": "https://creativecommons.org/licenses/by/3.0/", "use": ""}, {"t": "Gems - Set 01", "u": "https://opengameart.org/content/gems-set-01", "by": "GameArtForge", "lic": "CC-BY 3.0", "licu": "https://creativecommons.org/licenses/by/3.0/", "use": ""}, {"t": "Pixel Art Street Backgrounds", "u": "https://opengameart.org/content/pixel-art-street-backgrounds", "by": "CraftPix.net 2D Game Assets", "lic": "OGA-BY 3.0", "licu": "https://opengameart.org/content/oga-by-30-faq", "use": ""}, {"t": "Graffiti Constructor", "u": "https://opengameart.org/content/graffiti-constructor", "by": "CraftPix.net 2D Game Assets", "lic": "OGA-BY 3.0", "licu": "https://opengameart.org/content/oga-by-30-faq", "use": ""}, {"t": "Car wheel, Money stack", "u": "https://game-icons.net/1x1/delapouite/car-wheel.html", "by": "Delapouite", "lic": "CC-BY 3.0", "licu": "https://creativecommons.org/licenses/by/3.0/", "use": ""}, {"t": "Cut diamond, Gem chain, Trophy", "u": "https://game-icons.net/1x1/lorc/cut-diamond.html", "by": "Lorc", "lic": "CC-BY 3.0", "licu": "https://creativecommons.org/licenses/by/3.0/", "use": ""}, {"t": "Modular Characters", "u": "https://kenney.nl/assets/modular-characters", "by": "Kenney", "lic": "CC0", "licu": "https://creativecommons.org/publicdomain/zero/1.0/", "use": ""}, {"t": "Generic Items", "u": "https://kenney.nl/assets/generic-items", "by": "Kenney", "lic": "CC0", "licu": "https://creativecommons.org/publicdomain/zero/1.0/", "use": ""}, {"t": "UI Pack", "u": "https://kenney.nl/assets/ui-pack", "by": "Kenney", "lic": "CC0", "licu": "https://creativecommons.org/publicdomain/zero/1.0/", "use": ""}, {"t": "Retro Stereo Sprite", "u": "https://opengameart.org/content/retro-stereo-sprite", "by": "inog", "lic": "CC0", "licu": "https://creativecommons.org/publicdomain/zero/1.0/", "use": ""}, {"t": "Comic speech balloons", "u": "https://opengameart.org/content/comic-speech-balloons", "by": "Rawdanitsu", "lic": "CC0", "licu": "https://creativecommons.org/publicdomain/zero/1.0/", "use": ""}, {"t": "Vintage Comic Book Sound Effects", "u": "https://openclipart.org/detail/167585/vintage-comic-book-sound-effects", "by": "studio_hades", "lic": "CC0", "licu": "https://creativecommons.org/publicdomain/zero/1.0/", "use": ""}, {"t": "Simple Car Wheel Tire Rims Side View", "u": "https://openclipart.org/detail/171410/simple-car-wheel-tire-rims-side-view", "by": "qubodup", "lic": "CC0", "licu": "https://creativecommons.org/publicdomain/zero/1.0/", "use": ""}, {"t": "Classic car wheel", "u": "https://openclipart.org/detail/116557/classic-car-wheel", "by": "netalloy", "lic": "CC0", "licu": "https://creativecommons.org/publicdomain/zero/1.0/", "use": ""}, {"t": "Wheel", "u": "https://openclipart.org/detail/332671/wheel", "by": "vokimon", "lic": "CC0", "licu": "https://creativecommons.org/publicdomain/zero/1.0/", "use": ""}, {"t": "Golden trophy", "u": "https://openclipart.org/detail/193898/golden-trophy", "by": "jhnri4", "lic": "CC0", "licu": "https://creativecommons.org/publicdomain/zero/1.0/", "use": ""}, {"t": "Cash in Stacks", "u": "https://openclipart.org/detail/320175/cash-in-stacks", "by": "j4p4n", "lic": "CC0", "licu": "https://creativecommons.org/publicdomain/zero/1.0/", "use": ""}, {"t": "Pimp hat", "u": "https://openclipart.org/detail/14846/pimp-hat", "by": "nicubunu", "lic": "CC0", "licu": "https://creativecommons.org/publicdomain/zero/1.0/", "use": ""}, {"t": "Ultimate Gem Collection (free tier)", "u": "https://magory.itch.io/ultimate-gem-collections", "by": "Magory", "lic": "Author's terms: \"You're free to use these gemstones in any o", "licu": "", "use": ""}, {"t": "GRAFFITI SET #2", "u": "https://nknw.itch.io/graffiti-set-2", "by": "NKNW_Lab", "lic": "Author's terms: use in commercial and non-commercial project", "licu": "", "use": ""}]}];
const CR_THX=['Kenney (kenney.nl)','Lucas Beyer','GameArtForge','CraftPix.net','Delapouite & Lorc (game-icons.net)','inog','Rawdanitsu','studio_hades','qubodup','netalloy','vokimon','jhnri4','j4p4n','nicubunu','Magory','NKNW_Lab'];
function credits(back){
  const a=(u,t)=>u?`<a href="${u}" target="_blank" rel="noopener">${t}</a>`:t;
  const row=it=>`<li>${a(it.u,`<b>${it.t}</b>`)} · ${it.by}${it.lic?` · ${a(it.licu,it.lic)}`:''}${it.note?`<br><span class="muted">${it.note}</span>`:''}</li>`;
  modal(`<h2>Credits</h2><p class="muted">Alles, was in Felgen-Trader steckt, und von wem es ist. Tipp auf einen Titel für die Quelle, auf die Lizenz für den Lizenztext.</p>
   <h3>Gemacht von</h3><ul class="crl">${CR_IN.slice(0,3).concat([CR_IN[CR_IN.length-2]]).map(([x,y])=>`<li><b>${x}</b> · ${y}</li>`).join('')}</ul>
   ${CRL.map(x=>`<h3>${x.sec}</h3><ul class="crl">${x.items.map(row).join('')}</ul>`).join('')}`,
   [{label:'Abspann ansehen',cls:'ghost',fn:()=>creditsRoll(()=>credits(back))},{label:'Schließen',cls:'go',fn:()=>back&&back()}]);}
function creditsRoll(back){
  const cast=[['pops','POPS „Big Chrome“','Pops'],['spin','LIL’ SPIN','Du'],['cousine','KA-CHING KEKE','Feilsch-Profi'],['promoter','MEGAPHONE MO','Promoter'],['airbrush','CANDY PAINT CLEO','Lackiererin'],['schrauberin','ICE WRENCH IVY','Schrauberin'],['sterling','STERLING LUX','Der Böse. Mit Toupet.'],['bulle','WACHTMEISTER KLÜNGEL','Freund und Helfer. Vor allem Sterlings.'],['azubi','AZUBI KNÖLLCHEN','Hält die Tüte']];
  const html=`<div class="roll"><div class="roll-in" style="--dur:48s"><div class="big1">FELGEN-TRADER</div><p class="sm">Ein Spiel über Felgen, Familie und Würde</p>
   <h3>Besetzung</h3>${cast.map(([f,n,r])=>`<p><b>${n}</b> · ${r}</p>`).join('')}<div class="figrow">${cast.map(([f])=>`<img src="${figSrc(f,f==='sterling'?'angry':f==='bulle'?'laugh':f==='azubi'?'cash':'hyped')}" alt="">`).join('')}</div>
   <p><b>Die Kundschaft</b> · ${[...ROSTER,...VIPR].map(r=>r.name).join(', ')}</p>
   <h3>Gemacht von</h3>${CR_IN.map(([a,b])=>`<p class="sm">${a}</p><p>${b}</p>`).join('')}
   <h3>Danke!</h3><p>An alle, die ihre Kunst frei teilen. Ihre Arbeit ist unsere Vorauswahl für die nächsten Versionen:</p><p>${CR_THX.join(' · ')}</p><p class="sm">Alle Lizenzen und Links: CREDITS.md</p>
   <h3>Besonderer Dank</h3><p>An den Dönerspieß. Er hat sich immer gedreht.</p><p>An Pops’ Rücken. Er hat drei Ohnmachten überlebt.</p>
   <div class="big1" style="font-size:34px;margin:40px 0 60px">FELGEN 4 LIFE</div></div></div>`;
  if(SND.on)ac();musicStart('credits');
  modal(`<h2>Abspann</h2>${html}`,[{label:'Schließen',cls:'go',fn:()=>{musicStart(musicFor());back&&back();}}]);$('#mbox').classList.add('rollbox');
  const r=$('#mbox .roll-in');r.addEventListener('animationend',e=>{if(e.target===r&&r.isConnected&&!$('#modal').hidden)$('#mbox [data-mb="0"]').click();});} /* rolled through: closes itself, the same way as the button */
function end(title,html,col,extra){S.story=[];if(!/Das Haus/.test(title))play('trombone');S.phase='ending';S.ending={title,html,col,extra};fx(({'Pleite, aber mit Würde':'PLEITE!','Akt 5: Das Haus gehört euch':'BLOCK-PARTY!'}[title]||title).toUpperCase(),col);render();}

/* Booster pack: a Schrottkiste or an old set opens as face-down cards. The parts are already in S.parts (and saved)
   when the window opens, so closing it early or reloading loses nothing; the cards only show what you got. */
const PH={stern:'Wire',lippe:'Flach',cap:'Logo',finish:'Chrom',size:'18"'};
const withPH=o=>{const r={};SK.forEach(k=>r[k]=o[k]||{slot:k,v:PH[k],tier:1,hidden:false});return r;};
const PKW=['ROST.','OK.','SAUBER!','BLING!','JACKPOT!'],PKC=['#b8a99a','#9aa3ab','#2fbf9f','#ffd23f','#ff3fa4'];
/* Kisten vom Schrottplatz: open, flip, keep `take` of `n`. The unopened pack lives in S.pack (saved), so a reload
   reopens it instead of losing the money; the chosen parts move into S.parts in one step when you press "Nehmen". */
const crateCost=K=>r10(K.price*costMult()*BAL.crate*(S.perkToday&&S.perkToday.disc?.7:1));
/* which slots a crate holds: 5-part crates hold one of each; small crates lean towards slots you have few parts of */
function crateSlots(n){if(n>=SK.length){const o=SK.slice().sort(()=>Math.random()-.5);return n>SK.length?o.concat(crateSlots(n-SK.length)):o;} /* Lotte's extra part leans to what you lack */
  const pool=SK.slice(),out=[];while(out.length<n&&pool.length){const w=pool.map(k=>1/Math.pow(1+S.parts.filter(p=>p.slot===k).length,1.5)),t=w.reduce((a,b)=>a+b,0);
    let r=Math.random()*t,i=0;while(i<w.length-1&&(r-=w[i])>0)i++;out.push(pool.splice(i,1)[0]);}return out;}
/* today's scrapyard: 4 crates, gone is gone. At least one Schrottkiste, at most one Mega. */
function genCrates(){const ks=['schrott'];while(ks.length<4+(S.crew.oemer?1:0)){const r=Math.random();ks.push(r<.45?'schrott':r<.85||ks.includes('mega')?'jumbo':'mega');}
  S.crates=ks.map(k=>({k,sold:false}));if(S.crew.oemer)S.crates.unshift({k:'mega',sold:false,free:true});}
/* per part you keep: Schrott 10 $, Jumbo 25 $, Mega 33 $; better odds the more you pay. The Schrottkiste is a pick again (2 of 3: pick 1 starved the parts supply, bot went bankrupt in week 5)
   (Henrik: keeping all three took the choice out of opening it) */
const PACKS={schrott:{name:'Schrottkiste',n:3,take:2,price:20,shift:-.15,leg:.005,txt:'3 Teile, du nimmst 2. Eher was dir fehlt.'},
  jumbo:{name:'Jumbo-Kiste',n:5,take:2,price:50,shift:-.05,leg:.01,txt:'Von jedem Teil eins, du nimmst 2'},
  mega:{name:'Mega-Kiste',n:5,take:3,price:100,shift:.05,leg:.04,txt:'Von jedem Teil eins, du nimmst 3. Mehr Bling-Chance!'}};
/* Opening a crate, like a booster pack: (1) the crate shakes, harder and harder, (2) it bursts with splinters,
   (3) the cards fly out face down, left to right, (4) they flip one by one, left to right, (5) then you pick.
   The parts are rolled and saved when the crate is bought; a reload skips straight to the cards. */
let PKRUN=0;
function openPack(){const P=S.pack;if(!P)return;const all=P.take>=P.parts.length,fresh=!P.open.length,run=++PKRUN;
  /* 🔥 in the corner: this part is on today's "Heute gefragt" board (same list the board above the cards shows) */
  const hot=hotMap();
  const cards=P.parts.map((p,i)=>`<div class="bp t${p.tier}${P.open.includes(i)?' open':''}${P.pick.includes(i)?' picked':''}${fresh?' hidden-card':''}" id="bp-${i}" data-act="flip" data-id="${i}"><div class="bp-in"><div class="bp-back">?</div><div class="bp-front"><span class="bp-word" style="color:${PKC[p.tier]}">${PKW[p.tier]}</span>${partIcon(p,70)}<span class="sl">${SLOTS[p.slot][0]}</span><b>${p.v}</b><span class="tier" style="color:${TCOL[p.tier]}">${TIERS[p.tier]}</span>${hotTag(hot,p)}${(n=>`<span class="bp-own own ${n?'':'none'}">${n?'hast '+n:'fehlt'}</span>`)(ownCount(p.slot,p.v))}</div></div><span class="bp-tick"></span></div>`).join('');
  modal(`<h2>${P.title}</h2><div class="bp-goal${P.take>2?' many':''}"><div class="bp-say"><b id="bphint">${fresh?'Es wackelt …':''}</b>${all?'':'<span>Tipp auf die Karten. Der Rest bleibt auf dem Schrottplatz.</span>'}</div>${all?'':`<div class="bp-slots">${Array.from({length:P.take},()=>'<i class="bp-slot"></i>').join('')}</div>`}</div>
    ${S.phase==='morning'||S.phase==='customer'?`<details class="bp-vibes" open><summary>📋 Heute gefragt</summary><div class="orders vibes">${vibes(todaysOrders())}</div></details>`:''}
    <div class="bp-stage">${fresh?`<div class="bp-crate" id="bpcrate">${crateSVG(P.kind||'schrott',150)}</div>`:''}<div class="bp-row${fresh?'':' choose'}">${cards}</div></div>
    <div class="row" style="justify-content:center;gap:8px;margin-top:14px"><button class="go" id="bptake" data-act="take"></button></div>`,[]);packUI();
  const alive=()=>run===PKRUN&&S.pack===P&&!$('#modal').hidden&&!!$('#bphint'); // another window may have replaced the crate
  const flipRest=()=>{let d=120;P.parts.forEach((q,i)=>{if(P.open.includes(i))return;setTimeout(()=>{if(alive()&&!P.open.includes(i))ACT.flip(i);},d);d+=q.tier>=3?750:320;});
    setTimeout(()=>{if(alive()){$('.bp-row').classList.add('choose');packUI();}},d);};
  if(!fresh){flipRest();return;}
  const cr=$('#bpcrate'),best=Math.max(...P.parts.map(q=>q.tier)),reduce=matchMedia('(prefers-reduced-motion: reduce)').matches;
  let broke=false;
  const burstOut=()=>{if(broke||!alive())return;broke=true;const r=cr.getBoundingClientRect(),x=r.left+r.width/2,y=r.top+r.height/2;
    play('crack');burst(x,y,30,['#a0703c','#6b4423','#c48a2c','#3a2a1a'],170,12);if(best>=3)burst(x,y,20,best>=4?GEMS:['#ffd23f','#fff'],200,8);
    cr.classList.add('gone');setTimeout(()=>{if(cr.isConnected)cr.remove();},300);
    /* cards fly out from the crate to their places, left to right */
    document.querySelectorAll('.bp.hidden-card').forEach((el,i)=>{const e=el.getBoundingClientRect();el.classList.remove('hidden-card');
      el.animate([{transform:`translate(${x-e.left-e.width/2}px,${y-e.top-e.height/2}px) scale(.2) rotate(${rnd(-40,40)}deg)`,opacity:0},{transform:'none',opacity:1}],{duration:reduce?1:280,delay:reduce?0:i*60,easing:'cubic-bezier(.2,.9,.3,1.2)',fill:'backwards'});
      setTimeout(()=>{if(alive())play('card');},i*60);});
    $('#bphint').textContent='Aufdecken …';setTimeout(()=>{if(alive())flipRest();},P.parts.length*60+200);};
  cr.onclick=burstOut; /* tap to break it open now */
  if(reduce){burstOut();return;}
  /* shake: three rattles, each harder; a crate with bling inside glows */
  [0,190,350,480].forEach((t,k)=>setTimeout(()=>{if(!alive()||broke)return;cr.className='bp-crate shake'+k+(best>=3&&k>=2?(best>=4?' glow4':' glow3'):'');play('rattle',k);},t));
  setTimeout(burstOut,620);}
function packUI(){const P=S.pack,b=$('#bptake');if(!P||!b)return;const all=P.take>=P.parts.length;
  const left=all?0:P.take-P.pick.length,row=$('.bp-row'),choose=row.classList.contains('choose');
  /* the button stays readable and tappable while parts are missing: a tap then points at the cards (see take) */
  b.textContent=all?'Alles in den Baukasten':left?`Noch ${left} aussuchen`:`${P.take} Teile nehmen!`;b.classList.toggle('wait',left>0);
  if(choose||P.pick.length)$('#bphint').textContent=all?'Ein Geschenk: alles gehört dir!':!left?'Passt!':P.pick.length?`Noch ${left} ${left>1?'Teile':'Teil'}!`:`Nimm ${P.take} Teile!`;
  row.classList.toggle('full',!all&&!left);row.classList.toggle('gift',all);
  P.parts.forEach((_,i)=>{const el=$('#bp-'+i);if(!el)return;const on=P.pick.includes(i);el.classList.toggle('picked',on);el.querySelector('.bp-tick').textContent=on?'✓':'';});
  document.querySelectorAll('.bp-slot').forEach((el,n)=>{const i=P.pick[n],k=i==null?'':String(i);if(el.dataset.i===k)return;el.dataset.i=k;el.classList.toggle('on',i!=null);el.innerHTML=i==null?'?':partIcon(P.parts[i],44);});}
/* Card reveal effects, bigger the better the part: dust for rust, sparks for clean, rays + confetti for bling, flash + shake + rays + lots of confetti for a jackpot. */
function burst(x,y,n,cols,dist,size){for(let k=0;k<n;k++){const d=document.createElement('i');d.className='pk-fx';const sz=size*rnd(.6,1.3);
  Object.assign(d.style,{left:x-sz/2+'px',top:y-sz/2+'px',width:sz+'px',height:sz+'px',borderRadius:'50%',background:pick(cols)});document.body.appendChild(d);
  const a=rnd(0,6.283),r=dist*rnd(.5,1.2);d.animate([{transform:'translate(0,0) scale(1)',opacity:1},{transform:`translate(${Math.cos(a)*r}px,${Math.sin(a)*r+20}px) scale(.3)`,opacity:0}],{duration:rnd(500,900),easing:'cubic-bezier(.1,.7,.3,1)'}).onfinish=()=>d.remove();}}
function partFx(p,el){const r=el&&el.getBoundingClientRect(),x=r?r.left+r.width/2:innerWidth/2,y=r?r.top+r.height/2:innerHeight/2;
  if(p.tier>=3&&r){const ray=document.createElement('div');ray.className='pk-fx pk-ray';const D=p.tier>=4?340:230;Object.assign(ray.style,{left:x-D/2+'px',top:y-D/2+'px',width:D+'px',height:D+'px'});ray.style.setProperty('--c',p.tier>=4?'rgba(255,63,164,.75)':'rgba(255,210,63,.8)');document.body.appendChild(ray);setTimeout(()=>ray.remove(),2300);
    el.classList.remove('boom');void el.offsetWidth;el.classList.add('boom');}
  if(p.tier>=4){const f=document.createElement('div');f.className='pk-fx pk-flash';document.body.appendChild(f);setTimeout(()=>f.remove(),520);
    $('#mbox')?.animate([{transform:'translate(0,0)'},{transform:'translate(-8px,4px)'},{transform:'translate(7px,-5px)'},{transform:'translate(-5px,3px)'},{transform:'translate(0,0)'}],{duration:380});
    burst(x,y,46,GEMS.concat(['#fff','#ffd23f']),190,11);confetti(110);fx('JACKPOT!!!','#ff3fa4');play('fanfare');play('bling');say('pops',pick(POPS.reveal));}
  else if(p.tier>=3){burst(x,y,26,['#ffd23f','#fff3b0','#fff'],140,9);confetti(40);play('bling');say('pops',pick(POPS.reveal));}
  else if(p.tier===2){burst(x,y,12,['#2fbf9f','#bff5e8','#fff'],90,7);play('clonk');}
  else if(p.tier===0){burst(x,y+30,10,['#a08b74','#8b7b6a','#cbbca9'],60,12);play('bonk1');}
  else play('clonk');}
const BK={flash:null};
/* ---------- actions ---------- */
const ACT={
  lab(){location.href='?lab';},
  snd(){SND.on=!SND.on;store.set('felgen-sound',SND.on?'on':'off');if(!SND.on)stopWhir();else play('good');musicStart(musicFor());renderHUD();},
  mus(){if(TITLE&&TWAIT&&MUS.on&&SND.on){ac();musicStart(musicFor());return;} /* this very tap starts the waiting music, it must not switch it off */MUS.on=!MUS.on;store.set('felgen-music',MUS.on?'on':'off');if(MUS.on&&!SND.on){SND.on=true;store.set('felgen-sound','on');}ac();musicStart(musicFor());renderHUD();},
  buy(i){const m=S.market[i];if(!m||m.sold||S.cash<m.price)return;S.cash-=m.price;m.p.cost=m.price;S.parts.push(m.p);m.sold=true;pow('here','GEKAUFT!',{size:28});play('clonk');renderAll();},
  /* Buying checks money and "no other pack open" and pays in the same synchronous step, so a double click cannot buy twice. */
  crate(i){if(S.pack){openPack();return;}const cr=S.crates&&S.crates[+i];if(!cr||cr.sold)return;const k=cr.k,K=PACKS[k],cost=cr.free?0:crateCost(K);if(S.cash<cost)return;
    cr.sold=true;S.cash-=cost; /* stock claim and payment in the same tick: a double click buys this crate once */
    S.pack={title:K.name+'!',kind:k,paid:cost,take:K.take+(S.crew.lotte?1:0),open:[],pick:[],parts:crateSlots(K.n+(S.crew.lotte?1:0)).map(sl=>mkPart(sl,null,rollTier(K.shift,K.leg),false))};
    if(S.crew.lotte)crewDid('lotte',0,1);if(cr.free)crewDid('oemer',crateCost(K),1);
    play('clonk');say('pops',k==='mega'?'Die Mega-Kiste! Da riecht sogar der Rost nach Geld.':'Schrottkiste! Wie Weihnachten, nur rostiger.');renderAll();openPack();},
  flip(i){const P=S.pack;i=+i;const p=P&&P.parts[i],el=$('#bp-'+i);if(!p||!el)return;
    if(el.dataset.busy)return;
    /* the card trembles first (longer, and glowing, if something good is under it), then flips; the part is already decided and saved */
    if(!P.open.includes(i)){P.open.push(i);saveGame();el.dataset.busy=1;el.classList.add('tease');if(p.tier>=3)el.classList.add('rare',p.tier>=4?'r4':'r3');
      setTimeout(()=>{el.classList.remove('tease','rare','r3','r4');el.classList.add('open');play('whoosh');setTimeout(()=>{delete el.dataset.busy;if(S.pack===P)partFx(p,el);},200);},p.tier>=3?340:130);return;}
    if(P.take>=P.parts.length)return;const k=P.pick.indexOf(i);if(k>=0)P.pick.splice(k,1);else if(P.pick.length<P.take){P.pick.push(i);play('pop');}else{pow('#bptake','ERST EINS ABWÄHLEN',{size:18,color:'#fff'});return;}packUI();saveGame();},
  flipall_unused(){const P=S.pack;if(!P)return;let d=0;P.parts.forEach((_,i)=>{if(!P.open.includes(i)){setTimeout(()=>{if(S.pack===P&&!P.open.includes(i))ACT.flip(i);},d);d+=P.parts[i].tier>=3?900:520;}});},
  take(){const P=S.pack;if(!P)return;const all=P.take>=P.parts.length;if(!all&&P.pick.length!==P.take){ /* too few picked: nothing is taken, the cards wobble to show where to tap */
      play('bonk1');document.querySelectorAll('.bp.open:not(.picked)').forEach(el=>el.animate([{transform:'rotate(0)'},{transform:'rotate(-4deg)'},{transform:'rotate(4deg)'},{transform:'rotate(-3deg)'},{transform:'rotate(0)'}],{duration:340}));return;}
    const got=all?P.parts:P.pick.map(i=>P.parts[i]);if(P.paid)got.forEach((p,i)=>{p.cost=Math.floor(P.paid*(i+1)/got.length)-Math.floor(P.paid*i/got.length);}); /* the crate's price, split over the parts you kept */
    S.parts.push(...got);S.pack=null;S.packsN=(S.packsN||0)+1;$('#modal').hidden=true;
    pow('here',`+${got.length} TEILE!`,{size:30});play('brrt');renderAll();},
  open(){S.phase='customer';S.served=0;S.today={sold:0,earned:0};nextCustomer();},
  sel(id){const p=S.parts.find(x=>x.id==id);if(!p)return;S.sel[p.slot]=S.sel[p.slot]===p.id?null:p.id;renderBench();},
  /* Baukasten: tapping a part picks it for the set. A hidden part is revealed on the same tap (10 $), so there is no separate reveal button. */
  pick(id){const p=S.parts.find(x=>x.id==id);if(!p)return;if(S.sel[p.slot]===p.id&&Date.now()-(BK.pickT||0)<600)return;BK.pickT=Date.now();p.hidden=false;
    if(S.sel[p.slot]===p.id)S.sel[p.slot]=null;else{S.sel[p.slot]=p.id;play('clonk');BK.flash=p.id;}
    renderBench();saveGame();},
  hud(k){let t=$('#hudtip');const el=document.querySelector(`#hud [data-id=${k}]`);if(t&&t.dataset.k===k){t.remove();return;}if(t)t.remove();if(!el||!HUDTXT[k])return;
    t=document.createElement('div');t.id='hudtip';t.dataset.k=k;t.innerHTML=HUDTXT[k]();$('#hud').appendChild(t);
    const r=el.getBoundingClientRect(),h=$('#hud').getBoundingClientRect();t.style.top=(r.bottom-h.top+8)+'px';t.style.left=Math.max(6,Math.min(r.left-h.left,h.width-t.offsetWidth-6))+'px';},
  polish(id){const [pid,shown]=String(id).split(':');const p=S.parts.find(x=>x.id==pid);if(!p)return;
    if(shown!=null&&+shown!==p.tier)return; /* double tap: the first tap already polished, the second saw the old price and must not pay the next one */p.hidden=false;
    const max=S.crew.schrauberin?4:2;if(p.tier>=max)return;const c=polishCost(p.tier);if(S.cash<c)return;
    if(!TEXT&&!BOT){if(Date.now()-(BK.polT||0)<450)return;BK.polT=Date.now();} /* a fast double click lands on the fresh button of the next level: pay once */
    if(S.crew.schrauberin)crewDid('schrauberin',polishFull(p.tier)-c,1);S.cash-=c;p.pol=(p.pol||0)+c;p.up=(p.up||0)+1;p.tier++;
    if(p.tier===3){pow('here','ICE ICE!',{color:'#bfefff',size:40});play('bling');say('pops',pick(POPS.ice));if(S.crew.schrauberin)say('schrauberin','Gib mir Sonnenbrillen. Für alle.','polish');}
    else if(p.tier===4){fx('JUWELEN!!!','#ff3fa4');setTimeout(()=>{fx('PIMP-CUP!');play('fanfare');},600);play('bling');say('pops',pick(POPS.jewel));crewMood('hyped');if(S.crew.schrauberin)S.moods.schrauberin='polish';}else{pow('here','BLITZBLANK!',{size:30});play('squeak');}
    renderAll();},
  paint(id){const p=S.parts.find(x=>x.id==id);if(!p||!S.crew.airbrush)return;const o=['Chrom','Gold','Candy'];p.v=o[(o.indexOf(p.v)+1)%3];pow('here','PSCHHHT!',{color:FIN[p.v],size:34});play('spray');say('airbrush',pick(CREW.airbrush.lines),'spray');renderAll();},
  build(){const ps={};for(const k of SK){const p=S.parts.find(x=>x.id===S.sel[k]);if(!p)return;ps[k]=p;}
    if(S.phase==='customer'&&S.customer&&S.customer.step==='arrive'&&tooPoor(S.customer,Math.min(...SK.map(k=>ps[k].tier)))){pow('here','„NÖ.“',{size:26,color:'#ff4d4d'});play('bad');return;} /* parts stay loose */
    S.parts=S.parts.filter(x=>!SK.some(k=>ps[k]===x));const set={id:uid++,parts:ps};S.sets.push(set);S.sel={};
    if(S.phase==='customer'&&S.customer&&S.customer.step==='arrive'){ACT.mount(set.id);return;} /* customer waiting: no detour through the Lager */
    pow('here','ZACK! NEUER SATZ!',{size:28});play('brrt');if(S.phase==='evening'&&S.day===4){VIEW='scene';render();scrollTo({top:0});return;}renderAll();},
  dism(id){const i=S.sets.findIndex(x=>x.id==id);if(i<0)return;SK.forEach(k=>S.parts.push(S.sets[i].parts[k]));S.sets.splice(i,1);renderAll();},
  box(id){const i=S.boxes.findIndex(x=>x.id==id);if(i<0)return;const b=S.boxes[i];S.boxes.splice(i,1);
    const ps=SK.map(k=>{let v=null;if(k==='stern'&&Math.random()<.6)v=TYPES[b.type].stern;if(k==='size'&&Math.random()<.6)v=TYPES[b.type].size;return mkPart(k,v,rollTier(b.pay!=null&&b.pay<60?-.35:-.05),false);}); /* junk sale (<60 $): old set holds only Schrott/Gebraucht */if(S.pack){S.boxes.splice(i,0,b);openPack();return;}S.pack={title:'Altsatz von '+b.from,kind:'schrott',take:2,open:[],pick:[],parts:ps};play('clonk');renderAll();openPack();},
  fetch(){if(!S.customer||S.customer.step!=='arrive')return;VIEW='build';play('whoosh');render();scrollTo({top:0,behavior:'smooth'});},
  keller(k){const c=S.customer,today=S.week*10+S.day;if(S.phase!=='customer'||!c||c.step!=='arrive'||!SLOTS[k]||S.kellerD===today||S.parts.some(p=>p.slot===k))return;
    S.kellerD=today; /* claimed first: a double click or a second tab gets nothing more today */
    const p=mkPart(k,pick(SLOTS[k][1]),0,false);p.keller=true;S.parts.push(p);S.sel[k]=p.id;BK.flash=p.id;
    play('bonk1');say('pops','Hier, aus meinem Keller. Nicht fragen, woher. Und nicht anfassen ohne Handschuhe.');renderAll();},
  /* Each of these takes the item out of its old place before anything else, so a double click can't sell or move it twice. */
  sellpart(id){if(S.phase!=='morning'||Date.now()-(BK.pickT||0)<600)return;BK.pickT=Date.now(); /* a double click must not sell the next part that slides under the mouse */const i=S.parts.findIndex(x=>x.id==id);if(i<0)return;const p=S.parts[i],v=partSell(p);if(!v)return;
    S.parts.splice(i,1);if(S.sel[p.slot]===p.id)S.sel[p.slot]=null;S.cash+=v;pow('#bench',`+${v} $`,{size:26,color:'#2fbf71'});play('cash');renderAll();},
  back(){VIEW='scene';render();scrollTo({top:0,behavior:'smooth'});},
  eil(k){const c=S.customer;if(S.phase!=='customer'||!c||c.step!=='arrive'||eilUsed(c,k))return;const v=wishSlots(c.wish)[k],cost=eilCost();if(!v||S.cash<cost)return;
    c.eil=true;S.cash-=cost;if(S.crew.sigi)crewDid('sigi',eilFull(),1);const p=mkPart(k,v,1,false);p.cost=cost;S.parts.push(p);S.sel[k]=p.id;BK.flash=p.id; /* c.eil is set before anything else: a double click buys once */
    pow('#bench','🚚 EILBESTELLUNG!',{size:26});play('cash');S.crew.sigi?say('sigi','Der Fahrer schuldet mir noch was. Kostet nix.','hyped'):say('pops','Eilbestellung?! Der Kurier hat mehr verlangt als mein Zahnarzt.');renderAll();},
  ebuild(){if(S.phase!=='evening')return;VIEW='ebuild';play('whoosh');render();scrollTo({top:0,behavior:'smooth'});},
  eback(){VIEW='scene';render();scrollTo({top:0,behavior:'smooth'});},
  mount(id){const c=S.customer;if(!c||c.step!=='arrive')return;const i=S.sets.findIndex(x=>x.id==id);if(i<0||tooPoor(c,setQ(S.sets[i])))return;
    VIEW='scene';scrollTo({top:0,behavior:'smooth'});const set=S.sets.splice(i,1)[0];allParts(set).forEach(p=>p.hidden=false);c.set=set;c.m=matchInfo(set,c.wish);c.q=setQ(set);
    /* a set that ignores the wish pays far less, but never less than its parts at the dealer */
    const worth=st=>Math.max(c.budget*(.15+1.05*Math.pow(c.m.ratio,2))*(c.m.all?1.2:1)*QMULT[setQ(st)],SK.reduce((a,k)=>a+partSell(st.parts[k]),0)*1.35);
    c.base=worth(set);
    /* what your polishing added: the same set with every part as it was before (p.up = levels polished). Only for the receipt. */
    const raw={...set,parts:Object.fromEntries(SK.map(k=>{const p=set.parts[k];return [k,{...p,tier:p.tier-(p.up||0)}];}))};
    c.polN=SK.filter(k=>set.parts[k].up).length;c.rawQ=setQ(raw);c.polPlus=c.polN?c.base-worth(raw):0;
    c.baseHint=r10(c.base*rnd(.9,1.1)); /* fixed once, so the bubble doesn't change on every render */
    c.step='spin';
    pow('#ccar .wr','BRRRT!',{fy:.5,size:28,delay:60});pow('#ccar .wf','BRRRT!',{fy:.5,size:28,delay:320});play('brrt');play('brrt',.28);
    pow('#ccar',c.q>=4?'BLING BLING!!!':c.q>=3?'ICE!':c.m.all?'PASST!':'NAJA...',{size:44,fy:.1,delay:700,color:c.q>=4?'#ff3fa4':c.q>=3?'#bfefff':null});setTimeout(()=>play(c.q>=3?'bling':c.m.all?'good':'bad'),700);
    say('pops',pick(c.m.all?POPS.mountAll:c.m.ratio>=.5?POPS.mountHalf:POPS.mountBad));
    c.msg=c.q>=4?'*fällt auf die Knie* ICH SEHE MEIN SPIEGELBILD. ICH SEHE GOTT.':c.q>=3?'Ist das... Ice? Meine Augen! Meine schönen Augen!':c.m.all?fresh('m-all',['Genau so hab ich mir das vorgestellt!','Das sind sie. DAS SIND SIE!','Ich hab davon geträumt. Wirklich. Genau so.']):fresh('m-some',['Hm. Okay. Mal sehen, wie die laufen.','Nicht ganz, was ich gesagt hab. Aber zeig mal.','Na ja. Dreh die mal.','Hast du mir überhaupt zugehört? Gut, lass laufen.']);
    renderAll();},
  rshop(k){const r=RSHOP.find(x=>x.k===k);if(!r)return;const cost=rcost(r);if(S.respekt<cost)return;
    if(r.once){S.perkNext=S.perkNext||{};if(S.perkNext[k])return;S.perkNext[k]=true;}
    if(k==='kiste'){if(S.pack)return;const K=PACKS.jumbo;S.pack={title:'Pops’ Geheimkiste!',kind:'jumbo',take:K.take,open:[],pick:[],parts:crateSlots(K.n).map(sl=>mkPart(sl,null,rollTier(K.shift+.05,K.leg),false))};}
    S.respekt-=cost;if(k==='cust')S.kumpelN=(S.kumpelN||0)+1;play('cash');pow('#stage','✊ −'+cost,{size:26});renderAll();if(k==='kiste')openPack();},
  bagopen(){const c=S.customer;if(!c)return;c.bagSeen=true;ACT.box(c.trade);},
  bagkeep(){const c=S.customer;if(!c)return;c.bagSeen=true;pow('.lager-row','+ ALTSATZ',{size:24});play('clonk');renderAll();},
  away(){const c=S.customer;if(!c||c.step!=='arrive')return; /* only while waiting: a double click must not cost Respekt twice */VIEW='scene';c.step='left';c._leftAt=performance.now();if(c.back&&minQ(c)){c.gone=true;c.free=true; /* picky customers cost no Respekt: you can't always have their parts */c.msg=c.vip?'Dann eben nicht. Mein Chauffeur ist enttäuscht. Ich auch.':'Dann fahr ich halt zu Chrome-Chain. Die haben wenigstens saubere Teile.';say('pops',c.vip?'VIPs sind wie Katzen, Kind. Die kommen, wann sie wollen.':'Wer viel will, muss auch mal leer ausgehen. Kein Beinbruch.');}
    else if(c.back){S.respekt=Math.max(0,S.respekt-1);c.gone=true;c.msg='Zweimal?! Ich komm nie wieder. Und das erzähl ich jedem.';gossip('gone',c.name,c.fem);say('pops','Den siehst du nie wieder. Und seine Kumpels auch nicht.');}
    else{c.willBack=true;(S.back=S.back||[]).push(backCopy(c));c.msg=pick(LATER);say('pops',c.vip&&!S.crew.schrauberin?`Morgen kommt ${c.fem?'sie':'er'} wieder. Hol dir heute Abend Ivy, die poliert bis Bling!`:'Morgen kommt er wieder. Bau ihm was Richtiges.');}
    pow('.custfig',c.gone?'PFFF!':'BIS MORGEN!',{color:'#d0d0d0'});play('bad');renderAll();scrollTo({top:0,behavior:'smooth'});},
  toHaggle(){const c=S.customer;if(!c||c.step!=='spin')return;c.step='haggle';c.like=c.like||LIKES[[...c.name].reduce((a,ch)=>a+ch.charCodeAt(0),0)%LIKES.length];
    const weak=talkWeak(c),base=c.max;c.max=base*(1-WEAKDROP*weak); /* mood starts lower too: it compares max with base */
    c.talk={round:1,weak,base,deck:talkDeck(c,weak),hand:null,done:false,boost:false,chain:0,swapped:false,log:[],chat:[],fresh:'all',last:c.beatTag||null}; /* the dance result stays beside the headline in round 1 */
    c.talk.ask=talkAsk(c);
    say('pops',weak?`Autsch. ${weakWhy(c)} ${c.fem?'Sie':'Er'} bohrt jetzt genau da nach. Bluffen oder ehrlich sein, raus kommst du nicht.`:'Hör zu, was '+(c.fem?'sie':'er')+' fragt, und antworte passend. Das bringt am meisten.');c.msg=c.talk.ask.t;renderStage();},
  line(i){const c=S.customer;if(TALKBUSY||!c||c.step!=='haggle'||!c.talk||c.talk.done||c.talk.show)return;const T=c.talk;if(!T.hand||!T.hand[+i])return;
    if(c.patience<=0){walkOff(c);return;}
    const el=document.querySelectorAll('#stage .tk')[+i],o=ACT_play(c,+i);saveGame();TALKBUSY=true;
    const go=()=>{TALKBUSY=false;if(S.customer!==c||c.step!=='haggle'||c.talk.done)return;ACT.tnext();};
    talkShow(c,el,o).then(()=>tsleep(TEXT||BOT?0:500)).then(go,go);}, /* half a second to read the answer, then the next question and cards come by themselves */
  /* After a card: on to the next question, the price or the walk-off. What the last card did stays as one line above the new cards. */
  tnext(){const c=S.customer;if(TALKBUSY||!c||c.step!=='haggle'||!c.talk||!c.talk.show)return;const T=c.talk;T.last={res:T.show.sh||T.show.res,up:T.show.up};delete T.show;
    if(c.patience<=0){walkOff(c);return;}if(T.round>3){talkDone(c);return;}c.msg=T.ask.t;renderStage();},
  /* Skip: Pops plays the rest for you, always the card with the best odds. Same rules and risks, so a weak set still has no free way out;
     only the last heart is safe, because nobody should lose a customer without having seen why. */
  tskip(){const c=S.customer;if(TALKBUSY||!c||c.step!=='haggle'||!c.talk||c.talk.done)return;const T=c.talk;delete T.show;
    while(T.round<=3&&c.patience>0){const H=talkHand(c),P=H.map(x=>talkProf(c,x).p);ACT_play(c,P.indexOf(Math.max(...P)));c.patience=Math.max(1,c.patience);delete T.show;}
    play('whoosh');talkDone(c);},
  /* Skip the dance: counts as an average one, no bonus and no loss */
  bskip(){const c=S.customer;if(!c||c.step!=='spin'||c.spinRes)return;c.spinR=.5;c.hits=0;c.max=r10(c.base);c.spinRes='Übersprungen.';beatHush();ACT.toHaggle();},
  tswap(){const c=S.customer;if(c&&c.talk&&c.talk.show||TALKBUSY||!c||c.step!=='haggle'||!c.talk||c.talk.done||c.talk.swapped||c.patience<=1)return;const T=c.talk;
    T.swapped=true;c.patience--;T.log.push('🔄 Hand getauscht: −1 ❤️');play('whoosh');
    const old=T.hand,fresh=[];while(fresh.length<3&&T.deck.some(x=>!old.concat(fresh).some(h=>h.id===x.id))){const d={...T},x=talkDraw({...c,talk:{...d,deck:T.deck.filter(y=>!old.some(h=>h.id===y.id))}},fresh);fresh.push(x);}
    T.hand=fresh.concat(old).slice(0,3);T.fresh='all';saveGame();renderStage();},
  phop(k){if(S.phase==='ending')partyMove(k);},
  offer(){const c=S.customer;if(!c||c.step!=='haggle')return;const v=djSet();if(!v){$('#price').focus();return;} /* empty field: nothing is offered */c.lastOffer=v;c.counter=null;
    if(v<=Math.round(c.max)){deal(v,false);return;} /* the screen shows money(c.max), rounded: that number is the real limit */
    const r=v/c.max;c.patience--;c.msg=r>1.6?fresh('c-laugh',CUST.laugh):r>1.25?fresh('c-sweat',CUST.sweat):fresh('c-close',CUST.close);
    if(c.patience<=0){walkOff(c);return;}
    const w=r>1.6?['HAHAHA!','laugh']:r>1.25?['SCHLUCK!','bad']:['HMMM...','wobble'];pow('.custfig',w[0],{size:36,color:r>1.6?'#ffd23f':'#fff'});play(w[1]);
    if(r<=1.5){c.counter=Math.floor(c.max*rnd(.9,.97)/10)*10;c.msg+=` Ich geb dir ${money(c.counter)}. Mein Angebot.`;} /* close to the real limit, not a lowball */
    renderStage();},
  counter(){const c=S.customer;if(c&&c.counter)deal(c.counter,true);},
  next(){if(NEXTING)return;const go=()=>{NEXTING=false;if(S.served>=custPerDay())toEvening();else nextCustomer();};
    const car=$('.carbox'),c=S.customer;
    /* a customer who walked off first finishes leaving (drive-out runs .7 s), so the next one never drives into the old car */
    if(c&&c.step==='left'&&c._leftAt){const rest=750-(performance.now()-c._leftAt);if(rest>0){NEXTING=true;setTimeout(go,rest);return;}}
    if(c&&c.step==='done'&&car&&!matchMedia('(prefers-reduced-motion: reduce)').matches){NEXTING=true;car.classList.add('driveout');play('arrive');$('.custfig')?.classList.add('walkout');setTimeout(go,650);}else go();},
  /* book tomorrow's crew: the checks and the payment run in one synchronous step, so a double click books (and pays) once */
  book(k){const C=CREW[k];if(!C||S.phase!=='evening'||S.book[k]||!(S.avail||Object.keys(CREW)).includes(k)||Object.keys(S.book).length>=CREWMAX)return;const w=wage(k);if(S.cash<w)return;
    S.cash-=w;S.book[k]=w;play('clonk');say(k,pick(['Morgen? Bin da. Kaffee bringst du.','Gebucht. Ich komm pünktlich. Ungefähr.','Morgen rocken wir den Laden.']),'hyped');render();},
  /* cancel the same evening: gives back exactly what this booking paid */
  unbook(k){if(S.phase!=='evening'||!S.book[k])return;S.cash+=S.book[k];delete S.book[k];render();},
  hire(k){const C=CREW[k];if(S.crew[k]||S.cash<C.cost)return;S.cash-=C.cost;S.crew[k]=true;fx(C.name.toUpperCase()+'!');play('fanfare');say(k,pick(['Ich bin dabei. Wo ist die Kaffeemaschine?','Bin am Start. Wer hat hier so geparkt?','Endlich. Ich hab die Musik schon mitgebracht.','Ich bin dabei. Mein Spind kriegt Neonlicht.']),'hyped');render();},
  sleep(){if(S.phase!=='evening'||raceDay())return; /* race night ends with the house: ACT.house or ACT.giveUp */ /* a double click must not skip a day */VIEW='scene';S.crew=S.book||{};S.book={};S.day++;S.phase='morning';S.served=0;S.today={sold:0,earned:0};morningNews();genMarket();say('pops',pick(POPS.morning));render();showClaims();},
  rent(){if(S.phase!=='evening'||S.day!==4||S.rentW===S.week)return; /* paid once per week, a double click pays once */VIEW='scene';const r=rent();if(S.cash>=r){S.cash-=r;S.loan=0;S.rentW=S.week;fx('MIETE BEZAHLT!');play('cash');say('pops','Miete bezahlt. Ich lieb dich. Sag’s keinem.');render();}
    else modal(`<h2>Freitag. Miete: ${money(r)}.</h2><p>Dein Konto: ${money(S.cash)}. Das reicht nicht.</p><p>Da klingelt das Telefon. Es ist Sterling Lux. „Ich hab gehört, es läuft nicht so... Ich übernehm alles. ${money(haiOffer())}. Unterschreib einfach.“</p><p>Pops schaut dich an. Er sagt nichts. Er muss nichts sagen.</p>`,
      [...(S.loanUsed?[]:[{label:`Tante Gisela fragen (leiht ${money(r-S.cash)}, nächsten Freitag ${money(Math.ceil((r-S.cash)*1.3/10)*10)} zurück)`,cls:'go',fn:()=>ACT.loan()}]),
       {label:'Unterschreiben',cls:'bad',fn:sellOut},{label:'Mit Würde untergehen',cls:'ghost',fn:bankrupt}]);},
  /* Once per game: Gisela pays the gap; next Friday she wants 1.3× the gap back, shown as its own line next to the rent. Claimed first, so a double click lends once. */
  loan(){if(S.phase!=='evening'||S.day!==4||S.loanUsed||S.rentW===S.week)return;const r=rent();if(S.cash>=r)return;S.loanUsed=true;const gap=r-S.cash;
    S.cash=0;S.loan=Math.ceil(gap*1.3/10)*10;S.loanWeek=S.week+1; /* due next Friday, not counted in this week's (paid) rent */fx('GERETTET!');play('cash');say('pops',`Gisela hat bezahlt. Sie will ${money(S.loan)} zurück. Und dass du dir die Haare schneidest.`);
    S.rentW=S.week;render();},
  toBounce(){if(S.phase!=='evening'||S.day!==4||S.rentW!==S.week||!bestSet())return; /* no set, no start: build one first */ /* only after the rent; the phase check stops a second click */
    if(!S.acts.cup){if($('#modal').hidden)actCup(()=>{S.acts.cup=true;ACT.toBounce();});return;} /* Akt 2 is still Friday: Saturday starts with its button. Told only once the button is pressed, so a reload tells it again; a second click while it is open does nothing */
    S.phase='bounce';S.crew=S.book||{};S.book={}; /* Friday's booking works the Bounce-Off and Monday */S.bounce=newBounce();render();},
  /* Friday evening without a set and with missing slots: Pops' cellar fills each empty slot with a rusty part, once a week */
  ekeller(){if(S.phase!=='evening'||S.day!==4||bestSet()||SK.every(k=>S.parts.some(p=>p.slot===k)))return;S.ekW=S.week; /* only while a slot is empty: a full set is always buildable */
    SK.forEach(k=>{if(!S.parts.some(p=>p.slot===k)){const p=mkPart(k,pick(SLOTS[k][1]),0,false);p.keller=true;S.parts.push(p);}});play('bonk1');say('pops','Alles aus meinem Keller. Rostig, aber es rollt. Fast.');ACT.ebuild();},
  haiCall(){modal(`<h2>Sterling Lux anrufen?</h2><p>Er geht nach dem ersten Klingeln ran. Natürlich tut er das.</p><p><b>STERLING LUX:</b> „${money(haiOffer())}. Und ich lass dich sogar im Kiosk arbeiten.“</p>`,[{label:'Unterschreiben',cls:'bad',fn:sellOut},{label:'Auflegen. Dramatisch.',cls:'go',fn:()=>say('pops','Hast du gerade... STERLING LUX angerufen?! Ich geh in den Keller.')}]);},
  house(){if(S.phase==='evening'&&S.house&&S.cash>=S.house.price)buyHouse();},
  giveUp(){if(S.phase!=='evening'||!raceDay()||S.cash>=S.house.price)return;lostHouse();},
  bStart(){if(S.phase!=='bounce'||!S.bounce||S.bounce.state!=='ready')return; /* double click: one fee, one start */
    if(S.cash>=50)S.cash-=50;else say('pops','Die 50 $ leg ich aus. Aber du hüpfst, als ging’s um mein Leben.');S.bounce.state='hop';render();},
  bSwitch(){S.bounce.state='switch';render();},
  bplay(){const c=S.customer;if(!c||c.step!=='spin'||c.spinRes)return;beatHush();BEATRUN=true;renderStage();}, /* same tap: countdown and dance start */
  real(k){if(!LEARN.includes(k)||S.tips['p_'+k])return;S.tips['p_'+k]=true;PRAC=null;beatHush();if(k==='beat'&&S.customer&&S.customer.step==='spin')BEATRUN=true; /* no second start button */render();}, /* practice is over: the same screen comes up again, and now it counts */
  pagain(){if(S.phase==='bounce')renderStage();},
  bVerdict(){bVerdict();},
  bSkip(){if((S.week===1||mustWin())&&bestSet())return; /* both Bounce-Offs are part of the story */if(S.phase!=='bounce'||!S.bounce||S.bounce.state==='skip')return;S.bounce.had=S.cup==='you';S.bounce.state='skip';
    if(S.cup==='you'){S.cup='rival';say('pops','Kampflos?! Den CUP?! *legt sich auf den Boden der Werkstatt*');}else say('pops','Aussetzen?! In meiner Familie wird GEHÜPFT.');render();},
  batt(){const n=S.batt+1;if(n>=BATT.length||S.cash<BATT[n].cost)return;S.cash-=BATT[n].cost;S.batt=n;pow('here',BATT[n].n+' BATTERIEN!',{size:30});play('pump');say('pops','Mehr Batterien im Kofferraum als Klamotten. So muss das.');render();},
  newWeek(){if(S.phase!=='bounce')return; /* double click must not skip a week */if(!mustWin()){endWeek();return;}if(S.cup==='you')raid();else if(!S.retry)rematch();else noRespect();},
  restart(){if(S.phase==='ending'){newGame();return;}modal('<h2>Neues Spiel?</h2><p>Dein Spielstand wird überschrieben.</p>',[{label:'Ja, neu anfangen',cls:'bad',fn:newGame},{label:'Abbrechen',cls:'ghost'}]);},
  help(){help(()=>{});},
  menu(){modal('<h2>Pause</h2>',[{label:'Weiterspielen',cls:'go wide'},{label:'So geht’s',cls:'ghost',fn:()=>ACT.help()},{label:'Minispiele',cls:'ghost',fn:()=>ACT.lab()},{label:'Feedback',cls:'ghost',fn:()=>ACT.fb()},{label:'Credits',cls:'ghost',fn:()=>credits()},{label:'Hauptmenü',cls:'wide',fn:()=>location.reload()},{label:'Neues Spiel',cls:'bad wide',fn:()=>ACT.restart()}]);$('#mbox').classList.add('pausebox');}, /* reload: stops every timer and song, the save is already stored */
  tgo(){titlePlay(false);},
  tnew(){titlePlay(true);},
  qh(k){const l=QH[k];if(l)tour('qh',l);},
  credits(){credits();},
  abspann(){creditsRoll(()=>credits());}, /* end screen: first the roll, then the list with all links */
  fb(){feedback();},
  sc(i){const r=SC[+i];if(!SND.on){SND.on=true;store.set('felgen-sound','on');renderHUD();}play(r[1],r[2]);},
  hp(n){if(!SND.on){SND.on=true;store.set('felgen-sound','on');renderHUD();}ac();samp(n,{vol:.8});},
  hsel(n){const el=document.querySelector(`[data-act=hsel][data-id="${n}"]`);if(el.checked)HORNSEL.add(n);else HORNSEL.delete(n);store.set('felgen-horns',JSON.stringify([...HORNSEL]));},
  boing(m){BOING.mode=m;store.set('felgen-boing',m);$('#boingrow').innerHTML=['datei','code'].map(k=>`<button class="sm ${k===m?'go':'ghost'}" data-act="boing" data-id="${k}">${k==='datei'?'Boing (Freesound)':'Bonk (aus Code)'}</button>`).join('');play('bonk',1);},
  pv(f){if(!f){musicStop();return;}if(!SND.on){SND.on=true;store.set('felgen-sound','on');renderHUD();}if(!MUS.on){MUS.on=true;store.set('felgen-music','on');renderHUD();}musicStart('pv:'+f);},
  tipok(id){S.tips[id]=true;const t=$('#tip');if(t)t.remove();saveGame();}
};
/* The customer's old rims go into a crate in the Lager right away (saved state first); the done screen then offers to open it now. */
function leaveBag(c,pay){const b={id:uid++,from:c.name,type:c.type,pay};S.boxes.push(b);c.trade=b.id;c.bagSeen=false;}
/* The lines on offer come from the customer's wishes: true claims about a wish the set meets raise the limit,
   claims about a wish it misses are lies. A few general lines add risk or pressure. */
/* ---------- Sprüche-Battle: keep 2 + draw 1. Safe lines bring a little, gambles show a chance bar and a needle decides.
   Chain for truths in a row, the customer's favourite kind ×1.3, round 3 ×1.5, one hand swap for 1 ❤️. ---------- */
const LIKES=['Nett sein','Angeben'];
const LIKEHINT={'Nett sein':'Und sei nett zu mir.',Angeben:'Je wilder die Story, desto besser.'};
/* How weak the mounted set is: every missed wish counts, Schrott counts once more. A weak set starts the talk lower,
   brings fewer sure cards, and the customer asks about exactly the missing parts. There is no way out but three rounds. */
const WEAKDROP=BAL.weak,TALKMAX=1.7; /* TALKMAX: the most a talk can raise the limit */
const talkMiss=c=>c.m.c.filter(x=>!x.ok).length,talkWeak=c=>Math.min(3,talkMiss(c)+(c.q===0?1:0));
const weakWhy=c=>{const n=talkMiss(c);return [n?`${n} ${n===1?'Wunsch fehlt':'Wünsche fehlen'}.`:'',c.q===0?'Und da ist Schrott dran.':''].filter(Boolean).join(' ');};
/* Eight kinds of cards: wish (truth), lie (bluff), nice, show, jack (all-in), calm (coffee), hype (Pops), honest. Cards of one kind follow the same rule;
   'say' is only the topic of the line: it picks the words, the customer's reaction and which question the line answers. */
const sayOf=x=>x.say||x.kind,NICE=['car','charm','honor','shine','push','sob'],SHOW=['rival','beat','rap','risk'];
/* cards that pay for certain: the weaker the set, the fewer of them may lie in the hand at once */
const isSure=k=>k==='wish'||k==='nice',sureCap=T=>[3,2,1,0][T.weak||0];
/* a save from the middle of a talk may still hold the old 17 kinds */
function oldTalk(c){if(!c)return;if(c.like&&!LIKES.includes(c.like))c.like=c.like==='Risiko'?'Angeben':'Nett sein';const T=c.talk;if(!T)return;
  const up=x=>{const k=x&&x.kind;if(NICE.includes(k))Object.assign(x,{kind:'nice',say:k,tag:'Nett sein'});else if(SHOW.includes(k))Object.assign(x,{kind:'show',say:k,tag:'Angeben'});else if(k==='fake')Object.assign(x,{kind:'lie',say:k});else if(k==='jack')x.tag='All-in';};
  (T.deck||[]).forEach(up);(T.hand||[]).forEach(up);}
/* ---------- what people say ----------
   Every line comes from a pool; fresh() hands out each one once before any comes back (remembered in the save), so nobody hears the same talk twice in a row. */
const fresh=(k,L)=>{const M=S.said=S.said||{};let u=(M[k]||[]).filter(i=>i<L.length),o=L.map((_,i)=>i).filter(i=>!u.includes(i));
  if(!o.length){u=u.slice(-1);o=L.map((_,i)=>i).filter(i=>!u.includes(i));if(!o.length)o=[0];}const i=pick(o);M[k]=[...u,i];return L[i];};
const LN={ /* what you can say, per card; \u00AD = where a long word may break on a phone card */
 hype:['Pops ruft aus der Werkstatt: „Das Kind hat Gold in den Händen!“','Pops brüllt: „Bei dem Preis heul ich gleich!“','Pops klopft mit dem Schraubenschlüssel Applaus.','Pops flüstert viel zu laut: „Das sind unsere besten!“'],
 calm:['„Setz dich erstmal. Kaffee?“','„Keks? Die sind von Tante Gisela. Auf eigene Gefahr.“','„Atme mal durch. Wir haben Zeit.“','„Limo? Geht aufs Haus.“'],
 rival:['„Chrome-Chain verlangt das Doppelte. Frag rum.“','„Bei Chrome-Chain kriegst du dafür einen Schlüssel\u00ADanhänger.“','„Drüben ziehst du eine Nummer. Hier kriegst du einen Händedruck.“','„Die Dinger drüben sind aus Plastik. Ich hab rein\u00ADgebissen.“','„Chrome-Chain hat Klimaanlage. Wir haben Felgen.“'],
 beat:['„Hast du gesehen, wie die eben getanzt haben?“','„Die Ampel da drüben ist vor Neid rot geworden.“','„So hüpft sonst nur mein Puls.“','„Beim nächsten Straßenfest bist du die Vorband.“','„Dein Auto kann jetzt besser tanzen als du.“'],
 rap:['„Yo, die Felgen glänzen, dein Auto tanzt, du bist der King, wenn du hier kaufst…“','„Chrom an der Achse, Gold im Gesicht, so ’ne Felge, die hat Chrome-Chain nicht!“','„Eins, zwei, Polizei, an der Ampel gucken drei!“','„Ich roll vorbei, die Straße bebt, weil Omas Golf auf Spinnern lebt!“'],
 sob:['„Heute ist Miete fällig. Pops weint schon.“','„Wenn du nicht kaufst, kocht heute Tante Gisela.“','„Der Vermieter steht schon im Gebüsch. Guck nicht hin.“'],
 push:['„Nur heute! Morgen doppelt so teuer.“','„In zehn Minuten kommt der Nächste. Der hat Bargeld.“','„Ich mach gleich Feierabend. Jetzt oder nie.“','„Drei Leute haben heute schon danach gefragt.“'],
 honor:['„Pops hat sie persönlich poliert.“','„Dafür leg ich meine Hand ins Feuer. Die linke.“','„Seit dreißig Jahren hier im Viertel. Wir laufen nicht weg.“','„Ist was dran, kommst du wieder. Ich schraub’s dir um.“'],
 risk:['„Die hatte schon ein Rapper drauf.“','„Die waren mal in einem Musikvideo. Ganz kurz. Links hinten.“','„Die kommen aus einem Film. Das Auto ist explodiert, die Felgen nicht.“','„Davon gibt’s nur zwei Sätze. Der andere liegt im Hafen\u00ADbecken.“','„Der Vorbesitzer durfte damit nicht mehr in die Schweiz.“'],
 charm:['„Für dich mach ich’s mit Liebe.“','„Mit dem Lächeln brauchst du eigentlich gar kein Licht am Auto.“','„Endlich mal jemand mit Geschmack. Gestern war einer mit Radkappen da.“','„Du bist heute mein Lieblingskunde. Sag’s nicht weiter.“'],
 shine:['„So sauber, du siehst dein Gehalt drin.“','„Darin kannst du dich rasieren.“','„Nachts brauchst du eine Sonnenbrille. Der Gegenverkehr auch.“','„Da rutscht sogar der Dreck dran ab.“'],
 fake:['„Neuwertig! Fast.“','„Der Rost ist nur aufgemalt. Vintage.“','„Kaum gefahren. Nur bergab.“','„Das ist kein Kratzer, das ist Patina.“'],
 honest:['„Ehrlich: nicht alles ist wie bestellt. Dafür kriegst du’s fair.“','„Nee, das passt nicht ganz. Ich sag’s dir lieber gleich.“','„Hast recht. Das hatte ich nicht da. Der Rest ist gut.“','„Ich lüg dich nicht an: Da fehlt was.“'],
 og:['„Dein ’64er hat mehr Seele als meine Ex.“','„So einen baut heute keiner mehr. Die trauen sich nicht.“','„Vor dem Wagen zieht sogar Pops die Mütze.“'],
 donk:['„Mit dem Donk siehst du über jeden Stau.“','„Da brauchst du keine Tür, da brauchst du eine Leiter.“','„Der ist so hoch, der hat eigenes Wetter.“'],
 tuner:['„Der Kompakte ist tiefer als die Kontostände hier.“','„So tief, der merkt, wenn einer Kaugummi ausspuckt.“','„Damit kommst du unter jeder Schranke durch.“'],
 cabrio:['„Kein Dach, keine Sorgen. Nur Sonne auf dem Chrom.“','„Da drin sieht jeder aus wie im Urlaub.“','„Das Dach war eh nur im Weg.“'],
 wStern:v=>[`„${v}-Speichen, genau wie du wolltest. Hand\u00ADverlesen.“`,`„${v}. Zähl die Speichen ruhig nach.“`,`„Du hast ${v} gesagt, da ist ${v}. So läuft das hier.“`],
 wGröße:v=>v==='26"'?['„26 Zoll. Größer geht im ganzen Viertel nicht.“','„26 Zoll. Das ist keine Felge, das ist ein Riesenrad.“','„26. Der TÜV hat geweint, aber vor Glück.“']:[`„Genau ${v}, wie bestellt.“`,`„${v}. Hab dreimal gemessen. Einmal nüchtern.“`,`„${v}, auf den Millimeter.“`],
 wFinish:v=>[`„${v} wie im Musikvideo.“`,`„Echtes ${v}. Kratz ruhig. Nein, lass.“`,`„${v}, frisch poliert. Riecht sogar noch so.“`],
 wLippe:v=>({Flach:['„Lippe flach und clean. Wie frisch gebügelt.“','„Flache Lippe. Da stößt sich keiner.“'],Tief:['„Lippe tief: da passt deine Faust rein.“','„So tief, da kannst du Suppe draus essen.“'],Bodenlos:['„Lippe bodenlos: da verschwindet deine ganze Faust. Mit Uhr.“','„Bodenlos. Da drin wohnt vermutlich wer.“']})[v]||[`„Lippe ${v}, wie bestellt.“`],
 wSpinner:()=>['„Der Spinner dreht noch, wenn du parkst.“','„Der dreht sich noch, wenn du schon im Bett liegst.“','„Einmal anschubsen, reicht bis Weih\u00ADnachten.“'],
 lStern:v=>[`„Das sind ${v}-Speichen. Guck nicht so genau hin.“`,`„Klar ist das ${v}. Das ist die neue Version.“`,`„${v}, Sonderedition. Sieht extra anders aus.“`],
 lGröße:v=>[`„Das sind ${v}. Ehrlich. Ungefähr.“`,`„${v}. Das Metall zieht sich bei Kälte zusammen.“`,`„In Amerika ist das ${v}.“`],
 lFinish:v=>[`„Das glänzt wie ${v}. Bei Nacht.“`,`„Das ist ${v}. Deine Sonnenbrille ist schuld.“`,`„Darunter ist ${v}. Ganz sicher.“`],
 lLippe:v=>[`„Die Lippe ist ${v}. Wenn du die Augen zukneifst.“`,`„${v}. Von der anderen Seite sieht man’s besser.“`],
 lSpinner:()=>['„Da ist ein Spinner drin. Unsichtbar.“','„Der Spinner dreht so schnell, den siehst du nicht.“','„Der kommt beim ersten Losfahren raus.“'],
};
const ASKS={ /* what the customer wants to know */
 Stern:v=>[`„Sind das echte ${v}-Speichen?“`,`„Ich wollte ${v}. Was ist das da?“`,`„Zeig mal die Speichen. ${v}, oder?“`],
 Größe:v=>[`„Wie groß sind die? Ich hab ${v} gesagt.“`,`„Sind das wirklich ${v}?“`,`„Hast du nachgemessen? ${v} war ausgemacht.“`],
 Finish:v=>[`„Und die Farbe? Ich wollte ${v}.“`,`„Ist das ${v} oder ist das nur das Licht hier?“`,`„${v}, hab ich gesagt. Ist das ${v}?“`],
 Lippe:v=>[`„Und die Lippe? ${v}, hab ich gesagt.“`,`„Wie ist die Lippe? Ich wollte ${v}.“`],
 Spinner:()=>['„Dreht sich da was? Ich wollte einen Spinner.“','„Wo ist der Spinner? Ohne Spinner kein Auftritt.“'],
 price:['„Warum soll ich bei dir kaufen und nicht bei Chrome-Chain?“','„Was ist an denen so besonders?“','„Ich könnte auch morgen kaufen. Oder nie.“','„Mein Cousin kriegt so was billiger.“'],
 trust:['„Woher hast du die überhaupt? Die sind doch geklaut.“','„Kann ich dir trauen? Ich kenn dich nicht.“','„Und wenn die nach einer Woche abfallen?“','„Wer garantiert mir, dass die was taugen?“'],
 car:['„Passen die überhaupt zu meinem Schlitten?“','„Was sagst du zu meinem Auto? Ehrlich.“','„Wie seh ich damit aus?“','„Macht das mein Auto schöner oder nur lauter?“'],
 vibe:['„Ich hab Zeit. Unterhalt mich mal.“','„Mach mal Stimmung hier.“','„Überrasch mich.“','„Das ist mir zu trocken. Wo bleibt die Show?“'],
 tired:['„Ich hatte einen langen Tag, echt.“','„Puh. Ich bin fertig mit der Welt.“','„Ich hab heute noch nichts gegessen.“','„Mein Chef hat mich drei Stunden angeschrien.“']};
const ANS={ /* how the customer reacts; '+' worked, '-' did not */
 'wish+':['„Genau das wollte ich hören.“','„Jaaa, Mann!“','„Du verstehst mich.“','„Stimmt. Sauber.“','„Endlich hört mir mal einer zu.“'],
 'lie+':['„Wirklich? …na gut, ich glaub dir.“','„Ach so. Ja, jetzt seh ich’s auch.“','„Na, du bist der Fachmann.“','„Hm. Klingt logisch.“'],
 'fake+':['„Neuwertig? …okay, sieht so aus.“','„Ah, Vintage! Sag das doch gleich.“','„Na ja, hat Charakter.“'],
 'fake-':['„Neuwertig? Da ist Rost dran.“','„Das Ding ist älter als ich.“','„Willst du mich veräppeln?“'],
 'risk+':['„WELCHER?! Erzähl!“','„Nicht dein Ernst. Geil!“','„Das erzähl ich heute Abend allen.“'],'risk-':['„Glaub ich dir kein Wort.“','„Ja klar. Und ich bin der Papst.“','„Die Geschichte hab ich letzte Woche schon gehört. Von wem anders.“'],
 'jack+':['„NEIN. Die gehören MIR!“','„Finger weg, die nehm ich!“','„Niemals! Wo unterschreib ich?“'],'jack-':['„Dann soll er sie doch haben. Pff.“','„Ruf ihn an. Ich warte.“','„Der Trick ist älter als dein Opa.“'],
 'rival+':['„Das Doppelte?! Okay, okay.“','„Stimmt, die waren schon frech.“','„Bei denen hab ich mal 40 Minuten gewartet.“'],'rival-':['„Chrome-Chain? Die kennen dich nicht mal.“','„Die haben wenigstens Parkplätze.“','„Da gab’s gratis Kaugummi.“'],
 'beat+':['„JA! Die Straße hat getanzt!“','„Ich hab Gänsehaut. Am Auto.“','„Das war Kunst.“'],'beat-':['„Getanzt? Das war ein Unfall.“','„Mir ist davon schlecht geworden.“','„Meine Waschmaschine tanzt besser.“'],
 'rap+':['„YOOO! Nochmal!“','„Das nehm ich als Klingelton!“','„Okay, der war gut. Der war wirklich gut.“'],'rap-':['„Junge. Das ist kein Rap. Das ist Lärm.“','„Bitte hör auf. Die Leute gucken.“','„Das hat sich nicht mal gereimt.“'],
 'push+':['„Stress mich nicht…“ *schwitzt*','„Ist ja gut, ist ja gut!“','„Immer diese Hektik. Okay.“'],'calm+':['„…okay. Danke. Mit zwei Zucker.“','„Ahh. Das tut gut.“','„Nett hier. Riecht nach Öl, aber nett.“'],
 'hype+':['„Echt jetzt? Erzähl weiter!“','„Wer ruft da? Egal. Weiter!“','„Na, wenn der das sagt …“'],'honest+':['„Ehrlich? Respekt. Das sagt hier keiner.“','„Schade. Aber danke, dass du’s sagst.“','„Okay. Dann reden wir aber über den Preis.“'],
 'car+':['„Gell? GELL?!“','„Ich weiß. Ich schau ihn mir jeden Abend an.“','„Endlich sagt’s mal einer.“'],'honor+':['„Respekt. So muss das.“','„Na gut. Pops kenn ich.“','„Das ist ein Wort.“'],
 'charm+':['„Hör auf, ich werd rot.“','„Du Schleimer. Weiter so.“','„Hach.“'],'shine+':['„Ich seh mich da drin!“','„Boah. Mein Zahnarzt wäre neidisch.“','„Das blendet. Herrlich.“'],'sob+':['„*seufzt* Grüß Pops von mir.“','„Ist ja gut, nicht weinen.“'],
 dodge:['„Das war nicht meine Frage. Aber stimmt schon.“','„Gefragt hatte ich was anderes. Klingt trotzdem gut.“','„Du redest drum herum. Geschickt, aber ich merk’s.“','„Schön und gut. Beantwortet hast du nichts.“','„Aha. Na ja, auch nett.“']};
const WANT=['Na, was willst du dafür?','Gut. Nenn mir deinen Preis.','Okay, genug geredet. Was kostet der Spaß?','Und jetzt ehrlich: Wie viel?','Ich hab den Geldbeutel schon in der Hand. Also?'];
function talkDraw(c,hand){const T=c.talk,all=T.deck.filter(x=>!hand.some(h=>h.id===x.id)),live=all.filter(x=>!talkDead(c,x)),pool=live.length?live:all;
  const full=hand.filter(x=>isSure(x.kind)).length>=sureCap(T),ok=full?pool.filter(x=>!isSure(x.kind)):pool,L=ok.length?ok:pool,
    other=L.filter(x=>!hand.some(h=>h.kind===x.kind));return pick(other.length?other:L);} /* three different kinds where possible: two equal cards are no choice */
function talkDeck(c,weak=0){const w=c.wish,m=matchInfo(c.set,w),D=[];let id=0;const add=o=>D.push(Object.assign({id:id++},o));
  const ok=k=>m.c.find(x=>x.k.startsWith(k));
  const W=[['Stern',w.stern,`„Das sind doch keine ${w.stern}-Speichen!“`],['Größe',w.size,'„Ich kann messen!“'],['Finish',w.finish,`„Das ist doch kein ${w.finish}!“`]];
  if(w.lippe)W.push(['Lippe',w.lippe,'„Die Lippe ist ganz anders!“']);if(w.spinner)W.push(['Spinner','','„Wo ist mein Spinner?!“']);
  W.forEach(([tag,v,re])=>{const x=ok(tag),true_=x&&x.ok;add(true_?{kind:'wish',tag,t:fresh('w'+tag+v,LN['w'+tag](v))}:{kind:'lie',tag,t:fresh('l'+tag+v,LN['l'+tag](v)),r:re});});
  const say1=(kind,tag,say)=>add({kind,tag,say,t:fresh(say||kind,LN[say||kind])}),nice=k=>say1('nice','Nett sein',k),show=k=>say1('show','Angeben',k);
  if(m.c.some(x=>!x.ok))say1('honest','Ehrlich');
  nice(LN[c.type]?c.type:'charm');if(LN[c.type])D[D.length-1].say='car';
  say1('hype','Pops ruft');say1('calm','Kaffee');SHOW.forEach(show);
  if(S.day===4&&!weak)nice('sob');
  if(!weak)['push','honor','charm'].forEach(nice);
  add({kind:'jack',tag:'All-in',t:fresh('jack',(n=>[`„Nimm sie jetzt. Sonst holt ${n} sie heute Abend.“`,`„${n} hat schon zweimal angerufen. Wegen genau dieser.“`,'„Dann eben nicht. Ich pack sie wieder ein.“','„Fünf Sekunden. Vier. Drei …“'])(S.haiMet?'Sterling Lux':'Chrome-Chain'))});
  if(c.q>=3)nice('shine');else say1('lie','Qualität','fake');
  return D;}
/* P4: the talk is a conversation. Each round the customer asks one thing; a card that answers it counts ×1,5, a dodge ×0,7.
   fits(card) says which answers match. A new question is only picked among those the current hand can answer. */
function talkAsks(c){const w=c.wish,A=[],slot=(k,t)=>A.push({k:'w'+k,t,fits:x=>((x.kind==='wish'||x.kind==='lie')&&x.tag===k)||x.kind==='honest'});
  slot('Stern',ASKS.Stern(w.stern));slot('Größe',ASKS.Größe(w.size));slot('Finish',ASKS.Finish(w.finish));
  if(w.lippe)slot('Lippe',ASKS.Lippe(w.lippe));if(w.spinner)slot('Spinner',ASKS.Spinner());
  const add=(k,ks)=>A.push({k,t:ASKS[k],fits:x=>ks.includes(sayOf(x))});
  add('price',['rival','jack','push','sob']);add('trust',['honor','risk','honest','shine','fake']);add('car',['car','shine','fake','charm']);
  add('vibe',['rap','beat','charm','hype']);add('tired',['calm','charm','sob']);
  return A;}
function talkAsk(c){const T=c.talk,hand=talkHand(c),all=talkAsks(c).filter(a=>!(T.asked||[]).includes(a.k));
  /* a missing part is asked about first; the bluff for it is dealt if no card in the hand answers */
  if(T.weak){const sore=all.filter(a=>T.deck.some(x=>x.kind==='lie'&&'w'+x.tag===a.k));
    if(sore.length){const a=pick(sore);if(!hand.some(x=>a.fits(x)))hand[typeof T.fresh==='number'?T.fresh:0]=T.deck.find(x=>x.kind==='lie'&&'w'+x.tag===a.k);
      (T.asked=T.asked||[]).push(a.k);return {k:a.k,t:fresh('q'+a.k,a.t)};}}
  const ok=all.filter(a=>hand.some(x=>a.fits(x)));const a=pick(ok.length?ok:all.length?all:talkAsks(c));
  (T.asked=T.asked||[]).push(a.k);return {k:a.k,t:fresh('q'+a.k,a.t)};}
/* the question is stored as its key; fits() is looked up again, so a save keeps working */
const askFits=(c,card)=>{const a=c.talk&&c.talk.ask;if(!a)return null;const q=talkAsks(c).find(x=>x.k===a.k);return q?q.fits(card):null;};
const talkMood=c=>clamp(50+(c.max/c.talk.base-1)*160,5,100);
const isBluff=k=>k==='lie';
/* Every card is a profile: chance p to win, what a win brings and what a loss costs. The card shows exactly the amount that will be paid.
   Safe cards (p=1) bring little; the big numbers only come with a real chance to lose. At even odds a gamble brings slightly more on average
   than a safe card: a hand without safe cards must never feel like a punishment. */
/* one place for everything that moves a card's odds, so the card face, the needle and the roll always agree */
const kekeOdds=p=>p<1&&S.crew.cousine?BAL.kekep:0;
function talkProf(c,card){const b=talkBase(c,card),f=b.p<1?BAL.gamble:card.kind==='honest'?1:BAL.safe;
  return {...b,win:b.win*f,p:b.p<1?clamp(b.p+BAL.odds+kekeOdds(b.p),.05,.95):1};}
function talkBase(c,card){const T=c.talk;
  switch(card.kind){
    case 'wish':return {p:1,win:.07};
    case 'nice':return {p:1,win:.05};
    case 'honest':return {p:1,win:-.045}; /* the safe way out of a sore question: costs a little, never a heart */
    /* at mid mood a bluff is about even before the heart it can cost; good mood makes it worth it */
    case 'lie':return {p:clamp(.45+(talkMood(c)-50)/50*.35,.15,.9),win:.34,lose:-.13};
    /* showing off works better after a good beat and with a name in the quarter */
    case 'show':return {p:clamp(.25+.4*(c.spinR||0)+.02*S.respekt,.2,.8),win:.21,lose:-.065};
    case 'jack':return {p:.3,win:.57,lose:-.125};
    default:return {p:1,win:0};}}
function talkMult(c,card){const T=c.talk;let m=1;const mods=[];if(card.kind==='honest')return {m,mods};
  {const f=askFits(c,card);if(f===true){m*=1.5;mods.push('↩ Antwort passt: ×1,5');}else if(f===false){m*=.7;mods.push('↪ weicht aus: ×0,7');}}
  if(card.tag===c.like){m*=1.3;mods.push(`♥ ${c.fem?'Sie':'Er'} mag ${card.tag}: ×1,3`);}
  if(T.boost&&card.kind!=='hype'){m*=2;mods.push('📣 Pops-Bonus: ×2');}
  if(T.round===3){m*=1.5;mods.push('🎯 Letzte Runde: ×1,5');}
  return {m,mods};}
const talkChain=(c,card)=>card.kind==='wish'&&c.talk.chain>=1?(c.talk.chain>=2?.06:.03):0;
/* Cards speak in dollars: how much more (or less) the customer will pay, already cut at the talk's limits (−35 %/+70 %). */
const dUSD=(c,f)=>clamp(c.max*(1+f),c.talk.base*.65,c.talk.base*TALKMAX)-c.max;
const usd=x=>`${x>=0?'+':'−'}${Math.abs(Math.round(x))} $`;
/* lowest loss fraction: when the win is cut at the ceiling, the loss is cut to the same size (r4: "+624 $ / −558 $" was a trap) */
const loseCap=(c,pr,m,cb=0)=>{const want=c.max*(pr.win*m+cb),got=dUSD(c,pr.win*m+cb);return got<want-1?-Math.max(0,got)/c.max:-Infinity;};
const loseR=(c,pr,m)=>Math.max(pr.lose*m,loseCap(c,pr,m));
/* a miss costs a heart, but two always stay for the price (see ACT_play): the card must not threaten with a heart it can't take */
const missHeart=c=>c.patience>2;
const TALKKM={wish:['✅','Wahrheit'],lie:['🤥','Bluff'],nice:['💋','Nett sein'],show:['🎤','Angeben'],jack:['💰','All-in'],calm:['☕','Kaffee'],hype:['📣','Pops ruft'],honest:['🤲','Ehrlich']};
const TKCOL={wish:'g',nice:'g',show:'y',jack:'y',lie:'r',calm:'b',hype:'b',honest:'n'}; /* frame: green works, yellow is a risk, red is a lie, blue helps, grey costs */
/* the effect box: a sure card says what happens; a gamble has its chance on top, then left the win and right the loss, all in the same type */
function talkFace(c,card){const sure=(big,t)=>`<div class="tksure"><b>${big}</b><span>${t}</span></div>`,amt=x=>usd(x).replace(' ','\u202f');
  if(card.kind==='calm')return sure('+1 ❤️','Geduld zurück');
  if(card.kind==='hype')return sure('× 2','nächste Karte');
  const pr=talkProf(c,card),{m}=talkMult(c,card);
  if(pr.p>=1)return sure(usd(dUSD(c,pr.win*m+talkChain(c,card))),card.kind==='honest'?'kein Risiko':'klappt immer');
  const d=dUSD(c,loseR(c,pr,m)),lost=[Math.round(d)?amt(d):'',missHeart(c)?'−1\u202f❤️':''].filter(Boolean);
  return `<div class="tkodds"><b>${Math.round(pr.p*100)} %</b> Chance</div><div class="tkwl"><div class="w"><span>Klappt</span><p><b>${amt(dUSD(c,pr.win*m))}</b></p></div><div class="l"><span>Sonst</span><p>${(lost.length?lost:['nichts']).map(x=>`<b>${x}</b>`).join('')}</p></div></div>`;}
const talkDead=(c,x)=>(x.kind==='hype'&&c.talk.round>=3)||(x.kind==='calm'&&c.patience>=3);
function talkHand(c){const T=c.talk;if(!T.hand){T.hand=[];while(T.hand.length<3&&T.hand.length<T.deck.length)T.hand.push(talkDraw(c,T.hand));}
  /* a card that can't do anything right now (Pops ×2 in the last round, coffee at full hearts) is swapped for a live one */
  T.hand=T.hand.map(x=>{if(!talkDead(c,x))return x;const r=T.deck.filter(y=>!T.hand.some(h=>h.id===y.id)&&!talkDead(c,y)),n=r.filter(y=>!isSure(y.kind)||!T.weak);return n.length?pick(n):r.length?pick(r):x;});
  return T.hand;}
/* ---- the show: plays back an outcome that is already stored ---- */
/* Plays card i of the hand: rolls it, moves the limit and the hearts, deals the next card and question. Shows nothing. */
function ACT_play(c,i){const T=c.talk,card=T.hand[i];
    /* The outcome is rolled and stored first (and saved), the show only plays it back:
       a reload during the animation can't re-roll a lost gamble. */
    const pr=talkProf(c,card),{m,mods}=talkMult(c,card),cb=talkChain(c,card),u=Math.random(),won=u<pr.p;
    let d=0;if(card.kind!=='calm'&&card.kind!=='hype')d=won?pr.win*m+cb:loseR(c,pr,m);
    /* a lost gamble while the mood is already at the floor would cost nothing: then it costs a heart instead */
    const atFloor=pr.p<1&&!won&&!isBluff(card.kind)&&Math.round(dUSD(c,d))===0;
    const p0=c.patience;if(card.kind==='calm')c.patience=Math.max(c.patience,Math.min(3,c.patience+1)); /* never lowers a 4th heart from a good beat */
    if(pr.p<1&&!won)c.patience--;c.patience=Math.max(Math.min(2,p0),c.patience); /* every miss costs patience, but two hearts stay for the price: nobody can leave the talk, so dice alone must not lose the customer */
    if(card.kind==='hype')T.boost=true;else if(T.boost&&d)T.boost=false;
    T.chain=card.kind==='wish'?(T.chain||0)+1:0;
    /* the talk can move the limit between −35 % and +70 %: big gambles matter, but never make haggling trivial */
    const before=c.max;c.max=clamp(c.max*(1+d),T.base*.65,T.base*TALKMAX);const dd=c.max-before;
    const fitA=askFits(c,card),ak=sayOf(card)+(won?'+':'-'),A=ANS[ak];
    /* a dodge that still works gets its own answer: "not my question" and "you get me" in one breath made no sense */
    c.msg=fitA===false&&won&&card.kind!=='calm'&&card.kind!=='hype'&&card.kind!=='honest'?fresh('dodge',ANS.dodge):card.r&&!won?card.r:A?fresh(ak,A):'„Hm.“';
    const how=pr.p<1?(won?`🍀 geklappt (${Math.round(pr.p*100)} %)`:`💥 daneben (${Math.round(pr.p*100)} %)`):'';
    T.log.push(`<b>${card.tag}</b>: ${[how,...mods].filter(Boolean).join(' · ')}${atFloor?' = Laune am Boden':d?` = <b style="color:${d>0?'#1f9e4f':'#b3261e'}">${usd(dd)}</b>`:card.kind==='calm'?' +1 ❤️':' ×2 aktiv'}${c.patience<p0?' · −1 ❤️':''}`);
    const out={kind:card.kind,tag:card.tag,p:pr.p,won,d,dd,atFloor,heart:c.patience<p0,fit:fitA};
    (T.chat=T.chat||[]).push({q:T.ask?T.ask.t:'',a:card.t,r:c.msg,fit:fitA,res:talkWhy(c,out),up:d>0||card.kind==='calm'||card.kind==='hype',n:TALKKM[card.kind][1]+(card.kind==='wish'||isBluff(card.kind)?' ('+card.tag+')':''),dd:Math.round(dd)});
    T.deck=T.deck.filter(x=>x.id!==card.id);T.round++;
    /* the two unplayed lines stay; only the played slot gets a fresh card from the deck */
    {const rest=T.deck.filter(x=>!T.hand.some(h=>h.id===x.id));T.hand.splice(+i,1);if(rest.length){T.hand.splice(+i,0,talkDraw(c,T.hand));T.fresh=+i;}else T.fresh=null;}
    if(T.round<=3)T.ask=talkAsk(c); /* the next question is asked after the reaction has played */
    const x=T.chat[T.chat.length-1];
    T.show={a:x.a,r:x.r,res:x.res,sh:talkWhy(c,out,1),up:x.up,face:`art/cust_${custFig(c)}_${d<0?'angry':d>=.15?'laugh':d>0?'happy':'talk'}.webp`};
    return {p:pr.p,u,won,d,dd,atFloor,kind:card.kind,how};}
let TALKBUSY=false;
const tsleep=ms=>new Promise(r=>setTimeout(r,ms));
const tFig=()=>$('#stage .custfig')||$('#stage .carbox')||$('#stage');
/* clamped to the visible screen: when the cards are scrolled into view the customer can sit half under the top bar */
function tAt(fx,fy){const r=tFig().getBoundingClientRect(),st=$('#stage').getBoundingClientRect();return [clamp(r.left+r.width*fx,st.left+130,st.right-130),clamp(r.top+r.height*fy,110,innerHeight*.55)];}
/* the chance check: under your chat bubble when there is one (the talk), else over the car */
function tRoll(p,u,at){return new Promise(res=>{const sc=(at||$('#stage .carbox')||$('#stage .duo')||$('#stage')).getBoundingClientRect(),e=document.createElement('div');e.className='roller';
  e.style.left=(at?sc.right-170:sc.left+sc.width/2)+'px';e.style.top=(at?clamp(sc.bottom+8,70,innerHeight-90):clamp(sc.top+sc.height*.25,70,innerHeight*.45))+'px';
  e.innerHTML=`<div class="rl">Chance ${Math.round(p*100)} %</div><div class="rb"><i style="width:${p*100}%"></i><s></s></div>`;document.body.appendChild(e);
  const nd=e.querySelector('s'),fin=u*100;nd.animate([{left:'0%'},{left:'100%'},{left:'10%'},{left:'90%'},{left:fin+'%'}],{duration:650,easing:'cubic-bezier(.3,.1,.3,1)',fill:'forwards'});
  let k=0;const tk=setInterval(()=>{if(++k>7)clearInterval(tk);play('tick');},75);
  setTimeout(()=>{clearInterval(tk);nd.style.left=fin+'%';e.classList.add(u<p?'win':'lose');play(u<p?'good':'bad');res();setTimeout(()=>e.remove(),600);},680);});}
function tBurst(emo,n){const [x0,y0]=tAt(.5,.4);
  for(let k=0;k<n;k++){const s=document.createElement('span');s.className='tburst';s.textContent=emo[k%emo.length];s.style.left=x0+'px';s.style.top=y0+'px';document.body.appendChild(s);
    const a=Math.random()*Math.PI*2,r=60+Math.random()*80;s.animate([{transform:'translate(-50%,-50%) scale(.4)',opacity:1},{transform:`translate(calc(-50% + ${Math.cos(a)*r}px),calc(-50% + ${Math.sin(a)*r-30}px)) scale(1.1) rotate(${(Math.random()-.5)*90}deg)`,opacity:0}],{duration:800+Math.random()*300,easing:'cubic-bezier(.2,.8,.3,1)'}).onfinish=()=>s.remove();}}
/* the result pops out of the customer's answer bubble, hangs there a moment, then flies into the customer */
function tMoney(from,big,small,col){return new Promise(r=>{const a=from.getBoundingClientRect(),e=document.createElement('div');e.className='moneyfly';
  e.innerHTML=`<b style="color:${col}">${big}</b>${small?`<small>${small}</small>`:''}`;e.style.left=Math.min(a.right+10,innerWidth-120)+'px';e.style.top=(a.top+a.height/2)+'px';document.body.appendChild(e);
  const [fx,fy]=tAt(.5,.35),dx=fx-parseFloat(e.style.left),dy=fy-parseFloat(e.style.top);
  e.animate([{transform:'translate(-50%,-50%) scale(.2)',opacity:0},{transform:'translate(-50%,-80%) scale(1.25)',opacity:1,offset:.25},{transform:'translate(-50%,-80%) scale(1)',opacity:1,offset:.6},
    {transform:`translate(calc(-50% + ${dx}px),calc(-50% + ${dy}px)) scale(.45)`,opacity:.9}],{duration:800,easing:'cubic-bezier(.4,0,.6,1)',fill:'forwards'});
  setTimeout(()=>{e.remove();r();},800);});}
/* the show: your line pops up over your head, the chance check rolls, the customer answers over his, then the money flies */
async function talkShow(c,el,o){const f=tFig(),yb=$('#stage .dyou'),yf=$('#stage .youfig'),cb=$('#stage .dcust'),cm=$('#stage .bmsg'),x=c.talk.show;
  const face=m=>{if(yf&&yf.tagName==='IMG'){const src=figSrc('spin',m);swapPic(yf,src,!!mir(src,'L'));}},popB=e=>e&&e.animate([{transform:'scale(.4)',opacity:0},{transform:'none',opacity:1}],{duration:220,easing:'cubic-bezier(.2,1.4,.5,1)'});
  document.querySelectorAll('#stage .tk').forEach(k=>{k.disabled=true;k.style.opacity=k===el?1:.4;});
  if(yb){yb.hidden=false;yb.classList.remove('hint');yb.innerHTML=x.a;popB(yb);}face('talk');
  play('whoosh');await tsleep(TEXT?0:500); /* long enough to see that YOU say this */
  if(o.p<1)await tRoll(o.p,o.u,yb);
  if(f.tagName==='IMG')custSwap(f,c,x.face);
  f.animate(o.d>0||o.kind==='calm'||o.kind==='hype'?[{transform:'none'},{transform:'translateY(-30px) scale(1.08) rotate(-3deg)'},{transform:'translateY(4px) scale(.96)'},{transform:'none'}]
    :[{transform:'none'},{transform:'translateX(-14px) rotate(-3deg)'},{transform:'translateX(14px) rotate(3deg)'},{transform:'translateX(-9px)'},{transform:'translateX(6px)'},{transform:'none'}],{duration:520,easing:'ease-out'});
  face(x.up?'hyped':'sad');
  if(cm){cm.textContent=x.r;TYPED['c:'+c.name]=x.r;popB(cb);play('pop');await tsleep(TEXT?0:350);}
  const from=cb||f,small=o.how;
  if(o.kind==='calm'){await tMoney(from,'+1 ❤️','Geduld zurück','#e0218a');tBurst(['❤️'],6);play('good');}
  else if(o.kind==='hype'){await tMoney(from,'×2!','nächster Spruch zählt doppelt','#ff9f1c');tBurst(['📣','⚡'],8);play('cheer');}
  else{const up=o.d>0;play(up?'cash':'bad');await tMoney(from,o.atFloor?'−1 ❤️':usd(o.dd),small,up?'#2fbf71':'#ff4d4d');
    tBurst(up?['💵','💸','✨']:['💢','😤'],up?Math.min(16,4+Math.round(o.d*60)):8);if(up)play('cash');
    if(o.d<=-.1)$('#stage').animate([{transform:'none'},{transform:'translate(-7px,2px)'},{transform:'translate(7px,-2px)'},{transform:'translate(-4px,1px)'},{transform:'none'}],{duration:300});}
  await tsleep(60);}
/* One plain sentence after every card: what happened to the money, and why. */
function talkWhy(c,o,short){const er=c.fem?'Sie':'Er',m=Math.abs(Math.round(o.dd)),h=o.heart?` ${er} verliert Geduld (−1 ❤️).`:'';
  if(o.kind==='calm')return '❤️ Kaffee hilft: Geduld +1.';if(o.kind==='hype')return '📣 Pops hilft: Deine nächste Karte zählt doppelt.';
  if(o.kind==='honest')return short?`🤲 Ehrlich gewesen: <b>−${m} $</b>`:`🤲 Ehrlich gewesen: ${er} zahlt ${m} $ weniger, dafür kein Risiko.`;
  const why=o.p<1?(o.won?(isBluff(o.kind)?'Bluff geglaubt':'Riskiert und geklappt'):(isBluff(o.kind)?'Beim Bluffen erwischt':'Riskiert und daneben')):o.kind==='wish'?'Stimmt, genau so bestellt':'Kommt gut an',
    f=o.fit===true&&o.won?', und es war die Antwort auf die Frage':o.fit===false&&o.won?', aber an der Frage vorbei':'';
  if(short)return `${o.dd<0||!o.won?'👎':'👍'} ${why}: <b>${o.dd<0?'−':'+'}${m} $</b>${o.heart?' · −1 ❤️':''}`;
  return m?`${o.dd>0?'👍':'👎'} ${why}${f}: ${er} zahlt <b>${m} $ ${o.dd>0?'mehr':'weniger'}</b>.${h}`:`${o.dd<0||!o.won?'👎':'👍'} ${why}: ${o.won?`mehr als ${money(c.max)} gibt ${er.toLowerCase()} nicht aus.`:'am Preis ändert sich nichts.'}${h}`;}
/* The receipt after a talk: from the bare set to the most the customer would have paid, step by step, then your price and one tip.
   Every row is the stored difference of two limits, so the rows always add up to the limit. */
function receipt(c){const T=c.talk;if(!T||!c.base||!c.max)return '';const er=c.fem?'Sie':'Er',sold=c.step==='done',row=(t,v,k='')=>`<div class="rc ${k}"><span>${t}</span><b>${v}</b></div>`,
    pm=(t,d)=>Math.round(d)?row(t,usd(d),d>0?'up':'dn'):'',ok=c.m.c.filter(x=>x.ok).length,n=c.m.c.length,miss=c.m.c.filter(x=>!x.ok).map(x=>x.k.replace('!','')),weak=T.base*WEAKDROP*(T.weak||0);
  const cards=(T.chat||[]).filter(x=>x.dd).map(x=>pm(`Deine Karte: ${x.n||'Spruch'}`,x.dd)).join(''),sum=c.base+(T.base-c.base)-weak+(T.chat||[]).reduce((a,x)=>a+(x.dd||0),0),rest=c.max-sum; /* rounding, or an old save without the steps */
  const gap=sold&&c.price!=null?c.max-c.price:0;
  const tip=miss.length?`Es fehlte: <b>${miss.join(', ')}</b>. Passt alles, zahlen Kunden viel mehr.`:gap>=30&&gap>c.max*.1?`${er} hätte noch <b>${money(gap)}</b> mehr gezahlt. Trau dich beim Preis!`:T.base<c.base*1.02?'Der Satz war perfekt. Mehr Geld gibt’s jetzt mit einem besseren Beat.':c.q<3?'Alles richtig gemacht. Noch mehr zahlen Kunden nur für besser polierte Teile.':'Besser geht’s kaum!';
  return `<div class="receipt"><h4>🧾 So kam der Preis zustande</h4>${row(`Dein Satz: ${ok} von ${n} Wünschen, ${TIERS[c.polN?c.rawQ:c.q]}`,money(Math.round(c.base)-Math.round(c.polPlus||0)))}${c.polN?row(`Poliert: ${c.rawQ<c.q?`${TIERS[c.rawQ]} → ${TIERS[c.q]}`:`${c.polN} ${c.polN>1?'Teile':'Teil'}, aber das schlechteste zählt`}`,Math.round(c.polPlus)?usd(c.polPlus):'±0 $',Math.round(c.polPlus)>0?'up':''):''}${pm(T.base<c.base?'Dein Beat: nicht im Takt':'Dein Beat',T.base-c.base)}${pm(weakWhy(c),-weak)}${cards}${Math.abs(rest)>=2?pm('Sonstiges',rest):''}
    ${row(`So viel hätte ${er.toLowerCase()} höchstens gezahlt`,money(c.max),'sum')}${sold&&c.price!=null?row('Dein Preis',money(c.price),'you'):c.lastOffer?row('Dein Preis war zu hoch',money(c.lastOffer),'you dn'):''}<p class="rctip">💡 ${tip}</p></div>`;}
/* The bill after a sale: what came in, what every part and its polishing cost (stored on the part when it was paid), what is left. */
const setCost=st=>st?SK.reduce((a,k)=>{const p=st.parts[k]||{};return a+(p.cost||0)+(p.pol||0);},0):0;
function bill(c){if(c.price==null||!c.set)return '';const inc=c.price+(c.plus||[]).reduce((a,x)=>a+x[1],0),out=setCost(c.set),win=inc-out,share=win/inc,
    v=win<0?['dn','Draufgezahlt!',c.max>out*1.1?`Zu billig verkauft: ${c.fem?'Sie':'Er'} hätte bis ${money(Math.floor(c.max/10)*10)} gezahlt.`:'Nimm billigere Teile oder polier weniger.']:share<.35?['mid','Knapp!','Fast alles ging für die Teile drauf.']:share<.7?['up','Guter Deal!','']:c.price<c.max*.85?['up','Guter Deal!','Beim Preis war noch mehr drin.']:['up','Super Deal!',''];
  return `<div class="receipt bill"><h4>💰 Deine Abrechnung</h4><div class="billwin ${v[0]}"><span>${win<0?'Verlust':'Gewinn'}</span><b>${win<0?'−':'+'}${money(Math.abs(win))}</b></div><p class="billsay"><b>${v[1]}</b> ${v[2]}</p><div class="billt"><span></span><i>Einkauf</i><i>Politur</i>${SK.map(k=>{const p=c.set.parts[k];return `<span>${SLOTS[k][0]}: ${p.v}</span><b>${p.cost?'−'+money(p.cost):'gratis'}</b><b>${p.pol?'−'+money(p.pol):'–'}</b>`;}).join('')}</div>
    <div class="rc sum"><span>Eingenommen</span><b>${money(inc)}</b></div><div class="rc ${out?'dn':''}"><span>Ausgegeben</span><b>${out?'−'+money(out):money(0)}</b></div></div>`;}
function talkDone(c){c.talk.done=true;{const lo=c.max*rnd(.72,.95);c.kLo=r10(lo);c.kHi=r10(lo+c.max*rnd(.25,.35));} /* Keke's range holds the real limit, but not in the middle */
  c.pLo=Math.max(10,r10(c.max*rnd(.55,.8)));c.pHi=Math.max(c.pLo+10,r10(c.max*rnd(1.05,1.3)));c.est=r10((c.pLo+c.pHi)/2); /* Pops: wide range around the limit; Keke: narrow */
  if(S.crew.cousine)say('cousine',`Psst: der zahlt jetzt zwischen ${money(c.kLo)} und ${money(c.kHi)}.`,'talk');else say('pops',`Ich schätze, der zahlt irgendwas zwischen ${money(c.pLo)} und ${money(c.pHi)}. Eher in der Mitte. Glaub ich.`);
  c.msg=fresh('want',WANT);renderStage();}
/* ---- What the crew brings. Every one of them earns something on an ordinary day, and the evening shows it.
   crewPlus: extras on top of the agreed price. crewDid: the day's tally (S.today.crew), d = dollars earned or saved, n = how often. */
const MOPLUS=BAL.mo,HANNAPLUS=.2,KEKEPLUS=BAL.keke,CLEOPLUS=.2,TIP=4;
function crewPlus(c,price){const L=[],W=c.wish&&c.wish.finish;
  if(S.crew.cousine)L.push(['cousine',r10(price*KEKEPLUS)]);
  if(S.crew.airbrush&&W&&c.set&&c.set.parts.finish.v===W)L.push(['airbrush',r10(price*CLEOPLUS)]);
  if(S.crew.boris&&c.hits)L.push(['boris',c.hits*TIP]);
  return L.filter(x=>x[1]>0);}
function crewDid(k,d,n){const t=S.today.crew=S.today.crew||{},e=t[k]=t[k]||{d:0,n:0};e.d+=d;e.n+=n;}
const nx=(n,a,b)=>n===1?'1 '+a:n+' '+b;
const CREWTXT={cousine:e=>'Nachschlag bei '+nx(e.n,'Verkauf','Verkäufen'),promoter:e=>'Mehr Geld bei '+nx(e.n,'Kunde','Kunden'),hanna:e=>'Mehr Geld bei '+nx(e.n,'Kunde','Kunden'),airbrush:e=>'Aufpreis für '+nx(e.n,'perfekte Farbe','perfekte Farben'),
  sigi:e=>nx(e.n,'Eilteil','Eilteile')+' geschenkt',boris:e=>'Trinkgeld für '+nx(e.n,'Show','Shows'),lotte:e=>nx(e.n,'Teil','Teile')+' extra aus Kisten',oemer:e=>'Mega-Kiste geschenkt',schrauberin:e=>'Rabatt: '+e.n+'× poliert'};
const crewGot=(k,e)=>e&&e.n?`${e.d?`<b class="good">+${money(e.d)}</b> `:''}${CREWTXT[k](e)}`:'Heute nichts zu tun gehabt';
function crewReport(){const ks=Object.keys(CREW).filter(k=>S.crew[k]);if(!ks.length)return '';const T=S.today.crew||{};
  return `<div class="crewrep"><b>Das hat deine Crew heute gebracht:</b>${ks.map(k=>`<div>${figImg(k,(T[k]||{}).n?'hyped':'idle','crewpic')}<span><b>${CREW[k].name}</b>${typeof S.crew[k]==='number'?` <small>Lohn ${money(S.crew[k])}</small>`:''}<br>${crewGot(k,T[k])}</span></div>`).join('')}</div>`;}
/* A customer who runs out of patience leaves; the set goes back to the Lager. */
function walkOff(c){c.step='left';c._leftAt=performance.now();c.msg=fresh('c-leave',CUST.leave);S.respekt=Math.max(0,S.respekt-1);S.sets.push(c.set);say('pops',fresh('p-leave',POPS.leave));crewMood('sad');pow('.custfig','TSCHÜSS!',{color:'#ff4d4d',size:38});play('fail');renderAll();}
/* Respekt comes from the customer, by how he feels when he drives off: the mood he leaves the talk with (the bar on screen)
   plus the price. 2 = thrilled, 1 = content, 0 = feels squeezed or bored. */
function happy(c,f,isCounter){const m=c.talk?talkMood(c):50,fair=isCounter||f<=.95;return clamp((m>=55?1:0)+(fair?1:0)+(f<=.7?1:0)-(m<35?1:0),0,2);}
function happyLine(c){const er=c.fem?'Sie':'Er',h=c.hap||0,d=c.respD||0;
  return `<p class="hapline h${h}"><span>${h===2?'😍':h===1?'😊':'😐'}</span><b>${h===2?`${er} fährt glücklich heim.`:h===1?`${er} ist zufrieden.`:c.hapW==='junk'?`Die Felgen passen ${c.fem?'ihr':'ihm'} nicht richtig.`:c.hapW==='keller'?`${er} hat den Rost aus dem Keller gesehen.`:c.hapW==='greedy'?`${er} fühlt sich ausgequetscht.`:`${er} fährt mit mieser Laune heim.`}</b> ${d?`<em>✊ Respekt +${d}</em>`:'<em class="no">Kein Respekt</em>'}</p>`;}
function deal(price,isCounter){const c=S.customer;c.price=price;const f=price/c.max,fits=!c.m||c.m.ratio>=.6,plus=crewPlus(c,price),all=price+plus.reduce((a,x)=>a+x[1],0);S.cash+=all;S.today.sold++;S.today.earned+=all;S.today.profit=(S.today.profit||0)+all-setCost(c.set);S.stats.sold++;S.stats.earned+=all;
  plus.forEach(([k,d])=>crewDid(k,d,1));c.plus=plus; /* price and crew extras are paid in one step */
  ['promoter','hanna'].forEach(k=>{if(S.crew[k])crewDid(k,r10(price*(1-1/(1+(k==='hanna'?HANNAPLUS:MOPLUS)))),1);}); /* their part is already in the price: only counted */
  const hp=happy(c,f,isCounter);if(isCounter){c.msg=fresh('c-fair',CUST.fair);say('pops',fresh('p-fair',POPS.fair));}else if(f<=.7){c.msg=fresh('c-cheap',CUST.cheap);say('pops',fresh('p-cheap',POPS.cheap));}else if(f<=.95){c.msg=fresh('c-fair',CUST.fair);say('pops',fresh('p-fair',POPS.fair));}else{c.msg=fresh('c-greedy',CUST.greedy);say('pops',fresh('p-greedy',POPS.greedy));}
  if(!fits&&f<=.95){c.msg='Hm. Billig ist es ja.';say('pops','Billig, ja. Aber zum Auto passt das nicht. Das spricht sich auch rum.');} /* no "Fairer Deal" for junk */
  const kel=c.set&&SK.some(k=>c.set.parts[k]&&c.set.parts[k].keller);
  let d=!fits||kel?0:hp; /* Respekt only for a set that fits the wish and isn't free cellar junk */if(c.back&&c.m&&c.m.all)d++; /* he came back and you nailed it */S.respekt+=d;c.hap=!fits||kel?0:hp;c.hapW=!fits?'junk':kel?'keller':f>.95&&!isCounter?'greedy':'';
  /* a set that misses most wishes may come back tomorrow; the street talks either way */
  if(claimP(c.m)){(S.claims=S.claims||[]).push({name:c.name,f:c.fig||CFIG[c.name]||CTYPE[c.type],fem:c.fem,price,p:claimP(c.m)});gossip('junk',c.name,c.fem);}else if(c.m&&c.m.all)gossip('good',c.name,c.fem);crewSay();crewMood(f<=.7?'angry':f<=.95?'hyped':'smug');
  if(S.crew.cousine&&f<=.7&&!isCounter)say('cousine','Du VERSCHENKST das?! Ich hätte das Doppelte rausgeholt!','angry');else if(S.crew.cousine)S.moods.cousine='money';
  pow('.custfig','KA-CHING!',{size:42});pow('#hud span','+'+money(all),{color:'#2fbf71',fy:1.4,size:28,delay:250});play('cash');if(d)pow('.custfig','✊ +'+d,{color:'#ffd23f',size:34,fy:.55,delay:700});
  if(!kel)leaveBag(c,price); /* every buyer leaves his old rims; free Keller parts don't buy an Altsatz */
  if(Math.random()<clamp(.05+S.respekt*.02,0,.3)){const p=mkPart(pick(SK),null,rollTier(.2),false);S.parts.push(p);c.bonus=p;}
  c.step='done';c.respD=d;renderAll();}

/* ---------- meter (spin test + bounce) ---------- */
function meter(host,{zone,shots=1,label,onTick,onRelease}){
  host.innerHTML=`<div class="track"><div class="zone"></div><div class="needle"></div></div><button class="hold">${label}</button><div class="muted">Halten (oder Leertaste), in der grünen Zone loslassen</div>`;
  const z=host.querySelector('.zone'),nd=host.querySelector('.needle'),btn=host.querySelector('.hold'),my=token;
  let holding=false,needle=0,dir=1,center=.6,shot=0,locked=false,last=performance.now();
  const place=()=>{center=rnd(.5,.88);z.style.left=(center-zone/2)*100+'%';z.style.width=zone*100+'%';};place();
  const down=e=>{if(locked||holding)return;if(e)e.preventDefault();holding=true;needle=0;dir=1;btn.classList.add('down');};
  const up=()=>{if(!holding)return;holding=false;btn.classList.remove('down');const d=Math.abs(needle-center),w=zone/2;
    const res=d<=w*.35?'perfect':d<=w?'good':'miss';shot++;locked=true;onRelease(res,shot,needle);
    if(shot<shots)setTimeout(()=>{if(my!==token)return;place();locked=false;},700);else{btn.disabled=true;keyHold=null;}};
  btn.addEventListener('pointerdown',e=>{down(e);try{btn.setPointerCapture(e.pointerId);}catch(_){}});
  btn.addEventListener('pointerup',up);btn.addEventListener('pointercancel',up);btn.addEventListener('contextmenu',e=>e.preventDefault());
  keyHold={down,up};
  (function loop(now){if(my!==token)return;const dt=Math.min((now-last)/1000,.05);last=now;
    if(holding){needle+=dir*dt*.75*(1+needle);if(needle>=1){needle=1;dir=-1;}if(needle<=0){needle=0;dir=1;}}
    nd.style.left=needle*100+'%';onTick&&onTick(dt,holding,needle);requestAnimationFrame(loop);})(last);
}
document.addEventListener('keydown',e=>{if(e.code==='Space'&&!e.repeat&&keyHold&&!/INPUT|TEXTAREA/.test(e.target.tagName)){e.preventDefault();keyHold.down();}});
document.addEventListener('keydown',e=>{if(keyAct&&!/INPUT|TEXTAREA/.test(e.target.tagName)&&keyAct(e))e.preventDefault();});
document.addEventListener('keyup',e=>{if(e.code==='Space'&&keyHold){e.preventDefault();keyHold.up();}});

/* ---------- render ---------- */
document.addEventListener('click',e=>{const t=$('#hudtip');if(t&&!e.target.closest('[data-act=hud]'))t.remove();},true);
function render(){document.body.dataset.view=curView();document.body.dataset.step=S.phase==='customer'&&S.customer?S.customer.step:'';renderHUD();renderStage();renderBench();renderSides();saveGame();musicStart(musicFor());maybeTour();}
function renderAll(){render();}
function renderHUD(){if(TITLE){titleSound();return;} /* main menu: only its own sound buttons */
  const H=S.house,pcO=v=>clamp(Math.round(v/H.price*100),0,100);
  $('#hud').innerHTML=`${BOT?'<span title="Testmodus: Minispiele spielen sich selbst">🤖 Bot</span>':''}<span data-act="hud" data-id="cash" class="h1r">💰 ${money(S.cash)}</span><span data-act="hud" data-id="resp" class="h1r">✊ <i class="hw">Respekt </i>${S.respekt}</span><span data-act="hud" data-id="day">📅 Woche ${S.week} · ${S.phase==='bounce'?cupDay():S.phase==='evening'&&S.day===4&&S.retry&&mustWin()?'Samstag':DAYS[S.day]}</span>${raceDay()?'':`<span data-act="hud" data-id="rent">${S.rentW===S.week?'🏠 Miete bezahlt ✓':`🏠 Miete Fr: ${money(rent())}${S.loan&&S.week>=S.loanWeek?' (inkl. Gisela)':''} <i class="bar"><b style="width:${clamp(Math.round(S.cash/rent()*100),0,100)}%"></b></i>${S.cash>=rent()?' ✓':''}`}</span>`}${S.acts.cup||S.cup==='you'?`<span data-act="hud" data-id="cup">🏆 Cup: ${S.cup==='you'?'bei dir':'bei Sterling'}</span>`:`<span data-act="hud" data-id="cup">🏆 Sa: Bounce-Off</span>`}${H&&S.phase!=='ending'?`<span data-act="hud" data-id="house">🏢 Haus ${money(H.price)}: du<i class="bar"><b style="width:${pcO(S.cash)}%"></b></i>Sterling<i class="bar riv"><b style="width:${rivalWay()*100}%"></b></i></span>`:''}${S.haiNo?'<span class="hchain" style="color:#ff8a8a">🦈 Chrome-Chain gegenüber</span>':''}<span class="sp"></span><span class="hbtn"><button data-act="snd" class="${SND.on?'':'off'}" title="Ton ${SND.on?'aus':'an'}">🔊</button><button data-act="mus" class="${MUS.on&&SND.on?'':'off'}" title="Musik ${MUS.on&&SND.on?'aus':'an'}">🎵</button><button class="hmore" data-act="help" title="Regeln">Regeln</button><button class="hmore" data-act="fb" title="Ideen, Fehler, Lob ans Team"><span class="fbi">💬 </span>Feedback</button><button data-act="menu" title="Hauptmenü, Credits, Minispiele, neues Spiel">☰</button></span>`;
  document.documentElement.style.setProperty('--hudh',$('#hud').offsetHeight+'px');}
const HUDTXT={
 cash:()=>'<b>Dein Geld.</b> Davon kaufst du Teile und Kisten, polierst und zahlst die Miete.',
 resp:()=>'<b>Respekt</b> geben dir Kunden, die <b>glücklich heimfahren</b>: passender Satz, gute Laune im Gespräch, fairer Preis. Und die Straße, wenn du ein Bounce-Off gewinnst. Wenn Kunden sauer gehen, verlierst du welchen.<br>Mehr Respekt heißt: <b>Kunden zahlen mehr</b> (+2 % pro Punkt, bis 20), <b>bessere Teile</b> in Kisten und öfter Trinkgeld.<br>Abends kannst du Respekt auch <b>ausgeben</b>: Extra-Kunde, Händler-Rabatt, Geheimkiste.',
 day:()=>'Montag bis Freitag kommen Kunden. <b>Freitag</b> ist Miete fällig, <b>samstags</b> ist Bounce-Off um den Pimp-Cup.',
 rent:()=>`Freitagabend will der Vermieter <b>${money(rent())}</b>${S.loan&&S.week>=S.loanWeek?`, davon <b>${money(S.loan)}</b> für Tante Gisela (sie wollte das 1,3-Fache zurück)`:''}. Kannst du nicht zahlen, ruft Sterling Lux an …`,
 cup:()=>'<b>Der Pimp-Cup</b>, der Wanderpokal der Straße. Wer ihn im Schaufenster hat, bekommt <b>VIP-Kunden</b>: Sie zahlen fast das Doppelte, wollen aber <b>jedes Teil mindestens in Bling</b>. Nur Ice Wrench Ivy poliert so hoch. Samstags beim Bounce-Off gewinnst oder verteidigst du ihn.',
 house:()=>`<b>Wettlauf ums Haus.</b> Wer heute Abend zuerst <b>${money(S.house.price)}</b> auf den Tresen legt, kriegt es. Grün ist dein Geld. Rot ist Sterlings Fahrer mit den Koffern aus Zürich: Um Mitternacht ist er da.<br>${S.cash>=S.house.price?'<b>Du hast genug!</b> Kauf es heute Abend.':`Dir fehlen noch <b>${money(S.house.price-S.cash)}</b>.`}`};
/* Update side figures in place: only a changed picture or speech bubble is touched, so clicks elsewhere don't redraw (and re-animate) them. */
function morph(box,html){const t=document.createElement('div');t.innerHTML=html;const nw=[...t.children],old=[...box.children];
  if(nw.length!==old.length||nw.some((n,i)=>n.className!==old[i].className)){box.innerHTML=html;return;}
  nw.forEach((n,i)=>{const o=old[i];if(o.innerHTML===n.innerHTML)return;
    [...n.children].forEach((c,j)=>{const oc=o.children[j];if(!oc){o.appendChild(c.cloneNode(true));return;}
      if(c.tagName==='IMG'&&oc.tagName==='IMG'){const cls=c.className;swapPic(oc,c.getAttribute('src'),c.classList.contains('mir'),()=>{if(oc.className!==cls)oc.className=cls;});return;}
      if(oc.outerHTML!==c.outerHTML){const nc=c.cloneNode(true);if(nc.classList.contains('bub'))nc.classList.add('fresh');oc.replaceWith(nc);}});
    while(o.children.length>n.children.length)o.lastElementChild.remove();});}
function renderSides(){
  const b=k=>S.bubbles[k]?`<div class="bub" data-bw="${k}">${S.bubbles[k]}</div>`:'';
  const G=ART==='gemini',mo=k=>(S.moods||{})[k]||'idle';
  morph($('#left'),`<div class="char">${G?figImg('pops',mo('pops'),'fig','R'):'<div class="face" style="background:#6d4c41">P</div>'}<div class="nm">POPS „Big Chrome“</div><div class="rl">Gründer · 30 Jahre im Geschäft</div>${b('pops')}</div>
  ${S.acts.cup||S.cup==='you'?`<div class="char shop"><div class="nm">Schaufenster ${qh('shop')}</div>${S.cup==='you'?`<div class="cupw">${cupSVG(56)}</div><div class="rl"><b>Der Pimp-Cup!</b>${S.phase==='ending'?'':' VIP-Kunden kommen. Sterling will ihn zurück.'}</div>`:`<div class="rl">Hier gehört der Pimp-Cup hin. Noch hat ihn Sterling Lux.</div>`}</div>`:''}`);
  {const today=Object.keys(CREW).filter(k=>S.crew[k]); /* only who works today, then the free places */
  morph($('#right'),today.map(k=>{const C=CREW[k];return `<div class="char">${G?figImg(k,mo(k),'fig','L'):`<div class="face" style="background:${C.col}">${C.ini}</div>`}<div class="nm">${C.name}</div><div class="rl">${C.role}</div>${b(k)}</div>`;}).concat(Array.from({length:Math.max(0,CREWMAX-today.length)},()=>`<div class="char empty"><div class="face" style="background:#bbb">?</div><div class="nm">Freier Platz</div><div class="rl">Crew abends buchen</div></div>`)).join(''));}
  document.querySelectorAll('[data-bw]').forEach(el=>typeNew(el,'s:'+el.dataset.bw));
}
/* Pops explains: a library of steps (element + one short text). Tours run once, the first time a situation appears;
   the "?" buttons replay the steps for one part of the page at any time. */
const TS={
 hud:['#hud','Oben siehst du dein Geld, deinen Respekt und die Miete. <b>Freitag musst du zahlen!</b>'],
 vibes:['.orders','Das wollen die Leute heute. 🔥 heißt: mehrere wollen es.'],
 market:['#market','Links einzelne Teile vom Händler, rechts Kisten: billiger, aber Glückssache.'],
 teile:['.teile','Das hast du. Was du nicht brauchst, kauft der Händler dir ab.'],
 bk:['.bk','Hier baust du Felgen: tipp in jeder Zeile ein Teil an.'],
 pol:['.bkrow','<b>Das schlechteste Teil zählt!</b> Ein einziges Schrott-Teil macht die ganze Felge zu Schrott. <b>Polieren macht ein Teil besser:</b> tipp es an, dann drück „⬆ Polieren“.'],
 lager:['.lager-row','Hier stehen deine fertigen Sätze.'],
 shop:['#left .shop','Hier steht der Pimp-Cup, wenn du ihn gewinnst. Dann kommen reiche VIP-Kunden.'],
 open:['[data-act=open]','Ein Satz Felgen ist schon fertig. <b>Mach den Laden auf!</b>'],
 car:['.duo .carbox','Schau aufs Auto! <b>Rostlaube: wenig Geld. Schickes Auto: viel Geld</b>, aber dann müssen auch die Teile gut sein.'],
 bubble:['.dcust','Das will der Kunde. Je mehr passt, desto mehr zahlt er. <b>„Egal“ heißt: Nimm, was du willst.</b>'],
 fetch:['[data-act=fetch]','Hier geht’s zu deinen Felgen.'],
 away:['#stage [data-act=away]','Passt gar nichts? Schick ihn weg, er kommt morgen wieder. Aber nur einmal.'],
 back:['.backchip','Wieder da, mit demselben Wunsch. Noch mal wegschicken: Dann ist er für immer weg.'],
 risk:['.risk','⚠️ Das passt schlecht. Vielleicht reklamiert er morgen, dann ist das halbe Geld weg.'],
 gossip:['#gossip','Die Leute reden. Schrott macht die Kunden heute knausrig, gute Arbeit macht sie spendabel.'],
 order:['.bk-order','Teile mit ♥ will er. Wo „egal“ steht, nimmst du irgendeins.'],
 lagerc:['.lager-row','„Montieren“ setzt einen fertigen Satz direkt ans Auto.'],
 eil:['.eil:not(.keller)','Fehlt dir ein Teil? Der Kurier bringt es sofort, kostet aber doppelt.'],
 keller:['.eil.keller','Gar kein Teil da? In Pops’ Keller liegt ein rostiges, gratis.'],
 build:['[data-act=build]','Alle 5 Teile drin? Dann hier drücken.'],
 bhow:['#stage .bhow','Zeichen laufen zur gelben Linie. Drück genau dann den Knopf mit demselben Zeichen.'],
 bgo:['#bgo','Im Takt getroffen: Er zahlt mehr. Keine Lust? Dann überspring den Tanz.'],
 tduo:['.duo','<b>Jetzt wird verhandelt!</b> Links steht dein Kunde, rechts stehst du. Er stellt dir 3 Fragen. Danach nennst du deinen Preis.'],
 task:['.dcust','<b>Das sagt der Kunde.</b> Lies gut: Darauf musst du antworten.'],
 thead:['.thead','Was er mag, seine Geduld und seine Laune. Gute Laune: Er zahlt mehr.'],
 tcards:['.talkcards','<b>Und das kannst du sagen.</b> Tipp eine Karte an. „↩ passt“ beantwortet seine Frage. Grün klappt immer, Gelb ist Risiko, Rot ist gelogen.'],
 tswap:['[data-act=tswap]','Schlechte Karten? Einmal tauschen, kostet 1 ❤️.'],
 price:['#hg','Dreh am Ring oder tipp den Preis ein. Zu hoch kostet 1 ❤️ Geduld.'],
 offer:['[data-act=offer]','Ist die Geduld leer, fährt er weg.'],
 bag:['.bag','Ein Geschenk! <b>Mach die Kiste auf</b> und behalt 2 Teile.'],
 evsum:['#ev-sum','Feierabend! Das hast du heute verdient.'],
 crew:['#ev-crew','Buch dir Hilfe für morgen. Jeder kostet Lohn und bringt einen Vorteil.'],
 resp:['#ev-resp','Glückliche Kunden bringen dir Respekt. Hier kannst du ihn eintauschen.'],
 batt:['#ev-batt','Mehr Batterien: Dein Auto hüpft am Samstag höher.'],
 sleep:['[data-act=sleep]','Und ab ins Bett. Morgen geht’s weiter.'],
 rent:['[data-act=rent]','Freitag: Miete zahlen! Danach baust du dein Auto für den Bounce-Off.'],
 bstreet:['#stage .street','Bounce-Off gegen Sterling Lux! Dein bester Satz tritt an, drei Runden.'],
 bcheat:['#stage .bcheat','Sterling schummelt. Mit der richtigen Crew hast du einen Konter.'],
 bstart:['[data-act=bStart]','Antreten kostet 50 $. Gewinnst du, gehört der Pimp-Cup dir.']};
/* also: inline tips this tour replaces; marked seen together with the tour */
const TOURS={
 tour1:{s:['hud','open'],also:['morning']},
 tue:{s:['market','teile']},
 tour2:{s:['bubble','car','fetch'],also:['arrive']},
 tour3:{s:['order','bk','pol','build']},
 risk:{s:['risk']},back:{s:['back']},gossip:{s:['gossip']},
 eil:{s:['eil']},keller:{s:['keller']},
 beat:{s:['bhow','bgo'],also:['spin']},
 talk:{s:['tduo','task','tcards'],also:['haggle']},
 price:{s:['price']},
 bag:{s:['bag']},
 evening:{s:['evsum','sleep'],also:['evening']},crew1:{s:['crew']},
 friday:{s:['rent']},
 bounce:{s:['bcheat']}};
/* "?" buttons: which steps a part of the page replays */
const QH={vibes:['vibes'],market:['market'],lager:['lager','lagerc','risk'],bench:['bk','pol','order','risk','eil','keller','build'],shop:['shop'],teile:['teile'],gossip:['gossip'],
 cust:['back','bubble','car','fetch','away'],beat:['bhow','bgo'],talk:['tduo','task','tcards','thead','tswap'],price:['price','offer'],
 crew:['crew'],resp:['resp'],batt:['batt'],bounce:['bstreet','bcheat','bstart']};
const qh=k=>`<button class="qh" data-act="qh" data-id="${k}" title="Pops, erklär mal">?</button>`;
const vis=sel=>{const e=document.querySelector(sel);return !!e&&e.getClientRects().length>0;};
function tour(key,list){const replay=!!list,T=TOURS[key],steps=(list||(T&&T.s)||[]).map(k=>TS[k]&&Object.assign([...TS[k]],{k})).filter(Boolean);if(!steps.length||(!replay&&S.tips[key])||$('#tour'))return;let i=0,el=null,raf=0;
  /* a tour counts as seen when it starts, so a reload in the middle never replays it */
  if(!replay){S.tips[key]=true;(T.also||[]).forEach(k=>S.tips[k]=true);$('#tip')?.remove();saveGame();}
  const mk=id=>{const d=document.createElement('div');d.id=id;document.body.appendChild(d);return d;};
  const block=mk('tourblock'),spot=mk('tourspot'),box=mk('tour');
  const dim=document.createElement('div');dim.className='tourdim';document.body.appendChild(dim);const dims=[dim];
  const clear=()=>document.querySelectorAll('.tour-hi').forEach(e=>{e.classList.remove('tour-hi');e.style.removeProperty('--tg');});
  const end=()=>{cancelAnimationFrame(raf);clear();[block,spot,box,...dims].forEach(d=>d.remove());removeEventListener('resize',place);};
  /* the spotlight follows the element every frame (it scrolls and pulses); Pops' box sits below it, or above if there is no room */
  const follow=()=>{if(!el||!el.isConnected){el=steps[i]&&vis(steps[i][0])?document.querySelector(steps[i][0]):null;if(el)el.classList.add('tour-hi');}
    if(el){const r=el.getBoundingClientRect(),pad=8,L=Math.round(r.left-pad),T=Math.round(r.top-pad),W=Math.round(r.width+2*pad),H=Math.round(r.height+2*pad);Object.assign(spot.style,{left:L+'px',top:T+'px',width:W+'px',height:H+'px'});
      /* one dark layer with the hole cut out (evenodd), on whole pixels: four panels side by side left
         flickering seams across the screen while the spotlight pulsed (P5 feedback, "horizontal line glitches") */
      dim.style.clipPath=`polygon(evenodd,0 0,100% 0,100% 100%,0 100%,0 0,${L}px ${T}px,${L+W}px ${T}px,${L+W}px ${T+H}px,${L}px ${T+H}px,${L}px ${T}px)`;}
    place();raf=requestAnimationFrame(follow);};
  /* the marked element pulses: measure it at rest (its middle and unscaled height), or the box and its button bob up and down with it */
  const place=()=>{if(!el)return;const q=el.getBoundingClientRect(),eh=el.offsetHeight||q.height,r={top:Math.round(q.top+q.height/2-eh/2)};r.bottom=r.top+eh;const h=box.offsetHeight,below=innerHeight-r.bottom-24,above=r.top-24;
    box.style.top=(below>=h?r.bottom+22:above>=h?r.top-22-h:innerHeight-h-12)+'px';};
  const show=()=>{clear();el=null;while(i<steps.length&&!vis(steps[i][0]))i++;if(i>=steps.length){end();return;}
    const [sel,txt]=steps[i];el=document.querySelector(sel);el.classList.add('tour-hi');
    const r0=el.getBoundingClientRect();el.style.setProperty('--tg',(1+Math.min(.12,26/Math.max(r0.height,r0.width/3))).toFixed(3));
    const left=steps.slice(i+1).filter(x=>vis(x[0])).length,n=i+1-steps.slice(0,i).filter(x=>!x.shown).length;steps[i].shown=true;if(!replay&&TOURS[steps[i].k]&&!S.tips[steps[i].k]){S.tips[steps[i].k]=true;saveGame();}
    box.innerHTML=`<img src="${figSrc('pops',i===0?'talk':pick(['talk','smug','hyped']))}" alt=""><div><b>Pops erklärt${n+left>1?` <span class="muted">${n}/${n+left}</span>`:''}</b><p>${txt}</p><div class="row" style="gap:6px;justify-content:flex-end">${left?`<button class="sm ghost" data-tour="skip">${replay?'Schließen':'Tour überspringen'}</button>`:''}<button class="go" data-tour="next">${left?'Weiter':'Alles klar!'}</button></div></div>`;
    /* bring the element into view with room for Pops' box; tall elements start just below the top bar */
    const h=box.offsetHeight,room=innerHeight-h-60,top=($('#hud').getBoundingClientRect().bottom||0)+16;
    scrollBy({top:r0.height<room?r0.top-Math.max(top,(room-r0.height)/2):r0.top-top,behavior:'smooth'});setTimeout(place,420);place();};
  box.addEventListener('click',e=>{const t=e.target.dataset.tour;if(t==='next'){i++;play('pop');show();}else if(t==='skip')end();});
  block.addEventListener('click',()=>{box.animate([{transform:'translateX(-50%) rotate(-1.5deg)'},{transform:'translateX(-50%) rotate(1.5deg)'},{transform:'translateX(-50%)'}],{duration:260});});
  addEventListener('resize',place);follow();show();}
/* first time a situation appears: [tour, condition]; the first that fits runs */
const TRIG=[
 ['tour1',()=>S.phase==='morning'&&S.week===1&&S.day===0],
 ['tue',()=>S.phase==='morning'&&!day1()&&vis('#market')],
 ['tour2',()=>S.phase==='customer'&&S.customer?.step==='arrive'&&VIEW==='scene'],
 ['tour3',()=>S.phase==='customer'&&S.customer?.step==='arrive'&&VIEW==='build'],
 ['gossip',()=>vis('#gossip')],['back',()=>vis('.backchip')],['risk',()=>vis('.risk')],
 ['eil',()=>vis('.eil:not(.keller)')],['keller',()=>vis('.eil.keller')],
 ['talk',()=>vis('.talkcards')],['price',()=>vis('#price')],['bag',()=>vis('.bag')],
 ['evening',()=>S.phase==='evening'&&vis('#ev-sum')&&S.day!==4],['crew1',()=>S.phase==='evening'&&!day1()&&S.day!==4&&vis('#ev-crew')],['friday',()=>vis('[data-act=rent]')],
 ['bounce',()=>vis('[data-act=bStart]')]];
let ACTN=0,TOURN=-1; /* clicks so far / click count when the last tour started */
function maybeTour(){if(BOT||LAB)return; /* the lab is for people who know the game */setTimeout(()=>{if($('#tour')||!$('#modal').hidden||ACTN===TOURN)return;
  const t=TRIG.find(([k,f])=>!S.tips[k]&&f());if(t){TOURN=ACTN;tour(t[0]);}},500);}
/* The talk is a scene: the customer left, you (Lil' Spin) right, the car between you. Only the line that counts right now
   hangs over each head; nothing from earlier rounds stays on screen (players read the old chat as the current question). */
function duoYou(c){const T=c.talk,x=T&&T.show;if(!T)return null; /* you step in from the right when the talk starts */
  if(x)return {t:x.a,m:x.up?'hyped':'sad'};
  if(c.step==='done')return {t:`„${money(c.price)}. Deal!“`,m:'hyped'};if(c.step==='left')return {t:'',m:'sad'};
  if(T.done)return c.lastOffer?{t:`„${money(c.lastOffer)}.“`,m:'talk'}:{t:'Nenn deinen Preis …',m:'smug',hint:1};
  return {t:'Was sagst du? Nimm eine Karte.',m:'think',hint:1};}
let YOUIN=null,PANEL='';
function duoScene(c,lv,rim,chips){const y=duoYou(c),drv=driveIn(c)?1:0,come=y&&c.step==='haggle'&&YOUIN!==c;if(y)YOUIN=c;c._drv=drv;c._out=c.step==='left'?(LEFTC===c?2:(LEFTC=c,1)):0;
  return `<div class="duo${y?'':' solo'}"><div class="carbox${drv?' drivein':c._out===1?' driveout':c._out===2?' gone':''}">${carArt(c.type,lv,rim,'ccar',c.paint,{vip:c.vip,acc:accOf(c)})}</div>
    ${custImg(c,'custfig '+(drv?'walkin':c._out===1?'walkout':c._out===2?'gone':c.step==='arrive'?custReactOnce(c):''))}${y?figImg('spin',y.m,'youfig'+(come?' comein':''),'L'):''}
    <div class="db dcust"${c.step==='spin'&&!c.spinRes&&BEATON?' hidden':''}><span class="bmsg">${c.msg}</span></div>${y?`<div class="db dyou${y.hint?' hint':''}${come?' comein':''}"${y.t?'':' hidden'}>${y.t}</div>`:''}</div><div class="wishrow notype">${chips}</div>`;}
/* Dance, talk and price share this stage: the scene stays, only the part below it changes and slides in from the right. */
const below=()=>{const w=$('#stage .wishrow');return w?[...$('#stage').children].slice([...$('#stage').children].indexOf(w)+1):[];};
function panelIn(c){const k=S.phase==='customer'&&c?c.name+S.served+(c.step==='haggle'?(c.talk&&c.talk.done?'price':'talk'):c.step):'';if(k===PANEL)return;const was=PANEL;PANEL=k;
  if(!was||!k||TEXT||c.step==='arrive'||matchMedia('(prefers-reduced-motion: reduce)').matches)return;
  below().forEach(e=>e.animate([{opacity:0,transform:'translateX(60px)'},{opacity:1,transform:'none'}],{duration:380,easing:'cubic-bezier(.2,.8,.3,1)',fill:'backwards'}));}
/* after the dance: the result stands for a moment, then the panel fades and the talk comes in by itself */
let BEATEND=null,BEATRUN=false,BEATON=false; /* BEATRUN: the next render starts the dance (set by the start buttons only); BEATON: this render is the dance */
function beatOver(c){if(BEATEND===c)return;BEATEND=c;const go=()=>{if(BEATEND===c)BEATEND=null;if(S.customer===c&&c.step==='spin')ACT.toHaggle();};
  setTimeout(()=>{if(S.customer!==c||c.step!=='spin'){if(BEATEND===c)BEATEND=null;return;}below().forEach(e=>e.animate([{opacity:1},{opacity:0}],{duration:300,fill:'forwards'}));setTimeout(go,300);},2300);}
function renderStage(){renderStage0();panelIn(S.customer);{const c=S.customer,m=$('#stage .bmsg'),f=$('#stage .custfig,#stage .stripfig');if(c&&f)custSwap(f,c,c.talk&&c.talk.show&&c.talk.show.face||custSrc(c));if(c&&m)typeNew(m,'c:'+c.name);}maybeTour();}
function renderStage0(){BEATON=BEATRUN;
  token++;keyHold=null;keyAct=null;stopWhir();const st=$('#stage');
  {const sk=S.week+'|'+S.day+'|'+S.phase+'|'+(S.customer&&S.customer.step||'')+'|'+S.served+'|'+VIEW+'|'+(S.bounce&&S.bounce.state||'');if(st.dataset.k!==sk){const first=!st.dataset.k;st.dataset.k=sk;
    /* a new step starts with the top of the stage in view (below the sticky HUD); only scrolls up, never down */
    if(!first){const hud=$('#hud'),hh=hud&&getComputedStyle(hud).position==='sticky'?hud.offsetHeight:0,top=st.getBoundingClientRect().top;if(top<hh)scrollBy({top:top-hh-8});}}}
  if(S.phase==='intro'){st.innerHTML='<h2>Felgen-Trader</h2><p class="muted">Lädt die Familiengeschichte...</p>';return;}
  if(S.phase==='ending'){const E=S.ending;const EF={'Würde: 0':[['pops','cry'],['spin','sad'],['sterling','cash']],'Pleite, aber mit Würde':[['pops','faint'],['spin','think'],['sterling','smug']],'Respekt: 0':[['pops','faint'],['spin','sad'],['sterling','hyped']],'Sterling war schneller':[['pops','sad'],['spin','angry'],['sterling','cash']],'Akt 5: Das Haus gehört euch':[['pops','cry'],['spin','hyped'],['sterling','angry']]}[E.title.replace('Akt 4','Akt 5')];
    /* the good ending: the whole block bounces in front of the shop; Sterling fumes at the edge */
    const party=/Das Haus/.test(E.title)?(()=>{const lights='<div class="lights">'+Array.from({length:14},(_,i)=>`<i style="animation-delay:${(i%4)*.3}s;background:${['#ffd23f','#ff3fa4','#00e5ff','#2fbf71'][i%4]}"></i>`).join('')+'</div>';
      const fans=[...ROSTER,...VIPR].map(r=>r.f).slice(0,9).map((c,i)=>`<img class="cf" style="animation-delay:${(i*.11).toFixed(2)}s;animation-duration:${(.38+.06*(i%3)).toFixed(2)}s" src="art/cust_${c}_${['laugh','happy'][i%2]}.webp" alt="">`);
      Object.keys(CREW).slice(0,3).forEach((k,i)=>fans.splice(2+i*3,0,figImg(k,'hyped','cf')));
      return `<div class="street party" data-act="phop" data-id="J"><div class="st-wall">${lights}<div class="graf">BLOCK-PARTY!</div><div class="graf life">FELGEN 4 LIFE</div></div><div class="st-walk"></div><div class="crowd">${fans.join('')}</div><div class="carlayer">${carArt('og',4,PARTYRIM,'',S.paint||'lila',{acc:'cup'})}</div><div class="boombox"><i></i><i></i></div><div class="pcup"><span class="pc-rays"></span>${cupSVG(80)}<b>PIMP-CUP</b></div><div class="fam">${figImg('pops','cry','cf')}${figImg('spin','hyped','cf')}</div><div class="sterl">${figImg('sterling','angry','cf')}<span class="bub">Verdammte Scheiße! Das war MEIN Haus!</span></div></div>${partyPad()}`;})():'';
    st.innerHTML=`<h2 style="color:${E.col}">${E.title}</h2>${party}${!party&&ART==='gemini'&&EF?`<div class="endfigs">${EF.map(([w,m],i)=>withCup(w,figImg(w,m,'',i===0?'R':i===EF.length-1?'L':''))).join('')}</div>`:''}<div class="ending">${E.html}</div><div class="stats">Woche ${S.week} · ${nSets(S.stats.sold)} verkauft · ${money(S.stats.earned)} verdient · Respekt ${S.respekt} · Pimp-Cup ${S.cup==='you'?'bei dir':'bei Sterling'} · ${E.extra.label}: ${E.extra.val}${S.stats.ms?` · ⏱ ${mins(S.stats.ms)} min gespielt (${Object.entries(S.stats.wk||{}).map(([w,ms])=>`W${w}: ${mins(ms)}`).join(', ')})`:''}</div><div class="row" style="margin-top:14px"><button class="pk" data-act="abspann">Abspann ansehen</button><button class="go" data-act="restart">Nochmal von vorn</button></div>`;if(party)partyKeys();return;}
  if(S.phase==='morning'){
    st.innerHTML=`<h2>${DAYS[S.day]}, Woche ${S.week}: Morgens</h2>${vipHint()}${purseHint()}${satWarn()}${cupNeeds()}${rentWarn()}
    ${(()=>{const L=todaysOrders();return `<h3>Das wollen sie ${qh('vibes')}</h3><div class="orders vibes">${vibes(L)}</div>${S.gossip&&S.gossip.length?(()=>{const m=gosMult(),pc=Math.round((m-1)*100);return `<div class="gossip" id="gossip"><b>🗣️ Gerede im Viertel</b> ${qh('gossip')}${S.gossip.slice(0,4).map(x=>`<div>${GOS[x.k].t(x.who,x.fem)}</div>`).join('')}<div class="${pc<0?'neg':'pos'}">→ Kunden zahlen heute <b>${pc>0?'+':'−'}${Math.abs(pc)} %</b>.</div></div>`;})():''}${S.perkToday?`<p class="tipbox">✊ <b>Heute eingelöst:</b> ${S.perkToday.cust?'ein Kunde extra':''}${S.perkToday.cust&&S.perkToday.disc?' · ':''}${S.perkToday.disc?'Händler 30 % billiger':''}</p>`:''}`;})()}
    <h3>Einkaufen ${qh('market')}</h3><div class="cards" id="market">${(()=>{const hot=hotMap();return (day1()?[]:S.market).map((m,i)=>m.sold?`<div class="card sold"><div class="mk-pic">${partIcon(m.p,58)}</div><div class="muted">${SLOTS[m.p.slot][0]}</div><div>${partLabel(m.p)}</div><div class="bigprice" style="font-size:20px">Verkauft ✓</div><span class="muted" style="font-size:14px">liegt bei deinen Teilen</span></div>`:`<div class="card">${hotTag(hot,m.p)}<div class="mk-pic">${partIcon(m.p,58)}</div><div class="muted">${SLOTS[m.p.slot][0]}</div><div>${partLabel(m.p)}</div><div class="own-m">Du hast: <b>${ownCount(m.p.slot,m.p.v)}</b></div><div class="bigprice" style="font-size:22px">${money(m.price)}</div>${m.hot?'<div class="mk-hot">🔥 gefragt: +25 %</div>':''}<button class="sm" data-act="buy" data-id="${i}" ${S.cash<m.price?'disabled':''}>Kaufen</button></div>`).join('')||(day1()?'':'<span class="muted">Ausverkauft.</span>');})()}
    ${(S.crates||[]).map(({k,sold,free},ci)=>{if(day1()&&ci>1)return '';const K=PACKS[k];return `<div class="card hl${sold?' sold':''}"><div class="mk-pic">${crateSVG(k,58)}</div><div class="muted">Schrottplatz</div><div><b>${K.name}</b></div><div class="ktxt">${K.txt}</div>${S.crew.lotte?'<div class="mk-hot" style="background:#dff7e7;color:#1f7a45">📦 Lager-Lotte: +1 Teil für dich</div>':''}${free?'<div class="mk-hot" style="background:#dff7e7;color:#1f7a45">🎁 Geschenk von Onkel Ömer</div>':''}<div class="bigprice" style="font-size:22px">${free?'GRATIS':crateCost(K)+' $'}</div>${sold?`<button class="sm" disabled>Weg ✓</button>`:S.pack?`<button class="sm" data-act="crate">Offene Kiste</button>`:`<button class="sm" data-act="crate" data-id="${ci}" ${!free&&S.cash<crateCost(K)?'disabled':''}>Kaufen</button>`}</div>`;}).join('')}${(S.crates||[]).every(x=>x.sold)?'<div class="muted" style="align-self:center">Schrottplatz leer. Morgen neue Kisten.</div>':''}</div>
    <div class="cta"><span>${(()=>{const no=SK.filter(k=>!S.parts.some(p=>p.slot===k));return S.sets.length&&day1()?'✅ 1 Satz ist fertig':no.length?`⚠️ Fehlt: ${no.map(k=>SLOTS[k][0]).join(', ')}`:'✅ Alle Teile da';})()}</span><button class="go" data-act="open">LADEN AUF!</button></div>`;return;}
  if(S.phase==='evening'&&VIEW==='ebuild'){st.innerHTML=`<div class="cstrip"><div class="strip-txt"><h2 style="margin:0">Dein Auto für ${cupDay()}</h2><p class="muted" style="margin:2px 0 0">Tipp in jeder Zeile ein Teil an. Das schlechteste zählt.</p></div></div><div class="row"><button class="ghost" data-act="eback">← Zurück zum Feierabend</button></div>`;return;}
  if(S.phase==='evening'&&raceDay()){const H=S.house,ok=S.cash>=H.price,b=(n,v,c,f=v/H.price,t='',id='')=>`<div class="rc-row"><b>${n}</b><div class="track" style="height:34px"><div ${id?`id="${id}" `:''}style="position:absolute;top:0;bottom:0;left:0;width:${clamp(f*100,0,100)}%;background:${c}"></div>${t?`<b class="rc-t">${t}</b>`:''}</div><span>${money(v)}</span></div>`;
    st.innerHTML=`<h2>Montagnacht: Wer kauft das Haus?</h2><p>Heute: ${nSets(S.today.sold)} verkauft, <b>${money(S.today.earned)}</b> eingenommen${S.today.sold&&S.today.profit!=null?`, ${S.today.profit<0?'Verlust':'Gewinn'} an den Felgen: <b class="${S.today.profit<0?'rcbad':'rcgood'}">${money(Math.abs(S.today.profit))}</b>`:''}.</p>
    <div class="racebox${nightOn()&&nightLeft()<=30?' hot':''}">${b('Du',S.cash,'var(--grn)')}${b('Sterling',rivalBid(),'var(--red)',rivalWay(),nightOn()?`🚙 <span id="nclock">${clock(nightLeft())}</span>`:'🚙 ist da','nbar')}<p class="muted" style="margin:4px 0 0">${H.bid?`Sterling bietet <b>${money(H.bid)}</b>. Wer mehr bietet, kriegt das Haus.`:`Der Vermieter will <b>${money(H.price)}</b>. Wer zuerst zahlt, kriegt das Haus.`}</p></div>
    <p style="font-size:18px">${ok?(H.bid?`Mitternacht. Sterlings Koffer stehen auf dem Tresen. Aber du hast mehr. <b>Überbiete ihn!</b>`:`23:58 Uhr. Sterlings Fahrer steht noch an der Ampel. <b>Läuft die Uhr ab, bietet Sterling ${money(rivalBid())}.</b> ${S.cash>rivalBid()?'Dann musst du ihn überbieten, und das wird teuer.':'So viel hast du nicht, dann ist das Haus weg.'} Kauf es vorher!`):`Dir fehlen <b>${money(H.price-S.cash)}</b>. Draußen hält ein Auto mit Schweizer Kennzeichen. Sterlings Geld ist da.`}</p>
    <div class="row" style="margin-bottom:18px">${ok?`<button class="pk" style="font-size:22px" data-act="house">${H.bid?'ÜBERBIETEN':'DAS HAUS KAUFEN'} (${money(H.price)})</button>`:`<button class="go" data-act="giveUp">Mitternacht ...</button>`}</div>
    ${ART==='gemini'?`<div class="endfigs">${figImg('pops',ok?'hyped':'sad','','R')}${figImg('spin',ok?'hyped':'shock','')}${figImg('sterling',ok?'shock':'cash','','L')}</div>`:''}`;return;}
  if(S.phase==='evening'){
    const fri=S.day===4,nB=Object.keys(S.book||{}).length;
    const re=fri&&S.retry&&mustWin();
    st.innerHTML=`<h2>${re?'Samstagnacht: Vor der Revanche':DAYS[S.day]+': Feierabend'}</h2><div id="ev-sum"${re?' hidden':''}><p>Heute: ${nSets(S.today.sold)} verkauft, <b>${money(S.today.earned)}</b> eingenommen${S.today.sold&&S.today.profit!=null?`, ${S.today.profit<0?'Verlust':'Gewinn'} an den Felgen: <b class="${S.today.profit<0?'rcbad':'rcgood'}">${money(Math.abs(S.today.profit))}</b>`:''}.</p>${S.day<4&&S.rentW!==S.week?`<p class="rentgo${S.cash>=rent()?' ok':''}">🏠 ${S.cash>=rent()?'<b>Das Geld für die Miete hast du.</b> Nicht alles ausgeben!':`Bis Freitag fehlen noch <b>${money(rent()-S.cash)}</b> für die Miete.`}</p>`:''}${crewReport()}</div>
    ${fri&&S.rentW===S.week?`<p><b>Miete bezahlt ✓.</b> ${bestSet()?`Dein Auto für ${cupDay()}: <b>${qLabel(bestSet())}</b>.`:`Jetzt bau dein Auto für ${cupDay()}!`}`:fri?`<p><b>Freitag! Miete fällig: ${money(rent())}.</b>${S.loan&&S.week>=S.loanWeek?` <span class="muted">(davon ${money(S.loan)} für Tante Gisela)</span>`:''} Danach: Samstag Bounce-Off um den Pimp-Cup.</p>`:satWarn()}${cupNeeds()}
    ${fri?rentWarn():''}
    ${day1()?'':`<div id="ev-crew"><h3>Crew für ${fri?'den Bounce-Off':'morgen'} ${qh('crew')} <span class="muted" style="font-size:14px">Plätze ${nB}/${CREWMAX}</span></h3><div class="tipbox">${fri?`🏆 <b>Wer heute gebucht wird, hilft ${cupDay()} beim Bounce-Off und am Montag.</b> Die richtige Crew kontert Sterlings Trick!`:'📅 <b>Arbeitet nur morgen.</b> Lohn zahlst du sofort.'}</div><div class="cards">${(S.avail||Object.keys(CREW)).map(k=>{const C=CREW[k],bk=S.book[k],busy=false;return `<div class="card${bk?' hl':''}" style="max-width:200px">${ART==='gemini'?figImg(k,busy?'idle':'hyped','fig hirefig'):`<div class="face" style="background:${C.col};width:44px;height:44px;font-size:18px">${C.ini}</div>`}<div class="nm">${C.name}</div><p class="muted">${C.desc}</p>${S.crewLast&&S.crewLast[k]?`<p class="lasttime">Letztes Mal: ${crewGot(k,S.crewLast[k])}</p>`:''}${busy?`<p class="muted"><i>${busyOf(k)}.</i></p>`:bk?`<button class="sm" data-act="unbook" data-id="${k}">Gebucht ✓ · Absagen (+${money(bk)})</button>`:`<button class="sm" data-act="book" data-id="${k}" ${S.cash<wage(k)||nB>=CREWMAX?'disabled':''}>Buchen (${money(wage(k))})</button>`}</div>`;}).join('')}</div>${(()=>{const no=Object.keys(CREW).filter(k=>!(S.avail||Object.keys(CREW)).includes(k)&&(S.week>1||['cousine','promoter','airbrush','schrauberin'].includes(k)));return no.length?`<p class="muted" style="margin:6px 0 0">Keine Zeit: ${no.map(k=>`<b>${CREW[k].name}</b> ${busyOf(k)}`).join(' · ')}.</p>`:'';})()}</div>`}
    ${day1()||(S.week===1&&S.day<2)?'':`<div id="ev-resp"><h3>Respekt einlösen ${qh('resp')} <span class="muted" style="font-size:14px">du hast ✊ ${S.respekt}</span></h3>
    <div class="cards">${RSHOP.map(r=>`<div class="card" style="max-width:200px"><b>${r.n}</b><p class="muted" style="font-size:14px;margin:4px 0">${r.t}</p><button class="sm" data-act="rshop" data-id="${r.k}" ${S.respekt<rcost(r)||(r.once&&S.perkNext&&S.perkNext[r.k])||(r.k==='kiste'&&S.pack)?'disabled':''}>${r.once&&S.perkNext&&S.perkNext[r.k]?'Gebucht ✓':`✊ ${rcost(r)}`}</button></div>`).join('')}</div></div>
`}${S.week===1&&S.day<3?'':`    <div id="ev-batt"><h3>Hydraulik ${qh('batt')}</h3><p>Im Kofferraum: <b>${BATT[S.batt].n} Batterien</b>. Mehr Batterien: höhere Hops am Samstag.</p>${S.batt<BATT.length-1?`<button class="sm" data-act="batt" ${S.cash<BATT[S.batt+1].cost?'disabled':''}>Auf ${BATT[S.batt+1].n} Batterien (${money(BATT[S.batt+1].cost)})</button>`:''}</div>`}
    <div class="cta">${fri&&S.rentW===S.week?(bestSet()?`${SK.every(k=>S.parts.some(p=>p.slot===k))?'<button class="ghost" data-act="ebuild">🔧 Besseres bauen</button>':''}<button class="go" data-act="toBounce">Auf ${re?'zur Revanche':'zum Bounce-Off'}! 🏆</button>`:SK.every(k=>S.parts.some(p=>p.slot===k))?`<button class="go" data-act="ebuild">🔧 Auto für ${cupDay()} bauen</button>`:`<button class="go" data-act="ekeller">🧰 Fehlende Teile aus Pops’ Keller (gratis)</button>`):fri?`<button class="go" data-act="rent">${S.loan&&S.week>=S.loanWeek?`Miete ${money(rent()-S.loan)} + Gisela ${money(S.loan)} zahlen`:`Miete zahlen (${money(rent())})`}</button>`:`<button class="go" data-act="sleep">Schlafen gehen</button>`}
    </div>${S.haiMet?`<p class="muted" style="margin-top:34px;font-size:14px">Keine Kraft mehr? <button class="sm ghost" data-act="haiCall">📞 Sterling Lux anrufen</button></p>`:''}`;return;}
  if(S.phase==='bounce'){renderBounce(st);return;}
  // customer
  const c=S.customer,T=TYPES[c.type];
  if(c.step==='arrive'&&VIEW==='build'){
    st.innerHTML=`<div class="cstrip">${ART==='gemini'?custImg(c,'stripfig'):''}<div class="strip-txt"><h2 style="margin:0">Felge für ${c.name}</h2><p class="muted" style="margin:2px 0 0">${S.sets.length?'Nimm den fertigen Satz oder tipp':'Tipp'} in jeder Zeile ein Teil an. ♥ = das will er.</p></div></div>
    <div class="row"><button class="ghost" data-act="back">← Zurück zum Kunden</button><button class="ghost" data-act="away">${c.back?`🙅 Nochmal wegschicken (für immer${minQ(c)?'':', −1 ✊'})`:'🙅 Wegschicken: kommt morgen wieder'}</button></div>`;return;}
  if(!c.vip&&c.purse!=null&&c.carLv!=null&&!CARLV[c.purse].includes(c.carLv))c.carLv=CARLV[c.purse][0]; /* customers rolled before the car told the wallet, and lab customers with a lowered purse */
  const lv=c.carLv!=null?c.carLv:c.set?Math.max(c.q,c.oldLv):c.oldLv, rim=c.set?c.set.parts:null; // the car stays his car; only the rims change
  const any=SK.filter(k=>!wishSlots(c.wish)[k]).map(k=>` <span class="chip any">${SLOTS[k][0]}: egal</span>`).join('');
  const chips=c.m?c.m.c.map(x=>`<span class="chip ${x.ok?'ok':'no'}">${x.ok?'✓':'✗'} ${x.k}</span>`).join(' '):minChip(c)+' '+Object.entries(wishSlots(c.wish)).map(([k,v])=>{const h=ownCount(k,v);return wishChip(k,v,{own:` <b class="own ${h?'':'none'}">${h?`hast ${h}`:'fehlt'}</b>`});}).join(' ')+any;
  let h=`<div class="row" style="justify-content:space-between"><h2>Kunde ${S.served}/${custPerDay()}: ${c.name}${c.vip?' <span class="chip" style="background:var(--yel);font-size:16px">VIP</span>':''}${c.back?' <span class="chip backchip">🔁 kommt wieder</span>':''} ${c.step==='arrive'?qh('cust'):''}</h2><span class="muted">${T.name} · ${T.car}</span></div>
  ${duoScene(c,lv,rim,chips)}<p class="est${c.set&&c.m?'':' wallet'}">${c.set&&c.m?(c.step==='spin'?setTxt(c):warnTxt(c)):budgetTxt(c)}</p>`;
  if(c.step==='arrive'){const ok=S.sets.some(x=>matchInfo(x,c.wish).all);h+=`${ok?'<p style="margin:10px 0 0"><b>✅ Ein fertiger Satz passt genau!</b></p>':''}<div class="row"><button class="go big-next" data-act="fetch">🔧 Felge holen</button><button class="ghost" data-act="away">${c.back?`🙅 Nochmal wegschicken (für immer${minQ(c)?'':', −1 ✊'})`:'🙅 Wegschicken: kommt morgen wieder'}</button></div>`;st.innerHTML=h;return;}
  if(c.step==='spin'){
    if(c.spinRes){h+=`<h3>Hydraulik-Beat</h3><div class="bres">${c.spinRes}</div>${TEXT||BOT?'<div class="row"><button class="pk" data-act="toHaggle">Weiter: Feilschen!</button></div>':''}`;st.innerHTML=h;if(!(TEXT||BOT))beatOver(c);return;}
    const pr=learn('beat'),run=BEATRUN;BEATRUN=false;
    /* two clear states: first what comes next, with the customer still talking and nothing moving; the lane and its buttons only come with the start */
    if(!run){const done=pr&&PRAC&&PRAC.k==='beat'?PRAC:null;
      h+=`<div class="bready${done?done.ok?' ok':' res':''}"><h3>${done?'🎓 Übung vorbei':'✅ Felgen sind drauf! Jetzt lass das Auto tanzen'} ${qh('beat')} ${pr?'':`<span class="blv" title="Tempo">${'🔥'.repeat(beatL()+1)}<i>${'🔥'.repeat(BLVL.length-1-beatL())}</i></span>`}</h3>
      ${done?`<p class="bsay">${done.txt}</p>`:`<p class="bsay">${c.name} will sehen, was die neuen Felgen können. Triffst du den Takt, zahlt ${c.fem?'sie':'er'} <b>mehr</b>.</p>
      <ol class="bhow"><li>Zeichen laufen zur <b>gelben Linie</b>.</li><li>Ist eins auf der Linie, drück <b>genau dann</b> den Knopf mit demselben Zeichen.</li><li>${pr?'Erst <b>üben</b>: Da zählt nichts.':'Ab <b>80 % Treffern</b> gibt’s mehr Geld. Daneben drücken kostet Punkte.'}</li></ol>`}
      <div class="row bstart">${pr?done?`<button class="${done.ok?'ghost':'go'} big-next" id="bgo" data-act="bplay">🔁 Nochmal üben</button><button class="${done.ok?'go':'ghost'} big-next" data-act="real" data-id="beat">🔥 Jetzt in echt!</button>`
        :'<button class="go big-next" id="bgo" data-act="bplay">▶ Üben (zählt nicht)</button><button class="ghost" data-act="real" data-id="beat">Ohne Übung gleich in echt</button>'
        :'<button class="go big-next" id="bgo" data-act="bplay">▶ Beat starten</button><button class="ghost" data-act="bskip">⏩ Überspringen (kein Bonus)</button>'}</div></div>`;st.innerHTML=h;return;}
    h+=`<div class="bnow${pr?' prac':''}">${pr?'🎓 <b>Übung</b> Hier zählt nichts.':'🔥 <b>Jetzt zählt’s!</b>'} Drück den Knopf, wenn das Zeichen auf der gelben Linie ist.</div>
    <div class="beatlane" id="blane"><i class="bline"></i><div id="bnotes"></div></div><span id="bjudge"></span>
    <div class="row" id="bpad">${BPADS()}</div>`;st.innerHTML=h;
    /* the lane hangs in the sky of the stage, right above the dancing car, so eyes stay on one spot */
    {const sc=st.querySelector('.duo'),ln=$('#blane');if(sc&&ln)sc.append(ln,$('#bjudge'));}
    beatTest(c,pr);return;}
  if(c.step==='haggle'&&c.talk&&!c.talk.done){const T=c.talk,mp=talkMood(c);if(T.round>3&&!TALKBUSY&&!T.show){talkDone(c);return;} /* reload while the last card was playing */
    const pills=[];if(T.weak)pills.push(`🩹 ${weakWhy(c)} Darum weniger sichere Karten`);if(T.round===3)pills.push('🎯 Letzte Runde: alles zählt mehr');if(T.chain>=1&&T.hand&&T.hand.some(x=>x.kind==='wish'))pills.push(`🔗 Kette ${T.chain}: nächste Wahrheit bringt extra`);
    if(T.boost)pills.push('📣 Nächster Spruch zählt doppelt');if(S.crew.cousine)pills.push(`💅 Keke: +${Math.round(BAL.kekep*100)} % Chance`);
    if(!T.ask)T.ask=talkAsk(c); /* older saves */
    const skip=`<button class="ghost" data-act="tskip">⏩ Pops redet für dich</button>`;
    h+=`<h3>Was antwortest du? ${Math.min(T.show?T.round-1:T.round,3)}/3 ${qh('talk')}${!T.show&&T.last?` <span class="why last ${T.last.up?'up':'dn'}">${T.last.res}</span>`:''}</h3>`;
    if(T.show){h+=`<div class="tres"><div class="why ${T.show.up?'up':'dn'}">${T.show.res}</div></div>`;st.innerHTML=h;if(!TALKBUSY)setTimeout(()=>ACT.tnext(),900); /* only after a reload in the middle of a card; tnext ignores a second call */return;}
    h+=`<div class="thead"><span class="chip" style="background:#ffe0f0">♥ mag: ${c.like}</span><span>Geduld <span class="hearts">${'❤️'.repeat(Math.max(0,c.patience))}${'🖤'.repeat(Math.max(0,3-c.patience))}</span></span>
    <span class="tlaune" title="Wie spendabel ${c.fem?'sie':'er'} gerade ist. Bessere Laune = Bluff klappt öfter.">Laune <span class="track"><span style="position:absolute;top:0;bottom:0;left:0;width:${mp.toFixed(0)}%;background:var(--yel);transition:width .7s"></span></span></span>${pills.map(x=>`<span class="pill">${x}</span>`).join('')}</div>
    <div class="talkcards">${talkHand(c).map((x,i)=>{/* the dollars already hold every bonus; the factors are not shown any more */
      return `<button class="tk c-${TKCOL[x.kind]}" data-act="line" data-id="${i}">${askFits(c,x)?'<span class="fitb">↩ passt</span>':''}<div class="tkin"><div class="hd"><i>${TALKKM[x.kind][0]}</i> ${TALKKM[x.kind][1]}</div><div class="ln">${x.t}</div><div class="tk-fx">${talkFace(c,x)}</div></div></button>`;}).join('')}</div>
    <div class="row still"><button class="ghost" data-act="tswap" ${T.swapped||c.patience<=1?'disabled':''}>🔄 Karten tauschen (−1 ❤️)</button>${skip}</div>`;st.innerHTML=h;
    /* deal-in for new cards only (fresh is cleared, so a re-render doesn't replay it) */
    if(T.fresh!=null){const cs=[...st.querySelectorAll('.tk')];(T.fresh==='all'?cs:[cs[T.fresh]]).forEach((x,k)=>x&&x.animate([{transform:'translate(70px,-30px) rotate(14deg) scale(.6)',opacity:0},{transform:'none',opacity:1}],{duration:380,delay:k*100,fill:'backwards',easing:'cubic-bezier(.2,1.4,.5,1)'}));T.fresh=null;}
    return;}
  if(c.step==='haggle'){
    const hint=S.crew.cousine?`Keke flüstert: <b>${money(c.kLo)} bis ${money(c.kHi)}</b>`:(c.pLo?`Pops schätzt: <b>${money(c.pLo)} bis ${money(c.pHi)}</b>`:`Pops schätzt: <b>~${money(c.est)}</b>`);
    const top=r10(Math.max(c.pHi||c.est,c.est,c.max)*1.5),def=c.lastOffer||r10(S.crew.cousine?(c.kLo+c.kHi)/2:c.est*.8);
    h+=`<h3>Feilschen ${qh('price')}</h3><div id="hg" class="pult" data-lo="${S.crew.cousine?c.kLo:c.pLo||0}" data-hi="${S.crew.cousine?c.kHi:c.pHi||0}">
      <div class="pinfo"><p class="pest">${hint}</p><p class="ppat">Geduld<span class="hearts">${'❤️'.repeat(c.patience)}${'🖤'.repeat(Math.max(0,3-c.patience))}</span></p></div>
      <div class="pknob"><button class="djb" data-dj="-10" aria-label="10 Dollar weniger"><i></i></button>
        <div class="dj"><svg viewBox="0 0 240 240" aria-hidden="true"></svg><label class="djmid"><i>dein Preis</i><span><input type="number" inputmode="numeric" id="price" min="10" max="${top}" step="10" value="${def}" aria-label="Dein Preis in Dollar"><b>$</b></span></label></div>
        <button class="djb plus" data-dj="10" aria-label="10 Dollar mehr"><i></i></button></div>
      <div class="ppads"><button class="pk" data-act="offer">Preis ansagen!</button>${c.counter?`<button class="go" data-act="counter">Deal für ${money(c.counter)}</button>`:''}</div></div>`;st.innerHTML=h;djDraw();return;}
  // done or left
  /* the free box comes right under the headline, before the bill: at the bottom players clicked past it */
  const gift=c.trade&&S.boxes.some(b=>b.id===c.trade),open=gift&&!c.bagSeen;
  const bag=open?`<div class="bag"><button class="bag-ic" data-act="bagopen" aria-label="Kiste aufmachen">${crateSVG('schrott',96)}</button><div class="bag-t"><b>Gratis-Kiste für dich!</b><span>5 Teile drin, 2 darfst du behalten.</span></div>
    <div class="bag-b"><button class="pk" data-act="bagopen">📦 Aufmachen!</button><button class="ghost sm" data-act="bagkeep">Später</button></div></div>`:gift?'<p class="muted">📦 Die Gratis-Kiste wartet im Lager auf dich.</p>':'';
  const lim=c.max?` ${c.fem?'Sie':'Er'} hätte bis <b>${money(Math.floor(c.max/10)*10)}</b> gezahlt.`:''; /* the slider moves in 10s */
  if(c.step==='done'){h+=`<h3>Verkauft${c.price!=null?` für ${money(c.price)}`:''}!</h3>${bag}${happyLine(c)}<div class="bills">${bill(c)}${receipt(c)||`<p>${lim}</p>`}</div>${(c.plus||[]).length?`<p class="crewplus">${c.plus.map(([k,d])=>`<b class="good">+${money(d)}</b> ${CREW[k].name.split(' ').pop()}: ${{cousine:'Nachschlag',airbrush:'perfekte Farbe',boris:'Trinkgeld'}[k]}`).join(' · ')}</p>`:''}${c.bonus?`<p><b>„Ey, du bist cool. Nimm das auch noch.“</b> Bonus-Teil: ${SLOTS[c.bonus.slot][0]} (???)</p>`:''}`;}
  else if(c.willBack)h+=`<h3>Kommt morgen wieder.</h3><div class="tipbox">🔁 <b>${c.name} will morgen dasselbe, mit demselben Geld.</b> Bau ${c.fem?'ihr':'ihm'} bis dahin den passenden Satz.</div>`;
  else if(c.gone&&c.free)h+=`<h3>Für immer weg.</h3><p>Kein Respekt verloren: ${c.fem?'Sie':'Er'} wollte mehr, als du da hattest.</p>`;
  else if(c.gone)h+=`<h3>Für immer weg.</h3><div class="warnbox">✊ <b>Zweimal weggeschickt: Respekt −1.</b> Das Viertel redet morgen darüber, und alle zahlen etwas weniger.</div>`;
  else h+=`<h3>Kunde weg.</h3><p>${c.set?'Der Satz ist zurück im Lager.':c.fem?'Sie fährt weiter auf ihren alten Felgen.':'Er fährt weiter auf seinen alten Felgen.'}${c.talk?` Die Geduld war aufgebraucht: <b>Respekt −1</b>.`:lim}</p>${receipt(c)}${bag}`;
  /* the button sits beside the headline, in the page: at the bottom it floated over the bill */
  h=h.replace(/<h3>((?:Verkauft|Kommt morgen|Für immer|Kunde weg).*?)<\/h3>/,(_,t)=>`<div class="donehead"><h3>${t}</h3><button class="${open?'ghost':'go'}" data-act="next">${S.served>=custPerDay()?'Feierabend':'Nächster Kunde'}</button></div>`);st.innerHTML=h;
}
/* Spin step: the customer's car dances to a beat. Arrows run to the yellow line; each hit moves the car (front up,
   back down, hop). The hit rate sets the price factor exactly as the old spin test did (c.max from c.base). */
/* The beat follows the player: a very good dance makes the next one faster, fuller and stricter, a bad one easier again.
   (Testers hit almost 100 % every time while the windows stood at 90/190 ms and never changed.) perf/good = seconds off the line. */
const BLVL=[{n:12,tempo:1,half:.3,perf:.065,good:.13,top:1.2},{n:14,tempo:1.08,half:.4,perf:.05,good:.105,top:1.225},{n:16,tempo:1.16,half:.5,perf:.04,good:.088,top:1.25},
  {n:18,tempo:1.24,half:.6,perf:.033,good:.075,top:1.275},{n:20,tempo:1.32,half:.65,perf:.027,good:.065,top:1.3}];
const beatL=()=>clamp(S.beatL??(S.stats&&S.stats.sold?1:0),0,BLVL.length-1);
/* ---------- practice ----------
   The first time a minigame comes up it is played as practice: nothing counts, as often as you like, until you press "Jetzt in echt!".
   The flag is set only by that button, so a reload during practice leads back to practice. Practice never writes to the customer or S.bounce. */
const LEARN=['beat','hop','switch'];
const learn=k=>!BOT&&!S.tips['p_'+k]&&(!LAB||!!LABO.ueb);
let PRAC=null; /* result of the last practice round: {k, txt, ok} */
const pracBtns=(k,again)=>{const p=PRAC&&PRAC.k===k?PRAC:null;return `${again}<button class="${p&&p.ok?'go':p?'pk':'ghost'}" data-act="real" data-id="${k}">${p?'🔥 Jetzt in echt!':'Ohne Übung starten'}</button>`;};
/* one bar, one place in all three games: left it says that nothing counts (after a round: the result), right are the buttons,
   away from the ones you play with. btn = the practice button of this game. */
const pracBar=(k,btn)=>{const p=PRAC&&PRAC.k===k?PRAC:null;return `<div class="pracbar${k==='beat'?'':' bprac'}${p?p.ok?' ok':' res':''}"><div class="pb-t">${p?p.txt:'🎓 <b>Übung</b> Hier zählt nichts. Üb, so oft du willst!'}</div><div class="pb-b">${pracBtns(k,btn||'')}</div></div>`;};
const PRACBEAT={n:8,tempo:.85,half:0,perf:.08,good:.16};
function beatTest(c,prac){
  const my=token,lv=beatL(),LV=prac?PRACBEAT:BLVL[lv],N=LV.n+(c.vip&&!prac?4:0),BPM=TUNE.bpm*LV.tempo,SPB=60/BPM,LEAD=4,q=c.q;
  const notes=[];let b=LEAD,run=0;for(let i=0;i<N;i++){notes.push({beat:b,k:i===N-1||i%6===5?'J':Math.random()<.5?'V':'H',j:null});const h=run<(lv<2?1:lv<4?3:5)&&Math.random()<LV.half;run=h?run+1:0;b+=h?.5:1;} /* eighth-note grid: every arrow lands on the backing beat; the rhythm is new every time */
  const endBeat=notes[N-1].beat+1.5,GOOD=LV.good+.005*Math.min(q,4)+(S.crew.boris?.04:0),PERF=LV.perf+(S.crew.boris?.04:0); /* Bass-Boris: wider windows */
  /* The page clock drives the notes: the audio clock stays frozen while the browser blocks sound, and the beat must run anyway. */
  const clock=()=>performance.now()/1000;
  let t0=0,started=false,perf=0,good=0,miss=0,junk=0;
  const lane=$('#blane'),notesEl=$('#bnotes'),judgeEl=$('#bjudge'),car=$('#ccar'),kb=KBD();
  /* hop: the pistons shove the body up first (rods slide out), then the whole car leaves the ground for a blink */
  const hop=()=>{if(!car)return;const bd=car.querySelector('.body');bd&&bd.animate([{translate:'0 0'},{translate:'0 -30px',offset:.35},{translate:'0 -30px',offset:.6},{translate:'0 0'}],{duration:260,easing:'ease-out'});
    car.animate([{transform:'translateY(0)'},{transform:'translateY(0)',offset:.3},{transform:'translateY(-12px)',offset:.55},{transform:'translateY(0)'}],{duration:260,easing:'ease-out'});};
  const move=k=>{if(!car)return;if(k==='J')hop();else carMove(car,k,Math.round(SPB*1000*TUNE.hold),.06);}; /* fast in, back before the next eighth note */
  /* hit feedback stays on the line and lasts a blink: a long effect would hide the next arrow */
  const flashLine=q=>{const b=lane.querySelector('.bline');b&&b.animate([{background:q==='p'?'#fff':'#ffd23f',boxShadow:`0 0 ${q==='p'?22:12}px ${q==='p'?8:4}px #ffd23f`,transform:'scaleX(2.4)'},{background:'#ffd23f',boxShadow:'none',transform:'none'}],{duration:170,easing:'ease-out'});
    judgeEl.animate([{transform:'scale(1.35)'},{transform:'none'}],{duration:150});};
  const judge=k=>{if(!started||my!==token)return;move(k);onBus('pads',()=>play(k==='V'?'padV':k==='H'?'padH':'padJ'));const now=(clock()-t0)/SPB;
    if(now<LEAD-1)return; /* countdown: trying the buttons costs nothing */
    let best=null,bd=9;for(const n of notes)if(!n.j&&n.k===k){const d=Math.abs(n.beat-now)*SPB;if(d<bd){bd=d;best=n;}}
    if(best&&bd<PERF){best.j='p';perf++;judgeEl.textContent='PERFEKT!';flashLine('p');play('tick');}
    else if(best&&bd<GOOD){best.j='g';good++;judgeEl.textContent='gut';flashLine('g');}
    /* a press with no arrow near the line costs: mashing every button must not score */
    else{junk++;judgeEl.textContent='daneben gedrückt';lane.animate([{transform:'translateX(-4px)'},{transform:'translateX(4px)'},{transform:'none'}],{duration:120});}};
  document.querySelectorAll('#bpad [data-bm]').forEach(bt=>bt.addEventListener('pointerdown',e=>{e.preventDefault();judge(bt.dataset.bm);}));
  keyAct=e=>{const k={ArrowUp:'V',KeyW:'V',ArrowDown:'H',KeyS:'H',Space:'J'}[e.code];if(!k)return false;if(!e.repeat)judge(k);return true;};
  const finish=()=>{{const bd=car&&car.querySelector('.body');if(bd){bd._mv=(bd._mv||0)+1;bd.style.transform='none';bd.getAnimations().forEach(a=>a.cancel());}} /* no pose stays on the car */
    const r=Math.max(0,(perf*2+good-junk*1.5)/(N*2));
    if(prac){const ok=r>=.5;PRAC={k:'beat',ok,txt:`<b>${perf+good} von ${N} getroffen!</b> ${ok?'Du hast den Dreh raus. In echt ist es ein bisschen schneller.':junk>2?'Nicht wild drücken: Warte, bis das Zeichen auf der gelben Linie ist.':'Drück genau dann, wenn das Zeichen auf der gelben Linie ist.'}`};play(ok?'good':'click');renderStage();return;}
    c.spinR=r;let mult,txt;
    S.beatL=clamp(lv+(r>=.8?1:r<.45?-1:0),0,BLVL.length-1);
    if(r>=.8){mult=LV.top;c.patience++;txt='Die Straße tanzt mit! Kunde zahlt mehr, Geduld +1.';play('good');say('pops',pick(POPS.spinPerfect));}
    else if(r>=.45){mult=1;txt='Sauber im Takt.';say('pops',pick(POPS.spinGood));}
    else if(r>=.25){mult=.9;txt='Etwas aus dem Takt. Kunde zahlt etwas weniger.';say('pops',pick(POPS.spinGood));}
    else{mult=.75;c.patience=Math.max(1,c.patience-1);txt='Hydraulik-Salat! Kunde zahlt weniger, Geduld −1.';play('wobble');say('pops',pick(POPS.spinMiss));}
    c.hits=perf+good;c.max=r10(c.base*mult);c.beatTag={res:`🎵 Beat ${Math.round(r*100)} %: ${mult>1?(c.fem?'sie':'er')+' zahlt mehr':mult<1?(c.fem?'sie':'er')+' zahlt weniger':'ordentlich'}`,up:mult>=1};if(S.beatL>lv)txt+=' <b>🔥 Nächstes Mal wird’s schneller!</b>';c.spinRes=`<b class="bpct">${Math.round(r*100)} %</b> ${txt} <span class="muted">(ab 80 % gibt’s den Bonus · ${perf} perfekt, ${good} gut, ${miss} verpasst${junk?`, ${junk}× daneben gedrückt`:''})</span>`;renderStage();};
  const go=()=>{if(started)return;started=true;const ctx=ac();t0=clock()+.2;
    lane.scrollIntoView({block:'nearest',behavior:'smooth'}); /* the lane must be on screen when the notes start */
    if(BOT)notes.forEach(n=>{const r=Math.random(),late=r<BOT.skill*.65?0:r<BOT.skill?(PERF+GOOD)/2:null;if(late==null)return;
      setTimeout(()=>{if(my===token)judge(n.k);},Math.max(0,(t0+n.beat*SPB+late-clock())*1000));});
    if(ctx&&SND.on){
      /* the beat game's own song: drums, a G-funk bass line in G minor and a whistle lead, all on the arrows' eighth-note grid */
      const BASS=[98,0,98,116.5,0,130.8,146.8,0, 87.3,0,87.3,98,0,116.5,130.8,0],LEAD=[587.3,0,0,0,698.5,0,587.3,0, 523.3,0,0,0,466.2,0,523.3,0];
      for(let i=0;i<Math.ceil(endBeat)*2;i++){const at=.2+i*SPB/2;onBus('drums',()=>{if(i%4===0||i%8===5)SFX.kick(at);if(i%4===2)SFX.clap(at);SFX.hat(at);});
        const bf=BASS[i%16];if(bf)onBus('bass',()=>SFX.bass(bf,at,SPB*.45));const lf=LEAD[i%16];if(i>=8&&lf&&i%2===0)onBus('lead',()=>SFX.whistle(lf,at,SPB*.9));}}
    loop();};
  let lastB=-1;
  /* runs only once the beat is started: an idle frame loop before the click did nothing, and kept the ?text clock busy for minutes */
  function loop(){if(my!==token)return;
    if(TEXT){const beat=(clock()-t0)/SPB; /* ?text: nobody sees the lane; count misses and end on time, but draw nothing (drawing was 1 ms per frame) */
      for(const n of notes)if(!n.j&&n.beat-beat<-.3){n.j='m';miss++;}if(beat>endBeat){finish();return;}requestAnimationFrame(loop);return;}
    if(started){const beat=(clock()-t0)/SPB,W=lane.clientWidth-60,SPAN=lane.clientWidth<520?2:4;let h=''; /* narrow lane: 2 beats on screen, so eighth notes stay apart */
      if(beat>=0&&Math.floor(beat)>lastB){lastB=Math.floor(beat);if(lastB<=LEAD)judgeEl.classList.toggle('count',lastB<LEAD);if(lastB<LEAD)judgeEl.textContent=['3','2','1','LOS!'][lastB];const bl=lane.querySelector('.bline');
        bl&&bl.animate([{boxShadow:'0 0 14px 4px #ffd23f'},{boxShadow:'none'}],{duration:220});lane.animate([{borderColor:'#ff3fa4'},{borderColor:''}],{duration:200});
        const bd=car&&car.querySelector('.body');bd&&!bd.style.transform.includes('rotate')&&bd.animate([{translate:'0 0'},{translate:'0 4px'},{translate:'0 0'}],{duration:180});}
      for(const n of notes){const d=n.beat-beat;if(!n.j&&d<-.3){n.j='m';miss++;judgeEl.textContent='verpasst';}
        if(d>-.4&&d<SPAN&&!n.j)h+=`<i class="bnote ${n.k}" style="left:${40+d*W/SPAN-18}px">${n.k==='V'?'<b class="arw">▲</b>':n.k==='H'?'<b class="arw">▼</b>':'💥'}${kb&&n.k==='J'?'<kbd>␣</kbd>':''}</i>`;}
      notesEl.innerHTML=h;if(beat>endBeat){finish();return;}}
    requestAnimationFrame(loop);}
  go();
}
/* ---------- Bounce-Off: the fight for the Pimp-Cup (Wanderpokal) ---------- */
const HOPM=[.8,.9,1,1.08,1.16];
const BATT=[{n:2,cost:0},{n:4,cost:250},{n:6,cost:450},{n:8,cost:700}];
/* Beat buttons: same colour as their notes, with the key printed on (only where there is a keyboard) */
const KBD=()=>matchMedia('(hover: hover) and (pointer: fine)').matches;
const BKEY={V:'↑',H:'↓',J:'Leertaste'};
const BPADS=()=>[['V','<b class="arw">▲</b> Vorne hoch'],['H','<b class="arw">▼</b> Hinten hoch'],['J','💥 Hüpfen']].map(([k,t])=>`<button class="bpad ${k}" data-bm="${k}">${t}${KBD()?`<kbd>${BKEY[k]}</kbd>`:''}</button>`).join('');
const MV={V:['Vorne','↑','ArrowUp'],H:['Hinten','↓','ArrowDown'],L:['Links','←','ArrowLeft'],R:['Rechts','→','ArrowRight']};
/* r = the round where it bites: that is where the trick card is shown again (hop, switch, verdict) */
const CHEATS=[
 {k:'oil',r:'hop',ic:'🛢️',n:'Öl auf deiner Bahn!',t:'Sterling ist „aus Versehen“ eine Flasche Salatöl umgekippt. Extra vergine. Genau da, wo du hüpfst.',e:'Deine Hydraulik kühlt schlechter. Pump ruhiger, sonst platzt der Schlauch!',crew:'schrauberin',c:'Ice Wrench Ivy wischt es weg. Mit Sterlings Krawatte.'},
 {k:'bribe',r:'verdict',ic:'💰',n:'Der dicke Umschlag!',t:'Ein Juror hat plötzlich eine goldene Uhr und sehr gute Laune.',e:'Sterling kriegt +15 Punkte beim Urteil.',crew:'cousine',c:'Ka-Ching Keke hat den Umschlag gesehen. Und eingesteckt. Für die Familie.'},
 {k:'speaker',r:'switch',ic:'✂️',n:'Lautsprecher-Kabel durch!',t:'Daneben liegt eine Nagelschere. Mit Gravur: „S. Lux“.',e:'Beim Nachtanzen siehst und hörst du keinen Beat. Zähl im Kopf weiter!',crew:'promoter',c:'Megaphone Mo beatboxt den Takt durchs Megafon. Die Straße rastet aus.'},
 {k:'poster',r:'verdict',ic:'📜',n:'Fake-Plakat an der Wand!',t:'„Diese Felgen sind geklaut!“ Unterschrieben: „Ein besorgter Bürger (nicht Sterling)“.',e:'Die Straße glaubt es halb: −10 Punkte beim Urteil.',crew:'airbrush',c:'Candy Paint Cleo lackiert das Plakat um. Jetzt steht da: „Sterling trägt Toupet“.'}];
const trickCard=(B,id='')=>{const c=CHEATS.find(x=>x.k===B.cheat.k);if(!c)return '';return `<div class="trick${B.countered?' ok':''}"${id?` id="${id}"`:''}><span class="tr-ic">${c.ic}</span><div>${id?'<div class="tr-wait">🤨 Sterling grinst. Irgendwas hat er vor ...</div>':''}<div class="tr-n">${B.countered?'Sterlings Trick geht daneben!':`Sterlings Trick: ${c.n}`}</div><div class="tr-t">${B.countered?`${c.n} ${c.c}`:c.t}</div><div class="tr-e">${B.countered?'✅ Du merkst nichts davon.':`⚠️ ${c.e}`}</div></div></div>`;};
/* Deep lips and big wheels hop higher: 26" +6 %, 18" +3 %, Bodenlos +5 %, Tief +2.5 %. */
const hopBonus=set=>{if(!set)return 1;const z=set.parts.size.v,l=set.parts.lippe.v;return 1+(z==='26"'?.06:z==='18"'?.03:0)+(l==='Bodenlos'?.05:l==='Tief'?.025:0);};
const bestSet=()=>S.sets.slice().sort((a,b)=>setQ(b)-setQ(a))[0];
/* The rematch is a real second chance: Sterling eats popcorn and takes it easy. Shown on the start screen and in the verdict. */
const POPCORN={hop:8,pts:BAL.popcorn},popcorn=()=>!!S.retry&&mustWin();
function newBounce(){const ch=pick(CHEATS);return {state:'ready',cheat:ch,countered:!!S.crew[ch.crew],rivalHop:Math.round(52+(mustWin()?1:S.week)*6+rnd(0,8))-(popcorn()?POPCORN.hop:0),
  combo:Array.from({length:Math.min(3+S.week,8)},()=>pick(Object.keys(MV))),best:0,burst:false,correct:0,free:0};}
function carMove(el,m,hold=420,tr=.12){el=el.querySelector('.body')||el;const T={V:['rotate(-16deg)',pivAt(el,'V')],H:['rotate(12deg)',pivAt(el,'H')],L:['translateY(-12px) rotate(-4deg)','170px 102px'],R:['translateY(-12px) rotate(4deg)','170px 102px']}[m];
  el.style.transition=`transform ${tr}s`;el.style.transformOrigin=T[1];el.style.transform=T[0];
  /* hold the pose long enough to see the pistons, but never past the next arrow (beat game: hold < one eighth note);
     only the newest move may drop the body again */
  const my=el._mv=(el._mv||0)+1;setTimeout(()=>{if(el._mv===my)el.style.transform='none';},hold);}
/* Block party: just for fun. Space hops (quick hops in a row go higher, every 10th is a backflip), the arrows tip the car. Nothing is stored. */
const PARTYMV={J:['HÜPF','Leertaste','Space'],V:['Vorne','↑','ArrowUp'],H:['Hinten','↓','ArrowDown'],L:['Links','←','ArrowLeft'],R:['Rechts','→','ArrowRight']};
const PARTYRAGE=['Leiser! Das ist ein WOHNGEBIET!','Mein Anzug! Da ist Konfetti drin!','Hört auf! Oma, sag denen, sie sollen aufhören!','Oma?! Warum TANZT du?!','Okay ... der war gut. SAG DAS KEINEM!'];
let PARTY={n:0,streak:0,last:0};
const partyPad=()=>{PARTY={n:0,streak:0,last:0};return `<div class="partypad">${Object.entries(PARTYMV).map(([k,[t,key]])=>`<button class="${k==='J'?'pk':'ghost'}" data-act="phop" data-id="${k}">${t} <small>${key}</small></button>`).join('')}<b id="pcount">Lass ihn hüpfen!</b></div>`;};
function partyKeys(){keyAct=e=>{const k=Object.keys(PARTYMV).find(x=>PARTYMV[x][2]===e.code);if(!k||!$('#modal').hidden)return false;if(!e.repeat)partyMove(k);return true;};}
function partyMove(k){const st=$('.street.party'),car=st&&st.querySelector('.carlayer');if(!car||!PARTYMV[k])return;
  const now=performance.now(),calm=matchMedia('(prefers-reduced-motion: reduce)').matches;PARTY.streak=now-PARTY.last<900?PARTY.streak+1:1;PARTY.last=now;PARTY.n++;
  const n=PARTY.n,flip=n%10===0&&!calm,H=st.clientHeight;
  if(k!=='J'&&!flip){carMove(car,k,260,.07);play('pssh');}
  else{const up=flip?H*.3:H*Math.min(.3,.07+.025*PARTY.streak),ms=flip?900:300+up*1.1;play('pump');
    (car.getAnimations?car.getAnimations():[]).forEach(a=>a.cancel()); /* a new hop starts from the ground */
    car.animate(flip?[{transform:'none'},{transform:`translateY(${-up}px) rotate(-180deg) scale(.6)`,offset:.5},{transform:'translateY(0) rotate(-360deg)'}]
      :[{transform:'none',easing:'cubic-bezier(.2,.7,.4,1)'},{transform:`translateY(${-up}px) rotate(${n%2?-2:2}deg)`,offset:.48,easing:'cubic-bezier(.6,0,.8,.3)'},{transform:'translateY(0) scaleY(.94)',offset:.9},{transform:'none'}],{duration:ms}).onfinish=()=>{if(car.isConnected){play('bonk',Math.min(1,.3+.1*PARTY.streak));
        st.querySelectorAll('.crowd,.fam').forEach(x=>x.animate([{translate:'0 0'},{translate:'0 -6%'},{translate:'0 0'}],{duration:240}));}};}
  $('#pcount').textContent=`${n}× gehüpft`;
  if(flip){pow('.street.party .carlayer',['SALTO!','FELGEN 4 LIFE!','DIE STRASSE BEBT!'][(n/10-1)%3],{size:40});play('fanfare');st.querySelector('.sterl .bub').textContent=PARTYRAGE[Math.min(n/10,PARTYRAGE.length)-1];}}
/* Where you are and what the score is, on every round. done = rounds already counted. Felgen, Crew and tricks come with the street's verdict. */
const BSTEP=['⬆️ Hüpfen','🕹️ Nachtanzen','👏 Urteil'];
const bPts=(B,done)=>[done>0?B.best:0,done>0?B.rivalHop:0].map((v,i)=>v+(done>1?(i?B.combo.length*8:B.correct*8+B.free*3):0));
const bScore=(B,at,done)=>{const [y,r]=bPts(B,done);return `<div class="bscore" id="bscore"><div class="bsteps">${BSTEP.map((t,i)=>`<span class="${i===at?'on':i<at?'ok':''}">${i<at?'✓ ':''}${t}</span>`).join('')}</div><div class="bpts"><b class="me${y>r?' up':''}">DU ${y}</b><i>:</i><b class="ri${r>y?' up':''}">${r} STERLING</b></div></div>`;};
function renderBounce(st){
  const B=S.bounce,best=bestSet(),holder=S.cup==='you';
  if(B.state==='skip'){st.innerHTML=`<h2>Samstag: ausgesetzt</h2>${ART==='gemini'?figImg('sterling','smug','mfig'):''}<p>${B.had?'Du gibst den Pimp-Cup kampflos ab. Sterling Lux trägt ihn persönlich raus. Langsam.':'Sterling Lux behält den Pimp-Cup. Kampflos. Er winkt dir aus seinem Cabrio zu.'} Kein Preisgeld diese Woche.</p><button class="go" data-act="newWeek">Neue Woche</button>`;return;}
  if(!best){st.innerHTML=`<h2>Samstag: BOUNCE-OFF!</h2><p>Du hast keinen fertigen Satz. Ohne Felgen kein Hüpfen.${holder?' Der Cup geht kampflos an Sterling Lux.':''} Pops schämt sich. Leise.</p><button class="go" data-act="bSkip">Weiter: neue Woche</button>`;return;}
  allParts(best).forEach(p=>p.hidden=false);const q=setQ(best);
  if(B.state==='ready'){st.innerHTML=`<h2>${S.retry&&mustWin()?'Sonntag: REVANCHE':'Samstag: BOUNCE-OFF'} um den Pimp-Cup ${qh('bounce')}</h2>
    ${mustWin()?`<div class="warnbox" style="background:#ffd9d9;font-size:17px"><b>${S.retry?'Letzte Chance!':'Heute musst du gewinnen!'}</b> Verlierst du, ist dein Respekt weg und das Spiel vorbei.${popcorn()?`<br>🍿 Sterling nimmt dich nicht ernst: Er hat fettige Popcorn-Finger. <b>Er hüpft tiefer und kriegt ${POPCORN.pts} Punkte weniger.</b>`:''}</div>`:''}
    <p class="bgoal">${holder?'Sterling will den Cup zurück.':'Hol dir den Cup von Sterling Lux!'} <b>Wer mehr Punkte hat, gewinnt.</b>${learn('hop')?' Vor jeder Runde darfst du <b>in Ruhe üben</b>.':''}</p>
    <div class="how three"><div><i>⬆️</i><b>1. Hüpfen</b><span>Höher als Sterling!</span></div><div><i>🕹️</i><b>2. Nachtanzen</b><span>Moves merken, dann im Takt drücken</span></div><div><i>👏</i><b>3. Urteil</b><span>Extra-Punkte für Felgen und Crew</span></div></div>
    <div class="bfacts"><span>🏆 Gewinnen: <b>${money(250*S.week)} + Cup</b></span>${mustWin()?'':`<span>😬 Verlieren: <b>${holder?'Cup weg':'nur 50 $ weg'}</b></span>`}<span>🛞 Dein Auto: ${qLabel(best)}, ${BATT[S.batt].n} Batterien${hopBonus(best)>1?`, Hop +${Math.round((hopBonus(best)-1)*100)} %`:''}</span></div>
    <div class="bcheat">${trickCard(B)}</div>
    <div class="street" style="max-width:480px;margin:10px auto;padding-top:90px">${streetDeco(B,'ready')}<div class="carlayer">${famCar(q,best.parts)}</div></div>
    <div class="cta"><button class="go" data-act="bStart">${S.cash>=50?'Antreten! (50 $)':'Antreten! (Pops legt die 50 $ aus)'}</button>${S.week>1&&!mustWin()?`<button class="ghost" data-act="bSkip">${holder?'Cup kampflos abgeben':'Aussetzen'}</button>`:''}</div>`;return;}
  /* practice plays on a copy without Sterling's trick: the real round starts untouched, with its own moves */
  const pb=o=>({...B,cheat:{k:''},countered:false,best:0,burst:false,correct:0,free:0,...o});
  if(B.state==='hop')return learn('hop')?hopRound(st,pb(),best,q,true):hopRound(st,B,best,q);
  if(B.state==='switch')return learn('switch')?switchRound(st,pb({combo:Array.from({length:3},()=>pick(Object.keys(MV)))}),best,q,true):switchRound(st,B,best,q);
  return verdict(st,B);
}
/* Round 1: rock the car up like a swing. Pump while the front is down; early pumps kill the swing; mashing overheats the hose. */
/* COME: a missed hop (at least this share of Sterling's) can still be won back by a strong switch round, see comeback() */
const COME=.4;
function hopRound(st,B,best,q,prac){const oil=B.cheat.k==='oil'&&!B.countered;
  st.innerHTML=`<h2>Runde 1: HÜPFEN</h2>${prac?pracBar('hop')+`<ol class="bhow"><li>Drück <b>PUMPEN</b>, wenn der Zeiger im <b>Grünen</b> ist.</li><li>Triffst du, schaukelt dein Auto <b>immer höher</b>. Ziel: über die <b>rote Linie</b>.</li><li><b>Nicht hämmern!</b> Ist der 🔥-Balken voll, platzt der Schlauch.</li></ol><div id="hturn" class="turnbar you">👉 Probier’s aus: Drück, wenn der Zeiger im Grünen ist</div>`:bScore(B,0,0)+'<div id="hturn" class="turnbar riv">👀 Erst Sterling. Schau, wann er pumpt!</div>'}${B.cheat.k==='oil'?trickCard(B,'hoptrick'):''}
  <div class="row" style="align-items:flex-end;gap:20px"><div class="street${prac?'':' rivturn'}" id="hst" style="flex:1;min-width:240px;max-width:440px;padding-top:170px">${streetDeco(B,'hop')}<div id="hc" class="noanim carlayer">${famCar(q,best.parts)}</div><div id="hfx" class="big" style="position:absolute;top:34px;left:40%;font-size:30px;color:var(--yel);-webkit-text-stroke:1.5px #000;paint-order:stroke fill;z-index:3"></div></div>
  <div style="position:relative;width:46px;height:230px;border:3px solid var(--ink);border-radius:8px;background:#fff;overflow:hidden"><div id="hbar" style="position:absolute;bottom:0;left:0;right:0;background:var(--pink);height:0"></div><div id="hbest" style="position:absolute;left:0;right:0;height:4px;background:#d99a00;bottom:0"></div><div style="position:absolute;left:0;right:0;height:4px;background:var(--red);bottom:${(B.rivalHop/90*100).toFixed(1)}%"></div></div>
  <div style="min-width:160px"><div class="big" style="font-size:20px"${prac?' hidden':''}>Zeit <span id="ht">12.0</span> s</div><div class="big" style="font-size:20px"><span id="hh" hidden>0</span>Du <span id="hb">0</span> Zoll</div><div class="big" style="font-size:20px;color:var(--red)">Sterling ${B.rivalHop} Zoll</div><div class="hleg" style="margin-top:6px">🔥 Voll = <b>Schlauch platzt!</b></div><div class="track" style="height:16px"><div id="heatf" style="position:absolute;top:0;bottom:0;left:0;width:0;background:#ffb300"></div></div></div></div>
  <div class="swingm"><div class="swl"><span>▼ Front unten</span><span>Front oben ▲</span></div><div class="swtrack"><i id="hzone"></i><b id="hneedle"></b></div></div>
  <div id="hopctl" style="margin-top:10px">${prac?`<button class="hold" id="pumpb">PUMPEN!${kb(' (Leertaste)')}</button>`:'<button class="hold" id="pumpb" disabled>🎤 Sterling ist dran: schau, wann er pumpt</button>'}</div>`;
  const W=2*Math.PI*1.05,K=W*W,Cd=.35,m=HOPM[q]*(1+.12*S.batt)*hopBonus(best),perPump=15,cool=oil?10:14,my=token,fxe=$('#hfx'),myCar=$('#hc').innerHTML;let car,fws,demo=!prac,dT=0,wow=false;
  const hz=$('#hzone'),hn=$('#hneedle');let amp=0;
  const setCar=h=>{$('#hc').innerHTML=h;car=$('#hc .body');fws=document.querySelectorAll('#hc .wf,#hc .cylf'); /* the front cylinder stands on the front axle: it rises with the wheel, or it stays on the street like a barrel */car.style.transformOrigin=pivAt(car,'V');};
  setCar(prac?myCar:carSVG('sterling',3,LUXRIM));
  /* practice: the line above the car says what just happened, and the real button lights up once you beat Sterling's line */
  const tell=(t,ok)=>{const b=$('#hturn');b.innerHTML=t;if(ok){const g=$('.pracbar button');g.className='go';g.textContent='🔥 Jetzt in echt!';}};
  /* Sterling's turn is over: he climbs out of the car into the crowd, and only now the oil lands on your lane */
  const endDemo=()=>{if(!demo)return;demo=false;$('#hst').classList.remove('rivturn');$('#hoptrick')?.classList.add('on');if(oil)pow('#hst .oil','PLATSCH!',{size:34,fy:0,delay:900,color:'#b98cff'});setCar(myCar);y=0;v=0;peak=0;const pb=$('#pumpb');pb.disabled=false;pb.textContent='PUMPEN!'+kb(' (Leertaste)');const tb=$('#hturn');tb.className='turnbar you';tb.textContent='👉 DU! Drück, wenn der Zeiger im Grünen ist';pow('#hc','JETZT DU!',{size:34,fy:0});play('fanfare');};
  let y=0,v=0,heat=0,t=12,running=false,over=false,last=performance.now(),fxT=0,peak=0,botIn=false,botT=-1;
  const pop=s=>{fxe.textContent=s;fxT=.5;};
  const done=()=>{over=true;running=false;keyAct=null;$('#bscore').outerHTML=bScore(B,0,1);$('#hturn').hidden=true;
    $('#hopctl').innerHTML=`<p class="big" style="font-size:20px">${B.burst?`PSSSHT! Schlauch geplatzt, Öl auf Sterlings Anzug. Gewertet nur die Hälfte: ${B.best} Zoll.`:B.best>=B.rivalHop?`${B.best} Zoll! Höher als Sterling!`:`${B.best} Zoll. Sterling hüpft höher.`}</p>${B.best<B.rivalHop?`<p class="cbhint">${canCome(B)?'💪 <b>Noch ist alles drin!</b> Tanz gleich richtig gut, dann gibt’s Punkte fürs <b>Comeback</b>.':`😬 Das war sehr wenig. Ab ${Math.ceil(B.rivalHop*COME)} Zoll wäre ein Comeback drin gewesen. Zeig jetzt trotzdem, was du kannst!`}</p>`:''}<button class="pk" data-act="bSwitch">Weiter: Nachtanzen!</button>`;
    say('pops',B.burst?'Ich hab gesagt: GEFÜHL! Nicht HÄMMERN!':B.best>=B.rivalHop?'Die Front war so hoch, ich konnte den Unterboden küssen.':'Mehr Schwung, Kind. Wie bei deiner Oma auf der Schaukel.');};
  const pump=()=>{if(over||demo)return; /* Sterling's turn: input is locked */running=true;heat+=perPump;
    if(heat>=100&&prac){heat=0;v=0;y=-4;pop('PSSSHT!');play('boom');tell('💥 Schlauch geplatzt! Nur Übung: Drück langsamer, einmal pro Schwung');return;}
    if(heat>=100){B.burst=true;B.best=Math.round(B.best/2);v=0;y=-4;pop('PSSSHT!');pow('#hc','KABOOM!',{burst:true,size:30,color:'#fff',fy:.4,rot:-6,dx:0});play('boom');crewMood('angry');done();return;}
    play('pump');
    const A=Math.sqrt(y*y+(v/W)**2);
    if(y<-.5*A||A<3){const nA=Math.min(95,(A*1.18+4)*m),yy=Math.max(-nA,Math.min(y,nA));v=Math.sqrt(Math.max(0,nA*nA-yy*yy))*W;pop(A>40?'BOUNCE!':'PUMP!');}
    else{v*=.6;y*=.85;pop('zu früh!');}};
  $('#pumpb').addEventListener('pointerdown',e=>{e.preventDefault();pump();});
  keyAct=e=>{if(e.code!=='Space')return false;if(!e.repeat)pump();return true;};
  (function loop(now){if(my!==token)return;const dt=Math.min((now-last)/1000,.04);last=now;
    if(running&&!over&&!prac){t-=dt;if(t<=0){t=0;done();}}
    if(BOT&&!demo&&!over){const A=Math.sqrt(y*y+(v/W)**2),inZ=A<3||y<-.6*A;
      /* like a person: one pump per swing, a short reaction after the pointer turns green; (1 - skill) of the swings are missed */
      if(inZ&&!botIn)botT=Math.random()<BOT.skill?.04+Math.random()*.08:-1;botIn=inZ;
      if(inZ&&botT>=0&&(botT-=dt)<0){if(heat<70)pump();botIn=A>=3;}else if(A<3&&botT<0)botIn=false; /* at rest there is no swing to wait for: try again */}
    const py=y;if(demo){dT+=dt;amp=Math.min(B.rivalHop,6+B.rivalHop*dT/4.5);y=amp*Math.sin(W*dT);/* show each of Sterling's pumps at the bottom of the swing */const ph=(W*dT)%(2*Math.PI);if(ph>4.6&&ph<4.75&&dT-(B._dp||-1)>.5){B._dp=dT;pop('PUMP!');play('pump');}if(dT>6.5)endDemo();}else{v+=(-K*y-Cd*v)*dt;y+=v*dt;amp=Math.sqrt(y*y+(v/W)**2);}if(y>peak)peak=y;
    /* same test as pump(): rest (amp<3) = all green; otherwise green = the lowest quarter of the swing */
    {const rest=amp<3,pos=rest?50:clamp((y/amp+1)/2*100,0,100),inZ=rest||y<-.5*amp;hz.style.width=rest?'100%':'25%';hn.style.left=pos+'%';hn.classList.toggle('in',inZ&&!demo&&!over);}
    if(!demo&&running&&!wow&&y>B.rivalHop){wow=true;if(prac)tell('🎉 Höher als Sterling! Du kannst das.',1);pow('#hst .crowd','OOOOH!',{size:34,fy:0});play('cheer');const h=$('#hst');h.classList.add('cheer');setTimeout(()=>h&&h.classList.remove('cheer'),1600);}
    if(py>0&&y<=0&&peak>12){const big=peak>50;pow(big?'#hc .wf':'#hc .wr',big?'BADONK!!':peak>25?'BONK!':'bonk',{fy:.6,size:big?40:peak>25?32:24,delay:1});play('bonk',Math.min(1,peak/60));peak=0;}heat=Math.max(0,heat-cool*dt);B.heat=heat;
    if(running&&!over)B.best=Math.max(B.best,Math.round(Math.max(0,y)));
    const rise=y>0?y*2.4:y*.8,ang=Math.asin(clamp(rise/250,-.2,.95));car.style.transform=`rotate(${(-ang*180/Math.PI).toFixed(2)}deg)`;
    const lift=Math.max(0,176*Math.sin(ang)-24);const wt=lift?`translate(${(-176*(1-Math.cos(ang))).toFixed(1)}px,${(-lift).toFixed(1)}px)`:'';fws.forEach(e=>e.style.transform=wt);
    const hh=Math.max(0,Math.round(y));
    $('#ht').textContent=t.toFixed(1);$('#hh').textContent=hh;$('#hb').textContent=B.best;
    $('#hbar').style.height=Math.min(100,hh/90*100)+'%';$('#hbest').style.bottom=Math.min(100,B.best/90*100)+'%';
    const hf=$('#heatf');hf.style.width=Math.min(100,heat)+'%';hf.style.background=heat>70?'#ff4d4d':'#ffb300';
    if(fxT>0){fxT-=dt;if(fxT<=0)fxe.textContent='';}
    if(over&&Math.abs(y)<.5&&Math.abs(v)<2&&fxT<=0)return; /* round over and the car at rest: stop the frames (the ?text clock waits for them) */
    requestAnimationFrame(loop);})(last);
}
/* Round 2: Sterling's car shows a combo, you copy it from memory, then 5 seconds of freestyle on the beat. */
function switchRound(st,B,best,q,prac){const again=PRAC&&PRAC.k==='switch';
  st.innerHTML=`<h2>Runde 2: NACHTANZEN</h2>${prac?pracBar('switch','<button class="go" id="swgo">▶ Üben</button>')+`<ol class="bhow"${again?' hidden':''}><li>Sterling zeigt dir Moves. <b>Merk sie dir!</b></li><li>Drück <b>dieselben Moves</b> in derselben Reihenfolge.</li><li>Dann im Takt: <b>irgendein Pfeil</b>, wenn der Ring den Kreis trifft.</li></ol>`:bScore(B,1,1)}${SND.on?'':'<button class="pk" id="swsnd" data-act="snd">🔇 Ton an: hier gibt ein Metronom den Takt vor</button>'}<div id="swinfo" class="turnbar riv"${prac&&!again?' hidden':''}>👀 Merk dir Sterlings Moves!</div>
  ${B.cheat.k==='speaker'?trickCard(B):''}<div class="street rivturn" id="swst" style="max-width:440px;margin:0 auto;padding-top:70px">${streetDeco(B,'switch')}<div id="swcar" class="noanim carlayer">${carArt('sterling',3,LUXRIM)}</div></div>
  <div class="swrow"><span class="beatwrap"><span id="beat"></span><span id="bring"></span></span><span class="swcombo">${B.combo.map((m,i)=>`<span class="chip" id="sw${i}">?</span>`).join('')}</span><span id="swmsg" class="big"></span></div>
  <div class="row" style="justify-content:center;margin-top:10px" id="swpad">${['L','V','H','R'].map(m=>`<button data-mv="${m}" style="font-size:20px;min-width:110px" disabled>${MV[m][1]} ${MV[m][0]}</button>`).join('')}</div>
  <div id="swctl" style="margin-top:12px"></div>`;
  const BEAT=.6,my=token,sc=$('#swcar'),pads=[...document.querySelectorAll('#swpad button')];
  $('#swsnd')?.addEventListener('click',e=>{e.currentTarget.style.visibility='hidden';});
  let phase='show',idx=0,t0=0;
  /* freestyle: any arrow on the beat scores (Henrik: the lit target arrow was confusing). A press counts for the nearest beat, once per beat (hit) */
  const ARR=['L','V','H','R'],hit=new Set();
  const msg=s=>{$('#swmsg').textContent=s;};
  const flash=()=>{const b=$('#beat');if(!b)return;b.style.background='var(--pink)';setTimeout(()=>{b.style.background='#fff';},130);};
  /* the ring starts big one beat early and lands on the dot exactly on the beat: press when they meet */
  const ring=()=>{const r=$('#bring');if(!r)return;r.style.animation='none';void r.offsetWidth;r.style.animation=`bring ${BEAT}s linear`;};
  const show=()=>{B.combo.forEach((m,i)=>setTimeout(()=>{if(my!==token)return;const c=$('#sw'+i);c.textContent=MV[m][1];c.classList.add('ok');carMove(sc,m);flash();play('click',i===0);play('kick');play('pssh');msg(MV[m][0].toUpperCase()+'!');},(i+1)*BEAT*1000));
  setTimeout(()=>{if(my!==token)return;B.combo.forEach((m,i)=>{const c=$('#sw'+i);c.textContent='?';c.classList.remove('ok');});
    $('#swst').classList.remove('rivturn');sc.innerHTML=famCar(q,best.parts);$('#swinfo').className='turnbar you';$('#swinfo').innerHTML='👉 DU! Drück dieselben Moves';msg('');phase='input';pads.forEach(b=>b.disabled=false);
    if(BOT)B.combo.forEach((m,i)=>setTimeout(()=>{if(my===token&&phase==='input')press(Math.random()<BOT.skill?m:pick(['L','V','H','R'].filter(x=>x!==m)));},400+i*450));},(B.combo.length+2)*BEAT*1000);};
  /* the first practice round waits for a click, so there is time to read */
  if(prac&&!again)$('#swgo').addEventListener('click',()=>{$('.pb-b').style.visibility='hidden';$('#stage .bhow').hidden=true;$('#swinfo').hidden=false;show();});else{if(prac)$('.pb-b').style.visibility='hidden';show();}
  /* four beats of count-in (3, 2, 1, LOS!) so the freestyle never starts by surprise */
  const countIn=()=>{const blind=B.cheat.k==='speaker'&&!B.countered;$('#swinfo').innerHTML=blind?'🔇 Kein Ton! Drück irgendeinen Pfeil, <b>zähl den Takt im Kopf</b>':'🎵 Jetzt im Takt! Drück <b>irgendeinen Pfeil</b>, wenn der Ring den Kreis trifft';$('#swinfo').classList.add('hot');
    const c0=performance.now();play('metro',BEAT,Math.floor(5/BEAT)+1,blind);
    ['3','2','1','LOS!'].forEach((n,i)=>setTimeout(()=>{if(my!==token)return;msg(n);if(!blind||i<3){flash();if(i<3)ring();}if(i===3&&!blind)ring();},i*BEAT*1000));
    setTimeout(()=>{if(my===token)freestyle(c0+4*BEAT*1000);},4*BEAT*1000);};
  const freestyle=beat0=>{phase='free';t0=beat0; /* beat 0 as the metronome plays it, not when this timer happened to fire */const blind=B.cheat.k==='speaker'&&!B.countered;
    $('#swinfo').innerHTML=(blind?'🔇 Im Takt drücken, nach Gefühl! ':'🎵 Irgendeinen Pfeil, genau im Takt! ')+'<span id="swt"></span>';
    let k=0;const tick=()=>{if(my!==token||phase!=='free')return;if(!blind){flash();ring();}if(BOT&&Math.random()<BOT.skill)press(pick(ARR));
      {const sw=$('#swt');if(sw)sw.textContent=`noch ${Math.max(0,Math.ceil(5-k*BEAT))} s`;}k++;setTimeout(tick,Math.max(0,t0+k*BEAT*1000-performance.now()));};tick();
    setTimeout(()=>{if(my!==token)return;phase='done';keyAct=null;pads.forEach(b=>{b.disabled=true;});msg('');$('#swinfo').hidden=true;
      if(prac){const ok=B.correct>=2&&B.free>=3;PRAC={k:'switch',ok,txt:`<b>${B.correct} von ${B.combo.length} Moves richtig, ${B.free}× im Takt!</b> ${ok?'Du hast den Dreh raus.':B.free<3?'Drück genau dann, wenn der Ring den Kreis trifft.':'Sag die Moves leise mit, dann merkst du sie dir.'}`};
        $('.pracbar').outerHTML=pracBar('switch',`<button class="${ok?'ghost':'go'}" data-act="pagain">🔁 Nochmal üben</button>`);$('.pracbar').scrollIntoView({block:'center',behavior:'smooth'});return;}
      $('#bscore').outerHTML=bScore(B,1,2);
      $('#swctl').innerHTML=`<p class="big" style="font-size:20px">Moves ${B.correct}/${B.combo.length} richtig · ${B.free}× im Takt</p>${B.free?'':'<p class="muted">Im Takt heißt: genau dann drücken, wenn der Ring den Kreis trifft.</p>'}<button class="pk" data-act="bVerdict">Weiter: Urteil der Straße!</button>`;},5000);};
  const press=m=>{
    if(phase==='input'){const ok=B.combo[idx]===m,c=$('#sw'+idx);c.textContent=MV[B.combo[idx]][1];c.classList.add(ok?'ok':'no');
      if(ok){B.correct++;carMove(sc,m);play('pssh');msg('SAUBER!');}else{play('bad');msg('FALSCH!');}
      if(++idx>=B.combo.length){phase='wait';setTimeout(()=>{if(my===token)countIn();},700);}}
    else if(phase==='free'){const e=(performance.now()-t0)/1000,p=e%BEAT,d=Math.min(p,BEAT-p),bi=Math.floor(e/BEAT)+(p<BEAT/2?0:1);
      if(d>=.11){msg(p<BEAT/2?'zu spät':'zu früh');return;}
      if(hit.has(bi))return; /* one score per beat: mashing two arrows on one beat counts once */
      hit.add(bi);B.free++;carMove(sc,m);play('pssh');pow('#swcar','HOP!',{size:26,fy:.1});msg('ON BEAT! ×'+B.free);}};
  pads.forEach(b=>b.addEventListener('pointerdown',e=>{e.preventDefault();if(!b.disabled)press(b.dataset.mv);}));
  keyAct=e=>{const m=Object.keys(MV).find(k=>MV[k][2]===e.code);if(!m)return false;if(!e.repeat)press(m);return true;};
}
/* Round 3: the street decides. Applied once here, then shown by verdict(). */
/* Comeback: lost the hop but got at least 40 % of Sterling's height, then danced well. style 0..1 = half combo, half freestyle (7 hits on the beat = full).
   From .75 on the street adds points: up to the whole gap + 15 at a perfect round. A hop below 40 % gets nothing. */
const canCome=B=>B.best<B.rivalHop&&B.best>=B.rivalHop*COME;
const swStyle=B=>.5*B.correct/B.combo.length+.5*Math.min(1,B.free/7);
function comeback(B){const st=swStyle(B);return canCome(B)&&st>=.75?Math.round((B.rivalHop-B.best+15)*(.6+.4*(st-.75)/.25)):0;}
function bVerdict(){
  const B=S.bounce;if(B.state==='verdict')return;
  const q=setQ(bestSet()),crew=Object.keys(CREW).filter(k=>S.crew[k]).length;
  B.you=[['Hop',B.best],['Kombo',B.correct*8],['Freestyle',B.free*3],['Bling',q*6],['Crew',crew*3]];B.come=comeback(B);if(B.come)B.you.push(['Comeback',B.come]);
  B.riv=[['Hop',B.rivalHop],['Kombo',B.combo.length*8],['Bling',18+(mustWin()?0:S.week*4)],...(mustWin()?[]:[['Show',15+S.week*3]])]; /* The must-win Saturday ends the game, so Sterling is weaker there: a Sauber set, 4 batteries and decent rhythm should do it. */ /* P2: week 1 was 155:91 without trying */
  if(S.cup==='you'&&S.cupStreak)B.riv.push(['Revanche',mustWin()?5:15*Math.min(3,S.cupStreak)]); /* r4: 145:87 and 169:105, Sterling was never close */
  if(BAL.rival)B.riv.push(['Test',BAL.rival]);
  if(popcorn())B.riv.push(['Popcorn-Finger',-POPCORN.pts]);
  if(!B.countered){if(B.cheat.k==='bribe')B.riv.push(['Umschlag',15]);if(B.cheat.k==='poster')B.you.push(['Fake-Plakat',-10]);}
  B.ys=B.you.reduce((a,x)=>a+x[1],0);B.rs=B.riv.reduce((a,x)=>a+x[1],0);B.win=B.ys>B.rs;B.had=S.cup==='you';B.prize=250*S.week;
  if(B.win){S.cash+=B.prize;S.respekt+=2;S.cupStreak=(S.cup==='you'?(S.cupStreak||0):0)+1;S.cup='you';}else{S.cup='rival';S.cupStreak=0;}
  B.state='verdict';
  say('pops',B.win?'DAS IST MEIN KIND! DIESE HYDRAULIK! *weint offen*':B.had?'*starrt auf den leeren Platz im Schaufenster* Ich bin nicht enttäuscht. Doch. Bin ich.':mustWin()?(S.retry?'Das war’s, Kind. Das war’s.':'Schau nicht hin, Kind. Er lacht noch.'):'Nächsten Samstag, Kind. Dann gehört der Cup uns.');
  crewSay();crewMood(B.win?'hyped':'sad');render();fx(B.win?(B.had?'VERTEIDIGT!':'PIMP-CUP!!!'):'NEIN!!!',B.win?'#ffd23f':'#ff4d4d');play(B.win?'fanfare':'sad');play(B.win?'cheer':'boo');if(B.win)confetti();
  pow('.street.strip',B.win?'JAAAA!!!':'BUUUH!',{size:40,fy:.2,delay:300,color:B.win?'#ffd23f':'#d0d0d0'});
  if(B.come)pow('#vy','COMEBACK! +'+B.come,{size:34,delay:900,color:'#2fbf71'});
  if(B.cheat.k==='bribe')pow(B.countered?'#vy':'#vr',B.countered?'KEKE HAT DEN UMSCHLAG!':'+15 UMSCHLAG',{size:24,delay:1300,color:B.countered?'#2fbf71':'#ff4d4d'});
}
const VROW={Hop:'⬆️ Hüpfen',Kombo:'🕹️ Nachtanzen',Freestyle:'🕹️ Nachtanzen',Bling:'🛞 Felgen',Crew:'👥 Crew',Show:'🎆 Sterlings Show',Revanche:'😤 Sterlings Wut',Comeback:'💪 Comeback',Umschlag:'💰 Umschlag','Fake-Plakat':'📜 Fake-Plakat','Popcorn-Finger':'🍿 Popcorn-Finger'};
function vTable(B){const M=new Map();[B.you,B.riv].forEach((a,i)=>a.forEach(([k,v])=>{const n=VROW[k]||k,r=M.get(n)||[null,null];r[i]=(r[i]||0)+v;M.set(n,r);}));const L=[...M].filter(([,r])=>r[0]||r[1]);
  const worst=B.win?null:L.map(([n,r])=>[n,(r[1]||0)-(r[0]||0)]).sort((a,b)=>b[1]-a[1])[0];
  return `<table class="vtab"><tr><th></th><th>DU</th><th>STERLING</th></tr>${L.map(([n,[y,r]])=>`<tr><td>${n}</td><td class="${(y||0)>(r||0)?'w':''}">${y??'–'}</td><td class="${(r||0)>(y||0)?'l':''}">${r??'–'}</td></tr>`).join('')}<tr class="sum"><td>Zusammen</td><td>${B.ys}</td><td>${B.rs}</td></tr></table>${worst&&worst[1]>0?`<p class="vwhy">Am meisten gefehlt hat dir: <b>${worst[0]}</b> (${worst[1]} Punkte).</p>`:''}`;}
function verdict(st,B){
  const mx=Math.max(B.ys,B.rs,1);
  const bar=(id,col)=>`<div class="track" style="height:30px"><div id="${id}" style="position:absolute;top:0;bottom:0;left:0;width:0;background:${col};transition:width 1.4s"></div></div>`;
  st.innerHTML=`<h2>Runde 3: URTEIL DER STRASSE</h2><div class="street strip ${B.win?'cheer':'boo'}" style="max-width:560px;margin:0 auto 10px">${streetDeco(B,'verdict')}</div>
  <div class="big" style="font-size:20px">Du: ${B.ys}</div>${bar('vy','var(--grn)')}
  <div class="big" style="font-size:20px;margin-top:10px">Sterling Lux’ Crew: ${B.rs}</div>${bar('vr','var(--red)')}<h2 class="vres" style="margin-top:14px;color:${B.win?'var(--grn)':'var(--red)'}">${B.win?(B.had?'TITEL VERTEIDIGT!':'DER PIMP-CUP GEHÖRT DIR!'):(B.had?'Der Cup ist weg.':'Sterling behält den Cup.')}</h2>${vTable(B)}${CHEATS.find(x=>x.k===B.cheat.k)?.r==='verdict'?trickCard(B):''}
  ${ART==='gemini'?figImg('sterling',B.win?'angry':'smug','mfig'):''}
  <div class="cupcar">${B.win?famCar(4,(bestSet()||{}).parts):carArt('sterling',3,LUXRIM)}</div>${B.win?`<p style="text-align:center"><b>+${money(B.prize)}, Respekt +2.</b> Der Cup steht in deinem Schaufenster: VIP-Kunden kommen. ${mustWin()?'Die ganze Straße feiert. Und irgendwo in der Ferne: eine Sirene.':'Nächsten Samstag will Sterling ihn zurück.'}</p>`
    :mustWin()&&!S.retry?`<p>Die Straße lacht. Nicht mit dir. Sterling Lux kriegt keine Luft mehr vor Lachen. Jetzt kommt er <b>rüber zu dir</b>.</p>`:mustWin()?`<p>Die Straße lacht. Nicht mit dir. <b>Dein Respekt ist weg.</b> Pops schaut auf den Boden. Der Boden schaut weg.</p>`:`<p>${B.had?'Sterlings Crew trägt den Cup an deinem Schaufenster vorbei. Langsam. Mit Musik.':'Ohne Cup bleiben die VIP-Kunden weg.'} Mehr Bling, mehr Batterien, besserer Rhythmus.</p>`}
  <button class="go" data-act="newWeek">${mustWin()?'Weiter':'Neue Woche'}</button>`;
  setTimeout(()=>{const a=$('#vy'),b=$('#vr');if(a)a.style.width=(Math.max(0,B.ys)/mx*100)+'%';if(b)b.style.width=(B.rs/mx*100)+'%';},60);
}
function renderBench(){
  const bn=$('#bench');if(S.phase==='ending'||S.phase==='intro'){bn.innerHTML='';return;}
  const c=S.customer,canMount=S.phase==='customer'&&c&&c.step==='arrive';
  const keepX=($('.lager-row')||{}).scrollLeft||0,keepY=($('.lager-row')||{}).scrollTop||0;
  const byMatch=canMount?[...S.sets].sort((a,b)=>matchInfo(b,c.wish).ratio-matchInfo(a,c.wish).ratio):S.sets;
  const sets=byMatch.map(s=>{const m=c&&c.step==='arrive'?matchInfo(s,c.wish):null;
    return `<div class="card lg ${m&&m.all?'hl':''}">${rimSVG(s.parts,52)}<div><div style="font-size:12px">${s.parts.stern.v} · ${s.parts.lippe.v} · ${s.parts.size.v} · ${s.parts.finish.v}${s.parts.cap.v==='Spinner'?' · Spinner':''}</div><div>${qLabel(s)}${m?` <span class="muted">· passt ${m.c.filter(x=>x.ok).length}/${m.c.length}</span> ${riskTxt(m)}`:''}</div>
    <div class="row" style="justify-content:center;gap:4px;margin-top:4px">${canMount?tooPoor(S.customer,setQ(s))?`<span class="vipno">✋ Will ${TIERS[minQ(S.customer)]}</span>`:`<button class="sm pk" data-act="mount" data-id="${s.id}">Montieren</button>`:''}<button class="sm ghost" data-act="dism" data-id="${s.id}">Zerlegen</button></div></div></div>`;}).join('');
  /* an unopened crate must shout: wobbling crate, glow, a big button and what's inside */
  const boxes=S.boxes.map(b=>`<div class="card lg boxwait" data-act="box" data-id="${b.id}"><div class="lgbox">${crateSVG('schrott',58)}</div><div><b style="font-size:13px">📦 Kiste wartet!</b><div class="muted" style="font-size:14px">Altsatz von ${b.from}: 5 Teile, du nimmst 2</div><button class="pk" data-act="box" data-id="${b.id}">Aufmachen!</button></div></div>`).join('');
  const max=S.crew.schrauberin?4:2;
  const selP={};SK.forEach(k=>{const p=S.parts.find(x=>x.id===S.sel[k]);if(p)selP[k]=p;else S.sel[k]=null;});const full=SK.every(k=>selP[k]);
  /* Live preview: picked parts, and plain placeholders for the slots still open. */
  const prev=withPH;
  const open=SK.filter(k=>!selP[k]);
  const q=full?Math.min(...SK.map(k=>selP[k].tier)):null;
  /* What the customer at the counter wants, per slot (only while they wait for a set). */
  const W=canMount?wishSlots(c.wish):{};
  const wanted=p=>W[p.slot]!=null&&W[p.slot]===p.v;
  const hot=S.phase==='morning'?hotMap():new Map(); /* mornings: 🔥 like on the board; a waiting customer has his own ♥ */
  /* same customer: keep the order the player saw, so nothing jumps after polishing */
  const key=(c?c.name:'')+'|'+S.week+S.phase+S.day;if(!BK.ord||BK.ord.key!==key)BK.ord={key,ids:[]};
  const at=p=>{const i=BK.ord.ids.indexOf(p.id);return i<0?1e9:i;};
  const listOf=k=>S.parts.filter(p=>p.slot===k).sort((a,b)=>(at(a)-at(b))||(wanted(b)-wanted(a))||(b.tier-a.tier));
  /* One row per slot, all parts in sight: tap one to put it in, tap it again to take it out. Polishing sits beside the row's name, where
     its room is always kept, so a pick never moves the cards. */
  const kelUsed=S.kellerD===S.week*10+S.day;
  const bkRow=k=>{const L=listOf(k),sp=selP[k],w=W[k],ok=sp&&sp.v===w;
    const want=canMount?(w!=null?`<span class="bkw ${sp?(ok?'ok':'no'):''}">${sp?(ok?'✓':'✗'):'♥'} ${w}</span>`:'<span class="bkw any">egal</span>'):'';
    const tool=sp?(k==='finish'&&S.crew.airbrush?`<button class="sm pk" data-act="paint" data-id="${sp.id}">🎨 Umlackieren</button>`:'')+
      (sp.tier<max?`<button class="sm pc-up" data-act="polish" data-id="${sp.id}:${sp.tier}" title="Wird ${TIERS[sp.tier+1]}" ${S.cash<polishCost(sp.tier)?'disabled':''}>⬆ ${sp.tier===2?'Ice':sp.tier===3?'Juwelen':'Polieren'} ${money(polishCost(sp.tier))}</button>`:''):'';
    /* rush order: only while a customer waits, only for a wished part you don't have, once per customer, at a markup */
    const eil=canMount&&w&&!eilUsed(c,k)&&!L.some(p=>!p.hidden&&p.v===w)?`<span class="eil"><button data-act="eil" data-id="${k}" ${S.cash<eilCost()?'disabled':''}>🚚 ${w} bestellen: ${eilCost()?money(eilCost()):'gratis (Sigi)'}</button></span>`:'';
    /* Pops' Keller: one free rusty part per day for a slot with no parts at all, so an empty wallet never blocks a customer,
       but the cellar is no free set factory. Same day key as ACT.keller. */
    const kel=canMount&&!L.length?`<span class="eil keller">${kelUsed?'<span class="muted">🧰 Pops’ Keller ist für heute leer.</span>':`<button class="ghost" data-act="keller" data-id="${k}">🧰 Aus Pops’ Keller: rostig, gratis</button>`}</span>`:'';
    return `<div class="mprow bkrow"><div class="bkh"><div><b>${SLOTS[k][0]}</b> ${want}</div><div class="bkt">${tool}</div></div><div>${L.map(p=>`<button class="mp ${sp===p?'sel':''} ${wanted(p)?'w':''} ${BK.flash===p.id?'just':''}" data-act="pick" data-id="${p.id}" aria-pressed="${sp===p}">${partIcon(p,44)}<span>${wanted(p)?'♥ ':''}${p.v}<br><i class="tier" style="color:${TCOL[p.tier]}">${TIERS[p.tier]}</i></span></button>`).join('')||(canMount?'':'<span class="mpno">Fehlt!</span>')}${eil}${kel}</div></div>`;};
  const fitNow=canMount&&full?matchInfo({parts:selP},c.wish):null;
  const order=canMount?`<div class="bk-order"><div class="bo-say"><b>📋 ${c.name}:</b> „${c.msg.replace(/<[^>]+>/g,'')}“<div class="budg">${budgetTxt(c)}</div></div>${minChip(c)}${Object.entries(W).map(([k,v])=>wishChip(k,v,{sp:selP[k]})).join('')}${fitNow?riskTxt(fitNow):''}</div>`:'';
  /* Mornings there is nobody to build for, and sets are no longer sold on their own: show what you have, and let the dealer buy spares.
     The builder opens with a waiting customer and on Friday evening for the Bounce-Off. */
  if(S.phase==='morning'){const row=k=>{const L=S.parts.filter(p=>p.slot===k).sort((a,b)=>b.tier-a.tier);return `<div class="mprow"><b>${SLOTS[k][0]}</b><div>${L.map(p=>`<span class="mp">${partIcon(p,44)}<span>${p.v}<br><i class="tier" style="color:${TCOL[p.tier]}">${TIERS[p.tier]}</i></span>${hotTag(hot,p)}${partSell(p)>0?`<button class="sm ghost" data-act="sellpart" data-id="${p.id}">Verkaufen ${money(partSell(p))}</button>`:''}</span>`).join('')||'<span class="mpno">Fehlt! Kauf eins.</span>'}</div></div>`;};
    bn.innerHTML=`${S.sets.length||S.boxes.length?`<div class="panel"><h3 style="margin-top:0">Lager ${qh('lager')}</h3><div class="lager-row">${S.sets.length?sets:''}${boxes}</div></div>`:''}<div class="panel teile"><h3 style="margin:0 0 4px">Deine Teile ${qh('teile')}</h3>${SK.map(row).join('')}</div>`;
    maybeTour();return;}
  bn.innerHTML=`${S.sets.length||S.boxes.length?`<div class="panel"><h3 style="margin-top:0">Lager ${qh('lager')}${S.boxes.length?` <span class="boxbadge">📦 ${S.boxes.length} ${S.boxes.length===1?'Kiste wartet':'Kisten warten'}</span>`:''}</h3><div class="lager-row">${S.sets.length?sets:''}${boxes}</div></div>`:''}
  <div class="panel"><div class="row" style="justify-content:space-between"><h3 style="margin:0">Werkbank: Felgen-Baukasten ${qh('bench')}</h3></div>${order}
  <div class="bk" style="margin-top:10px"><div class="bk-prev ${full?'':'part-missing'}">${rimSVG(prev(selP),140).replace('<svg ',`<svg class="big${BK.flash?' bump':''}" `)}
    <div class="bk-q">${full?`Qualität: <b class="tier" style="color:${TCOL[q]}">${TIERS[q]}</b><br><b style="color:#b3261e">Das schlechteste Teil zählt!</b>`:`Noch <b>${open.length}</b> ${open.length===1?'Teil':'Teile'} offen`}</div>
    <button class="go" data-act="build" ${full&&!(canMount&&tooPoor(c,q))?'':'disabled'}>${full?(canMount?tooPoor(c,q)?`✋ Jedes Teil mindestens ${TIERS[minQ(c)]}`:'Bauen & montieren!':'Satz bauen!'):`Satz ${5-open.length}/5`}</button></div>
  <div class="bk-rows">${SK.map(bkRow).join('')}</div></div></div>`;
  BK.ord.ids=SK.flatMap(k=>listOf(k).map(p=>p.id));
  const lr=$('.lager-row');if(lr){lr.scrollLeft=keepX;lr.scrollTop=keepY;}
  maybeTour(); /* a pick can show the rush order, the cellar or the value box for the first time */
  BK.flash=null; // animations play once, not on every later re-render
}
/* click + input delegation */
/* Night between two days: the screen goes black, the day changes unseen, the new day's name shows, then it opens again.
   go() does the whole change (and its save) once, at full black: a reload before that is still the old day, after it the new one.
   The cover takes every click and key, so a double click cannot start it twice. Bots and text mode skip it. */
let DARK=null,darkTill=0;
function dark(ic,title,sub,go){
  if(DARK)return;
  if(BOT||TEXT){go();return;}
  const calm=matchMedia('(prefers-reduced-motion: reduce)').matches,m=$('#modal'),keep=document.activeElement;
  const el=DARK=document.createElement('div');el.id='dark';el.innerHTML=`<div><i>${ic}</i><b>${title}</b><span>${sub}</span></div>`;document.body.append(el);keep&&keep.blur&&keep.blur();
  const turn=()=>{m.hidden=true;try{go();if(m.hidden&&QUEUE.length)QUEUE.shift()();}finally{el.classList.add('name');scrollTo({top:0});
    setTimeout(()=>{el.classList.add('out');DARK=null;setTimeout(()=>el.remove(),calm?0:600);},calm?700:1300);}};
  darkTill=performance.now()+(calm?700:1300);
  if(calm){el.classList.add('in');turn();return;}
  if(DARKMODAL)m.hidden=false; /* the scene stays until it is dark: no flash of the workshop */
  darkTill+=600;void el.offsetWidth;el.classList.add('in');setTimeout(turn,600);}
let DARKMODAL=false; /* true while a story button calls dark() */
const fromScene=f=>()=>{DARKMODAL=true;try{f();}finally{DARKMODAL=false;}};
document.addEventListener('keydown',e=>{if(DARK){e.preventDefault();e.stopImmediatePropagation();}},true);
{const day=d=>DAYS[d]||'Samstag',A=ACT,sleep=A.sleep.bind(A),toB=A.toBounce.bind(A),nw=A.newWeek.bind(A);
 A.sleep=()=>{if(S.phase!=='evening'||raceDay())return;dark('🌙',day(S.day+1),'Woche '+S.week,sleep);};
 A.toBounce=()=>{if(S.phase!=='evening'||S.day!==4||S.rentW!==S.week||!bestSet()||!S.acts.cup){toB();return;}dark('🏆',cupDay(),S.retry?'Revanche':'Bounce-Off',toB);};
 A.newWeek=()=>{if(S.phase!=='bounce')return;const must=mustWin();
  if(!must)dark('🌙','Montag','Woche '+(S.week+1),nw);else if(S.cup==='you')dark('🚨',S.retry?'Sonntagnacht':'Samstagnacht','Die Straße feiert noch',nw);else if(!S.retry)dark('🌙','Samstagnacht','Die Straße lacht noch',nw);else dark('🌧️','Am nächsten Morgen','Alle wissen es',nw);};}
document.addEventListener('click',e=>{const b=e.target.closest('[data-act]');if(!b||b.disabled||DARK)return;ACTN++;if(e.target.closest('button')&&b.classList.contains('part'))return;LASTR=b.getBoundingClientRect();const f=ACT[b.dataset.act];if(f)f(b.dataset.id);});
/* The price ring: turn it like a knob on a DJ desk, use − and +, or type the number in the middle. #price holds the price, the ring only draws it. */
const DJ0=-135,DJW=270;
function djDraw(){const p=$('#price'),g=$('.dj svg');if(!p||!g)return;{const x=document.createElement('canvas').getContext('2d'),q=getComputedStyle(p);x.font=`${q.fontSize} ${q.fontFamily}`;p.style.width=Math.ceil(x.measureText(p.value||'0').width+3)+'px';} /* as wide as its digits, so number and $ sit in the middle together */
  const lo=+p.min,hi=+p.max,fr=v=>clamp((v-lo)/(hi-lo),0,1),f=fr(+p.value||lo),at=(r,a)=>{const t=a*Math.PI/180;return [(120+r*Math.sin(t)).toFixed(1),(120-r*Math.cos(t)).toFixed(1)];},
    ring=(r,fill,st,w,x='')=>`<circle cx="120" cy="120" r="${r}" fill="${fill}" stroke="${st}" stroke-width="${w}" ${x}/>`,arc=(r,a,b,col,w)=>`<path d="M${at(r,a).join(' ')}A${r} ${r} 0 ${b-a>180?1:0} 1 ${at(r,b).join(' ')}" fill="none" stroke="${col}" stroke-width="${w}" stroke-linecap="round"/>`,N=30,A=DJ0+DJW*f;
  let h='';const P=$('#hg').dataset;if(+P.hi)h+=arc(115,DJ0+DJW*fr(+P.lo),DJ0+DJW*fr(+P.hi),'#2fbf71',6); /* green: the range Pops or Keke names */
  for(let i=0;i<=N;i++){const q=i/N,[x,y]=at(101,DJ0+DJW*q),on=q<=f+.001,col=`rgb(255,${Math.round(215-115*q)},${Math.round(60-35*q)})`;h+=`<circle cx="${x}" cy="${y}" r="5.5" fill="${on?col:'#fff'}" stroke="#141414" stroke-width="2"/>`;}
  /* a tyre with a yellow face: tread and mark turn with the price */
  h+=`<g transform="rotate(${A.toFixed(1)} 120 120)">${ring(86,'#1d1d1d','none',0)}${ring(81,'none','#4a4a4a',8,'stroke-dasharray="7 5.72"')}<path d="M120 37l9 17h-18z" fill="#ff9f1c" stroke="#141414" stroke-width="2.5" stroke-linejoin="round"/></g>`+ring(62,'#ffd23f','#141414',4);g.innerHTML=h;}
/* put a price in (or tidy up the typed one): steps of 10, inside the ring's range. Returns it, or 0 for an empty field. */
function djSet(v){const p=$('#price');if(!p)return 0;v=v==null?+p.value:v;if(!v)return 0;p.value=clamp(Math.round(v/10)*10,+p.min,+p.max);djDraw();return +p.value;}
let DJD=false;
{const val=(e,jump)=>{const r=$('.dj svg').getBoundingClientRect(),p=$('#price'),x=e.clientX-r.left-r.width/2,y=e.clientY-r.top-r.height/2,a=clamp(Math.atan2(x,-y)*180/Math.PI,DJ0,DJ0+DJW),lo=+p.min,hi=+p.max,v=lo+(a-DJ0)/DJW*(hi-lo);
    if(jump&&Math.abs(v-p.value)>(hi-lo)*.4)return; /* crossing the gap at the bottom must not jump from the lowest to the highest price */
    const old=p.value;djSet(v);if(old!==p.value&&Math.round(v/10)%5===0)play('pop');};
  document.addEventListener('pointerdown',e=>{const d=e.target.closest&&e.target.closest('.dj');if(!d||e.target.closest('.djmid input,.djb'))return;const r=d.getBoundingClientRect(),q=Math.hypot(e.clientX-r.left-r.width/2,e.clientY-r.top-r.height/2)/r.width;
    if(q<.22||q>.52)return; /* the wheel and the lamps turn; the middle is for typing */e.preventDefault();DJD=true;d.setPointerCapture(e.pointerId);val(e);});
  document.addEventListener('pointermove',e=>{if(DJD&&$('#price'))val(e,true);});
  ['pointerup','pointercancel'].forEach(t=>document.addEventListener(t,()=>{DJD=false;}));}
document.addEventListener('click',e=>{const b=e.target.closest&&e.target.closest('.djb');if(b){djSet((+$('#price').value||0)+ +b.dataset.dj);play('pop');}});
document.addEventListener('input',e=>{if(e.target.id==='price')djDraw();});
document.addEventListener('change',e=>{if(e.target.id==='price')djSet();});
document.addEventListener('keydown',e=>{if(e.target.id==='price'&&e.key==='Enter'&&!e.repeat){e.preventDefault();ACT.offer();}});
/* keep the run when a new version of the page loads */
const hot=window.claude?.hot;
hot?.snapshot?.(()=>({S,uid}));
const start=d=>{d=d&&d.S?d:loadGame();if(d){S=d.S;uid=d.uid;oldTalk(S.customer);S.parts.forEach(p=>p.hidden=false);setTimeout(()=>{if(S.pack&&S.phase!=='intro')openPack();else if(S.story&&S.story.length&&S.phase!=='ending')tellStory();},0);S.moods=S.moods||{};S.acts=S.acts||{};S.book=S.book||{};if(!S.crates)genCrates();S.tips=S.tips||{};if(S.stats&&S.stats.sold)S.tips.p_beat=true;if(S.week>1)S.tips.p_hop=S.tips.p_switch=true; /* older saves: you already know these games */render();if(S.phase==='intro')intro();}else newGame();};
/* ---------- ?lab: the mechanics lab ----------
   Every scenario builds a fresh state and then goes through the real actions (mount, toHaggle, bStart ...),
   so what you test here is exactly the game's code. Week, set quality and batteries are chosen in the menu. */
const LABS=[['kunde','🛞 Ganzer Kunde','Ankunft, Felge montieren, Beat, Sprüche, Preis'],['beat','🎵 Hydraulik-Beat','Satz ist montiert, der Beat wartet'],
  ['talk','💬 Sprüche-Battle','Der Kunde fragt, deine Karten antworten'],['preis','💵 Feilschen','Nur der Preis-Schieber'],
  ['kiste','📦 Kiste öffnen','Eine Jumbo-Kiste: 5 Teile, du nimmst 2'],['bank','🔧 Werkbank','Viele Teile: Satz bauen, polieren, zerlegen'],
  ['abend','🌙 Abend','Crew buchen, Batterien, Schrottplatz'],['bounce','🏆 Bounce-Off komplett','Hüpfen, Nachtanzen, Urteil'],
  ['hop','⬆️ Nur Hüpfen','Runde 1 gegen Sterling'],['switch','🕹️ Nur Nachtanzen','Moves merken, dann im Takt']];
const LABO={k:null,week:1,q:2,batt:0,vip:0,ueb:0,tab:'mech',flow:false,at:0,path:{rent:'ok',c1:'l',hai:'no',c2:'w',haus:'y'}};
/* story tab: every scene and ending, played with the real scene code (SEEN is cleared so it plays in full, typing and all) */
const LSTORY=[['intro','📜 Akt 1: Die Mahnung','Der Anfang: Pops, die Mahnung, die Currywurst'],['cup','🏆 Akt 2: Der Pimp-Cup','Freitag vor dem ersten Bounce-Off'],
  ['hai','🦈 Akt 3: Cup verloren','Woche 2: höhere Miete, Sterling prahlt, das Angebot'],['haiw','🦈 Akt 3: Cup gewonnen','Der Cup ist daheim, Sterling ist beleidigt'],
  ['raid','🚓 Samstagnacht: Die Razzia','Woche 2, nach dem Sieg'],['retry','🔁 Sterling hat Mitleid: Revanche','Woche 2, Cup zum ersten Mal verloren'],['race','🏁 Akt 4: Cup gerade geholt','Woche 3, Montag: der Wettlauf'],['racew','🏁 Akt 4: Cup verteidigt','Dieselbe Szene nach zwei Siegen'],
  ['nightok','🌙 Montagnacht: Geld reicht','Der Abend, an dem sich alles entscheidet'],['nightno','🌙 Montagnacht: Geld fehlt','Sterling ist schneller'],['house','🏠 Ende: Das Haus gehört euch','Das gute Ende'],
  ['mahn','💸 Freitag: Miete reicht nicht','Sterling ruft an, Tante Gisela hilft'],['mahn2','💸 Freitag: Giselas Geld zurück','Woche 2: Miete plus Kredit'],['v1w','🏅 Urteil: Cup gewonnen','Woche 1, Samstag'],['v1l','🏅 Urteil: Cup verloren','Woche 1, Samstag'],
  ['v2w','🏅 Urteil: Pflicht-Cup gewonnen','Woche 2, Samstag'],['v2l','🏅 Urteil: Pflicht-Cup verloren','Woche 2: Sterling kommt rüber'],['reeve','🔧 Abend vor der Revanche','Bauen, Batterien, Crew'],['reb','🔁 Sonntag: Revanche','Startbild mit „Letzte Chance“'],['v3l','🏅 Urteil: Revanche verloren','Danach: Respekt 0'],
  ['claim','📢 Reklamation','Ein Kunde will Geld zurück'],['call','📞 Sterling anrufen','Der Knopf am Abend, ab Woche 2'],['sell','🖊️ Ende: Unterschrieben','Würde: 0'],['broke','💸 Ende: Pleite','Miete nicht bezahlt'],['noresp','🤡 Ende: Respekt 0','Cup in Woche 2 verloren'],['lost','🧳 Ende: Sterling war schneller','Wettlauf verloren']];
function labStory(k,P){SEEN.clear();P=P||{};const race=(cash,streak)=>{S.cup='you';S.cupStreak=streak||1;S.week=3;S.day=0;S.phase='morning';S.raid={take:1250,left:2350};S.house={price:2950,w:3};S.cash=cash;S.haiMet=S.haiNo=true;S.retry=P.c2==='r';render();};
  const at=(week,day,phase,o)=>{Object.assign(S,{week,day:Math.min(day,4),phase,haiMet:week>1,haiNo:week>1,acts:{cup:true}},o);};
  const won1=P.c1==='w',streak=P.c1==='w'&&P.c2==='w'?2:1;
  /* the real verdict: only the result of the two minigames is given */
  const verd=(week,win,o)=>{at(week,5,'bounce',{rentW:week,batt:week-1,...o});const B=S.bounce=newBounce();B.countered=true;Object.assign(B,win?{best:92,correct:B.combo.length,free:8}:{best:14,correct:1,free:0});bVerdict();};
  if(k==='intro'){S.day=0;S.cash=300;S.respekt=0;S.phase='intro';render();intro();}
  else if(k==='mahn'){at(1,4,'evening',{cash:130,today:{sold:1,earned:90}});render();ACT.rent();}
  else if(k==='rent1'){at(1,4,'evening',{cash:600,today:{sold:2,earned:310}});render();}
  else if(k==='rent2'||k==='mahn2'){at(2,4,'evening',{cash:3850,cup:won1?'you':'rival',cupStreak:won1?1:0,batt:1,today:{sold:3,earned:640}});if(k==='mahn2'||P.rent==='gis'){S.loanUsed=true;S.loan=160;S.loanWeek=2;}render();}
  else if(k==='cup'){at(1,4,'evening',{cash:350,rentW:1,acts:{}});render();actCup(()=>{if(LABO.flow)flowGo(1);else{S.acts.cup=true;ACT.toBounce();}});}
  else if(k==='v1w'||k==='v1l')verd(1,k==='v1w',{cash:300,cup:'rival'});
  else if(k==='v2w'||k==='v2l')verd(2,k==='v2w',{cash:3100,cup:won1?'you':'rival',cupStreak:won1?1:0});
  else if(k==='v3w'||k==='v3l')verd(2,k==='v3w',{cash:3100,cup:'rival',cupStreak:0,retry:true});
  else if(k==='hai'||k==='haiw'){const w=k==='haiw';at(2,0,'morning',{cash:w?550:300,cup:w?'you':'rival',cupStreak:w?1:0,haiNo:false});render();hai();}
  else if(k==='retry'||k==='reeve'){at(2,4,'evening',{cash:3100,rentW:2,cup:'rival',batt:1,retry:true});say('pops','Er bringt seine OMA mit, Kind. Wir dürfen nicht verlieren.');render();if(k==='retry')actRetry();}
  else if(k==='reb'){at(2,5,'bounce',{cash:3100,rentW:2,cup:'rival',batt:1,retry:true});S.bounce=newBounce();render();}
  else if(k==='claim'){at(1,2,'morning',{claimNews:[{name:'Dieter',f:'dieter',back:140}]});render();showClaims();}
  else if(k==='call'){at(2,1,'evening',{});render();ACT.haiCall();}
  else if(k==='raid'){race(2350,streak);actRaid();}else if(k==='race'||k==='racew'){race(2350,k==='racew'?2:1);actRace();}
  else if(k==='nightok'||k==='nightno'){race(k==='nightok'?3120:2710);S.phase='evening';S.today={sold:3,earned:k==='nightok'?770:360};render();}
  else if(k==='house'){race(3120);buyHouse();}else if(k==='lost'){race(2710);lostHouse();}
  else if(k==='noresp'){at(2,5,'bounce',{cash:3100,cup:'rival',retry:true});noRespect();}
  else if(k==='sell'){at(2,0,'morning',{cash:won1?550:300,cup:won1?'you':'rival'});sellOut();}
  else if(k==='broke'){at(1,4,'evening',{cash:130});bankrupt();}}
/* ---------- lab: the story as a timeline ----------
   flowSteps() lists every story moment of one way through the game, in the order the real rules give (newWeek, endWeek, raid, rematch).
   [key, week, when, title, why it comes now, selector of the game button that moves on]; key null = a stretch without story. */
const FLOWP=[['rent','Miete Woche 1',[['ok','bezahlt'],['gis','Gisela hilft'],['broke','pleite']]],['c1','Cup Woche 1',[['l','verloren'],['w','gewonnen']]],['hai','Sterlings Angebot',[['no','abgelehnt'],['sell','unterschrieben']]],
  ['c2','Cup Woche 2',[['w','gewonnen'],['r','Revanche gewonnen'],['l','2× verloren']]],['haus','Wettlauf ums Haus',[['y','geschafft'],['n','verpasst']]]];
/* choices that this way never reaches */
const flowOff=k=>{const P=LABO.path,o=['rent','c1','hai','c2','haus'],i=o.indexOf(k);return P.rent==='broke'&&i>0||P.hai==='sell'&&i>2||P.c2==='l'&&i>3;};
function flowSteps(){const P=LABO.path,L=[],add=(...a)=>L.push(a),R='[data-act=restart]';
  add('intro',1,'Montag, morgens','Akt 1: Die Mahnung','Spielstart','[data-mb="0"]');
  add(null,1,'Mo bis Fr','5 Tage Kunden, Kisten und Basteln. Keine Story.');
  if(P.rent==='ok')add('rent1',1,'Freitag, abends','Miete: '+money(rentOf(1)),'Jeden Freitag. Ohne Miete kein Bounce-Off','[data-act=toBounce]');
  else add('mahn',1,'Freitag, abends','Miete reicht nicht: Sterling ruft an','Nur wenn das Geld fehlt. Gisela hilft einmal pro Spiel','[data-act=toBounce]');
  if(P.rent==='broke'){add('broke',1,'Freitag, abends','Ende: Pleite, aber mit Würde','„Mit Würde untergehen“ gewählt',R);return L;}
  add('cup',1,'Freitag, abends','Akt 2: Der Pimp-Cup','Klick auf „Auf zum Bounce-Off!“, nur beim ersten Mal');
  add(null,1,'Samstag','Bounce-Off spielen: Hüpfen und Nachtanzen');
  add(P.c1==='w'?'v1w':'v1l',1,'Samstag','Urteil: Cup '+(P.c1==='w'?'gewonnen':'verloren'),'Nach dem Nachtanzen','[data-act=newWeek]');
  add(P.c1==='w'?'haiw':'hai',2,'Montag, morgens','Akt 3: Sterling Lux, höhere Miete, das Angebot',P.c1==='w'?'Beginnt mit dem Cup daheim, dann platzt Sterling rein':'Immer am Montag von Woche 2');
  if(P.hai==='sell'){add('sell',2,'Montag, morgens','Ende: Würde 0','„Unterschreiben“ gewählt',R);return L;}
  add(null,2,'Mo bis Fr','5 Tage Kunden. Neu: Chrome-Chain drückt die Preise. Keine Story.');
  add('rent2',2,'Freitag, abends','Miete: '+money(rentOf(2))+(P.rent==='gis'?' + Gisela 160 $':''),'Jeden Freitag','[data-act=toBounce]');
  add(null,2,'Samstag','Bounce-Off spielen. Diesmal ist es Pflicht.');
  add(P.c2==='w'?'v2w':'v2l',2,'Samstag','Urteil: Pflicht-Cup '+(P.c2==='w'?'gewonnen':'verloren'),'Nach dem Nachtanzen','[data-act=newWeek]');
  if(P.c2!=='w'){add('retry',2,'Samstagnacht','Sterling hat Mitleid: Revanche','Pflicht-Cup zum ersten Mal verloren');
    add('reeve',2,'Samstagnacht','Werkstatt vor der Revanche','Noch ein Abend zum Bauen','[data-act=toBounce]');
    add('reb',2,'Sonntag','Revanche: Letzte Chance','Klick auf „Auf zur Revanche!“','[data-act=bStart]');
    add(P.c2==='r'?'v3w':'v3l',2,'Sonntag','Urteil: Revanche '+(P.c2==='r'?'gewonnen':'verloren'),'Nach dem Nachtanzen','[data-act=newWeek]');}
  if(P.c2==='l'){add('noresp',2,'Sonntag','Ende: Respekt 0','Zweimal verloren',R);return L;}
  add('raid',2,P.c2==='r'?'Sonntagnacht':'Samstagnacht','Die Razzia','Nach dem gewonnenen Pflicht-Cup. Nimmt so viel, dass das Haus knapp wird');
  add(P.c1==='w'&&P.c2==='w'?'racew':'race',3,'Montag, morgens','Akt 4: Wettlauf ums Haus','Direkt nach der Razzia');
  add(null,3,'Montag','Ein einziger Tag Kunden. Das Haus muss heute bezahlt werden.');
  const y=P.haus==='y';add(y?'nightok':'nightno',3,'Montagnacht','Wer kauft das Haus?','Nach dem letzten Kunden',y?'[data-act=house]':'[data-act=giveUp]');
  add(y?'house':'lost',3,'Montag, Mitternacht',y?'Akt 5: Das Haus gehört euch':'Ende: Sterling war schneller',y?'Genug Geld in der Kasse':'Geld hat gefehlt',R);return L;}
const flowPlay=()=>flowSteps().filter(x=>x[0]);
function flowGo(d){const L=flowPlay(),n=LABO.at+d;if(n>=L.length||n<0){labMenu();return;}LABO.at=n;LABO.flow=true;labBase();S.acts={};labStory(L[n][0],LABO.path);labBar();}
/* the game's own "go on" button of a step moves the timeline on; every other button works as in the game */
document.addEventListener('click',e=>{if(!LAB||!LABO.flow||!e.target.closest)return;const x=flowPlay()[LABO.at];if(x&&x[5]&&e.target.closest(x[5])&&!e.target.closest('#labbar,#labmenu')){e.stopPropagation();e.preventDefault();flowGo(1);}
  else if(e.target.closest('#stage [data-act=restart]')){e.stopPropagation();labMenu();}},true); /* an ending you reached by another choice: back to the timeline, no new game */
function flowHTML(){const P=LABO.path,L=flowSteps();let w=0,n=-1;
  return `<p class="muted">So kommt die Story im Spiel, Tag für Tag. Wähl deinen Weg und klick dich durch: <b>die Knöpfe in den Szenen führen weiter</b>, oder „Weiter ▶“ unten.</p>
    ${FLOWP.map(([k,l,o])=>`<div class="lab-opt${flowOff(k)?' off':''}"><span>${l}</span>${o.map(([v,t])=>`<button data-lp="${k}" data-v="${v}" class="${P[k]===v?'on':''}" ${flowOff(k)?'disabled':''}>${t}</button>`).join('')}</div>`).join('')}
    <div class="row" style="margin:12px 0"><button class="go" data-lf="0">▶ Von Anfang an</button></div>
    <div class="flow">${L.map(([k,wk,when,t,why])=>{const h=wk!==w?`<h3>Woche ${wk}</h3>`:'';w=wk;if(!k)return h+`<div class="fl-gap"><b>${when}:</b> ${t}</div>`;n++;
      return h+`<button class="fl-step${LABO.flow&&n===LABO.at?' on':''}" data-lf="${n}"><i>${n+1}</i><span><em>${when}</em><b>${t}</b><small>${why}</small></span></button>`;}).join('')}</div>`;}
function labSet(w,q){const p={};SK.forEach(k=>{const v=w?{stern:w.stern,lippe:w.lippe||null,cap:w.spinner?'Spinner':null,finish:w.finish,size:w.size}[k]:null;p[k]=mkPart(k,v||null,q,false);});return {id:uid++,parts:p};}
function labBase(){const tips=S&&S.tips||{};LEARN.forEach(k=>delete tips['p_'+k]);PRAC=null;uid=1;token++;keyAct=null;$('#modal').hidden=true;
  S={rv:2,cash:3000,respekt:5,week:LABO.week,day:1,phase:'evening',served:1, /* scenarios switch to their own phase */parts:[],sets:[],boxes:[],market:[],crew:{},book:{},customer:null,sel:{},moods:{},
     haiMet:true,haiNo:false,cup:'rival',batt:LABO.batt,today:{sold:0,earned:0},stats:{sold:0,earned:0},bubbles:{},bounce:null,ending:null,acts:{cup:true,race:true},tips};
  SK.forEach(k=>{for(let i=0;i<3;i++)S.parts.push(mkPart(k,null,rollTier(.1),false));});
  S.sets.push(labSet(null,LABO.q));genMarket();VIEW='scene';}
function labRun(k){LABO.k=k;LABO.flow=false;labBase();const q=LABO.q;
  if(k.startsWith('s:')){S.acts={};S.haiMet=false;render();labStory(k.slice(2));labBar();return;}
  if(['kunde','beat','talk','preis'].includes(k)){S.phase='customer';const c=S.customer=genCustomer(!!LABO.vip);if(!c.vip)c.purse=Math.min(c.purse,q);const set=labSet(c.wish,Math.max(q,minQ(c)));S.sets.unshift(set);render();
    if(k!=='kunde')ACT.mount(set.id);
    if(k==='talk'||k==='preis'){c.max=r10(c.base);c.spinRes='🧪 Lab: Beat übersprungen.';c.step='spin';ACT.toHaggle();}
    if(k==='preis')talkDone(c);}
  else if(k==='kiste'){S.phase='evening';S.day=1;const K=PACKS.jumbo;S.pack={title:'Lab: Jumbo-Kiste',kind:'jumbo',take:K.take,open:[],pick:[],parts:crateSlots(K.n).map(sl=>mkPart(sl,null,rollTier(K.shift,K.leg),false))};render();openPack();}
  else if(k==='bank'){S.phase='evening';S.day=1;render();ACT.ebuild();}
  else if(k==='abend'){S.phase='evening';S.day=1;render();}
  else{S.phase='bounce';S.day=5;S.rentW=S.week;S.bounce=newBounce();render();
    if(k==='hop')ACT.bStart();if(k==='switch'){S.bounce.state='switch';render();}}
  labBar();saveGame();}
function labTune(){let t=$('#labtune');const show=LABO.k==='beat'||LABO.k==='kunde';if(!show){t&&t.remove();return;}
  if(!t){t=document.createElement('div');t.id='labtune';document.body.appendChild(t);
    t.addEventListener('input',e=>{const k=e.target.dataset.tk;if(!k)return;TUNE[k]=+e.target.value;store.set('felgen-tune',JSON.stringify(TUNE));t.querySelector(`[data-tv="${k}"]`).textContent=fmt(k);});
    t.addEventListener('click',e=>{const b=e.target.closest('button');if(!b)return;if(b.dataset.t==='reset'){Object.assign(TUNE,TUNE0);store.set('felgen-tune','{}');labTune();}
      else if(b.dataset.t==='copy'){const j=JSON.stringify(TUNE);navigator.clipboard&&navigator.clipboard.writeText(j);b.textContent='Kopiert ✓';}});}
  const R_=[['bpm','Tempo (BPM)',70,120,1],['hold','Pose hält (Anteil vom Schlag)',.2,.9,.01],['drums','Schlagzeug',0,2,.05],['bass','Bass',0,2,.05],['lead','Melodie (Pfeifen)',0,2,.05],['pads','Deine Tasten-Sounds',0,2,.05]];
  var fmt=k=>k==='bpm'?TUNE.bpm:k==='hold'?Math.round(TUNE.hold*60000/TUNE.bpm)+' ms':Math.round(TUNE[k]*100)+' %';
  t.innerHTML=`<b>🎛️ Beat-Regler</b><span class="muted"> · gilt ab „↻ Nochmal“</span>${R_.map(([k,l,a,b,st])=>`<label>${l} <span data-tv="${k}">${fmt(k)}</span><input type="range" min="${a}" max="${b}" step="${st}" value="${TUNE[k]}" data-tk="${k}"></label>`).join('')}<div class="row" style="gap:6px"><button class="sm" data-t="copy">Werte kopieren</button><button class="sm ghost" data-t="reset">Standard</button></div>`;}
function labBar(){labTune();let b=$('#labbar');if(!b){b=document.createElement('div');b.id='labbar';document.body.appendChild(b);
    b.addEventListener('click',e=>{const t=e.target.closest('button');if(!t)return;const l=t.dataset.l;if(l==='again')LABO.flow?flowGo(0):labRun(LABO.k);else if(l==='prev')flowGo(-1);else if(l==='next')flowGo(1);else labMenu();});}
  document.body.classList.toggle('labflow',LABO.flow);if(LABO.flow){const L=flowPlay(),x=L[LABO.at];b.innerHTML=`<span class="fl-now"><b>${LABO.at+1}/${L.length} · Woche ${x[1]} · ${x[2]}</b><small>${x[3]}</small></span><button data-l="prev" ${LABO.at?'':'disabled'}>◀</button><button data-l="again">↻</button><button class="go" data-l="next">${LABO.at<L.length-1?'Weiter ▶':'Fertig'}</button><button data-l="menu">🗓️ Ablauf</button>`;return;}
  const it=LABS.find(x=>x[0]===LABO.k)||LSTORY.map(([a,b])=>['s:'+a,b]).find(x=>x[0]===LABO.k);b.innerHTML=`🧪 <b>Lab</b>${it?` · ${it[1]}`:''} <button data-l="again" ${it?'':'disabled'}>↻ Nochmal</button><button data-l="menu">☰ Menü</button>`;}
function labMenu(){let m=$('#labmenu');if(!m){m=document.createElement('div');m.id='labmenu';document.body.appendChild(m);
    m.addEventListener('click',e=>{const t=e.target.closest('[data-lk]');if(t){m.hidden=true;labRun(t.dataset.lk);return;}const f=e.target.closest('[data-lf]');if(f){m.hidden=true;LABO.at=+f.dataset.lf;flowGo(0);return;}const pb=e.target.closest('[data-lp]');if(pb){LABO.path[pb.dataset.lp]=pb.dataset.v;LABO.at=0;LABO.flow=false;labMenu();return;}const o=e.target.closest('[data-lo]');if(o){LABO[o.dataset.lo]=+o.dataset.v;labMenu();}const tb=e.target.closest('[data-ltab]');if(tb){LABO.tab=tb.dataset.ltab;labMenu();}});}
  const opt=(key,vals)=>vals.map(([v,l])=>`<button data-lo="${key}" data-v="${v}" class="${LABO[key]===v?'on':''}">${l}</button>`).join('');
  const tabs=`<div class="lab-tabs"><button data-ltab="mech" class="${LABO.tab==='mech'?'on':''}">🎮 Mechaniken</button><button data-ltab="story" class="${LABO.tab==='story'?'on':''}">📜 Story & Dialoge</button><button data-ltab="flow" class="${LABO.tab==='flow'?'on':''}">🗓️ Ablauf</button></div>`;
  m.hidden=false;m.innerHTML=`<div class="lab-in"><h2>🧪 Labor</h2>${tabs}${LABO.tab==='flow'?flowHTML():LABO.tab==='story'?`<p class="muted">Jede Szene und jedes Ende, genau wie im Spiel: mit Tipp-Effekt und Gesichtern. Tippen = schneller, „Nochmal“ spielt sie neu.</p>
    <div class="lab-grid">${LSTORY.map(([k,t,d])=>`<button class="lab-card" data-lk="s:${k}"><b>${t}</b><span>${d}</span></button>`).join('')}</div>`:`<p class="muted">Jede Mechanik einzeln, genau wie im Spiel. Ausprobieren, „Nochmal“, Meinung bilden. Dein echter Spielstand bleibt unberührt.</p>
    <div class="lab-opt"><span>Woche</span>${opt('week',[1,2,3,4,5].map(v=>[v,v]))}</div>
    <div class="lab-opt"><span>Dein Satz</span>${opt('q',TIERS.map((t,i)=>[i,t]))}</div>
    <div class="lab-opt"><span>Batterien</span>${opt('batt',BATT.map((x,i)=>[i,x.n]))}</div>
    <div class="lab-opt"><span>Kunde</span>${opt('vip',[[0,'normal'],[1,'VIP']])}</div>
    <div class="lab-opt"><span>Übung vorher</span>${opt('ueb',[[0,'aus'],[1,'wie beim ersten Mal']])}</div>
    <div class="lab-grid">${LABS.map(([k,t,d])=>`<button class="lab-card" data-lk="${k}"><b>${t}</b><span>${d}</span></button>`).join('')}</div>`}
    <p class="muted"><a href="./">← Zurück zum richtigen Spiel</a></p></div>`;}
const labStart=()=>{labBase();render();labBar();labMenu();};
if(!TEXT)iconize(); /* our own icons instead of emojis */
/* ---------- main menu ----------
   Shown before any game is loaded. A hot reload (d.S) and the bots go straight into the game.
   It only reads the save; nothing is overwritten before "Neues Spiel" is confirmed. */
const titleSave=()=>{const d=loadGame();return d&&d.S.phase!=='intro'?d.S:null;}; /* still in the first scene = nothing to lose yet */
let TWAIT=false; /* browsers block sound before the first tap: true while the menu music waits for it */
document.addEventListener('click',()=>{if(TWAIT){TWAIT=false;if(TITLE)titleSound();}}); /* runs after the button's own action */
function titleSound(){const b=$('#title .t-snd');if(b)b.innerHTML=`${TWAIT&&MUS.on&&SND.on?'<span class="t-tap">Tippen für Musik</span>':''}<button data-act="snd" class="ghost ${SND.on?'':'off'}" title="Ton ${SND.on?'aus':'an'}">🔊</button><button data-act="mus" class="ghost ${MUS.on&&SND.on?'':'off'}" title="Musik ${MUS.on&&SND.on?'aus':'an'}">🎵</button>`;}
function titleOpen(){TITLE=true;const g=titleSave(),over=g&&g.phase==='ending';
  const day=g&&(g.phase==='bounce'?'Samstag':DAYS[g.day]||'Samstag');
  const go=g?`<button class="${over?'ghost':'go'} t-main" data-act="tgo"><span>${over?'Letztes Ende ansehen':'Weiterspielen'}</span>${over?'':`<small>Woche ${g.week} · ${day} · ${money(g.cash)}</small>`}</button>`:'';
  const nw=`<button class="${g&&!over?'':'go'} t-main" data-act="tnew"><span>${g?'Neues Spiel':'Spiel starten'}</span></button>`;
  const el=document.createElement('div');el.id='title';
  el.innerHTML=`<div class="t-snd"></div><div class="t-in"><h1>FELGEN-<br>TRADER</h1><p class="t-sub">Felgen. Familie. Würde.</p>
    <div class="t-btns">${over?nw+go:go+nw}<div class="t-more"><button class="ghost" data-act="help">So geht’s</button><button class="ghost" data-act="lab">Minispiele</button><button class="ghost" data-act="fb">Feedback</button><button class="ghost" data-act="credits">Credits</button></div></div></div>
    <div class="t-road"><img class="t-pops" src="${figSrc('pops','laugh')}" alt=""><div class="t-car">${carArt('og',4,PARTYRIM,'tcar','lila')}</div><img class="t-spin" src="${figSrc('spin','hyped')}" alt=""></div>`;
  document.body.appendChild(el);TWAIT=true;titleSound();musicStart(musicFor()); /* some browsers allow it right away */
  if(MUS.el)MUS.el.addEventListener('playing',()=>{if(TWAIT&&!navigator.userActivation?.hasBeenActive){TWAIT=false;titleSound();}});}
function titlePlay(fresh){if(!TITLE)return; /* a double click starts only one game */
  const run=()=>{if(!TITLE)return;TITLE=false;$('#title').remove();if(fresh)newGame();else start();};
  const g=fresh&&titleSave(); /* read again: another tab may have played on meanwhile */
  if(g&&g.phase!=='ending')modal(`<h2>Neues Spiel?</h2><p>Dein Spielstand (Woche ${g.week}, ${money(g.cash)}) wird überschrieben.</p>`,[{label:'Ja, neu anfangen',cls:'bad',fn:run},{label:'Abbrechen',cls:'ghost'}]);
  else run();}
const boot=d=>{if(BOT||d&&d.S)start(d);else titleOpen();};
if(LAB)labStart();else hot?.ready?hot.ready(boot):boot(hot?.data??{});

document.addEventListener('pointerover',e=>{if(e.pointerType!=='mouse')return;const h=e.target.closest('#hud [data-act=hud]');if(!h)return;const t=$('#hudtip');if(t&&t.dataset.k===h.dataset.id)return;ACT.hud(h.dataset.id);});
document.addEventListener('pointerout',e=>{if(e.pointerType!=='mouse')return;const h=e.target.closest('#hud [data-act=hud]');if(h&&!h.contains(e.relatedTarget))$('#hudtip')?.remove();});
/* ---------- ?text: TXT, the game as text for strategy tests ----------
   await TXT.view()        -> the screen as text, actions numbered [1] [2] ...
   await TXT.do(3)         -> press action 3 (or a word from its label, or 'preis 180'), returns the next screen
   await TXT.newGame(seed) -> fresh run in this slot; TXT.run(strategy,{games}) plays many runs with a JS function.
   Same buttons and rules as a player: every action goes through the normal click handler. */
if(TEXT){
  const META=new Set(['help','hud','credits','abspann','fb','mus','snd','qh','hp','pv','restart','lab','menu']); /* lab leaves the page */
  const vis=el=>el.checkVisibility?el.checkVisibility({visibilityProperty:true,opacityProperty:true}):!!el.getClientRects().length; /* opacity too: crate cards wait see-through until they are revealed */
  const one=t=>(t||'').replace(/\s+/g,' ').trim();
  const block=t=>(t||'').split('\n').map(x=>x.replace(/[ \t]+/g,' ').trim()).filter(Boolean).join('\n');
  const yieldNow=()=>new Promise(r=>{const c=new MessageChannel();c.port1.onmessage=()=>r();c.port2.postMessage(0);});
  const price=()=>{const p=$('#price');return p&&vis(p)?p:null;};
  const acts=()=>{const m=$('#modal');
    const els=!m.hidden?[...m.querySelectorAll('[data-mb],[data-act]')]:[...document.querySelectorAll('#hud [data-act],#stage [data-act],#stage #bgo,#bench [data-act],#left [data-act],#right [data-act]')];
    return els.filter(el=>vis(el)&&!el.disabled&&(!META.has(el.dataset.act)||(S.phase==='ending'&&el.closest('#stage')))).map(el=>({el,label:lab(el)}));}; /* end screen: Abspann / Nochmal are the only ways on */
  /* a bare "Kaufen" says nothing: add the text of the card around it (the nearest parent with text of its own, not just more buttons) */
  const lab=el=>{const own=one(el.innerText||el.title||el.dataset.act);let p=el.parentElement;
    for(let i=0;i<4&&p&&!/^(stage|bench|left|right|mbox|hud)$/.test(p.id);i++,p=p.parentElement){let t=one(p.innerText);p.querySelectorAll('button,[data-act]').forEach(b=>{const bt=one(b.innerText);if(bt)t=t.replace(bt,'');});t=one(t);if(t.length>=3)return t.length<110?`${own} ‹${t}›`:own;} /* longer = a whole panel, not a card */
    return own.slice(0,160);};
  const sig=()=>acts().map(a=>a.label).join('|')+(price()?'|P':'');
  /* run the clock until the game waits for the player again: no mini-game frame pending and the same actions for 1.5 s */
  /* fast mode: between clock steps only let promises run (a microtask); hand the page back to the browser once per 200 ms of real time
     (each hand-back can be slowed down by the browser when nobody touches the page, so fewer is faster).
     A real yield per step let the browser paint every mini-game frame, which made a 6-week bot run take minutes. */
  let lastYield=0;const step=async()=>{if(VC.real.now()-lastYield>200){await yieldNow();lastYield=VC.real.now();}else await null;};
  const settle=async()=>{let last='',same=0;const r0=VC.real.now();for(let t=0;t<240000&&VC.real.now()-r0<8000;t+=50){ /* backstop: never more than 8 s real time per step */VC.advance(50);await step();
      if(t%250!==200)continue; /* reading the screen is the slow part: look every 250 ms of game time */
      if(VC.busy()||(S.pack&&S.pack.open.length<S.pack.parts.length)){same=0;last='';continue;} /* a mini-game frame is pending or a crate still turns its cards: not waiting yet, skip the read */
      const s=sig();
      if(s&&s===last){if((same+=250)>=1500)return;}else same=0;last=s;}};
  /* what you own, on every screen (the same things the Werkbank, Lager and crew panel show) */
  const pt=p=>`${p.v} (${TIERS[p.tier]})`;
  const setTxt=st=>SK.map(k=>pt(st.parts[k])).join(' / ');
  const inv=()=>{const by={};S.parts.forEach(p=>(by[p.slot]=by[p.slot]||[]).push(pt(p)));
    const crew=Object.keys(CREW).filter(k=>S.crew[k]).map(k=>CREW[k].role);
    return ['-- Besitz --',`Geld ${money(S.cash)} · Respekt ${S.respekt} · Woche ${S.week}, ${S.phase==='bounce'?'Samstag':DAYS[S.day]||S.day} · Batterien ${BATT[S.batt]?BATT[S.batt].n:'?'} · Pokal: ${S.cup==='you'?'deiner':'Sterling'}${S.loan?' · Gisela-Kredit offen':''}`,
      'Teile: '+(SK.map(k=>`${SLOTS[k][0]}: ${(by[k]||[]).join(', ')||'–'}`).join(' | ')),
      'Fertige Sätze im Lager: '+(S.sets.length?S.sets.map(setTxt).join(' || '):'keine'),
      'Altsätze im Lager: '+((S.boxes||[]).length||'keine'),'Crew: '+(crew.join(', ')||'niemand')].join('\n');};
  const view=full=>{const m=$('#modal'),out=['== '+one($('#hud').innerText).replace(/ 🔊.*$/,''),inv()];
    if(!m.hidden)out.push('-- Fenster --',block($('#mbox').innerText));
    else{if(full)out.push('-- Links --',block($('#left').innerText));out.push('-- Bühne --',block($('#stage').innerText));
      const b=$('#bench');if(b&&vis(b)&&b.innerText.trim())out.push('-- Werkbank --',block(b.innerText));
      if(full)out.push('-- Rechts --',block($('#right').innerText));}
    out.push('-- Aktionen --',...acts().map((a,i)=>`[${i+1}] ${a.label}`));
    const p=price();if(p)out.push(`[preis N] Preis-Regler ${p.min}–${p.max} $, steht auf ${p.value} $ (Schritte von ${p.step})`);
    if(S.phase==='ending')out.push('== SPIELENDE: '+one(S.ending&&S.ending.title));
    return out.join('\n');};
  const act=async x=>{const s=String(x).trim();let m=s.match(/^preis\s+(\d+)$/i);
    if(m){const p=price();if(!p)return 'Kein Preis-Regler zu sehen.\n'+view();p.value=m[1];p.dispatchEvent(new Event('input',{bubbles:true}));await settle();return view();}
    const A=acts(),w=s.toLowerCase(),a=/^\d+$/.test(s)?A[+s-1]:(A.find(o=>o.label.toLowerCase().startsWith(w))||A.find(o=>o.label.toLowerCase().includes(w))); /* a label that starts with the word wins */
    if(!a)return `Keine Aktion "${s}".\n`+view();
    a.el.click();await settle();return view();};
  /* for algorithms: press a visible, enabled button by its data-act (and data-id), like a click */
  const press=async(a,id)=>{const el=[...document.querySelectorAll(`[data-act="${a}"]`)].find(e=>vis(e)&&!e.disabled&&(id==null||e.dataset.id===String(id)));if(!el)return null;el.click();await settle();return view();};
  window.TXT={view:async()=>{await settle();return view(true);},press,wish:()=>S.customer?wishSlots(S.customer.wish):{},minQ:()=>minQ(S.customer),rentNow:()=>rent(),costMult:()=>costMult(),bal:BAL, /* do() answers with the short screen (no side panels) to keep it cheap */do:act,actions:()=>acts().map(a=>a.label),hasPrice:()=>!!price(),
    get S(){return S;},
    newGame:async seed=>{if(seed!=null)VC.seed(seed);store.del?store.del(SAVE):localStorage.removeItem(SAVE);$('#modal').hidden=true;newGame();await settle();return view();},
    /* strategy(ctx) gets {view, actions, hasPrice, S} and returns an action (number, word or 'preis N'). Returns one summary row per run. */
    async run(strategy,{games=5,seed=1,maxSteps=4000,maxWeek=8}={}){const res=[];
      for(let g=0;g<games;g++){await this.newGame(seed+g);const weeks=[];let wk=S.week,steps=0,friCash=null;
        while(S.phase!=='ending'&&S.week<=maxWeek&&steps++<maxSteps){
          if(S.day===4&&S.phase==='evening')friCash=S.cash; /* Friday evening, before rent */
          const v=view(),A=this.actions();if(!A.length&&!price()){await settle();if(!this.actions().length&&!price())break;continue;}
          const ch=await strategy({view:v,actions:A,hasPrice:!!price(),S});if(ch==='stop')break;
          if(ch&&typeof ch==='object'){if(await press(ch.act,ch.id)==null){await settle();}}else await act(ch);
          if(S.week!==wk){weeks.push({week:wk,cashFri:friCash});wk=S.week;friCash=null;}}
        res.push({seed:seed+g,steps,earned:Math.round(S.stats.earned||0),sold:S.stats.sold||0,ending:S.phase==='ending'?one(S.ending.title):'(läuft noch)',week:S.week,day:S.day,cash:Math.round(S.cash),respekt:S.respekt,weeks});}
      return res;}};
}
/* Dev only: expose the game state to the browser console (handy for testing). Not in the built game. */
if(import.meta.env.DEV){Object.defineProperty(window,'S',{get:()=>S,set:v=>{S=v;},configurable:true});
  Object.assign(window,{ACT,labRun,BK,SK,PACKS,carArt,render,renderAll,openPack,credits,hai,deal,mkPart,genCustomer,todaysOrders,scene,modal,$,SLOTS,isSure,askFits,talkProf,talkBusy:()=>TALKBUSY});}
