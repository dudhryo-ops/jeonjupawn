// 업체 이용 멈춤, 20건 넘는 저장 중 다른 직원의 수정. node stop.js <daebu 폴더> <DB> <포트>
const fs=require('fs'),path=require('path'),gw=require('./gw'),{chromium}=require('/opt/npm-tools/node_modules/playwright');
(async()=>{const[,,ROOT,DB,PORT]=process.argv,sv=await gw(DB,+PORT,ROOT),A=sv.admin;let bad=0;const ck=(l,ok,x='')=>{if(!ok)bad++;console.log(ok?'OK ':'XX ',l,x)};
const su=async m=>(await A.query('insert into auth.users(email,raw_user_meta_data) values($1,$2) returning id',[m.email,m])).rows[0].id;
const a=await su({email:'a@t',name:'사장',org_name:'가업체'});await A.query('update orgs set active=true');await A.query('update members set active=true');const org=(await A.query('select org_id from members where user_id=$1',[a])).rows[0].org_id;
const t='2026-12-01T00:00:00.000Z',D=(col,id,d)=>A.query('insert into docs(org_id,col,id,data) values($1,$2,$3,$4)',[org,col,id,{id,createdAt:t,updatedAt:t,createdBy:a,...d}]);
await A.query('alter table docs disable trigger user');await D('settings','company',{name:'가업체',tel:'02-1',bank:'가 1'});await D('customers','c1',{name:'하나',tel:'010-0000-0001',addr:'가'});await D('customers','c2',{name:'둘',tel:'010-0000-0001',addr:'가'});
for(let i=0;i<25;i++)await D('loans','l'+i,{no:'2612-'+(100+i),customerId:'c2',principal:1e6,rate:24,orate:0,method:'free',intT:'pre',start:'2026-12-01'});await A.query('alter table docs enable trigger user');
const b=await chromium.launch(),x=await b.newContext({locale:'ko-KR',timezoneId:'Asia/Seoul'});await x.addInitScript(s=>localStorage.setItem('daebu-auth',s),JSON.stringify(gw.session(a,'a@t')));const p=await x.newPage();/* 화면 안쪽 값을 시험에서 볼 수 있게 */await p.route(u=>u.pathname==='/',r=>{const h=fs.readFileSync(path.join(ROOT,'index.html'),'utf8'),hook="let ASOF='';const today=()=>ASOF||fmt(new Date());";if(!h.includes(hook))throw Error('hook');r.fulfill({contentType:'text/html;charset=utf-8',body:h.replace(hook,()=>hook+'window.__x=c=>eval(c);')})});const errs=[];p.on('pageerror',e=>errs.push(e.message));
const cnt=()=>p.evaluate(()=>{try{return __x('Object.keys(S.loans)').length}catch(e){return -1}}).catch(()=>-1),ready=async()=>{for(let i=0;i<60;i++){if(await cnt()===25)return;await new Promise(r=>setTimeout(r,200))}throw Error('장부가 안 열림 '+await cnt())};
await p.goto(`http://localhost:${PORT}/`);await ready();
// 1) 합치기(대출 25건)와 동시에 직원이 금리를 고침: 화면에는 아직 안 온 상태
await p.evaluate(()=>{0});await A.query("alter table docs disable trigger user");await A.query("update docs set data=data||'{\"rate\":12}',updated_at=clock_timestamp() where col='loans' and id='l3'");await A.query("alter table docs enable trigger user");
await p.evaluate(()=>__x("mergeInto('c1',['c2'])").then(()=>0));await p.waitForTimeout(1500);
const l3=(await A.query("select data from docs where id='l3'")).rows[0].data,n=(await A.query("select count(*)::int n from docs where col='loans' and data->>'customerId'='c1'")).rows[0].n;ck('25건 합치는 중 다른 직원이 고친 금리 12%가 남음',l3.rate===12&&l3.customerId==='c1',l3.rate);ck('대출 25건 모두 옮겨짐',n===25,n);
// 2) 업체 멈춤
await A.query('update orgs set active=false');await p.evaluate(()=>__x("put('customers',{...S.customers.c1,memo:'멈춘 뒤 적음'})").then(()=>0));await p.waitForTimeout(800);
const txt=await p.evaluate(()=>document.body.innerText);ck('멈춤 안내가 나옴',/이용이 멈춘 업체/.test(txt));ck('적은 내용을 버리지 않고 보관',/멈춘 뒤 적음/.test(await p.evaluate(()=>Object.entries(sessionStorage).filter(([k])=>k.startsWith('daebu-out')).map(x=>x[1]).join())));
await p.evaluate(()=>__x('db.fresh()'));await p.waitForTimeout(1200);ck('받아 둔 장부를 비우지 않음',await p.evaluate(()=>__x('Object.keys(S.loans)').length)===25,await p.evaluate(()=>__x('Object.keys(S.loans)').length));
// 3) 다시 열어 주면 보관한 입력이 저장됨
await A.query('update orgs set active=true');await p.reload();await ready();await p.waitForTimeout(1500);
ck('다시 열면 보관한 입력이 저장됨',(await A.query("select data->>'memo' m from docs where id='c1' and col='customers'")).rows[0].m?.includes('멈춘 뒤 적음'));ck('예외 없음',!errs.length,errs[0]);
await b.close();console.log('실패',bad);process.exit(bad?1:0)})().catch(e=>{console.log('ERR',e.message.slice(0,400));process.exit(2)});
