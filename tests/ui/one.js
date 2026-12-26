/* 돈 받는 창 하나로: 어디서 눌러도 같은 창, 통장 입금이 맨 위, 밀린 이자 모두 받음. 이름은 모두 가상 */
const lib=require('./lib.js'),port=8461,T='2026-12-26',shot=process.env.SHOT;
const now='2026-12-26T04:07:30Z',C=(id,name)=>({id,name,tel:'010-0000-000'+id.slice(1),createdAt:now}),L=(id,c,p,start,x={})=>({id,no:'T-'+id,customerId:c,principal:p,rate:24,orate:0,method:'free',start,createdAt:now,...x});
const D=(id,name,amount,time='10:45:00')=>({id,name,date:T,time,amount,memo:'',src:'file',createdAt:now});const O=a=>Object.fromEntries(a.map(x=>[x.id,x]));
const seed=()=>({customers:O([C('c1','가상일'),C('c2','가상이'),C('c3','가상삼'),C('c4','가상사'),C('c5','가상오')]),
 loans:O([L('l1','c1',950000,'2024-07-09',{lastInt:'2026-03-09',source:'엑셀 가져오기'}),L('l2','c2',1000000,'2026-10-27'),L('l3','c3',1000000,'2026-09-10'),L('l4','c4',2000000,'2026-11-27'),L('l5','c4',1000000,'2026-11-20'),L('l6','c5',950000,'2024-07-09',{lastInt:'2026-03-09',source:'엑셀 가져오기'})]),
 payments:{},notes:{},sales:{},deposits:O([D('d1','국민가상일',40000),D('d2','가상이',20000),D('d4','농협가상사',40000,'09:00:00'),D('d5','농협가상사',20000,'09:10:00')])});
let n=0,bad=0;const ck=(t,ok,x='')=>{n++;if(!ok){bad++;console.log('틀림',t,x)}};
(async()=>{const fs=require('fs'),h=fs.readFileSync('daebu/index.html','utf8').replace(/<script src="[^"]+"><\/script>/g,'').replace('route();fillSettings();boot();','window.S=S;window.loanState=loanState;window.put=put;window.del=del;$&');fs.writeFileSync('/tmp/one-t.html',h);const s=lib.serve('/tmp/one-t.html',port),b=await(process.env.WK?lib.webkit.launch():lib.launch());
for(const[dn,dev]of[['아이폰',lib.devices['iPhone 13']],['작은폰',{...lib.devices['iPhone SE'],viewport:{width:320,height:568}}],['안드로이드',lib.devices['Pixel 5']],['PC',{viewport:{width:1366,height:800}}]]){
 const open=async()=>{const p=await lib.page(b,dev,seed(),port);await p.clock.setFixedTime(new Date(T+'T13:30:00+09:00'));await p.reload();await p.waitForTimeout(700);return p};
 const st=p=>p.evaluate(()=>JSON.parse(localStorage.getItem('daebu-local')));const shut=async p=>{await p.evaluate(()=>{for(const d of document.querySelectorAll('dialog[open]'))d.close()});await p.waitForTimeout(650)};const go=async(p,h)=>{await shut(p);await p.evaluate(h=>location.hash=h,h);await p.waitForTimeout(700)};
 const q=p=>p.evaluate(()=>({q:dQuick.open,pay:dPay.open&&!dPay.classList.contains('under'),dep:!qkDep.hidden,t:qkDep.innerText,rest:!qkRest.hidden,wide:dQuick.scrollWidth>dQuick.clientWidth+1||document.documentElement.scrollWidth>innerWidth+1}));
 let p=await open();
 /* 1. 여섯 군데에서 모두 같은 창 */
 const ways={홈:async()=>{await go(p,'home');await p.locator('#todoList [data-qpay="l:l1"]').last().click()},'홈 입금 표시':async()=>{await go(p,'home');await p.locator('#todoList a.tag[data-qpay="c:c1"]').first().click()},연체:async()=>{await go(p,'overdue');await p.locator('#overBody button[data-qpay="l:l1"]').click()},
  고객:async()=>{await go(p,'customers');await p.evaluate(()=>showCust('c1'));await p.locator('#dView [data-qpay]').first().click()},대출:async()=>{await go(p,'loans');await p.evaluate(()=>showLoan('l1'));await p.locator('#dView [data-pay]').click()},
  '새 수납':async()=>{await go(p,'payments');await p.locator('#v-payments [data-act=newPay]').click();await p.fill('#paQ','가상일');await p.locator('#paRes [data-pick=l1]').click()}};
 for(const w in ways){try{await ways[w]();await p.waitForTimeout(350);const r=await q(p);ck(dn+' '+w+' 같은 창',r.q&&!r.pay&&r.dep&&!r.rest&&/40,000/.test(r.t)&&/밀린 이자 모두 받음/.test(r.t),JSON.stringify(r));ck(dn+' '+w+' 폭',!r.wide)}catch(e){ck(dn+' '+w,false,e.message.slice(0,200))}}
 if(shot)await p.screenshot({path:shot+dn+'-one.png'});
 /* 2. 모두 받음 = 들어온 돈만 적고 연체 풀림, 되돌리기 */
 await p.locator('#qkDep button',{hasText:'밀린 이자 모두 받음'}).click();await p.waitForTimeout(500);let d=await st(p),ps=Object.values(d.payments);
 ck(dn+' 4만원만 적힘',ps.length===1&&ps[0].amount===40000&&ps[0].int===40000&&ps[0].depId==='d1'&&ps[0].mon===9,JSON.stringify(ps));
 ck(dn+' 연체 풀림 1/8',await p.evaluate(()=>{const s=loanState(S.loans.l1);return s.status==='진행'&&s.next.due==='2027-01-08'&&!s.overAmt}));ck(dn+' 창 닫힘',!(await q(p)).q);
 await p.locator('#toast button',{hasText:'되돌리기'}).click();await p.waitForTimeout(400);ck(dn+' 되돌리기',!Object.keys((await st(p)).payments).length);
 /* 3. 금액이 맞는 입금은 한 번에 */
 await p.evaluate(()=>openQuick('c:c2'));await p.waitForTimeout(600);await p.locator('#qkDep [data-dep="skip:d2"]').count();const t2=(await q(p)).t;ck(dn+' 가상이 표시',/20,000/.test(t2),t2);
 /* 4. 입금 두 건인 고객: 하나 처리하면 나머지가 이어서 */
 await shut(p);await p.evaluate(()=>{openQuick('c:c4')});await p.waitForTimeout(600);ck(dn+' 두 건 보임',await p.locator('#qkDep li.bk').count()===2);await p.locator('#qkDep [data-dep="skip:d4"]').click();await p.waitForTimeout(500);{const r=await q(p);ck(dn+' 남은 한 건',r.q&&await p.locator('#qkDep li.bk').count()===1,JSON.stringify(r))}
 /* 5. 따로 받은 현금 */
 await p.locator('#qkMore').click();await p.waitForTimeout(150);ck(dn+' 현금 칸 펼침',(await q(p)).rest&&await p.locator('[data-qkway=현금]').isVisible());
 /* 6. 통장 입금이 없는 고객은 바로 금액·방법 */
 await shut(p);await p.evaluate(()=>{openQuick('l:l3')});await p.waitForTimeout(600);{const r=await q(p);ck(dn+' 입금 없으면 바로',r.q&&!r.dep&&r.rest);ck(dn+' 아래 버튼 셋',await p.locator('.qkL button:visible').count()===3)}
 if(shot)await p.screenshot({path:shot+dn+'-cash.png'});
 await p.locator('#qkOld').click();await p.waitForTimeout(600);ck(dn+' 이미 받은 이자 창',await p.evaluate(()=>dFix.open&&dQuick.classList.contains('under')));
 await shut(p);await p.evaluate(()=>{openQuick('l:l3')});await p.waitForTimeout(600);await p.locator('#qkEnd').click();await p.waitForTimeout(600);ck(dn+' 완제 창',await p.evaluate(()=>dPay.open&&paClose.checked&&dQuick.classList.contains('under')));
 /* 7. 직접 적는 창에서도 모두 받음 (통장 입금 없는 엑셀 대출) */
 await shut(p);await p.evaluate(()=>{openQuick('l:l6')});await p.waitForTimeout(600);await p.locator('#qkFull').click();await p.waitForTimeout(600);await p.fill('#paI','40000');await p.waitForTimeout(150);ck(dn+' 직접 적기 선택',await p.locator('#paRem option[value=all]').count()===1);await p.selectOption('#paRem','all');await p.evaluate(()=>fPay.requestSubmit());await p.waitForTimeout(500);
 ck(dn+' 직접 적기 연체 풀림',await p.evaluate(()=>loanState(S.loans.l6).next.due==='2027-01-08'));
 /* 고칠 때 고른 것이 남아 있나 */
 await p.evaluate(()=>{const x=Object.values(S.payments).find(x=>x.loanId==='l6');openPay('l6',false,x)});await p.waitForTimeout(600);ck(dn+' 수정 때 그대로',await p.evaluate(()=>paRem.value==='all'));await p.fill('#paMemo','메모');await p.evaluate(()=>fPay.requestSubmit());await p.waitForTimeout(400);ck(dn+' 메모만 고쳐도 그대로',await p.evaluate(()=>loanState(S.loans.l6).next.due==='2027-01-08'));
 /* 딱 두 달 치 38,000 */
 await p.evaluate(()=>{const x=Object.values(S.payments).find(x=>x.loanId==='l6');return del('payments',x.id)});await p.waitForTimeout(600);await p.evaluate(()=>openPay('l6'));await p.fill('#paI','38000');await p.waitForTimeout(150);ck(dn+' 두 달 치 기본은 연체로',await p.evaluate(()=>paRem.value==='m'));await p.evaluate(()=>fPay.requestSubmit());await p.waitForTimeout(400);ck(dn+' 두 달만 줄어듦',await p.evaluate(()=>loanState(S.loans.l6).miss===7),await p.evaluate(()=>loanState(S.loans.l6).miss));
 /* 8. 입금 화면 하나, 메뉴 */
 await go(p,'bank');ck(dn+' 메뉴 켜짐',await p.evaluate(()=>[...document.querySelectorAll('.tb.on,.nv.on')].filter(a=>a.offsetParent).map(a=>a.getAttribute('href')).join()==='#bank'));if(shot)await p.screenshot({path:shot+dn+'-bank.png'});
 await p.locator('#v-bank .seg a[href="#payments"]').click();await p.waitForTimeout(350);ck(dn+' 받은 내역으로',await p.evaluate(()=>!document.getElementById('v-payments').hidden&&[...document.querySelectorAll('.tb.on,.nv.on')].filter(a=>a.offsetParent).map(a=>a.getAttribute('href')).join()==='#bank'));
 for(const z of['1','1.3']){await p.evaluate(z=>{document.body.style.zoom=z},z);await p.waitForTimeout(150);ck(dn+' 메뉴 글자 '+z,await p.evaluate(()=>[...document.querySelectorAll('.tb')].filter(a=>a.offsetParent).every(a=>{const c=a.querySelector('.cnt'),h=c&&c.hidden;if(c)c.hidden=true;const r=a.scrollWidth<=a.clientWidth+1;if(c)c.hidden=h;return r})&&document.documentElement.scrollWidth<=innerWidth+1))}await p.evaluate(()=>{document.body.style.zoom=''});
 await shut(p);await p.evaluate(()=>showLoan('l3'));await p.waitForTimeout(600);await p.locator('#dView summary',{hasText:'수정·기타 처리'}).click();await p.waitForTimeout(600);ck(dn+' 기타 처리 묶음',await p.locator('#dView .grpB').count()===3);if(shot)await p.screenshot({path:shot+dn+'-etc.png'});
 ck(dn+' 오류 없음',!p.errs.length,p.errs.join('|'));await p.context().close()}
console.log('확인',n,'실패',bad);await b.close();s.close();process.exit(bad?1:0)})().catch(e=>{console.log(String(e).slice(0,500));process.exit(1)});
