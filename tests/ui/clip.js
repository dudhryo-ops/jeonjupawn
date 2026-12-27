// 안내 글자·선택칸·단추·글이 잘려 보이는 곳 찾기 (폰 크기별)
const L=require('./lib'),file=process.argv[2]||__dirname+'/../../daebu/index.html',seed=require('./seed')(40);Object.assign(seed.settings,{useSales:true,useVault:true});L.serve(file,8295);
(async()=>{const b=await L.launch(),bad=new Map();for(const w of[440,430,402,390,375,360,320]){const p=await L.page(b,{...L.devices['iPhone 15 Pro'],viewport:{width:w,height:780}},seed,8295);
 const scan=async where=>{const r=await p.evaluate(()=>{const o=[],c=document.createElement('canvas').getContext('2d'),root=[...document.querySelectorAll('dialog[open]')].filter(d=>d.id!=='dView').at(-1)||(document.querySelector('#dView').open?document.querySelector('#dView'):document.body);
  const tw=(e,t)=>{const s=getComputedStyle(e);c.font=`${s.fontWeight} ${s.fontSize} ${s.fontFamily}`;return c.measureText(t).width+(parseFloat(s.letterSpacing)||0)*t.length};
  for(const e of root.querySelectorAll('input,select,textarea,button,b,span,.nm,.sub,.note,td,th,h1,h2,h3,p,a,label')){if(!e.offsetParent||e.closest('.toast,[aria-hidden=true]'))continue;const s=getComputedStyle(e),pd=parseFloat(s.paddingLeft)+parseFloat(s.paddingRight);let t='';
   if(e.tagName==='INPUT'&&!['checkbox','radio','date','month','time','file'].includes(e.type)){t=e.value||e.placeholder;if(t&&tw(e,t)>e.offsetWidth-2-pd+1)o.push('칸: '+t)}
   else if(e.tagName==='SELECT'){t=e.options[e.selectedIndex]?.text||'';if(tw(e,t)+18>e.clientWidth-Math.max(0,pd-18)+1)o.push('선택칸: '+t)}
   else if(e.tagName!=='TEXTAREA'&&e.scrollWidth>e.clientWidth+2&&/hidden|clip/.test(s.overflowX)&&e.clientWidth>8&&e.innerText.trim())o.push('글: '+e.innerText.trim().replace(/\s+/g,' ').slice(0,30))}
  return o});for(const x of r)if(!bad.has(x+'@'+where))bad.set(x+'@'+where,w)};
 for(const v of['home','customers','loans','payments','cal','bank','overdue','sales','stats','calc','export','help']){await p.evaluate(v=>{location.hash=v;document.querySelectorAll('details').forEach(d=>d.open=true)},v);await p.waitForTimeout(350);await scan(v)}
 const D={고객상세:()=>showCust('c0'),대출상세:()=>showLoan('l1_0'),대출등록:()=>openLoan(),고객등록:()=>openCust(),수납:()=>openPay('l1_0'),수납찾기:()=>openPayCust('c0'),확인서:()=>openCert('l1_0')};
 for(const[k,f]of Object.entries(D)){await p.evaluate(`document.querySelectorAll('dialog[open]').forEach(d=>d.close());(${f})();document.querySelectorAll('dialog[open] details').forEach(d=>d.open=true)`);await p.waitForTimeout(650);await scan(k)}
 for(const id of Object.keys(seed.loans)){const o=await p.evaluate(id=>{document.querySelectorAll('dialog[open]').forEach(d=>d.close());openQuick('l:'+id);return !!document.querySelector('#dQuick select')},id);if(o){await p.waitForTimeout(600);await scan('빠른 수납');break}}
 // 단추로 여는 나머지 창
 for(const id of await p.evaluate(()=>[...document.querySelectorAll('dialog.modal')].map(d=>d.id))){await p.evaluate(id=>{document.querySelectorAll('dialog[open]').forEach(d=>d.close());document.getElementById(id).showModal()},id);await p.waitForTimeout(250);await scan('창 '+id)}
 await p.context().close()}
const g={};for(const[k,w]of bad){const[a,c]=k.split('@');(g[a]||={w:0,c:new Set()});g[a].w=Math.max(g[a].w,w);g[a].c.add(c)}for(const[k,v]of Object.entries(g))console.log(k,'|',[...v.c].slice(0,4).join(),'| 폭',v.w,'이하');console.log('잘린 곳',Object.keys(g).length);process.exit()})().catch(e=>{console.error(e);process.exit(1)})
