// 뒤로 왔을 때 보던 자리로 돌아오는지
const L=require('./lib'),file=process.argv[2]||__dirname+'/../../daebu/index.html',seed=require('./seed')(60),shot=process.argv[3];const T=new Date(Date.now()+9*36e5).toISOString().slice(0,10);
for(let i=0;i<8;i++){const id='lx'+i;seed.loans[id]={...seed.loans.l0_0,id,customerId:'c0',no:'X'+i,method:'free',term:''}}
L.serve(file,8250);(async()=>{const b=await L.launch();let bad=0;const ck=(l,ok,x='')=>{if(!ok)bad++;console.log(ok?'OK ':'XX ',l,x)};
for(const[n,d]of[['iPhone',L.devices['iPhone 15 Pro']],['Android',L.devices['Pixel 7']],['PC',{viewport:{width:1366,height:700}}]]){const p=await L.page(b,d,seed,8250);await p.evaluate(T=>localStorage.setItem('daebu-sms-'+T,'1'),T);const y=()=>p.evaluate(()=>Math.round(document.querySelector('#dView').scrollTop)),Y=()=>p.evaluate(()=>Math.round(scrollY)),near=(a,b)=>Math.abs(a-b)<4,W=ms=>p.waitForTimeout(ms);
 const go=async()=>{await p.evaluate(()=>showCust('c0'));await W(700);await p.evaluate(()=>{document.querySelector('#dView').scrollTop=420});await W(150);return y()};
 let a=await go();if(shot)await p.screenshot({path:`${shot}-${n}-a.png`});await p.evaluate(()=>document.querySelector('#dView [data-loan=lx4]').click());await W(500);ck(n+' 상세는 맨 위부터',await y()===0);await p.click('#vBack');await W(600);ck(n+' 화면 뒤로 단추',near(await y(),a),a+'→'+await y());
 await p.evaluate(()=>document.querySelector('#dView [data-loan=lx4]').click());await W(500);await p.goBack().catch(()=>{});await W(700);ck(n+' 브라우저 뒤로(밀기)',near(await y(),a)&&await p.evaluate(()=>document.querySelector('#dView').open),a+'→'+await y());
 // 고객 → 대출 → 수납 창 → 닫기 → 뒤로
 await p.evaluate(()=>document.querySelector('#dView [data-loan=lx4]').click());await W(500);await p.evaluate(()=>{document.querySelector('#dView').scrollTop=150});await W(100);const a2=await y();await p.evaluate(()=>document.querySelector('#dView [data-pay]').click());await W(700);await p.evaluate(()=>document.querySelector('#dQuick').close());await W(900);ck(n+' 수납 창 닫은 뒤',near(await y(),a2),a2+'→'+await y());await p.click('#vBack');await W(600);ck(n+' 그 다음 뒤로',near(await y(),a),a+'→'+await y());
 // 정보 수정 열었다 닫기
 await p.evaluate(()=>[...document.querySelectorAll('#dView button')].find(x=>x.textContent==='정보 수정').click());await W(700);await p.evaluate(()=>document.querySelector('#dCust').close());await W(900);ck(n+' 정보 수정 닫은 뒤',near(await y(),a),a+'→'+await y());
 await p.click('#vBack');await W(700);ck(n+' 닫기',!(await p.evaluate(()=>document.querySelector('#dView').open)));
 // 목록 → 고객 → 닫기, 목록 → 다른 화면 → 뒤로
 for(const v of['customers','loans','overdue','home']){await p.evaluate(v=>location.hash=v,v);await W(500);await p.evaluate(()=>scrollTo(0,600));await W(200);const s=await Y();if(s<50){console.log('-- ',n,v,'짧은 화면');continue}
  await p.evaluate(v=>document.querySelector('#v-'+v+' [data-cust],#v-'+v+' [data-loan]').click(),v);await W(700);await p.evaluate(()=>{if(document.querySelector('#dView').open)document.querySelector('#vBack').click()});await W(700);ck(`${n} ${v} 목록→고객→닫기`,near(await Y(),s),s+'→'+await Y());
  await p.evaluate(()=>location.hash='cal');await W(500);ck(`${n} ${v}→달력은 맨 위`,await Y()===0);await p.goBack().catch(()=>{});await W(900);ck(`${n} ${v}→달력→뒤로`,near(await Y(),s),s+'→'+await Y())}
 ck(n+' 오류 없음',!p.errs.length,p.errs)}
console.log('실패',bad);process.exit()})().catch(e=>{console.error(e);process.exit(1)})
