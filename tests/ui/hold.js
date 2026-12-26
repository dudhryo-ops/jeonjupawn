/* 누구 돈인지 모르는 입금: 먼저 수납해 두고 나중에 고객을 찾아 연결. 이름은 모두 가상 */
const lib=require('./lib.js'),port=8462,T='2026-12-26',shot=process.env.SHOT;
const now='2026-12-26T04:07:30Z',C=(id,name)=>({id,name,tel:'010-0000-000'+id.slice(1),createdAt:now}),L=(id,c,p,start,x={})=>({id,no:'T-'+id,customerId:c,principal:p,rate:24,orate:0,method:'free',start,createdAt:now,...x});
const O=a=>Object.fromEntries(a.map(x=>[x.id,x]));const D=(id,name,amount,date=T)=>({id,name,date,time:'10:45:00',amount,memo:'',src:'file',createdAt:now});
const seed=()=>({customers:O([C('c1','가상일'),C('c2','가상이'),C('c3','가상삼')]),loans:O([L('l1','c1',1000000,'2026-10-27'),L('l2','c2',1500000,'2026-11-20'),L('l3','c3',5000000,'2026-09-10')]),payments:{},notes:{},sales:{},deposits:O([D('d1','농협모르는이',20000),D('d2','국민딴사람',77000,'2026-12-24'),D('d3','우리낯선이',30000)])});
let n=0,bad=0;const ck=(t,ok,x='')=>{n++;if(!ok){bad++;console.log('틀림',t,x)}};
(async()=>{const fs=require('fs'),h=fs.readFileSync('daebu/index.html','utf8').replace(/<script src="[^"]+"><\/script>/g,'').replace('route();fillSettings();boot();','window.S=S;window.loanState=loanState;window.put=put;window.dayText=dayText;window.depSt=depSt;$&');fs.writeFileSync('/tmp/hold-t.html',h);const s=lib.serve('/tmp/hold-t.html',port),b=await lib.launch();
for(const[dn,dev]of[['아이폰',lib.devices['iPhone 13']],['작은폰',{...lib.devices['iPhone SE'],viewport:{width:320,height:568}}],['안드로이드',lib.devices['Pixel 5']],['PC',{viewport:{width:1366,height:800}}]]){
 const p=await lib.page(b,dev,seed(),port);await p.clock.setFixedTime(new Date(T+'T13:30:00+09:00'));await p.reload();await p.waitForTimeout(700);const W=x=>p.waitForTimeout(x||650);
 const st=()=>p.evaluate(()=>JSON.parse(localStorage.getItem('daebu-local'))),pays=async()=>Object.values((await st()).payments),shut=async()=>{await p.evaluate(()=>{for(const d of document.querySelectorAll('dialog[open]'))d.close()});await W()},go=async h=>{await shut();await p.evaluate(h=>location.hash=h,h);await W(400)};
 const bt=(a)=>p.locator(`#v-bank [data-dep="${a}"]`),tx=i=>p.evaluate(i=>document.getElementById(i).innerText,i),wide=()=>p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1);
 await go('bank');ck(dn+' 세 건 모름',await bt('hold:d1').count()===1&&await bt('allhold:').count()===1);if(shot)await p.screenshot({path:shot+dn+'-h0.png'});
 /* 먼저 수납 → 배지에서 빠지고 찾기 목록으로, 되돌리기 */
 await bt('hold:d1').click();await W();ck(dn+' 먼저 수납',await p.evaluate(()=>depSt(S.deposits.d1)==='hold')&&!(await pays()).length);ck(dn+' 배지 2',await p.evaluate(()=>navBank.textContent==='2'));
 await p.locator('#toast button',{hasText:'되돌리기'}).click();await W();ck(dn+' 되돌리기',await p.evaluate(()=>depSt(S.deposits.d1)==='new'));
 await bt('allhold:').click();await W();ck(dn+' 모두 먼저 수납',await p.evaluate(()=>['d1','d2','d3'].every(i=>depSt(S.deposits[i])==='hold')&&navBank.hidden));ck(dn+' 안내 줄',/3건/.test(await tx('bkBody'))&&/127,000/.test(await tx('bkSum')));
 ck(dn+' 연체는 그대로',await p.evaluate(()=>loanState(S.loans.l1).status==='연체'));
 /* 받은 내역·하루 마감 */
 await go('payments');ck(dn+' 받은 내역 표시',/주인 찾는 중/.test(await tx('pHold')),await tx('pHold'));ck(dn+' 마감 글',/주인 찾는 중인 입금 2건 50,000원/.test(await p.evaluate(T=>dayText(T),T)),await p.evaluate(T=>dayText(T),T));ck(dn+' 폭1',await wide());
 await p.locator('#pHold').click();await W();ck(dn+' 찾기 화면',await bt('g0:d1').count()===1&&/가상일/.test(await bt('g0:d1').innerText())&&await bt('g0:d2').count()===0&&/가상이/.test(await bt('g0:d3').innerText()));ck(dn+' 폭2',await wide());if(shot)await p.screenshot({path:shot+dn+'-h1.png'});
 /* 금액이 같은 고객으로 연결 */
 await bt('g0:d1').click();await W();ck(dn+' 채워짐',await p.evaluate(()=>dPay.open&&paLoan.value==='l1'&&paI.value.replace(/\D/g,'')==='20000'&&paD.value==='2026-12-26'));await p.evaluate(()=>fPay.requestSubmit());await W();
 {const x=await pays();ck(dn+' 수납 저장',x.length===1&&x[0].depId==='d1'&&x[0].loanId==='l1'&&x[0].amount===20000,JSON.stringify(x))}ck(dn+' 연체 풀림',await p.evaluate(()=>loanState(S.loans.l1).status==='진행'));ck(dn+' 이름 기억',/모르는이/.test((await st()).customers.c1.payNames||''));ck(dn+' 목록에서 빠짐',await p.evaluate(()=>depSt(S.deposits.d1)==='done'));
 /* 고객 수납 창에서 찾기 */
 await shut();await p.evaluate(()=>openQuick('l:l2'));await W();ck(dn+' 찾기 버튼',/2건/.test(await tx('qkFind')));await p.locator('#qkFind').click();await W(200);{const f=p.locator('#qkFL [data-qkf]').first();ck(dn+' 같은 금액이 먼저',await f.getAttribute('data-qkf')==='d3'&&/금액이 같아요/.test(await f.innerText()));if(shot)await p.screenshot({path:shot+dn+'-h2.png'});await f.click()}await W();
 ck(dn+' 고객 쪽 채워짐',await p.evaluate(()=>paLoan.value==='l2'&&paI.value.replace(/\D/g,'')==='30000'));await p.evaluate(()=>fPay.requestSubmit());await W();ck(dn+' 고객 쪽 저장',(await pays()).some(x=>x.depId==='d3'&&x.loanId==='l2'));
 /* 고객 고르기, 날짜는 들어온 날 */
 await go('bank');await p.evaluate(()=>{const b=document.querySelector('#v-bank [data-dep="tab:hold"]');b&&b.click()});await W();await bt('pick:d2').click();await W();ck(dn+' 직접 고르기',await p.evaluate(()=>dPay.open&&paD.value==='2026-12-24'));await shut();
 /* 이름이 맞는 고객이 생기면 저절로 돌아옴 */
 await p.evaluate(()=>put('customers',{...S.customers.c3,payNames:'딴사람'}));await W();ck(dn+' 저절로 확인할 입금으로',await p.evaluate(()=>depSt(S.deposits.d2)==='new'));
 await p.evaluate(()=>put('customers',{...S.customers.c3,payNames:''}));await W();await go('bank');await p.evaluate(()=>{const b=document.querySelector('#v-bank [data-dep="tab:hold"]');b&&b.click()});await W();await bt('unhold:d2').click();await W();ck(dn+' 수납 취소',await p.evaluate(()=>depSt(S.deposits.d2)==='new'));
 ck(dn+' 오류 없음',!p.errs.length,p.errs.join('|'));await p.context().close()}
console.log('확인',n,'실패',bad);await b.close();s.close();process.exit(bad?1:0)})().catch(e=>{console.log(String(e).slice(0,500));process.exit(1)});
