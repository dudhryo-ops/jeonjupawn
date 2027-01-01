// 연체이자: 밀린 달마다 그 이자일부터 오늘까지 계산, 대출 화면에서 연체 금리를 바로 적기. 돌리는 법은 run.js와 같음
const fs=require('fs'),path=require('path');
const src=fs.readFileSync(path.join(__dirname,'run.js'),'utf8'),head=src.slice(0,src.indexOf('(async()=>{\n // 1.'));
eval(head.replace(/const FILE=[^\n]+/,"var FILE=process.argv[2]||path.join(__dirname,'../../daebu/index.html');").replace("const {JSDOM,VirtualConsole}=require('jsdom');const fs=require('fs'),path=require('path');","var {JSDOM,VirtualConsole}=require('jsdom');").replace('let fails=[],oks=0;const ok=','var fails=[],oks=0;var ok=').replace('const sleep=','var sleep=').replace('const mk=','var mk=').replace('const pre=','var pre=').replace('const st=','var st='));

(async()=>{
 const D=w=>w.document,$=(w,i)=>D(w).getElementById(i),set=(w,i,v)=>{$(w,i).value=String(v);$(w,i).dispatchEvent(new w.Event('input',{bubbles:true}))};
 const T=async(n,f)=>{try{await f()}catch(e){ok(false,n,e.message.slice(0,160))}};

 const A=(o={})=>({id:'A',principal:1e7,rate:24,orate:20,method:'free',intT:'pre',start:'2026-09-05',...o}); /* 월 200,000원, 이자일 매달 4일 */
 const at=async(L,d)=>{const w=await open({seed:mk([L],[{id:'pp',loanId:'A',date:'2026-09-05',int:2e5,prin:0,amount:2e5,pre:1,mon:1}])});w.__T.set(d);w.X('resetCaches')();return w};
 const V=w=>{w.X('showLoan')('A');return $(w,'vBody')};
 await T('한 달',async()=>{const w=await at(A(),'2026-10-15'),s=w.X('loanState')(w.X('S').loans.A);ok(s.overAmt===2e5&&s.overInt===1205,'이자일(10/4)에서 11일: 200,000 × 20% × 11일 ÷ 365 = 1,205원',JSON.stringify([s.overAmt,s.overDays,s.overInt]));ok(/연체이자[^]*1,205원/.test(V(w).textContent)&&/201,205원/.test(V(w).textContent),'대출 화면에 연체이자와 합계가 나옴')});
 await T('석 달',async()=>{const w=await at(A(),'2026-12-15'),s=w.X('loanState')(w.X('S').loans.A);/* 10/4→72일, 11/4→41일, 12/4→11일 */ok(s.overAmt===6e5&&s.overInt===Math.round(2e5*.2*(72+41+11)/365),'석 달 밀리면 달마다 그 이자일부터만 셈',JSON.stringify([s.overAmt,s.overInt]))});
 await T('일부 받음',async()=>{const w=await at(A(),'2026-11-15');w.X('S').payments.q={id:'q',loanId:'A',date:'2026-10-06',int:5e4,prin:0,amount:5e4,part:1,createdAt:'2026-10-06T00:00:00Z'};w.X('resetCaches')();const s=w.X('loanState')(w.X('S').loans.A);ok(s.overAmt===35e4&&s.overInt===Math.round(.2*(15e4*42+2e5*11)/365),'일부 받은 돈은 먼저 밀린 달에서 뺌',JSON.stringify([s.overAmt,s.overInt]))});
 await T('0%',async()=>{const w=await at(A({orate:0}),'2026-10-15'),b=V(w),i=b.querySelector('#vOR');ok(!!i,'연체 금리가 0%면 바로 적는 칸이 나옴');i.value='20';i.dispatchEvent(new w.Event('input',{bubbles:true}));ok(/1,205원/.test(b.querySelector('#vORs').textContent),'적는 대로 연체이자가 나옴',b.querySelector('#vORs').textContent);ok(+w.X('S').loans.A.orate===0,'누르기 전에는 안 바뀜');b.querySelector('[data-orsave]').click();await sleep(40);ok(+w.X('S').loans.A.orate===20&&/1,205원/.test($(w,'vBody').textContent),'저장하면 대출에 남음');ok(!w.__errs.length,'예외 없음',w.__errs[0])});
 await T('정상',async()=>{const w=await at(A({orate:0}),'2026-10-04');ok(!V(w).querySelector('#vOR'),'연체가 아니면 안 나옴');ok(w.X('loanState')(w.X('S').loans.A).overInt===0,'연체가 아니면 0원')});
 console.log(`\n통과 ${oks} · 실패 ${fails.length}`);if(fails.length)console.log(fails.join('\n').slice(0,6000));process.exit(fails.length?1:0)})().catch(e=>{console.error(e);process.exit(2)});
