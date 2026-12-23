const {chromium,devices}=require('/opt/npm-tools/node_modules/playwright');const http=require('http'),fs=require('fs');
const file=process.argv[2]||__dirname+'/../daebu/index.html';
http.createServer((q,r)=>{r.setHeader('content-type','text/html;charset=utf-8');if(q.url.split('?')[0]==='/'){r.end(fs.readFileSync(file,'utf8').replace(/<script src="[^"]+"><\/script>/g,''))}else{r.statusCode=404;r.end()}}).listen(8123);
const D=n=>new Date(Date.now()+9e5*4*9-n*864e5).toISOString().slice(0,10);
const seed={customers:{c3:{id:'c3',name:'고둘째',tel:'01000000004'},c4:{id:'c4',name:'고TRUONGVANNAM',tel:'아내 010-0000-0005, 본인 010-0000-0006'},c1:{id:'c1',name:'시험고객',tel:'010-0000-0001',birth:'1970-01-01'},c2:{id:'c2',name:'고시험',tel:'010-0000-0002 (남) 010-0000-0003'}},loans:{L1:{id:'L1',no:'T1',customerId:'c1',principal:5000000,rate:24,start:D(95),method:'만기일시',term:12},L2:{id:'L2',no:'T2',customerId:'c1',principal:2000000,rate:24,start:D(5),method:'만기일시',term:12}}};
(async()=>{const b=await chromium.launch({executablePath:'/usr/bin/google-chrome'});let bad=0;
for(const [nm,dv] of [['iPhone',devices['iPhone 15 Pro']],['Android',devices['Pixel 7']],['PC',{viewport:{width:1280,height:850}}]]){
 const {defaultBrowserType,...o}=dv;const x=await b.newContext({...o,locale:'ko-KR',timezoneId:'Asia/Seoul'});const p=await x.newPage();const errs=[];p.on('pageerror',e=>errs.push(e.message));
 await p.addInitScript(s=>{if(location.protocol==='about:')return;if(!localStorage.getItem('daebu-local'))localStorage.setItem('daebu-local',s);window.NG=window.NG||[];const ps=history.pushState;history.pushState=function(...a){if(!navigator.userActivation.isActive)NG.push('push');return ps.apply(this,a)};window.TEL=0;addEventListener('click',e=>{const a=e.target.closest?.('a[href^="tel:"]');if(a){setTimeout(()=>{if(!e.defaultPrevented)TEL++},0);}},false);document.addEventListener('click',e=>{const a=e.target.closest?.('a[href^="tel:"]');if(a)a.removeAttribute('target')})},JSON.stringify(seed));
 const st=()=>p.evaluate(()=>({h:location.hash||'#home',open:[...document.querySelectorAll('dialog[open]')].map(d=>d.id).join(','),t:document.querySelector('#dView[open]')?.innerText.replace(/\s+/g,' ').slice(0,12)||'',n:history.length}));
 const ck=async(l,h,open,t)=>{await p.waitForTimeout(700);const s=await st();const ok=s.h===h&&s.open===open&&(!t||s.t.includes(t));if(!ok)bad++;console.log(nm,ok?'OK ':'XX ',l,JSON.stringify(s))};
 const tap=async(sel)=>{const l=p.locator(sel).filter({visible:true}).first();await l.scrollIntoViewIfNeeded();await (o.hasTouch?l.tap():l.click())};
 const back=()=>p.evaluate(()=>history.back());
 const fresh=async()=>{await p.goto('about:blank');await p.goto('http://localhost:8123/');await p.waitForTimeout(400);await p.evaluate(()=>location.hash='customers');await p.waitForTimeout(400)};
 const cust=async()=>{await fresh();await tap('#v-customers [data-cust=c1]');await p.waitForTimeout(500)};
 await cust();await ck('고객 열기','#customers','dView','시험고객');await back();await ck('뒤로=명단','#customers','');await back();await ck('뒤로=홈','#home','');
 await cust();await tap('#dView [data-loan=L1]');await ck('대출 상세','#customers','dView','T1');await back();await ck('뒤로=고객','#customers','dView','시험고객');await back();await ck('뒤로=명단','#customers','');
 for(const s of ['[data-editcust]','[data-newloan]','[data-pay=L1]']){
  await cust();await tap('#dView '+s);await p.waitForTimeout(600);await tap('dialog.modal[open] .mtop .back');await ck(s+' X=고객','#customers','dView','시험고객');await back();await ck(' 뒤로=명단','#customers','');await back();await ck(' 뒤로=홈','#home','');
  await cust();await tap('#dView '+s);await p.waitForTimeout(600);await back();await ck(s+' 뒤로=고객','#customers','dView','시험고객');await back();await ck(' 뒤로=명단','#customers','');}
 // 대출 수정까지 들어갔다 저장
 await cust();await tap('#dView [data-loan=L1]');await p.waitForTimeout(500);await tap('#dView [data-editloan]');await p.waitForTimeout(600);await tap('dialog[open] .mtop .back');await ck('수정 X=대출','#customers','dView','T1');await back();await ck(' 뒤로=고객','#customers','dView','시험고객');await back();await ck(' 뒤로=명단','#customers','');
 await cust();await tap('#dView [data-loan=L1]');await p.waitForTimeout(500);await tap('#dView [data-editloan]');await p.waitForTimeout(600);await tap('#dLoan [data-submit]');await ck('수정 저장=대출','#customers','dView','T1');await back();await ck(' 뒤로=고객','#customers','dView','시험고객');
 // 고객 화면에서 새 대출 저장
 await cust();await tap('#dView [data-newloan]');await p.waitForTimeout(600);await p.fill('#loP','1000000');await tap('#dLoan [data-submit]');await p.waitForTimeout(500);if(await p.evaluate(()=>document.querySelector('#dLoan').open))await tap('#dLoan [data-submit]');await ck('새 대출 저장','#customers','dView','2612-');await back();await ck(' 뒤로=고객','#customers','dView','시험고객');
 // 두 번 누름: 창 닫고 바로 같은 자리
 if(o.hasTouch){for(const s of ['[data-editcust]','[data-pay=L1]','[data-newloan]']){await cust();const tb=await p.locator('#dView a[href^="tel:"]').first().boundingBox();await tap('#dView '+s);await p.waitForTimeout(700);
   // X 를 전화번호 자리에 오도록 창을 옮김
   await p.evaluate(([y])=>{const d=document.querySelector('dialog.modal[open]');d.classList.add('settled');const r=d.querySelector('.mtop .back').getBoundingClientRect();d.style.transform=`translateY(${y-(r.top+r.height/2)}px)`},[tb.y+tb.height/2]);
   const r=await p.locator('dialog.modal[open] .mtop .back').boundingBox();const n0=await p.evaluate(()=>TEL);const X=Math.max(r.x+10,tb.x+4),Y=tb.y+tb.height/2;await p.touchscreen.tap(X,Y);await p.waitForTimeout(130);await p.touchscreen.tap(X,Y);await p.waitForTimeout(400);const n1=await p.evaluate(()=>TEL);if(n1!==n0)bad++;console.log(nm,n1===n0?'OK ':'XX ',s+' X 두 번 누름 → 전화',n1-n0)}
  await p.waitForTimeout(300);await tap('#dView a[href^="tel:"]');await p.waitForTimeout(200);console.log(nm,'전화 한 번 누름',await p.evaluate(()=>TEL),await p.evaluate(()=>document.querySelector('#toast')?.innerText))}
 // 메뉴 창
 await fresh();if(o.hasTouch){await tap('[data-act=more]');await p.waitForTimeout(500);await tap('#dMore a[href="#stats"]');await ck('메뉴→통계','#stats','');await back();await ck(' 뒤로=명단','#customers','');await back();await ck(' 뒤로=홈','#home','')}
 await fresh();await tap('a[href="#home"]');await ck('탭 홈','#home','');await tap('a[href="#loans"]');await ck('탭 대출','#loans','');await back();await ck(' 뒤로=홈','#home','');
 // 새로고침
 await cust();await p.reload();await ck('새로고침','#customers','');await back();await ck(' 뒤로=홈','#home','');
 // 앞으로
 await cust();await back();await p.waitForTimeout(500);await p.evaluate(()=>history.forward());await ck('앞으로','#customers','');await back();await ck(' 뒤로=홈','#home','');
 // 기록이 건너뛰어진 경우
 await cust();await tap('#dView [data-loan=L1]');await p.waitForTimeout(500);await p.evaluate(()=>history.go(-3));await ck('건너뛴 뒤로=고객','#customers','dView','시험고객');await back();await ck(' 뒤로=명단','#customers','');await back();await ck(' 뒤로=홈','#home','');
 // 금리
 await p.evaluate(()=>{const d=JSON.parse(localStorage.getItem('daebu-local'));const b=d.loans.L1;for(const[i,r,P,rp]of[['R1',8.23,3000000,2000000],['R2',20,6000000,1000000],['R3',15,1000000,0],['R4',30,400000,0],['R5','',900000,0]])d.loans[i]={...b,id:i,no:i,rate:r,principal:P,repaid:rp||'',method:'free',term:'',lastInt:''};localStorage.setItem('daebu-local',JSON.stringify(d))});
 await p.goto('about:blank');await p.goto('http://localhost:8123/');await p.waitForTimeout(400);await p.evaluate(()=>location.hash='loans');await p.waitForTimeout(500);console.log(nm,await p.locator('#rtCard').innerText());await p.screenshot({path:nm+'-home.png'});
 await tap('#rtCard [data-rt]');await p.waitForTimeout(800);await p.screenshot({path:nm+'-rt.png'});console.log(nm,(await p.locator('#rtBody').innerText()).replace(/\n+/g,' / '));console.log(await p.evaluate(()=>[...document.querySelectorAll('#rtBody input[data-id]:checked')].map(x=>x.dataset.id).join()));
 await tap('#rtGo');await p.waitForTimeout(600);const rr=()=>p.evaluate(()=>{const l=JSON.parse(localStorage.getItem('daebu-local')).loans;return['R1','R2','R3','R4','R5'].map(i=>l[i].rate+'/'+l[i].orate).join(' ')});
 const r1=await rr();if(r1!=='24/0 24/0 15/0 30/0 24/0')bad++;console.log(nm,'바꾼 뒤',r1);await p.locator('#toast button').click();await p.waitForTimeout(400);console.log(nm,'되돌림',await rr());
 await p.evaluate(()=>location.hash='export');await p.waitForTimeout(400);await p.fill('#sRate','19.5');await p.fill('#sORate','3');await tap('#sSave');await p.waitForTimeout(500);await p.evaluate(()=>location.hash='home');await p.waitForTimeout(400);await tap('[data-act=add]');await p.waitForTimeout(500);await tap('#dAdd [data-act=newLoan]');await p.waitForTimeout(500);const nr=await p.evaluate(()=>document.querySelector('#loR').value+'/'+document.querySelector('#loOR').value);if(nr!=='19.5/3')bad++;console.log(nm,'내 금리로 새 대출',nr);
 // 전화번호
 await p.goto('about:blank');await p.goto('http://localhost:8123/');await p.waitForTimeout(500);await p.fill('#q','고');await p.waitForTimeout(300);await p.screenshot({path:nm+'-hits.png'});console.log(nm,(await p.locator('#hits').innerText()).replace(/\n+/g,' / '));
 await tap('#hits [data-cust=c2]');await p.waitForTimeout(600);const hr=await p.evaluate(()=>[...document.querySelectorAll('#dView a[href^="tel:"]')].map(a=>a.href).join());if(hr!=='tel:01000000002,tel:01000000003')bad++;console.log(nm,hr);await p.screenshot({path:nm+'-cust.png'});
 await tap('#dView [data-editcust]');await p.waitForTimeout(500);await p.locator('#cuTel').press('End');await p.locator('#cuTel').pressSequentially(' ');const tv=await p.inputValue('#cuTel');if(!tv.includes('0003'))bad++;console.log(nm,'수정칸',tv);
 const ov=await p.evaluate(()=>document.documentElement.scrollWidth-innerWidth);if(ov>0)bad++;
 await p.goto('http://localhost:8123/#customers');await p.reload();await p.waitForTimeout(500);await p.screenshot({path:nm+'-list.png'});
 // 입금 나눠 적기
 await p.evaluate(()=>{const d=JSON.parse(localStorage.getItem('daebu-local'));const D=n=>new Date(Date.now()+324e5-n*864e5).toISOString().slice(0,10);d.settings={};const b={customerId:'c4',method:'free',rate:24,start:D(31)};d.loans={A1:{...b,id:'A1',no:'A1',principal:2000000},A2:{...b,id:'A2',no:'A2',principal:4000000}};d.payments={x:{id:'x',depId:'q1',loanId:'A1',date:D(1),int:40000,prin:0,amount:40000,way:'계좌이체',createdAt:new Date().toISOString(),createdBy:'u'}};d.deposits={q1:{id:'q1',name:'카뱅고TRUONGVANNAM',amount:120000,date:D(1),time:'15:58'}};localStorage.setItem('daebu-local',JSON.stringify(d))});
 await p.goto('about:blank');await p.goto('http://localhost:8123/#bank');await p.waitForTimeout(700);await p.screenshot({path:nm+'-bank.png'});console.log(nm,'입금',(await p.locator('li.bk').innerText()).replace(/\n+/g,' / '));
 await tap('li.bk .pri');await p.waitForTimeout(400);const q=await p.evaluate(()=>Object.values(JSON.parse(localStorage.getItem('daebu-local')).payments).map(x=>x.loanId+x.int).join());if(q!=='A140000,A280000')bad++;console.log(nm,'수납 뒤',q);
 // Esc
 await p.evaluate(()=>localStorage.removeItem('daebu-local'));
 if(!o.hasTouch){await cust();await tap('#dView [data-loan=L1]');await p.waitForTimeout(500);await p.keyboard.press('Escape');await ck('Esc=고객','#customers','dView','시험고객');await p.keyboard.press('Escape');await ck('Esc=명단','#customers','');await back();await ck(' 뒤로=홈','#home','')}
 const ng=await p.evaluate(()=>NG.length);console.log(nm,'누름 없이 넣은 기록',ng,'오류',errs.join('|')||'없음');if(errs.length)bad++;await x.close()}
console.log('실패',bad);process.exit()})().catch(e=>{console.error(e.message.slice(0,1500));process.exit(1)});
