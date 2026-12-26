// 대부장부 매일 쓰는 동작 자동 점검 (브라우저 없이 jsdom으로). 화면 배치·자판·터치는 못 봄 → 실제 폰은 따로 확인.
// 돌리는 법: (한 번) npm i jsdom@26  →  TZ=Asia/Seoul NODE_PATH=<jsdom 설치한 폴더>/node_modules node tests/jsdom/run.js [daebu/index.html]
// 날짜는 앱 안의 '오늘'을 바꿔 가며 셈(ASOF). 실패하면 끝에 목록과 함께 1로 끝남.
const {JSDOM,VirtualConsole}=require('jsdom');const fs=require('fs'),path=require('path');
const FILE=process.argv[2]||path.join(__dirname,'../../daebu/index.html');
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
let fails=[],oks=0;const ok=(c,name,info='')=>{if(c){oks++;console.log('OK ',name)}else{fails.push(name+' '+info);console.log('XX ',name,info)}};
async function open({seed,demo=false,width=390}={}){
  let html=fs.readFileSync(FILE,'utf8');const dir=path.dirname(FILE);
  html=html.replace(/<script src="([^"]+)"><\/script>/g,(m,s)=>demo&&s.startsWith('demo.js')?'<script>'+fs.readFileSync(dir+'/demo.js','utf8')+'</script>':'');
  const hook="let ASOF='';const today=()=>ASOF||fmt(new Date());";if(!html.includes(hook))throw new Error('ASOF 줄을 못 찾음: 점검 스크립트를 고쳐야 함');
  html=html.replace(hook,hook+"window.__x=c=>eval(c);window.__T={set:d=>{ASOF=d}};");
  const errs=[],vc=new VirtualConsole();vc.on('jsdomError',e=>errs.push(String(e.message||e)+' '+String(e.detail?.stack||'').split('\n')[1]));
  const dom=new JSDOM(html,{url:'http://localhost/daebu/'+(demo?'?demo':''),runScripts:'dangerously',pretendToBeVisual:true,virtualConsole:vc,beforeParse(w){
    if(seed)w.localStorage.setItem('daebu-local',JSON.stringify(seed));Object.defineProperty(w,'innerWidth',{value:width,configurable:true});
    w.matchMedia=q=>({matches:/max-width:\s*(\d+)/.test(q)?width<=+RegExp.$1:/min-width:\s*(\d+)/.test(q)?width>=+RegExp.$1:false,addEventListener(){},removeEventListener(){},addListener(){},removeListener(){}});
    w.scrollTo=()=>{};w.visualViewport={width,height:800,offsetTop:0,scale:1,addEventListener(){},removeEventListener(){}};w.Element.prototype.scrollIntoView=function(){};w.print=()=>{};
    w.IntersectionObserver=w.ResizeObserver=class{observe(){}unobserve(){}disconnect(){}};w.navigator.vibrate=()=>{};const DP=w.HTMLDialogElement.prototype;if(!DP.showModal){DP.showModal=function(){this.setAttribute('open','')};DP.show=DP.showModal;DP.close=function(){if(!this.hasAttribute('open'))return;this.removeAttribute('open');this.dispatchEvent(new w.Event('close'))}}w.HTMLCanvasElement.prototype.getContext=()=>null}});
  const w=dom.window;await sleep(700);w.__errs=errs;w.X=c=>w.__x(c);return w}
const mk=(loans,pays,extra={})=>{const L={},P={};for(const l of loans)L[l.id]={no:l.id,customerId:'c1',method:'free',rate:24,orate:0,intT:'pre',createdAt:(l.start||'2026-01-01')+'T00:00:00.000Z',...l};let i=0;for(const p of pays||[]){i++;P[p.id||'q'+i]={id:p.id||'q'+i,createdAt:p.date+'T0'+Math.min(9,i)+':00:00.000Z',amount:(p.prin||0)+(p.int||0),...p}}
  return{customers:{c1:{id:'c1',name:'시험고객',tel:'010-0000-0001'},...(extra.customers||{})},loans:L,payments:P,notes:{},sales:{},deposits:{},settings:{rate:24}}};
const pre=(id,d,v)=>({loanId:id,date:d,int:v,prin:0,mon:1,owe:0,pre:1});
async function pay(w,loanId,o){const $=i=>w.document.getElementById(i),ev=(el,t='input')=>el.dispatchEvent(new w.Event(t,{bubbles:true}));
  w.X('openPay')(loanId,o.payoff);const fillI=$('paI').value;if(o.date){$('paD').value=o.date;ev($('paD'))}if(o.prin!=null){$('paP').value=String(o.prin);ev($('paP'))}const afterP=$('paI').value;if(o.int!=null){$('paI').value=String(o.int);ev($('paI'))}
  w.X('payRem')();const rem=!$('paPartW').hidden;if(o.rem){$('paRem').value=o.rem;ev($('paRem'),'change')}const n0=Object.keys(w.X('S').payments).length;
  for(let k=0;k<(o.tries||4);k++){$('fPay').requestSubmit();await sleep(30);if(!$('dPay').open)break;if(!$('paDup').hidden){$('paDupYes').click();await sleep(30)}}
  const open=$('dPay').open;if(open)$('dPay').close();return{fillI,afterP,rem,open,saved:Object.keys(w.X('S').payments).length-n0,toast:$('toast').textContent}}
const st=(w,id,d)=>{w.__T.set(d);const s=w.X('loanState')(w.X('S').loans[id]);return s};

(async()=>{
 // 1. 이자일 규칙: 대출일 기준 매달 하루 전, 이자일 다음 날부터 연체 1일
 {const w=await open({seed:mk([{id:'A',principal:5e6,start:'2026-10-20'}],[pre('A','2026-10-20',1e5)])});
  ok(st(w,'A','2026-11-19').next.due==='2026-11-19'&&st(w,'A','2026-11-19').status==='진행','이자일 10/20 대출 → 11/19, 당일은 진행');
  ok(st(w,'A','2026-11-20').status==='연체'&&st(w,'A','2026-11-20').overDays===1,'이자일 다음 날 연체 1일');
  ok(st(w,'A','2026-11-10').payoff===5e6,'첫 이자일 전 완제 = 원금만');
  ok(!w.__errs.length,'예외 없음(이자일)',w.__errs[0])}
 // 2. 이자일에 원금 100만을 함께 받으면 이자는 남은 원금 기준 8만
 {const w=await open({seed:mk([{id:'A',principal:5e6,start:'2026-10-20'}],[pre('A','2026-10-20',1e5)])});w.__T.set('2026-11-19');
  const r=await pay(w,'A',{prin:1e6});ok(r.afterP==='80,000'||r.afterP==='80000','원금 100만과 함께 받을 이자 8만',r.afterP)}
 // 3. 같은 날 이자 8만 먼저, 원금 100만 나중 → 다음 달 8만 (넘긴 2만이 남으면 안 됨)
 {const w=await open({seed:mk([{id:'A',principal:5e6,start:'2026-10-20'}],[pre('A','2026-10-20',1e5)])});w.__T.set('2026-11-19');
  await pay(w,'A',{int:80000});await pay(w,'A',{prin:1e6,int:0});const s=st(w,'A','2026-12-19');ok(s.next.un===80000&&s.status==='진행','같은 날 이자 먼저·원금 나중 → 12/19 받을 돈 8만',JSON.stringify([s.next,s.owe]))}
 // 4. 모자란 이자를 넘긴 뒤 그 돈만 따로 받으면 '모자람'으로 묻지 않음, 다음 달 이자는 그대로 남음
 {const w=await open({seed:mk([{id:'A',principal:5e6,start:'2026-10-20'}],[pre('A','2026-10-20',1e5)])});w.__T.set('2026-11-19');
  await pay(w,'A',{int:70000,rem:'carry'});w.__T.set('2026-11-25');const r=await pay(w,'A',{int:30000});ok(!r.rem&&r.saved===1,'넘긴 이자 3만만 받기: 모자람 안내 없이 저장');
  const s=st(w,'A','2026-12-20');ok(s.status==='연체'&&s.overAmt===1e5,'그다음 달(12/19) 이자 10만은 그대로 밀림',JSON.stringify([s.overAmt,s.owe]))}
 // 4-2. 이자가 조금이라도 모자라면 물어봄(사장님 규칙 12-27)
 {const w=await open({seed:mk([{id:'A',principal:3e8,start:'2026-10-20'}],[pre('A','2026-10-20',6e6)])});w.__T.set('2026-11-19');
  const r=await pay(w,'A',{int:5950000,tries:1});ok(r.rem,'큰 대출 이자 5만원 모자라면 물어봄');const w2=await open({seed:mk([{id:'A',principal:5e6,start:'2026-10-20'}],[pre('A','2026-10-20',1e5)])});w2.__T.set('2026-11-19');const r2=await pay(w2,'A',{int:99000,tries:1});ok(r2.rem,'10만원 이자에 9.9만원 들어오면 물어봄');const w3=await open({seed:mk([{id:'A',principal:5e6,start:'2026-10-20'}],[pre('A','2026-10-20',1e5)])});w3.__T.set('2026-11-19');const r3=await pay(w3,'A',{int:100000});ok(!r3.rem&&r3.saved===1,'딱 맞으면 묻지 않고 저장')}
 // 4-3. 밀린 이자가 있는데 원금만 먼저 받아도 받을 이자는 그대로(사장님 규칙 12-27)
 {const w=await open({seed:mk([{id:'A',principal:5e6,start:'2026-10-20'}],[pre('A','2026-10-20',1e5)])});w.__T.set('2027-01-05');const b=st(w,'A','2027-01-05').overAmt;
  w.__T.set('2027-01-05');await pay(w,'A',{prin:1e6,int:0});const s=st(w,'A','2027-01-05');ok(b===2e5&&s.overAmt===18e4&&s.bal===4e6,'2달 밀림에 원금 100만만 받아도 받을 이자 18만 남음',JSON.stringify([b,s.overAmt,s.bal]));
  w.__T.set('2027-01-05');const r=await pay(w,'A',{int:180000});const z=st(w,'A','2027-01-05');ok(r.saved===1&&!r.rem&&z.status==='진행'&&z.overAmt===0,'그 18만을 받으면 연체 풀림',JSON.stringify([r.rem,z.status,z.overAmt]))}
 // 4-4. 이자를 일부만 받으면 기본은 미납(연체)으로 둠(사장님 규칙 12-27)
 {const w=await open({seed:mk([{id:'A',principal:5e6,start:'2026-10-20'}],[pre('A','2026-10-20',1e5)])});w.__T.set('2026-11-19');await pay(w,'A',{int:70000});const s=st(w,'A','2026-11-20');ok(s.status==='연체'&&s.overAmt===3e4,'이자 7만만 받으면 다음 날 3만 연체',JSON.stringify([s.status,s.overAmt]))}
 // 5. 완제할 때 이자를 0으로 적으면 바로 끝내지 않고 한 번 더 물음
 {const w=await open({seed:mk([{id:'A',principal:5e6,start:'2026-09-20'}],[pre('A','2026-09-20',1e5)])});w.__T.set('2026-12-01');
  const r=await pay(w,'A',{prin:5e6,int:0,tries:1});ok(r.open&&/받지 않고 끝납니다/.test(r.toast),'완제 이자 0 → 한 번 더 물음',r.toast.slice(0,60));
  const r2=await pay(w,'A',{prin:5e6,int:0,tries:2});ok(r2.saved===1,'한 번 더 누르면 저장됨')}
 // 5-2. 미리 받은(남은) 이자는 완제 때 원금에서 빼지 않고 따로 돌려주라고 알림(사장님 규칙 12-27)
 {const w=await open({seed:mk([{id:'A',principal:5e6,start:'2026-10-20'}],[pre('A','2026-10-20',1e5)])});w.__T.set('2026-11-19');await pay(w,'A',{int:130000,rem:'carry'});const s=st(w,'A','2026-12-01');ok(s.credit===3e4&&s.payoff===5e6,'미리 받은 3만: 완제 금액은 원금 그대로, 돌려줄 돈 3만',JSON.stringify([s.credit,s.payoff]));
  w.__T.set('2026-12-01');w.X('openPay')('A',true);await sleep(20);ok(/30,000원은 고객에게 따로 돌려주세요/.test(w.document.getElementById('paNote').textContent),'완제 창에 돌려줄 돈 안내',w.document.getElementById('paNote').textContent.slice(0,60));w.document.getElementById('dPay').close();
  const r=await pay(w,'A',{payoff:true});ok(r.saved===1&&/30,000원은 고객에게 따로 돌려주세요/.test(r.toast),'완제 저장 뒤에도 돌려줄 돈 안내',r.toast.slice(0,80))}
 // 5-3. 12/17 대출(선이자 2만)을 1/16에 완제하면 원금 100만만
 {const w=await open({seed:mk([{id:'A',principal:1e6,start:'2026-12-17'}],[pre('A','2026-12-17',2e4)])});ok(st(w,'A','2027-01-16').payoff===1e6,'12/17 대출 1/16 완제 = 원금 100만');const s17=st(w,'A','2027-01-17');ok(s17.payoff===1e6&&s17.status==='연체'&&s17.overDays===1,'1/17(대출한 날과 같은 날짜) 완제 = 원금만, 계속 쓰면 연체 1일',JSON.stringify([s17.payoff,s17.status,s17.overDays]));ok(st(w,'A','2027-01-18').payoff===102e4,'1/18 완제는 원금+한 달 이자');ok(st(w,'A','2027-02-17').payoff===102e4,'2/17 완제는 원금+밀린 1달(1/16분) 이자',st(w,'A','2027-02-17').payoff)}
 // 5-4. 이자는 한 달 단위: 선이자는 중간에 갚아도 돌려주지 않고, 후이자도 날짜로 나누지 않음(사장님 규칙 12-27)
 {const w=await open({seed:mk([{id:'A',principal:1e6,start:'2026-12-27'},{id:'B',principal:1e6,start:'2026-12-27',intT:'post'}],[pre('A','2026-12-27',2e4)])});ok(st(w,'A','2027-01-10').payoff===1e6,'선이자 12/27 대출 1/10 완제 = 원금만(날짜로 돌려주지 않음)');ok(st(w,'B','2027-01-10').payoff===102e4,'후이자 12/27 대출 1/10 완제 = 원금+한 달 이자',st(w,'B','2027-01-10').payoff)}
 // 6. 추심 중지 대출: 안내문에 직원용 경고가 들어가지 않고 보내기 막힘
 {const w=await open({seed:mk([{id:'A',principal:5e6,start:'2026-09-20',spec:'회생·파산'}],[pre('A','2026-09-20',1e5)])});w.__T.set('2026-12-01');
  w.X('openMsg')('A');const $=i=>w.document.getElementById(i);ok(!/^※/.test($('msgT').value)&&$('msgSms').hidden&&/멈춰야/.test($('msgWarn').textContent),'추심 중지: 문자 본문 깨끗, 보내기 막힘')}
 // 6-2. 이자일 안내 문자에 밀린 이자도 넣음(사장님 규칙 12-27)
 {const w=await open({seed:mk([{id:'A',principal:5e6,start:'2026-10-27'}],[pre('A','2026-10-27',1e5)])});w.__T.set('2026-12-26');const x=w.X('smsTargets')().find(o=>o.L.id==='A');const t=x?w.X('smsText')(x):'';ok(x&&x.amt===2e5&&/200,000원 \(밀린 100,000원 포함\)/.test(t),'이자일 안내: 밀린 10만 포함 20만',t.split('\n').find(l=>/원/.test(l)))}
 // 6-3. 이자일 안내 고르기: 이름마다 이자 안내 / 연체 안내 체크(사장님 요청 12-27)
 {const w=await open({seed:{...mk([{id:'A',principal:5e6,start:'2026-10-27'},{id:'B',principal:3e6,start:'2026-11-27',customerId:'c2'}],[pre('A','2026-10-27',1e5),pre('B','2026-11-27',6e4)]),customers:{c1:{id:'c1',name:'시험고객',tel:'010-0000-0001'},c2:{id:'c2',name:'둘째고객',tel:'010-0000-0002'}}}});w.__T.set('2026-12-26');const d=w.document,$=i=>d.getElementById(i);
  w.X('openSmsQueue')();const rows=$('spL').querySelectorAll('li').length,ov=$('spL').querySelector('[data-sp="over"][data-id="A"]'),ovB=$('spL').querySelector('[data-sp="over"][data-id="B"]');ok(rows===2&&!ov.disabled&&ovB.disabled,'고르기 창: 2명, 밀린 고객만 연체 안내 가능');
  ov.click();ok(!$('spL').querySelector('[data-sp="due"][data-id="A"]').classList.contains('on')&&$('spL').querySelector('[data-sp="over"][data-id="A"]').classList.contains('on')&&/2명/.test($('spGo').textContent),'연체 안내를 고르면 이자 안내는 풀림');
  $('spGo').click();await sleep(50);const seen={};for(let k=0;k<2;k++){seen[$('dMsg').dataset.id]=[d.querySelector('#dMsg h3').textContent,$('msgT').value];if(k<1){$('msgNext').click();await sleep(50)}}ok(seen.A&&seen.A[0]==='연체 안내'&&/미납/.test(seen.A[1]),'밀린 고객은 연체 안내문',JSON.stringify(seen.A));ok(seen.B&&seen.B[0]==='이자일 안내 문자'&&/60,000원/.test(seen.B[1]),'다른 고객은 이자일 안내 문자',JSON.stringify(seen.B))}
 // 7. 지난 수납 확인 문자: 그 입금 직후의 남은 원금
 {const w=await open({seed:mk([{id:'A',principal:5e6,start:'2026-10-20'}],[pre('A','2026-10-20',1e5),{id:'r1',loanId:'A',date:'2026-11-19',prin:1e6,int:80000},{id:'r2',loanId:'A',date:'2026-12-19',prin:1e6,int:60000}])});w.__T.set('2026-12-20');
  w.X('openReceipt')('r1');ok(/남은 원금은 4,000,000원/.test(w.document.getElementById('msgT').value),'11/19 확인 문자 남은 원금 400만',w.document.getElementById('msgT').value.split('\n')[1])}
 // 8. 통장 붙여넣기: 같은 글이 두 번 붙어도 한 건, 제목 줄 없는 은행 표는 넣지 않고 안내
 {const w=await open({seed:mk([],[])});w.__T.set('2026-12-26');const rp=w.X('readPaste');
  const one='[Web발신]\n[JB]12/26 14:02\n입금 50,000원\n홍길동\n잔액 1,050,000원';const r=rp(one+'\n'+one,'');ok(r&&r.list.length===1,'같은 문자 두 번 붙여도 1건',r&&r.list.length);
  const t='2026.12.26 16:00:00\t대체\t30,000\t0\t1,204,567\t관리비\n2026.12.26 15:00:00\t인터넷\t0\t50,000\t1,234,567\t홍길동';const h=rp(t,'');ok(h&&h.head===1&&!h.list.length,'제목 줄 없는 은행 표는 넣지 않음')}
 // 9. 상담 '1월말 입금' → 다음 해 1월 31일
 {const w=await open({seed:mk([],[])});const d=w.X('parseNote')('1월말 입금하신대요','2026-12-27').d;ok(d==='2027-01-31','상담 1월말 → 2027-01-31',d);
  ok(w.X('parseNote')('월말까지','2026-12-27').d==='2026-12-31','상담 월말 → 이번 달 말일')}
 // 10. 연습 장부: 화면 그리기 예외·NaN 없음, 경영 지표에 자유상환 들어감
 for(const width of [360,390,1280]){const w=await open({demo:true,width});const d=w.document;w.location.hash='stats';await sleep(300);w.location.hash='customers';await sleep(300);w.location.hash='home';await sleep(300);
  const b=d.body.cloneNode(true);b.querySelectorAll('script,style,template').forEach(x=>x.remove());const txt=b.textContent;ok(!w.__errs.length,'연습 장부 예외 없음 폭 '+width,w.__errs[0]);ok(!/NaN|undefined/.test(txt),'연습 장부 NaN·undefined 없음 폭 '+width,(txt.match(/.{0,40}(NaN|undefined).{0,20}/)||[''])[0]);
  if(width===390){const f=d.getElementById('stFut');ok(f&&!f.closest('.card').hidden,'경영 지표 앞으로 받을 돈 보임')}}
 // 11. 날짜 두 자리 연도 고침
 {const w=await open({seed:mk([],[])});const i=w.document.createElement('input');i.type='date';i.id='cuBirth';w.document.body.append(i);i.value='0085-03-12';w.X('fixYY')(i);ok(i.value==='1985-03-12','생년월일 85 → 1985',i.value)}
 console.log(`\n통과 ${oks} · 실패 ${fails.length}`);if(fails.length)console.log(fails.join('\n'));process.exit(fails.length?1:0)})().catch(e=>{console.error(e);process.exit(2)});
