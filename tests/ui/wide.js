// 긴 담보·메모·이름이 들어가도 목록이 화면 밖으로 밀려나지 않는지 (크롬·폰 크기별)
const L=require('./lib'),file=process.argv[2]||__dirname+'/../../daebu/index.html',shot=process.argv[3],port=8311;
const seed=require('./seed')(40);Object.assign(seed.settings,{useSales:true,useVault:true});
const long='24k 가상목걸이(고리포함), 18k 가상귀걸이, 가상시계, 가상가방 2개, 가상반지 보증서 있음, 가상열쇠',memo='가상 메모 길게 적은 글 / 다음 약속 확인 / 담보 일부 찾아감 / 가상 메모 길게 적은 글 / 다음 약속 확인 / 담보 일부 찾아감 / ';
let n=0;for(const x of Object.values(seed.loans)){if(n++%3===0){x.collateral=long;x.memo=memo}if(n%7===0)x.collateral='A'.repeat(90)}
n=0;for(const x of Object.values(seed.customers)){if(n++%4===0){x.memo=memo;x.name='BATBAYAR ERDENECHIMEG GANTULGA'}if(n%5===0){x.tel='010-0000-1111, 010-0000-2222, 010-0000-3333';x.addr='전북특별자치도 전주시 덕진구 가상로 123번길 45-6, 가상아파트 101동 1203호'}
 seed.notes['n'+n]={id:'n'+n,customerId:x.id,date:'2026-12-20',text:memo+memo,createdAt:'2026-12-20T01:00:00Z'}}
n=0;for(const x of Object.values(seed.payments))if(n++%3===0)x.memo=memo;
L.serve(file,port);
(async()=>{const b=await L.launch(),bad=[];let looked=0;
for(const [w,mob]of[[320,1],[360,1],[375,1],[390,1],[412,1],[440,1],[600,1],[601,1],[768,1],[1024,0],[1440,0]]){const p=await L.page(b,mob?{...L.devices['Galaxy S9+'],viewport:{width:w,height:800}}:{viewport:{width:w,height:900}},seed,port);
 const scan=async where=>{looked++;const r=await p.evaluate(()=>{const o=[],W=document.documentElement.clientWidth,dl=[...document.querySelectorAll('dialog[open]')].at(-1),root=dl||document.querySelector('main')&&[...document.querySelectorAll('section')].find(s=>!s.hidden&&s.offsetParent!==null)||document.body;
  if(document.documentElement.scrollWidth>W+1)o.push('페이지 옆으로 밀림 '+document.documentElement.scrollWidth);
  for(const e of root.querySelectorAll('*')){if(!e.offsetParent)continue;const s=getComputedStyle(e);if(/auto|scroll|hidden|clip/.test(s.overflowX)&&e.scrollWidth>e.clientWidth+2&&!e.matches('.pills,input,select,textarea,.nm,canvas,svg')&&s.textOverflow!=='ellipsis'&&e.clientWidth>20)o.push('넘침 '+e.tagName+(e.id?'#'+e.id:'')+'.'+e.className+' '+e.scrollWidth+'>'+e.clientWidth);
   const q=e.getBoundingClientRect();let h=e,cut=false;while(h&&h!==root){if(getComputedStyle(h).textOverflow==='ellipsis'){cut=true;break}h=h.parentElement}if(!cut&&q.width&&q.right>W+2&&!e.closest('.pills,svg')&&!e.children.length)o.push('밖 '+e.tagName+' '+(e.closest('tbody,ul,div[id]')?.id||'')+' '+e.textContent.trim().slice(0,20)+' '+Math.round(q.right)+'>'+W)}
  return [...new Set(o)].slice(0,4)});for(const x of r)bad.push(w+' '+where+': '+x)};
 for(const v of['home','customers','loans','payments','cal','bank','overdue','sales','stats','calc','export','help']){await p.evaluate(v=>{location.hash=v},v);await p.waitForTimeout(300);await scan(v);
  for(const pid of['cPills','lPills','oPills']){const c=await p.evaluate(i=>{const e=document.getElementById(i);return e&&e.offsetParent?e.children.length:0},pid);for(let i=0;i<c;i++){await p.evaluate(([a,i])=>document.getElementById(a).children[i]?.click(),[pid,i]);await p.waitForTimeout(120);await scan(v+'/'+pid+i)}if(c)await p.evaluate(a=>document.getElementById(a).children[0].click(),pid)}
  if(shot&&(w===360||w===768)&&['customers','loans','payments','overdue','calc'].includes(v)){await p.waitForTimeout(200);await p.screenshot({path:shot+'-'+(w===360?'':w+'-')+v+'.png'})}}
 const ids=await p.evaluate(()=>[...Object.keys(S.loans)].slice(0,8)).catch(()=>[...Object.keys(seed.loans)].slice(0,8));
 for(const id of ids.slice(0,6)){await p.evaluate(`document.querySelectorAll('dialog[open]').forEach(d=>d.close());showLoan('${id}')`);await p.waitForTimeout(250);await scan('대출상세 '+id)}
 for(const id of['c0','c4']){await p.evaluate(`document.querySelectorAll('dialog[open]').forEach(d=>d.close());showCust('${id}')`);await p.waitForTimeout(250);await scan('고객상세 '+id)}
 for(const x of p.errs)bad.push(w+' 오류 '+x);await p.context().close()}
for(const x of bad)console.log(x);console.log('본 화면',looked,'· 밀리거나 잘린 곳',bad.length);process.exit(bad.length?1:0)})().catch(e=>{console.error(e);process.exit(2)});
