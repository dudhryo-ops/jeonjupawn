// 검토에서 찾은 것: 전화번호 확인, 은행 이름이 붙은 입금자명, 채무 확인서의 연체이자. 돌리는 법은 run.js와 같음
const fs=require('fs'),path=require('path');
const src=fs.readFileSync(path.join(__dirname,'run.js'),'utf8'),head=src.slice(0,src.indexOf('(async()=>{\n // 1.'));
eval(head.replace(/const FILE=[^\n]+/,"var FILE=process.argv[2]||path.join(__dirname,'../../daebu/index.html');").replace("const {JSDOM,VirtualConsole}=require('jsdom');const fs=require('fs'),path=require('path');","var {JSDOM,VirtualConsole}=require('jsdom');").replace('let fails=[],oks=0;const ok=','var fails=[],oks=0;var ok=').replace('const sleep=','var sleep=').replace('const mk=','var mk=').replace('const pre=','var pre=').replace('const st=','var st='));
(async()=>{
 const $=(w,i)=>w.document.getElementById(i),set=(w,i,v)=>{$(w,i).value=String(v);$(w,i).dispatchEvent(new w.Event('input',{bubbles:true}))},T=w=>$(w,'toast').textContent,cs=w=>Object.values(w.X('S').customers);
 {const w=await open({seed:mk([],[])});w.__T.set('2026-12-05');
  const cust=async(tel,c)=>{w.X('openCust')(c);await sleep(20);if(!c)set(w,'cuName','새'+tel);set(w,'cuTel',tel);$(w,'fCust').requestSubmit();await sleep(40)};
  for(const t of['12345','0101234','02123','없음']){const n=cs(w).length;await cust(t);ok($(w,'dCust').open&&cs(w).length===n&&/번호/.test(T(w)),`고객 등록 "${t}": 먼저 물음`,T(w));$(w,'fCust').requestSubmit();await sleep(40);ok(!$(w,'dCust').open&&cs(w).length===n+1,`"${t}": 한 번 더 누르면 저장`,T(w))}
  for(const t of['01012345678','0111234567','021234567','0631234567','15881234','+82 10-2222-3333','+998901234567']){const n=cs(w).length;await cust(t);ok(!$(w,'dCust').open&&cs(w).length===n+1,`정상 번호 ${t}: 묻지 않음`,T(w));if($(w,'dCust').open)$(w,'dCust').close()}
  const old=cs(w).find(c=>c.name==='새12345');w.X('openCust')(old);await sleep(20);set(w,'cuMemo','메모');$(w,'fCust').requestSubmit();await sleep(40);ok(!$(w,'dCust').open,'예전 번호를 안 바꾸고 고치면 묻지 않음',T(w));
  w.X('openLoan')({});await sleep(30);for(const[i,v]of[['loCQ','홍새로'],['loNTel','54321'],['loNAddr','가상시'],['loP',1e7],['loMI',150000]])set(w,i,v);$(w,'fLoan').requestSubmit();await sleep(50);ok($(w,'dLoan').open&&/번호/.test(T(w)),'대출 등록의 새 고객 번호도 먼저 물음',T(w));$(w,'fLoan').requestSubmit();await sleep(50);ok(!$(w,'dLoan').open&&cs(w).some(c=>c.name==='홍새로'),'한 번 더 누르면 대출 저장',T(w));
  {const c=cs(w).find(c=>c.name==='새01012345678');w.X('openLoan')({customerId:c.id});await sleep(30);set(w,'loP',1e7);set(w,'loMI',150000);set(w,'loNTel','777');$(w,'fLoan').requestSubmit();await sleep(50);ok($(w,'dLoan').open&&/번호/.test(T(w)),'기존 고객 번호를 잘못 고쳐도 물음',T(w));$(w,'dLoan').close();
   w.X('openLoan')({customerId:old.id});await sleep(30);set(w,'loP',1e7);set(w,'loMI',150000);$(w,'fLoan').requestSubmit();await sleep(50);ok(!$(w,'dLoan').open,'예전 번호 그대로면 대출 등록에서 묻지 않음',T(w))}
  ok(!w.__errs.length,'예외 없음',w.__errs[0])}
 {const w=await open({seed:mk([],[])});w.__T.set('2026-12-05');const nm=s=>{const r=w.X('readPaste')(s);return(r?.list||[]).map(x=>x.name).join('|')};
  for(const b of['국민은행','KB','가상은행','iM뱅크','SBI저축은행','OK저축은행','전북은행','산림조합','하나은행','카카오뱅크'])ok(nm(`[Web발신]\n${b} 12/05 10:50\n입금 200,000원\n${b} 김하나\n잔액 1,000,000원`)==='김하나',`${b}: 이름만 남음`,nm(`[Web발신]\n${b} 12/05 10:50\n입금 200,000원\n${b} 김하나\n잔액 1,000,000원`));
  for(const b of['가상은행','iM뱅크','SBI저축은행','국민은행'])ok(nm(`${b} 입금 200,000원 김하나 12/05 10:50 잔액 1,000,000원`)==='김하나',`${b} 한 줄 문자`,nm(`${b} 입금 200,000원 김하나 12/05 10:50 잔액 1,000,000원`));
  const H='12/05 10:50 김하나 200,000원\n';
  for(const[l,e]of[['[Web발신] 가상은행 12/04 09:00 입금 50,000원 모름이 잔액 1,234,567원','모름이'],['[Web발신]\n국민 12/04 09:00 입금 50,000원 모름이 잔액 1,234,567원','모름이'],['iM뱅크 입금 50,000원 모름이 12/04 09:00','모름이'],['12/04 09:00 우리 마트 50,000원','우리 마트'],['12/04 09:00 입금 50,000원 하나 미용실','하나 미용실'],['가상은행 12/04 09:00 입금 50,000원','가상은행']])ok(nm(H+l)==='김하나|'+e,`다른 내역과 섞어 붙임: ${e}`,nm(H+l));
  ok(nm(`[Web발신]\n[KB]12/05 10:50\n입금 200,000원\n은행나무식당\n잔액 1,000,000원`)==='은행나무식당','은행으로 시작하는 상호는 그대로',nm(`[Web발신]\n[KB]12/05 10:50\n입금 200,000원\n은행나무식당\n잔액 1,000,000원`));
  ok(nm(`[Web발신]\n[KB]12/05 10:50\n입금 200,000원\n가상은행\n잔액 1,000,000원`)==='가상은행','은행 이름뿐이면 보낸 사람으로 둠',nm(`[Web발신]\n[KB]12/05 10:50\n입금 200,000원\n가상은행\n잔액 1,000,000원`))}
 {const L=(id,o)=>({id,principal:1e7,rate:24,start:'2026-08-01',orate:20,...o}),w=await open({seed:mk([L('A'),L('B',{orate:0})],[])});w.__T.set('2026-12-05');
  const s=w.X('loanState')(w.X('S').loans.A),f=s.overInt.toLocaleString('ko-KR')+'원';ok(s.overInt>0,'연체이자가 있는 대출');
  w.X('openCert')('A');let t=$(w,'msgT').value;ok(t.includes('연체이자')&&t.includes(f),'대출 확인서에 연체이자',t);ok(!/연체이자.*\n*.*오늘 완제 시 금액: .*연체/.test(t)&&/따로/.test(t),'완제 금액에 들어 있지 않음을 적음',t);
  w.X('openCert')('B');t=$(w,'msgT').value;ok(!/연체이자/.test(t),'연체 금리 0%면 연체이자 줄 없음',t);
  w.X('openCertAll')(w.X('S').loans.A.customerId);t=$(w,'msgT').value;ok(t.includes('연체이자 '+f)&&t.includes('연체이자 합계: '+f),'고객 전체 확인서에도 연체이자',t)}
 console.log(`\n통과 ${oks} · 실패 ${fails.length}`);if(fails.length)console.log(fails.join('\n').slice(0,3500));process.exit(fails.length?1:0)})().catch(e=>{console.error(e);process.exit(2)});
