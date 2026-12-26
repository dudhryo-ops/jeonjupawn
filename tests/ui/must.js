// 필수 '기본 정보' 창이 적은 뒤에도 계속 적으라고 하지 않는지. 준비는 pay.js와 같음
const gw=require('../server/gw'),R=require('path').resolve(__dirname,'../..')+'/',{chromium,devices:V}=require('/opt/npm-tools/node_modules/playwright');
(async()=>{let ok=0,bad=0;const ck=(l,c,x='')=>{if(c)ok++;else{bad++;console.log('XX',l,JSON.stringify(x))}};const sv=await gw('payt',8204,R+'daebu'),A=sv.admin;await A.query('delete from auth.users');await A.query('delete from members').catch(()=>{});
const u=(await A.query("insert into auth.users(email,raw_user_meta_data) values('o@t','{\"name\":\"사장\"}') returning id")).rows[0].id;await A.query("update members set active=true,role='owner'");const b=await chromium.launch({executablePath:'/usr/bin/google-chrome'});
const BK='전북은행 063 255 5432 가상주';
for(const[n,d]of Object.entries({아이폰:V['iPhone 13'],안드로이드:V['Pixel 7'],컴퓨터:{viewport:{width:1366,height:850}}})){const{defaultBrowserType,...o}=d;
 const open=async()=>{const x=await b.newContext({...o,locale:'ko-KR',timezoneId:'Asia/Seoul'});await x.addInitScript(s=>localStorage.setItem('daebu-auth',s),JSON.stringify(gw.session(u,'o@t')));const p=await x.newPage();p.errs=[];p.on('pageerror',e=>p.errs.push(e.message));await p.goto('http://localhost:8204/');await p.waitForFunction(()=>document.querySelector('#dCo')?.open,null,{timeout:20000});await p.waitForTimeout(800);return p};
 const fresh=async()=>{await A.query('truncate docs');await A.query("insert into docs(col,id,data) values('settings','company',$1)",[{bank:BK,banks:[BK],tplD:3}])},isO=p=>p.evaluate(()=>dCo.open),err=p=>p.innerText('#coErr'),name=async()=>(await A.query("select data->>'name' n from docs where col='settings'")).rows[0].n;
 // 1. 빠뜨렸다가 적으면 빨간 글이 바로 사라짐
 await fresh();let p=await open();await p.click('#coGo');ck(n+' 빠지면 알림',/상호/.test(await err(p)));await p.locator('#coN').pressSequentially('가상대부',{delay:30});ck(n+' 적으면 빨간 글 사라짐',await err(p)==='',await err(p));
 await p.fill('[data-ct="0"]','0632555432');sv.stat.delay=700;await p.click('#coGo');for(let i=0,c=0;i<30;i++){await p.waitForTimeout(150);if(!await isO(p))c=1;else if(c){ck(n+' 저장 뒤 다시 뜸(느린 인터넷)',false);break}}sv.stat.delay=0;ck(n+' 저장하면 닫힘',!await isO(p)&&await name()==='가상대부');await p.reload();await p.waitForTimeout(4000);ck(n+' 다시 열어도 안 뜸',!await isO(p));ck(n+' 오류',!p.errs.length,p.errs);await p.context().close();
 // 2. 자동 완성처럼 입력 신호 없이 채워진 칸
 await fresh();p=await open();await p.evaluate(()=>{coN.value='가상대부';document.querySelector('[data-ct="0"]').value='063-255-5432'});await p.click('#coGo');await p.waitForTimeout(1200);ck(n+' 자동 완성으로 채워도 저장',!await isO(p)&&await name()==='가상대부',await err(p));await p.context().close();
 // 3. 다른 기기에서 저장하면 이 기기의 필수 창도 닫힘
 await fresh();p=await open();const q=await open();await q.fill('#coN','적던중');await p.fill('#coN','가상대부');await p.fill('[data-ct="0"]','0632555432');await p.click('#coGo');await p.waitForTimeout(2500);ck(n+' 다른 기기 창도 닫힘',!await isO(q));ck(n+' 그대로 저장됨',await name()==='가상대부');
 // 4. 저장된 뒤 고치기 창은 저절로 안 닫힘
 await p.evaluate(()=>coEd.click());await p.waitForTimeout(700);await p.fill('#coN','고치는중');await q.evaluate(()=>coEd.click());await q.waitForTimeout(700);await q.click('#coGo');await p.waitForTimeout(1500);ck(n+' 고치던 창은 그대로',await isO(p)&&await p.inputValue('#coN')==='고치는중');await p.context().close();await q.context().close()}
console.log('확인',ok,'실패',bad);process.exit(bad?1:0)})().catch(e=>{console.log('XX',e.stack.slice(0,700));process.exit(1)});
