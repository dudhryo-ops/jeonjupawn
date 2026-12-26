/* 연체 목록에서 전화를 눌러도 줄이 그 자리에 있고, 잘못 눌렀으면 지울 수 있음. 이름은 모두 가상 */
const lib=require('./lib.js'),fs=require('fs'),port=8464,now='2026-12-21T00:00:00Z',shot=process.env.SHOT;let n=0,bad=0;const ck=(t,ok,x='')=>{n++;if(!ok){bad++;console.log('틀림',t,x)}};
const seed=()=>{const c={},l={};for(let i=0;i<14;i++){c['c'+i]={id:'c'+i,name:'가상'+'가나다라마바사아자차카타파하'[i],tel:'010-0000-'+(1000+i),createdAt:now};l['l'+i]={id:'l'+i,no:'T'+i,customerId:'c'+i,principal:3e6+i*1e5,rate:24,orate:0,method:'free',start:'2026-10-'+(15+i%12),createdAt:now}}return{customers:c,loans:l,payments:{},notes:{},sales:{},deposits:{}}};
(async()=>{const s=lib.serve('daebu/index.html',port),b=await lib.launch();
for(const[dn,dev]of[['아이폰',lib.devices['iPhone 13']],['작은폰',{...lib.devices['iPhone SE'],viewport:{width:320,height:568}}],['안드로이드',lib.devices['Pixel 5']],['PC',{viewport:{width:1366,height:800}}]])for(const sort of['call','']){const t=dn+(sort?' 연락순 ':' 기본순 ');
 const p=await lib.page(b,dev,seed(),port);await p.clock.setFixedTime(new Date('2026-12-26T18:00:00+09:00'));await p.evaluate(x=>localStorage.setItem('daebu-osort',x),sort);await p.reload();await p.waitForTimeout(700);await p.evaluate(()=>{location.hash='overdue'});await p.waitForTimeout(500);
 await p.evaluate(()=>addEventListener('click',e=>{if(e.target.closest('a[href^="tel:"]'))e.preventDefault()}));
 const names=()=>p.evaluate(()=>[...document.querySelectorAll('#overBody tr td:first-child b:first-child')].map(x=>x.textContent).join()),notes=()=>p.evaluate(()=>Object.values(JSON.parse(localStorage.getItem('daebu-local')).notes).length);
 const a=await names(),row=p.locator('#overBody tr').nth(2);await row.locator('.acts a[href^="tel:"]').click();await p.waitForTimeout(600);
 ck(t+'기록 1',await notes()===1);ck(t+'자리 그대로',await names()===a);ck(t+'줄에 표시',await row.locator('[data-callx]').count()===1);ck(t+'폭',await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
 await p.reload();await p.waitForTimeout(800);ck(t+'다시 열어도 그대로',await names()===a&&await row.locator('[data-callx]').count()===1);if(shot&&sort)await row.screenshot({path:shot+dn+'-call.png'});
 await row.locator('[data-callx]').click();await p.waitForTimeout(500);ck(t+'지움',await notes()===0&&await p.locator('[data-callx]').count()===0&&await names()===a);ck(t+'창 안 열림',await p.evaluate(()=>!document.querySelector('dialog[open]')));
 await p.locator('#toast button',{hasText:'되돌리기'}).click();await p.waitForTimeout(400);ck(t+'되돌리기',await notes()===1);
 await p.clock.setFixedTime(new Date('2026-12-26T18:40:00+09:00'));await p.reload();await p.waitForTimeout(800);ck(t+'30분 뒤',await p.locator('[data-callx]').count()===0&&(sort?await names()!==a:await names()===a));
 ck(t+'오류 없음',!p.errs.length,p.errs.join('|'));await p.context().close()}
console.log('확인',n,'실패',bad);await b.close();s.close();process.exit(bad?1:0)})().catch(e=>{console.log(String(e).slice(0,500));process.exit(1)});
