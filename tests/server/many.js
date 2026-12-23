const gw=require('./gw'),gen=require('./gen'),WS=require('ws');
(async()=>{const O=300,U=3,sv=await gw('multi',8201,require('path').resolve(__dirname,'../../daebu')),A=sv.admin;let bad=0;const ck=(l,ok,x='')=>{if(!ok)bad++;console.log(ok?'OK ':'XX ',l,x)};
const su=async m=>(await A.query('insert into auth.users(email,raw_user_meta_data) values($1,$2) returning id',[m.email,m])).rows[0].id;
const S=id=>gw.session(id,'x').access_token,cl=id=>({sub:id,aal:'aal2',role:'authenticated'});
const host=await su({email:'host@t',name:'운영'});const users=[],orgs=[];
for(let o=0;o<O;o++){const ow=await su({email:`o${o}@t`,name:'사장'+o,org_name:'업체'+o});const og=(await A.query('select m.org_id,code from members m join orgs on orgs.id=m.org_id where user_id=$1',[ow])).rows[0];const us=[ow];for(let k=1;k<U;k++)us.push(await su({email:`o${o}s${k}@t`,name:'직원'+k,join_code:og.code}));orgs.push({id:og.org_id,us,code:og.code})}
const q=(u,sql,a)=>sv.as(cl(u),c=>c.query(sql,a)),n=async(u,sql,a)=>q(u,sql,a).then(r=>r.rowCount,e=>'거부:'+e.code);
ck('승인 전 새 업체는 장부를 못 씀',await n(orgs[0].us[0],"insert into docs(col,id,data) values('notes','x','{}')")==='거부:42501');
ck('일반 업체 사장이 스스로 승인 못 함',String(await n(orgs[0].us[0],'select org_set($1,true)',[orgs[0].id])).startsWith('거부'));
for(const o of orgs)await q(host,'select org_set($1,true)',[o.id]);
ck('승인 전 직원은 장부를 못 봄',await n(orgs[0].us[1],'select * from docs')===0);
for(const o of orgs)for(const s of o.us.slice(1))await q(o.us[0],'update members set active=true where user_id=$1',[s]);
const rows=gen(100);await A.query('alter table docs disable trigger user');await A.query("insert into docs(org_id,col,id,data,updated_at) select o.id,r.col,r.id,r.data,now()-random()*interval '90 day' from orgs o cross join json_populate_recordset(null::docs,$1) r",[JSON.stringify(rows)]);await A.query('alter table docs enable trigger user');await A.query('analyze');
console.log('업체',O,'· 사람',O*U,'· 전체 자료',((O+1)*rows.length).toLocaleString());
const a=orgs[1],b=orgs[2],[au,bu]=[a.us[0],b.us[0]];
ck('내 업체 자료만 보임',await n(au,'select * from docs')===rows.length);
ck('다른 업체 자료 직접 조회',await n(au,'select * from docs where org_id=$1',[b.id])===0);
ck('다른 업체 자료 수정',await n(au,"update docs set data='{}' where org_id=$1",[b.id])===0);
ck('다른 업체 자료 삭제',await n(au,'delete from docs where org_id=$1',[b.id])===0);
await n(au,"insert into docs(org_id,col,id,data) values($1,'notes','hack','{}')",[b.id]);ck('다른 업체에 자료 끼워 넣기',(await A.query("select 1 from docs where org_id=$1 and id='hack'",[b.id])).rowCount===0);
await n(au,"update docs set org_id=$1 where id='c1'",[b.id]);ck('자료를 다른 업체로 옮기기',(await A.query("select 1 from docs where org_id=$1 and id='c1'",[a.id])).rowCount===1);
await n(au,'update members set org_id=$1 where user_id=$2',[b.id,au]);ck('내 소속을 다른 업체로 바꾸기',(await A.query('select org_id from members where user_id=$1',[au])).rows[0].org_id===a.id);
ck('다른 업체 직원 명단',await n(au,'select * from members where org_id=$1',[b.id])===0);ck('다른 업체 직원 정지',await n(au,'update members set active=false where user_id=$1',[bu])===0);
ck('다른 업체 사람 인증 초기화',String(await n(au,'select reset_mfa($1)',[bu])).startsWith('거부'));ck('업체 표 직접 보기',String(await n(au,'select * from orgs')).startsWith('거부'));
ck('운영자도 다른 업체 고객 못 봄',await n(host,'select * from docs where org_id=$1',[b.id])===0);
ck('직원이 스스로 사장 되기',await n(a.us[1],"update members set role='owner' where user_id=$1",[a.us[1]])===0);ck('직원이 회사 설정 수정',String(await n(a.us[1],"insert into docs(col,id,data) values('settings','company','{}')")).startsWith('거부'));ck('직원이 남의 입력 삭제',await n(a.us[1],"delete from docs where id='c1'")===0);ck('직원이 수정 기록 보기',await n(a.us[1],'select * from docs_history')===0);
ck('비밀번호만으로(2단계 인증 전) 조회',(await sv.as({sub:au,aal:'aal1'},c=>c.query('select * from docs'))).rowCount===0);ck('로그인 없이 조회',await sv.as({},c=>c.query('select * from docs')).then(()=>0,()=>1)===1);
await q(host,'select org_set($1,false)',[b.id]);ck('이용 멈춘 업체는 바로 막힘',await n(bu,'select * from docs')===0);await q(host,'select org_set($1,true)',[b.id]);
await q(au,"select log_access('로그인')");ck('접속 기록은 그 업체 사장만',await n(au,'select * from access_log')===1&&await n(bu,'select * from access_log')===0&&await n(a.us[1],'select * from access_log')===0);ck('접속 기록 지우기',String(await n(au,'delete from access_log')).startsWith('거부'));
ck('틀린 초대 코드 가입',await su({email:'z@t',name:'z',join_code:'NOPE'}).then(()=>0,()=>1)===1);
// 동시 사용
const all=orgs.flatMap(o=>o.us.map(u=>({u,o,t:S(u)}))),got={n:0,wrong:0,lag:[]},sent=new Map();
await Promise.all(all.map((x,i)=>new Promise(r=>setTimeout(()=>{const w=new WS('ws://127.0.0.1:8201/realtime/v1/websocket?vsn=2.0.0');x.w=w;w.on('open',()=>w.send(JSON.stringify(['1','1','realtime:d','phx_join',{access_token:x.t,config:{postgres_changes:[{event:'*',schema:'public',table:'docs',filter:'org_id=eq.'+x.o.id}]}}])));w.on('message',m=>{const a=JSON.parse(m);if(a[3]==='system')r();if(a[3]==='postgres_changes'){const c=a[4].data.record;got.n++;if(c.org_id!==x.o.id)got.wrong++;const t=sent.get(c.id);if(t)got.lag.push(Date.now()-t)}})},i*3))));
console.log('실시간 연결',all.length,'명');
const T={load:[],save:[],sync:[]},F=async(x,p,o={})=>{const r=await fetch('http://127.0.0.1:8201/rest/v1/'+p,{...o,headers:{authorization:'Bearer '+x.t,'content-type':'application/json',prefer:o.p||''}});if(!r.ok)throw new Error(r.status+await r.text());return r};let err=0;const tm=async(k,f)=>{const t=Date.now();try{await f();T[k].push(Date.now()-t)}catch(e){err++;if(err<4)console.log(e.message)}};
const pc=(a,p)=>a.sort((x,y)=>x-y)[Math.floor(a.length*p)];
// 아침 9시: 900명이 60초 안에 모두 장부를 염
await Promise.all(all.map((x,i)=>new Promise(r=>setTimeout(r,i*20)).then(()=>tm('load',async()=>{await Promise.all(['customers','loans','payments','notes'].map(async c=>{let l;for(;;){const d=await(await F(x,`docs?select=col,id,data,updated_at&col=eq.${c}${l?'&id=gt.'+l:''}&order=id&limit=1000`)).json();if(d.length<1000)break;l=d.at(-1).id}}))}))));
// 업무 중: 30초 동안 900명이 각자 3번씩 수납 저장 + 2번 새로 확인
await Promise.all(all.flatMap(x=>[0,1,2].map(k=>new Promise(r=>setTimeout(r,Math.random()*30000)).then(()=>tm('save',async()=>{const id='n'+x.u.slice(0,8)+k;sent.set(id,Date.now());await F(x,'docs?on_conflict=org_id,col,id&select=col,id,updated_at',{method:'POST',p:'resolution=merge-duplicates,return=representation',body:JSON.stringify([{col:'payments',id,data:{id,amount:1}}])})}))).concat([0,1].map(()=>new Promise(r=>setTimeout(r,Math.random()*30000)).then(()=>tm('sync',()=>F(x,'docs?select=col,id,data,updated_at&updated_at=gte.'+encodeURIComponent(new Date(Date.now()-120000).toISOString())+'&order=updated_at&limit=1000')))))));
await new Promise(r=>setTimeout(r,3000));for(const k in T)console.log({load:'장부 열기',save:'수납 저장',sync:'달라진 것 확인'}[k],T[k].length,'번 · 보통',pc(T[k],.5),'ms · 느린 5%',pc(T[k],.95),'ms');
ck('실패 0건',err===0,err);ck('다른 업체 소식이 섞여 옴',got.wrong===0,got.wrong);ck('같은 업체에 빠짐없이 전달',got.n===all.length*3*U,got.n+'/'+all.length*3*U);console.log('실시간 전달 보통',pc(got.lag,.5),'ms · 느린 5%',pc(got.lag,.95),'ms');
ck('저장된 수',(await A.query("select count(*)::int n from docs where col='payments' and data->>'amount'='1' and length(id)=10")).rows[0].n===all.length*3);
console.log('실패',bad);process.exit()})().catch(e=>{console.log(e);process.exit(1)});
