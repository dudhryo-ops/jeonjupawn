// 문의전화 맨 아랫줄 · 계좌 복사 링크 · 복사 화면. node pay.js "등록된 계좌 글"
const L=require('./lib'),fs=require('fs'),http=require('http'),R=__dirname+'/../../',SH=process.env.SHOT,AC=process.argv[2];
(async()=>{let ok=0,bad=0;const ck=(l,c,x='')=>{if(c)ok++;else{bad++;console.log('XX',l,JSON.stringify(x).slice(0,600))}};
L.serve(R+'daebu/index.html',8731);http.createServer((q,r)=>{r.setHeader('content-type','text/html;charset=utf-8');r.end(fs.readFileSync(R+'pay.html'))}).listen(8732);
const T='2026-12-01',mk=(id,s,li)=>[id,{id,no:'N'+id,customerId:'c'+id,principal:1e6,rate:24,method:'free',start:s,lastInt:li,source:'x',createdAt:T,updatedAt:T}];
const seed=(set)=>({customers:{c1:{id:'c1',name:'연체가상',tel:'010-1111-2222'},c2:{id:'c2',name:'오늘가상',tel:'010-1111-3333'},c3:{id:'c3',name:'나중가상',tel:'010-1111-4444'}},loans:Object.fromEntries([mk('1','2026-10-10','2026-11-09'),mk('2','2026-10-28','2026-11-27'),mk('3','2026-12-20','2026-12-20')]),payments:{},notes:{},sales:{},deposits:{},settings:{bank:AC,banks:[AC,'농협 77-88 가상'],...set}});
const last=t=>t.trimEnd().split('\n').at(-1),LK=/계좌 복사: https:\/\/jeonjupawn\.co\.kr\/pay#[0-9a-z]+/;let url='';
for(const eng of['chromium','webkit']){let b;try{b=eng==='chromium'?await L.launch():await require('/opt/npm-tools/node_modules/playwright').webkit.launch()}catch(e){console.log(eng,'없음');continue}
for(const[dn,d]of Object.entries({아이폰:L.devices['iPhone 13'],안드로이드:L.devices['Pixel 7'],작은폰:{...L.devices['iPhone SE']},컴퓨터:{viewport:{width:1366,height:850}}})){const W=ms=>p.waitForTimeout(ms),n=eng+dn;
 let p=await L.page(b,d,seed({}),8731);await p.clock.setFixedTime(new Date('2026-12-27T10:00:00+09:00'));await p.reload();await W(900);
 // 설정에 대표전화가 없을 때: 문구 창에서 바로 적음
 await p.evaluate(()=>{openOverPick();tpOpen()});await W(400);await p.click('[data-tpn="3"]');for(const k of['days','acct','end'])await p.locator(`[data-tpo=${k}]`).check();await p.locator('[data-tpo=amt]').uncheck();
 await p.fill('#tpX','문의전화 063-255-5432');await W(80);let t=await p.innerText('#tpP');ck(n+' 덧붙일 말에 적어도 맨 아래 한 번',last(t)==='문의전화: 063-255-5432'&&t.split('255-5432').length===2,t);
 await p.fill('#tpTel','063-255-5432');await W(80);t=await p.innerText('#tpP');ck(n+' 칸에 적으면 맨 아래 한 번',last(t)==='문의전화: 063-255-5432'&&t.split('255-5432').length===2,t);ck(n+' 링크',LK.test(t),t);url=LK.exec(t)?.[0].slice(7);
 ck(n+' 눌러서 전화',await p.getAttribute('#tpP a[href^="tel"]','href')==='tel:0632555432');ck(n+' 넘침 없음',await p.evaluate(()=>[...document.querySelectorAll('#dTp *')].every(e=>!e.offsetParent||e.getBoundingClientRect().right<=innerWidth+1)));
 if(SH)await p.locator('#dTp').screenshot({path:`${SH}/tp_${n}.png`});await p.uncheck('#tpLk');await W(80);ck(n+' 링크 빼기',!/https/.test(await p.innerText('#tpP')));await p.check('#tpLk');await p.click('#tpGo');await W(500);
 const st=await p.evaluate(()=>JSON.parse(localStorage.getItem('daebu-local')).settings);ck(n+' 저장',st.tel==='063-255-5432'&&st.tpls[3].x===''&&st.banks.length===2&&await p.evaluate(()=>sTel.value)==='063-255-5432',st);await p.evaluate(()=>{dSmsPick.close()});
 const get=()=>p.inputValue('#msgT');
 for(const id of['1','2','3']){await p.evaluate(i=>openMsg(i),id);await W(300);t=await get();ck(n+' 문자'+id,last(t)==='문의전화: 063-255-5432'&&LK.test(t)&&t.split('문의').length===2,t);
  await p.selectOption('#msgAc','농협 77-88 가상');await W(150);t=await get();ck(n+' 미등록 계좌로 바꾸면 링크 빠짐'+id,!/https/.test(t)&&t.includes('농협 77-88')&&!t.includes('전북'),t);await p.selectOption('#msgAc',AC);await W(150);t=await get();ck(n+' 되돌리면 링크 다시'+id,LK.test(t)&&!t.includes('농협'),t);
  for(const g of['en','zh','mn','tl','th','si','uz','vi']){await p.selectOption('#msgLg',g);t=await get();ck(n+g,last(t)==='문의전화: 063-255-5432'&&t.split('https://').length===2,t)}await p.selectOption('#msgLg','ko');
  if(await p.isVisible('#msgTn'))for(const g of['short','acc']){await p.selectOption('#msgTn',g);t=await get();ck(n+g,last(t)==='문의전화: 063-255-5432'&&LK.test(t),t)}
  await p.evaluate(()=>dMsg.close());await W(150)}
 for(const[k,tp]of[['기본',''],['직접 쓴 글','{이름}님 {계좌}로 부탁\n전화 {전화}\n끝']]){await p.evaluate(v=>{const o=JSON.parse(localStorage.getItem('daebu-local'));o.settings.smsTpl=v;localStorage.setItem('daebu-local',JSON.stringify(o))},tp);await p.reload();await W(900);await p.evaluate(()=>openSmsQueue());await W(300);const q=p.locator('#spL [data-sp=due]').first();if(!await p.locator('#spL [data-sp=due].on').count())await q.click();await p.click('#spGo');await W(500);t=await get();ck(n+' 이자일 안내 '+k,last(t)===(tp?'끝':'문의전화: 063-255-5432')&&LK.test(t)&&t.split('255-5432').length===2,t);await p.evaluate(()=>dMsg.close());await W(150)}
 ck(n+' 오류',!p.errs.length,p.errs);await p.context().close();
 // 복사 화면
 const {defaultBrowserType,...o}=d;const x=await b.newContext({...o,locale:'ko-KR',colorScheme:dn==='안드로이드'?'dark':'light'});if(eng==='chromium')await x.grantPermissions(['clipboard-read','clipboard-write']);p=await x.newPage();const er=[];p.on('pageerror',e=>er.push(e.message));p.on('console',m=>m.type()==='error'&&!/favicon|404/.test(m.text())&&er.push(m.text()));
 await p.addInitScript(()=>{const c=navigator.clipboard;window.__c=[];if(c){const w=c.writeText.bind(c);c.writeText=t=>{__c.push(t);return w(t).catch(()=>{})}}});
 const h=url.split('#')[1];await p.goto('http://localhost:8732/pay#'+h);await p.waitForSelector('#acc:not([hidden])');
 const m=/^(\S+)\s+(.*\d)\s+(\D+)$/.exec(AC);ck(n+' 계좌 맞음',await p.innerText('#no')===m[2]&&(await p.innerText('#who'))===`${m[1]} · 예금주 ${m[3]}`&&!await p.isVisible('#bad'));
 for(const[s,v]of[['#cp',m[2].replace(/\D/g,'')],['#no',m[2].replace(/\D/g,'')],['#tc','063-255-5432']]){await p.click(s);await W(200);ck(n+' 복사'+s,(await p.evaluate(()=>__c.at(-1)))===v&&/복사했습니다/.test(await p.innerText('#ok')));if(eng==='chromium')ck(n+' 클립보드'+s,await p.evaluate(()=>navigator.clipboard.readText())===v)}
 ck(n+' 전화 걸기',await p.getAttribute('.bt a','href')==='tel:0632555432');ck(n+' 화면 넘침',await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));if(SH)await p.screenshot({path:`${SH}/pay_${n}.png`});
 for(const z of['','abc',h.slice(0,-1),encodeURIComponent('농협 1-2 사기꾼'),'__proto__','constructor']){await p.goto('about:blank');await p.goto('http://localhost:8732/pay#'+z);await p.waitForSelector('#bad:not([hidden])');ck(n+' 위조·잘림 막음 '+z,!await p.isVisible('#acc'))}
 ck(n+' 화면 오류',!er.length,er);await x.close()}await b.close()}
console.log('확인',ok,'실패',bad);process.exit(bad?1:0)})().catch(e=>{console.log('XX',e.stack.slice(0,600));process.exit(1)});
