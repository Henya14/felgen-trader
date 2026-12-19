/* Our own comic icons instead of emojis: thick ink outline, flat colours from the game.
   The texts keep their emojis as short names; iconize() swaps each known one for its drawing right before the browser paints.
   An emoji without a drawing simply stays an emoji. */
const Y='#ffd23f',G='#f4b400',P='#ff3fa4',R='#ff4d4d',N='#2fbf71',B='#4aa8ff',V='#7c3aed',W='#fff',K='#17171c',S='#cfd6da',T='#a0703c';
const p=(d,f='none',x='')=>`<path d="${d}" fill="${f}" ${x}/>`,c=(x,y,r,f='none',e='')=>`<circle cx="${x}" cy="${y}" r="${r}" fill="${f}" ${e}/>`,r=(x,y,w,h,f,rx=1.5,e='')=>`<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${rx}" fill="${f}" ${e}/>`;
const thin='stroke-width="1.4"',no='stroke="none"';
const HEART='M12 21Q2 14 2 8Q2 3 7 3Q10.500 3 12 6.500Q13.500 3 17 3Q22 3 22 8Q22 14 12 21Z',SPK='M3 9H7L13 4V20L7 15H3Z';
const face=(f,eyes,mouth)=>c(12,12,10,f)+eyes+mouth,eye=c(8.5,10,1.3,K,no)+c(15.5,10,1.3,K,no);
const thumb=p('M3 11H7V21H3ZM7 12L11 3Q14.500 3 13.500 9H20Q22 10 21 13L19 20Q18 21 16 21H7Z',Y);
const up=p('M12 2L21 12H16V22H8V12H3Z',B);
const doc=(f,x)=>p('M5 2H19V22L16.700 20L14.300 22L12 20L9.700 22L7.300 20L5 22Z',f)+x,lines=p('M8 7H16M8 11H16M8 15H13','none',thin);
const car=f=>p('M2 16V11L6 10L9 5H16L19 10L22 11V16Z',f)+p('M10 7H12V10H8.500ZM14 7H15.500L17 10H14Z',W,thin)+c(7,17,3,S)+c(17,17,3,S);
const cup=p('M6 4.500H1.500Q1.500 12.500 8 12.500V10.500Q4.500 10 4.500 7H6ZM18 4.500H22.500Q22.500 12.500 16 12.500V10.500Q19.500 10 19.500 7H18Z',G,thin)+p('M6 3H18Q18 14 12 15Q6 14 6 3Z',G)+r(10.500,14.500,3,5,G,0,thin)+r(6.500,19,11,3.500,G,1)+c(12,8,2,P,thin);
const cash=r(2,6,20,12,'#7be0a0')+c(12,12,3.5,W,thin)+p('M5 9V15M19 9V15','none',thin);
const bag=p('M9 6L7 2H17L15 6Q22 11 21 17Q20 22 12 22Q4 22 3 17Q2 11 9 6Z',G)+p('M8 6H16')+p('M15 11Q12 9.500 10 11Q9 13 12 14Q15 15 14 17Q12 18.500 9 17M12 9V19','none','stroke-width="1.7"');
const crate=r(3,7,18,14,T)+p('M4 20L20 8','none')+r(2,3,20,5,'#c48a2c');
const wheel=c(12,12,10,'#333')+c(12,12,6.5,S,thin)+p('M12 6V18M6 12H18M8 8L16 16M16 8L8 16','none',thin)+c(12,12,2,G,thin);
const flame=p('M12 2Q14 7 18 10Q22 16 18 20Q12 24 6 20Q2 15 7 10Q8 13 10 13Q9 7 12 2Z','#ff7a00')+p('M12 13Q17 18 13 21Q7 21 9 17Q11 16 12 13Z',Y,thin);
const boom=p('M12 1L14.500 7L21 4L18.500 10L23 13L17.500 15L19 22L12.500 18L7 23L7 16.500L1 15L6 11L3 4L9.500 7Z',Y)+p('M12 8L13.500 11L16 12L13 14L12 17L10.500 14L8 12L11 11Z',R,no);
const note=p('M9 18V5L20 3V16')+p('M9 5L20 3V7L9 9Z',P)+c(6.5,18,3,P)+c(17.500,16,3,P);
const wrench=p('M21 6L17 10L14 7L18 3Q13 1 10.500 5Q9.500 7.500 10 9L2.500 17Q2 20 4 21.500Q6 22 8 21L15 13.500Q21 14 22 9Q22 7 21 6Z',S);
const house=p('M4 11V21H20V11',Y)+p('M1.500 12L12 2.500L22.500 12L20 14L12 7L4 14Z',R)+r(9.500,14,5,7,T,0);
const bubble=p('M3 3H21Q22 3 22 5V15Q22 17 20 17H12L6 22V17H4Q2 17 2 15V5Q2 3 3 3Z',W)+p('M7 8H17M7 12H14','none');
const mega=p('M2 9H7L19 3V20L7 15H2Z',P)+p('M5 15L7 21H10L9 15.500',S)+p('M22 8V14');
const warn=p('M12 2L23 21H1Z',Y)+p('M12 8V14M12 17.500V18','none','stroke-width="3"');
const tick=r(2,2,20,20,N,4)+p('M6 12.500L10.500 17L18 7','none','stroke="#fff" stroke-width="3.500"'),cross=r(2,2,20,20,R,4)+p('M7 7L17 17M17 7L7 17','none','stroke="#fff" stroke-width="3.500"');
const loop=p('M4 12Q4 4.500 12 4.500H15V1L22 6.500L15 12V8.500H12Q8 8.500 8 12Z',B)+p('M20 12Q20 19.500 12 19.500H9V23L2 17.500L9 12V15.500H12Q16 15.500 16 12Z',N);
const fist=p('M5 8Q5 5 7.500 5Q8 3 10.500 3.500Q12 2 14 3.500Q17 3 17 6Q20 5.500 20 8.500V14Q20 17 17 18V22H8V18Q4 16 4 12Z',Y)+p('M9 5.500V10M13 4.500V10M17 6V10M4.500 11H13Q15 12 13 14H10','none',thin);
const pad=r(2,14,20,8,V)+p('M12 14V8','none','stroke-width="3"')+c(12,5,4,R)+c(18,17,1.400,Y,thin);
const medal=p('M6 1H11L13 9H9ZM18 1H13L11 9H15Z',B)+c(12,15,7,G)+p('M12 11V19M10 12.500L12 11','none');
const cal=r(2,4,20,18,W,3)+p('M2 9H22V6Q22 4 20 4H4Q2 4 2 6Z',R)+p('M7 2V6M17 2V6','none','stroke-width="2.500"')+p('M7 13H9M12 13H14M17 13H17.500M7 17.500H9M12 17.500H14');
const moon=p('M15 2Q5 4 6 13Q8 22 19 19Q11 17 11 10Q11 5 15 2Z',Y),bulb=p('M8 17Q8 14 6 12Q3 8 7 4Q12 0 17 4Q21 8 18 12Q16 14 16 17Z',Y)+r(8,17,8,5,S);
const D={
 '💰👛':bag,'💵💸':cash,'❤':p(HEART,R)+p('M6 8Q6 6 8 6','none','stroke="#fff"'),'🖤':p(HEART,'#d9d4c8'),'🔥':flame,'🏆':cup,'✊':fist,'✅':tick,'❌':cross,'🔧🧰':wrench,'🔁🔄':loop,'📦':crate,'🏠':house,'⚠':warn,'🌙':moon,'💬🗣':bubble,'📣📢':mega,'💥':boom,'🎵':note,'🕹':pad,'🏅':medal,
 '⬆':up,'💡':bulb,'👍':thumb,'👎':`<g transform="rotate(180 12 12) translate(24 0) scale(-1 1)">${thumb}</g>`,'🛞':wheel,'🚗':car(B),'🚙':car(P),'📅🗓':cal,
 '📋':r(4,4,16,18,T,2)+r(6.500,7,11,13,W,0)+r(8.500,2,7,4,S)+p('M9 11H15M9 15H13','none',thin),'📜🧾':doc(W,lines),
 '👑':p('M3 20V7L8 12L12 4L16 12L21 7V20Z',G)+c(12,16,1.800,P,thin),
 '🎯':c(12,12,10,W)+c(12,12,6.500,R,thin)+c(12,12,2.500,W,thin),
 '🔊':p(SPK,S)+p('M16 8Q19 12 16 16M19 5Q24 12 19 19'),'🔇':p(SPK,S)+p('M16 9L22 15M22 9L16 15','none','stroke="#ff4d4d" stroke-width="3"'),
 '⏩':p('M2 4L12 12L2 20ZM12 4L22 12L12 20Z',B),
 '🎤':`<g transform="rotate(35 12 12)">`+p('M9 12H15L14 23H10Z',V)+c(12,6.500,5.500,S)+p('M8 4.500H16M7 7.500H17M10 1.800V11M14 1.800V11','none','stroke-width="1"')+r(7.500,10.500,9,3,G,1)+'</g>',
 '🚚':r(1,5,13,12,Y)+p('M14 9H19L23 13V17H14Z',R)+c(6,18,3,S)+c(18,18,3,S),
 '👉':p('M1.500 8.500H11V3L23 12L11 21V15.500H1.500L4.500 12Z',P)+p('M7 11H13.500','none','stroke="#fff"'),
 '👀':`<ellipse cx="7" cy="12" rx="5" ry="8" fill="#fff"/><ellipse cx="17" cy="12" rx="5" ry="8" fill="#fff"/>`+c(8.500,13.500,2.500,K,no)+c(18.500,13.500,2.500,K,no),
 '🎓':p('M6 11V17Q12 21 18 17V11',V)+p('M12 4L23 10L12 16L1 10Z',V)+p('M21 11V18')+c(21,19,1.500,Y,thin),
 '🎉':p('M2 22L8 8L16 16Z',Y)+p('M6 13L11 18','none')+c(14,5,1.500,P,thin)+c(20,12,1.500,B,thin)+p('M12 9Q13 5 10 3M15 12Q18 9 22 8M17 3L19 5','none'),
 '🎁':r(3,10,18,12,P)+r(2,6,20,5,P)+p('M12 6V22M12 6Q5 5 7 2Q10 1 12 6Q14 1 17 2Q19 5 12 6','none'),
 '🛢':p('M4 4H20V20Q12 24 4 20Z',K)+p('M12 8Q16 13 12 16Q8 13 12 8Z',V,'stroke="#fff" stroke-width="1"')+`<ellipse cx="12" cy="4" rx="8" ry="2.500" fill="${S}"/>`,
 '✂':c(6,18,3.500,R)+c(18,18,3.500,R)+p('M8 15L17 2M16 15L7 2','none','stroke-width="2.600"'),
 '👥':c(16,8,4,B)+p('M9 21Q9 13 16 13Q23 13 23 21Z',B)+c(8,9,4,Y)+p('M1 22Q1 14 8 14Q15 14 15 22Z',Y),
 '👏':`<g transform="rotate(-8 12 12)">`+r(1,3,22,15,W,2)+p('M12 18V23','none','stroke-width="3.500"')+p('M5 8L7.500 6.500V14.500','none','stroke-width="2.600"')+`<ellipse cx="15" cy="10.500" rx="3.500" ry="4" stroke="${P}" stroke-width="2.800"/>`+'</g>',
 '🤲✋🙅':p('M6 13V5Q8 3 9.500 5V3Q11.500 1 13 3V5Q15 3 16.500 5V12L19 9.500Q22 10 20.500 13L16 21Q10 24 7 20Z',Y)+p('M9.500 5V11M13 5V11','none',thin),
 '💪':p('M3 20Q1 10 8 3L13 4L12 8H9Q8 11 9 13Q13 9 18 11Q23 15 20 20Q12 24 3 20Z',Y)+p('M9 13Q10 16 13 16','none',thin),
 '⚡':p('M14 1L4 13H11L9 23L20 9H13Z',Y),'✨':p('M10 3L12.500 10L19 12.500L12.500 15L10 22L7.500 15L1 12.500L7.500 10Z',Y)+p('M19 1L20 4L23 5L20 6L19 9L18 6L15 5L18 4Z',W,thin),
 '☕':p('M17 9H20Q23 13 17 16')+p('M3 7H17V17Q16 21 10 21Q4 21 3 17Z',W)+p('M7 4Q6 3 7 1M12 4Q11 3 12 1'),
 '🍿':p('M4 10H20L18 22H6Z',R)+p('M9 10L10 22M15 10L14 22','none','stroke="#fff" stroke-width="2.500"')+p('M4 10Q2 5 7 5Q9 1 12 4Q16 1 17 5Q22 5 20 10Z','#fff6c9'),
 '📞':p('M3 4L8 2L10 8L7.500 10Q10 14 14 16.500L16 14L22 16L20 21Q16 23 9 17Q2 10 3 4Z',N),
 '🎨🖊':p('M3 21L5 14L17 2L22 7L10 19Z',P)+p('M5 14L10 19'),'💅':p('M7 22V10Q12 4 17 10V22Z',P)+r(9.500,1,5,7,K),
 '😍':face(Y,p('M8 12Q3 9 6 7Q8 6.500 8 8Q8.500 6.500 10.500 7Q12.500 9 8 12ZM16 12Q11.500 9 14 7Q16 6.500 16 8Q16.500 6.500 18.500 7Q20.500 9 16 12Z',R,'stroke-width="1"'),p('M7 14H17Q16 19 12 19Q8 19 7 14Z',W,thin)),
 '😊':face(Y,eye,p('M7 14Q12 19 17 14')),'😐😬':face(Y,eye,p('M8 15.500H16')),'😤🤨':face('#ff8a4d',p('M6 7L10 9M18 7L14 9')+eye,p('M8 17Q12 13 16 17')),
 '🤥':c(10,12,9,Y)+c(7,9,1.300,K,no)+c(12.500,9,1.300,K,no)+p('M4.500 6L8 5.500M11.500 5L15 6.500','none',thin)+p('M10 11.200H21.500Q23.800 11.500 23.800 13Q23.800 14.500 21.500 14.800H10Q8.500 13 10 11.200Z','#ff9f43',thin)+p('M6.500 18Q9 16.800 12 18'),'🎮🤖':r(1,7,22,12,V,6)+p('M7 10V16M4 13H10')+c(16,14.500,1.500,Y,thin)+c(19,11.500,1.500,R,thin),
 '🦈':p('M2 20Q6 17 7 10Q10 3 18 2Q15 9 20 18Q16 21 12 19Q7 22 2 20Z','#7d93a3')+p('M1 20Q6 17 11 20Q16 23 23 19','none','stroke="#2f7fd1" stroke-width="3"'),
 '🏁':p('M4 2V23','none','stroke-width="3"')+r(4,3,17,11,W,0)+p('M4 3H9.500V8.500H4ZM15 3H21V8.500H15ZM9.500 8.500H15V14H9.500Z',K,no),
 '🧪':p('M9 2H15M10 2V9L3 19Q3 22 6 22H18Q21 22 21 19L14 9V2',W)+p('M7 14H17L20 19Q20 21 18 21H6Q4 21 4 19Z',N,no),
 '🍀':c(8,8,4.500,N)+c(16,8,4.500,N)+c(8,16,4.500,N)+c(16,16,4.500,N)+p('M12 12L19 22'),'🔗':`<rect x="1" y="8" width="13" height="8" rx="4"/><rect x="10" y="8" width="13" height="8" rx="4"/>`,
 '🩹':`<g transform="rotate(-40 12 12)">${r(0,7,24,10,'#f2b98a',5)}${r(8,7,8,10,'#ffd9b8',0,thin)}</g>`,'⏱':c(12,13,9,W)+p('M12 13V8M12 13L15 15M9 1H15M12 1V4'),
 '🚓🚨':p('M4 18V11Q4 4 12 4Q20 4 20 11V18Z',B)+r(2,17,20,5,S)+p('M9 8Q7 9 7 13','none','stroke="#fff"')};
Object.assign(D,{
 '💋':p('M1.500 11Q6 4 9 4.500Q11 5 12 6.500Q13 5 15 4.500Q18 4 22.500 11Q18 20 12 20Q6 20 1.500 11Z',R)+p('M2 11Q7 10 9.500 10.500L12 11.500L14.500 10.500Q17 10 22 11Q16 14 12 14Q8 14 2 11Z',W,thin),
 '❓':c(12,12,10,B)+p('M8.500 9.500Q8.500 6 12 6Q15.500 6 15.500 9Q15.500 11 12 12.500V14M12 17.500V18','none','stroke="#fff" stroke-width="3"'),
 '💢':p('M3 9H9V3M15 3V9H21M21 15H15V21M9 21V15H3','none','stroke="#ff4d4d" stroke-width="3.500"'),
 '🏢':r(4,2,16,20,B,1)+r(10,16,4,6,T,0,thin)+p('M8 6H10M14 6H16M8 10H10M14 10H16M8 14H9M15 14H16','none','stroke="#fff"'),
 '🌧':p('M6 14Q1 14 2 9.500Q3 7 6 7Q8 2 13 3Q17 4 17 7.500Q22 7 22 11Q22 14 18 14Z',S)+p('M7 17L6 21M12 17L11 21M17 17L16 21','none','stroke="#4aa8ff" stroke-width="2.600"'),
 '🧳':p('M9 7V3H15V7')+r(2,7,20,14,T,3)+p('M7 7V21M17 7V21')+r(10.500,12,3,3,Y,0,thin),
 '🎛':p('M5 2V22M12 2V22M19 2V22')+r(2.500,13,5,4,P)+r(9.500,5,5,4,Y)+r(16.500,10,5,4,N),
 '🌅':p('M5 17Q5 9 12 9Q19 9 19 17Z',Y)+p('M1 17H23M5 21H19M12 2V5M3 8L5 10M21 8L19 10'),
 '🎆':p('M12 2V8M12 16V22M2 12H8M16 12H22M5 5L9 9M15 15L19 19M19 5L15 9M9 15L5 19','none','stroke="#ff3fa4" stroke-width="2.600"')+c(12,12,2,Y,thin),
 '🤡':c(4,8,3.500,R)+c(20,8,3.500,R)+c(12,12,9,W)+c(8.500,10,1.300,K,no)+c(15.500,10,1.300,K,no)+c(12,13,2.300,R,thin)+p('M7 16Q12 21 17 16','none','stroke="#ff4d4d" stroke-width="2.600"'),
 '⚖':p('M12 2V21M7 21H17M3 6H21')+p('M1 14L4 6L7 14Q4 17 1 14ZM17 14L20 6L23 14Q20 17 17 14Z',Y,thin),
 '🐛':p('M12 8V21M3 8L7 11M2 15H7M4 21L7 18M21 8L17 11M22 15H17M20 21L17 18M9 5L7 2M15 5L17 2')+`<ellipse cx="12" cy="14" rx="6" ry="8" fill="${N}"/>`+p('M12 9V22M6.500 11H17.500','none',thin)});
const MAP={};for(const [k,v] of Object.entries(D))for(const e of k)MAP[e]=v;
const RE=new RegExp(`(${Object.keys(MAP).join('|')})\\ufe0f?`,'gu');
export const ICONS=MAP;
export const ico=e=>MAP[e]?`<svg class="ico" viewBox="-1 -1 26 26" role="img" aria-label="${e}">${MAP[e]}</svg>`:e;
/* each drawing is parsed once and then copied: the beat lane is rebuilt every frame */
const DONE={},icoEl=e=>{if(!DONE[e]){const t=document.createElement('template');t.innerHTML=ico(e);DONE[e]=t.content.firstChild;}return DONE[e].cloneNode(true);};
/* .typing: the typewriter still writes into these text nodes; its last step takes the class off and the icons follow */
const SKIP='script,style,textarea,option,title,svg,[data-emoji],.typing';
function swap(n){const t=n.data;RE.lastIndex=0;if(!RE.test(t))return;const h=n.parentElement;if(!h||h.closest(SKIP))return;
  const f=document.createDocumentFragment();let at=0;RE.lastIndex=0;
  for(const m of t.matchAll(RE)){if(m.index>at)f.append(t.slice(at,m.index));f.append(icoEl(m[1]));at=m.index+m[0].length;}
  if(at<t.length)f.append(t.slice(at));n.replaceWith(f);}
function walk(n){if(n.nodeType===3){swap(n);return;}if(n.nodeType!==1)return;const w=document.createTreeWalker(n,4),L=[];while(w.nextNode())L.push(w.currentNode);L.forEach(swap);}
/* a mutation observer runs before the next paint, so nobody ever sees the emoji first */
export function iconize(root=document.body){walk(root);new MutationObserver(ms=>{for(const m of ms)if(m.type==='characterData')swap(m.target);else m.addedNodes.forEach(x=>x.isConnected&&walk(x));}).observe(root,{childList:true,subtree:true,characterData:true});}
