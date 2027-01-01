// 2027-01-01 고친 것과 새 기능 점검: 이자 금액 → 금리, 매일·매주, 달력, 합치기, 계약서. 돌리는 법은 run.js와 같음
const fs=require('fs'),path=require('path');
const src=fs.readFileSync(path.join(__dirname,'run.js'),'utf8'),head=src.slice(0,src.indexOf('(async()=>{\n // 1.'));
eval(head.replace(/const FILE=[^\n]+/,"var FILE=process.argv[2]||path.join(__dirname,'../../daebu/index.html');").replace("const {JSDOM,VirtualConsole}=require('jsdom');const fs=require('fs'),path=require('path');","var {JSDOM,VirtualConsole}=require('jsdom');").replace('let fails=[],oks=0;const ok=','var fails=[],oks=0;var ok=').replace('const sleep=','var sleep=').replace('const mk=','var mk=').replace('const pre=','var pre=').replace('const st=','var st='));
const run=(async()=>{
 const form=async(w,o)=>{const $=i=>w.document.getElementById(i),t=(i,v,e='input')=>{$(i).value=String(v);$(i).dispatchEvent(new w.Event(e,{bubbles:true}))};
  w.X('openLoan')({customerId:'c1'});await sleep(10);if(!o.keepRate)ok($('loR').value===''||o.q,'새 대출: 금리를 미리 채우지 않음');for(const[k,v]of o.in)t(k,v);return{$,t}};
 const save=async(w)=>{const n=new Set(Object.keys(w.X('S').loans)),$=i=>w.document.getElementById(i);for(let k=0;k<3&&$('dLoan').open;k++){$('fLoan').requestSubmit();await sleep(40)}return Object.values(w.X('S').loans).find(L=>!n.has(L.id))};
 {const w=await open({seed:mk([],[])});w.__T.set('2026-12-05');
  let f=await form(w,{in:[['loP',1e7],['loMI',200000]]});ok(f.$('loR').value==='24','1,000만원에 20만원 → 24%',f.$('loR').value);let L=await save(w);
  ok(L&&L.rate===24&&w.X('loanState')(L).mi===200000,'저장한 월 이자 20만원');ok(Object.values(w.X('S').payments).some(p=>p.loanId===L.id&&p.pre&&p.int===200000),'뗀 첫 달 이자 20만원이 수익에 들어감');
  f=await form(w,{q:1,in:[['loMI',170000],['loP',7e6]]});L=await save(w);ok(L&&w.X('loanState')(L).mi===170000,'이자를 먼저 적고 원금을 나중에 적어도 적은 금액 그대로',L&&L.rate);
  f=await form(w,{q:1,in:[['loP',1e7]]});f.$('fLoan').requestSubmit();await sleep(30);ok(f.$('dLoan').open&&/이자 금액이나 금리/.test(f.$('toast').textContent),'이자를 안 적으면 알려 줌',f.$('toast').textContent);f.t('loMI','0');ok(f.$('loR').value==='0','이자 0이면 금리 0');L=await save(w);ok(L&&L.rate===0,'무이자 저장');
  f=await form(w,{q:1,in:[['loP',5e6],['loR',20]]});ok(f.$('loMI').value==='83,333','거꾸로 금리를 적으면 이자가 나옴',f.$('loMI').value);f.$('dLoan').close();
  ok(!w.__errs.length,'예외 없음(등록)',w.__errs[0])}
 // 적은 금액이 1원까지 그대로 다시 나오는지
 {const w=await open({seed:mk([],[])});const mr=w.X('miRate');let bad=0,r=7;const R=()=>(r=r*16807%2147483647)/2147483647;for(let i=0;i<4000;i++){const P=Math.ceil(R()*5000)*1e4,m=['free','wint','dint'][i%3],v=1+Math.floor(R()*P*.05),x=mr(P,v,m,0);if((m==='free'?Math.round(P*x/1200):w.X('schedule')({principal:P,rate:x,term:3,method:m,start:'2026-01-01'})[0].i)!==v)bad++}ok(!bad,'이자 → 금리 → 이자 4,000번 모두 같은 금액',bad);
  bad=0;let odd='';for(let i=0;i<3000;i++){const P=Math.ceil(R()*3000)*1e4,m=i%2?'daily':'weekly',T=10+Math.floor(R()*(i%2?200:50)),D=Math.ceil(P/T*(1+R()*.4)/100)*100,x=mr(P,D,m,T),s=w.X('schedule')({principal:P,rate:x,term:T,method:m,start:'2026-01-01',pay:D});if(s.length!==T||s.some(q=>q.t!==D||q.p<0||q.i<0)||s.at(-1).bal!==0||s.reduce((a,q)=>a+q.p,0)!==P){bad++;odd=[P,m,T,D,x].join()}}ok(!bad,'일수 3,000가지: 매번 적은 금액 그대로, 원금 합이 맞음',bad+' '+odd)}
 // 일수 100만원 하루 12,000원 × 100일, 매주 일수, 매주 이자
 {const w=await open({seed:mk([],[])});w.__T.set('2026-12-01');
  let f=await form(w,{in:[['loM','daily'],['loP',1e6],['loT',100],['loMI',12000]]});ok(/실제 연이율은 약 /.test(f.$('loPrev').textContent),'일수: 실제 연이율을 함께 보여 줌',f.$('loPrev').textContent);let L=await save(w);
  w.__T.set('2026-12-04');let s=w.X('loanState')(L);ok(s.overAmt===24000&&s.overDays===2&&s.dueToday===12000,'일수: 3일째에 2일 치 밀림 + 오늘 치',JSON.stringify([s.overAmt,s.overDays,s.dueToday]));
  await pay(w,L.id,{int:3*w.X('schedule')(L)[0].i,prin:36000-3*w.X('schedule')(L)[0].i});s=w.X('loanState')(L);ok(s.status==='진행'&&!s.overAmt&&s.next.due==='2026-12-05','3일 치를 받으면 연체가 풀림',JSON.stringify([s.status,s.next]));
  w.__T.set('2026-12-01');f=await form(w,{q:1,in:[['loM','weekly'],['loP',1e6],['loT',10],['loMI',120000]]});L=await save(w);let q=w.X('schedule')(L);ok(q[0].due==='2026-12-08'&&q[0].t===120000&&q.at(-1).due==='2027-02-09','매주 일수: 7일마다 12만원씩 10번',JSON.stringify([q[0],q.at(-1)]));
  f=await form(w,{q:1,in:[['loM','wint'],['loP',1e7],['loT',8],['loMI',50000]]});L=await save(w);q=w.X('schedule')(L);ok(q[0].t===50000&&q.at(-1).p===1e7&&q.at(-1).i===50000,'매주 이자 5만원, 원금은 마지막에');
  w.__T.set('2026-12-08');await pay(w,L.id,{int:50000,prin:5e6});s=w.X('loanState')(L);ok(s.bal===5e6&&s.next.un===25000,'원금 절반을 갚으면 다음 주 이자도 절반',JSON.stringify(s.next));
  w.X('openExt')(L.id);const d=w.document;ok(/8주/.test(d.getElementById('exNow').textContent)&&/주/.test(d.getElementById('exN').textContent),'만기 연장도 주 단위');d.getElementById('dExt').close();
  w.X('showLoan')(L.id);ok(/매주 이자 · 8주/.test(d.getElementById('vBody').textContent),'대출 화면에 매주 이자 · 8주');
  w.X('render')();ok(!w.__errs.length,'예외 없음(매일·매주)',w.__errs[0])}
 // 예전에 등록한 일수·월 대출은 그대로
 {const w=await open({seed:mk([],[])});const a=w.X('schedule')({principal:1e6,rate:73,term:65,method:'daily',start:'2026-01-01'});ok(a[0].p===15384&&a.at(-1).due==='2026-03-07'&&a.reduce((x,y)=>x+y.p,0)===1e6,'예전 일수 대출의 회차는 바뀌지 않음')}
 // 달력
 {const w=await open({seed:mk(['A','B'].map(id=>({id,principal:6e6,method:'annuity',term:12,start:'2026-10-20'})),[])});w.__T.set('2026-11-20');const r=w.X('loanState')(w.X('S').loans.A).rows[0];
  await w.X('put')('payments',{id:'z1',loanId:'A',date:'2026-11-20',amount:r.t,int:r.i,prin:r.p});await w.X('put')('payments',{id:'z2',loanId:'B',date:'2026-11-20',amount:r.i+1000,int:r.i,prin:1000});
  const c=w.X('calDue')('2026-11-20',w.X('states')(),Object.values(w.X('S').loans));ok(c.length===2&&c.every(x=>x[1]===r.t)&&c[0][2]===0&&c[1][2]===r.t-r.i-1000,'달력: 다 낸 대출도 나오고 받은 돈이 맞음',JSON.stringify(c.map(x=>x.slice(1))))}
 // 합치기
 {const seed=()=>mk([{id:'B',principal:5e6,start:'2026-10-20',customerId:'c2'}],[],{customers:{c2:{id:'c2',name:'둘째',tel:'010-0000-0001',smsOff:true}}});let w=await open({seed:seed()});await w.X('mergeInto')('c1',['c2']);ok(w.X('S').customers.c1.smsOff===true&&!w.X('S').customers.c2&&w.X('S').loans.B.customerId==='c1','합쳐도 안내 문자 빼기가 남음');
  w=await open({seed:seed()});w.X("db={collection:c=>({doc:i=>({set:()=>c==='loans'?Promise.reject(new Error('x')):Promise.resolve(),delete:()=>Promise.resolve()})})}");const u=await w.X('mergeInto')('c1',['c2']);ok(u===null&&w.X('S').customers.c2,'대출 저장이 실패하면 고객을 지우지 않음')}
 // 계약서
 {const w=await open({seed:mk([{id:'A',principal:5e6,start:'2026-10-20'},{id:'B',principal:5e6,rate:20,start:'2026-10-20'}],[])});const g=()=>w.document.querySelector('#printArea .gap')?.textContent||'';w.X('printContract')('A');const a=g();w.X('printContract')('B');ok(!/20%보다 높음/.test(a)&&!/20%보다 높음/.test(g()),'계약서: 20%를 넘어도 알리지 않음(알림은 등록 첫 저장에서만)')}
 // 저장하지 못한 회사 정보
 {const w=await open({seed:mk([],[])});w.X("window.__f=[];db={forget:(a,b)=>window.__f.push(a+'/'+b),doc:()=>({set:()=>Promise.reject(new Error('x'))}),collection:()=>({doc:()=>({set:()=>Promise.resolve()})})}");const r=await w.X('saveCo')({bank:'새계좌'});ok(r===false&&w.__f[0]==='settings/company'&&w.X('S').settings.bank!=='새계좌','저장 실패한 계좌는 보관함에서도 뺌')}
 console.log(`\n통과 ${oks} · 실패 ${fails.length}`);if(fails.length)console.log(fails.join('\n'));process.exit(fails.length?1:0)})().catch(e=>{console.error(e);process.exit(2)});
