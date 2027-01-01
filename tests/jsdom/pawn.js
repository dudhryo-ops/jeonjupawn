// 전당포용(설정에서 켠 업체만): 맡긴 물건 한 줄 → 물건·무게·순도·같이 받은 것, 금 합계, 사진. 돌리는 법은 run.js와 같음
const fs=require('fs'),path=require('path');
const src=fs.readFileSync(path.join(__dirname,'run.js'),'utf8'),head=src.slice(0,src.indexOf('(async()=>{\n // 1.'));
eval(head.replace(/const FILE=[^\n]+/,"var FILE=process.argv[2]||path.join(__dirname,'../../daebu/index.html');").replace("const {JSDOM,VirtualConsole}=require('jsdom');const fs=require('fs'),path=require('path');","var {JSDOM,VirtualConsole}=require('jsdom');").replace('let fails=[],oks=0;const ok=','var fails=[],oks=0;var ok=').replace('const sleep=','var sleep=').replace('const mk=','var mk=').replace('const pre=','var pre=').replace('const st=','var st='));

(async()=>{
 const D=w=>w.document,$=(w,i)=>D(w).getElementById(i),set=(w,i,v)=>{$(w,i).value=String(v);$(w,i).dispatchEvent(new w.Event('input',{bubbles:true}))};
 const shop=(pawn,loans=[],g=5e5)=>({...mk(loans,[]),settings:{rate:24,name:'연습',bank:'가상 1',...(pawn?{usePawn:true}:{}),goldDon:g}});
 const T=async(n,f)=>{try{await f()}catch(e){ok(false,n,e.message.slice(0,160))}};
 await T('나누기',async()=>{const w=await open({seed:shop(1)}),P=w.X('parseItem');
  for(const[t,e]of[
   ['금목걸이 10돈 18K 보증서 있음',{n:'금목걸이',w:'10돈',k:'18K',x:['보증서'],no:''}],
   ['순금 반지 3.75g',{n:'순금 반지',w:'3.75g',k:'24K',x:[],no:''}],
   ['금팔찌 5.5돈 14k 2개',{n:'금팔찌 2개',w:'5.5돈',k:'14K',x:[],no:''}],
   ['롤렉스 시계 케이스, 보증서 번호 AB12345',{n:'롤렉스 시계',w:'',k:'',x:['케이스','보증서'],no:'AB12345'}],
   ['아이폰 15 충전기 IMEI 356789012345678',{n:'아이폰 15',w:'',k:'',x:['충전기'],no:'356789012345678'}],
   ['샤넬 가방 보증서 없음',{n:'샤넬 가방 (보증서 없음)',w:'',k:'',x:[],no:''}],
   ['18금 목걸이 2돈',{n:'목걸이',w:'2돈',k:'18K',x:[],no:''}],
   ['노트북',{n:'노트북',w:'',k:'',x:[],no:''}]])ok(JSON.stringify(P(t))===JSON.stringify(e),'나누기: '+t,JSON.stringify(P(t)))});
 await T('금값',async()=>{const w=await open({seed:shop(1)}),G=w.X('goldOf');
  ok(G('금목걸이 10돈 18K').don===7.5,'18K 10돈 = 순금 7.5돈',G('금목걸이 10돈 18K').don);ok(G('순금 반지 3.75g').don===1,'3.75g = 1돈');ok(G('금목걸이 10돈 18K\n순금 반지 1돈').don===8.5,'두 가지를 더함');
  ok(G('은수저 20돈').don===0&&G('백금 반지 3돈').don===0&&G('카메라 500g').don===0,'은·백금·금이 아닌 물건은 금값에 안 넣음')});
 await T('끔',async()=>{const w=await open({seed:shop(0)});w.X('openLoan')({customerId:'c1'});await sleep(20);ok($(w,'loItW').hidden&&$(w,'loPhW').hidden,'전당포를 안 켜면 물건 칸·사진이 안 보임')});
 await T('등록',async()=>{const w=await open({seed:shop(1)});w.__T.set('2026-12-05');w.X('openLoan')({customerId:'c1'});await sleep(20);ok(!$(w,'loItW').hidden,'전당포를 켜면 물건 칸이 보임');
  set(w,'loP',1e6);set(w,'loMI',20000);set(w,'loIt','금목걸이 10돈 18K 보증서\n순금 반지 1돈');const pv=$(w,'loItP').textContent;ok(/금목걸이/.test(pv)&&/10돈/.test(pv)&&/18K/.test(pv)&&/보증서/.test(pv)&&/4,250,000원/.test(pv),'적는 대로 나눠 보여 주고 금값도 나옴',pv);
  $(w,'loItP').querySelector('[data-apfill]').click();await sleep(10);ok($(w,'loAp').value==='4,250,000','금값을 담보 가치로 넣기',$(w,'loAp').value);
  for(let k=0;k<3&&$(w,'dLoan').open;k++){$(w,'fLoan').requestSubmit();await sleep(40)}const L=Object.values(w.X('S').loans)[0];ok(L?.itemT==='금목걸이 10돈 18K 보증서\n순금 반지 1돈'&&L.collateral==='금목걸이 외 1건'&&w.X('hasVault')(L),'저장되고 담보에는 물건 이름이 저절로',JSON.stringify([L?.itemT,L?.collateral]));
  w.X('openLoan')(L,L);await sleep(20);ok($(w,'loIt').value===L.itemT,'고칠 때 그대로 나옴');$(w,'dLoan').close();
  w.X('showLoan')(L.id);await sleep(10);const v=$(w,'vBody').textContent;ok(/맡긴 물건/.test(v)&&/18K/.test(v)&&/보증서/.test(v),'대출 화면에 나눠서 나옴');
  w.X('printTicket')(L.id);ok(/금목걸이 10돈 18K 보증서/.test($(w,'printArea').textContent),'보관증에 적은 내용 그대로');
  set(w,'lf','18K');w.location.hash='loans';await sleep(50);w.X('render')();await sleep(50);ok(D(w).querySelectorAll('#loanBody [data-loan]').length===1,'목록에서 18K로 찾기');set(w,'lf','백금');w.X('render')();await sleep(50);ok(D(w).querySelectorAll('#loanBody [data-loan]').length===0,'없는 물건은 안 나옴');set(w,'lf','');
  w.X("loanSt='보관'");w.X('render')();await sleep(50);ok(/맡은 금[^]*11돈[^]*18K 10돈/.test($(w,'lWarn').textContent),'보관 중 목록에 맡은 금 합계',$(w,'lWarn').textContent);
  const n=w.X('S').loans[L.id];await w.X('put')('loans',{...n,closedAt:'2026-12-06'});w.X('showLoan')(L.id);ok(/함께 돌려드릴 것[^]*보증서/.test($(w,'vBody').textContent),'돌려줄 때 보증서를 챙기라고 알려 줌');ok(!w.__errs.length,'예외 없음',w.__errs[0])});
 await T('대환',async()=>{const w=await open({seed:shop(1,[{id:'A',itemT:'금반지 1돈 18K',collateral:'금반지',principal:1e6,start:'2026-12-05'}])});await w.X('phAdd')('A','data:image/jpeg;base64,AA');D(w).body.insertAdjacentHTML('beforeend','<button id="zz" data-refi="A"></button>');$(w,'zz').click();await sleep(30);ok($(w,'loIt').value==='금반지 1돈 18K','대환해도 물건이 이어짐');for(let k=0;k<4&&$(w,'dLoan').open;k++){$(w,'fLoan').requestSubmit();await sleep(40)}const N=Object.values(w.X('S').loans).find(l=>l.id!=='A');ok(N&&(await w.X('phGet')(N)).length===1,'대환한 대출에서도 같은 사진이 보임')});
 await T('사진',async()=>{const w=await open({seed:shop(1,[{id:'A',itemT:'금반지'},{id:'A2',itemT:'시계'}])}),X=w.X,L=()=>X('S').loans.A;await X('phAdd')('A','data:image/jpeg;base64,AA');await X('phAdd')('A','data:image/jpeg;base64,BB');let r=await X('phGet')(L());ok(r.length===2&&r[0].img.endsWith('AA')&&(await X('phGet')(X('S').loans.A2)).length===0,'사진은 그 대출에만 붙음',r.length);
  await X('phDel')(r[0].id);ok((await X('phGet')(L())).length===1,'사진 한 장 지우기');X('showLoan')('A');await sleep(30);ok(D(w).querySelectorAll('#vPh img').length===1,'대출 화면에 사진이 나옴');
  const b=D(w).querySelector('[data-delloan]');b.click();b.click();await sleep(80);ok(!X('S').loans.A&&(await X('phGet')({id:'A'})).length===0,'대출을 지우면 사진도 지워짐');[...$(w,'toast').querySelectorAll('button')].find(x=>/되돌리기/.test(x.textContent)).click();await sleep(80);ok(L()&&(await X('phGet')(L())).length===1,'되돌리면 사진도 돌아옴');
  ok(!/base64/.test(JSON.stringify(X('S'))),'사진은 장부 자료에 섞이지 않음(장부가 느려지지 않게)');ok(!w.__errs.length,'예외 없음(사진)',w.__errs[0])});
 await T('설정',async()=>{const w=await open({seed:shop(0)});D(w).querySelector('[data-preset="pawn"]').click();ok($(w,'sPawn').checked,'업종 전당포를 누르면 켜짐');$(w,'sSave').click();await sleep(40);ok(w.X('S').settings.usePawn===true&&w.X('useVault')(),'저장하면 물건 보관 관리도 함께 켜짐');D(w).querySelector('[data-preset="credit"]').click();ok(!$(w,'sPawn').checked,'다른 업종을 누르면 꺼짐')});
 console.log(`\n통과 ${oks} · 실패 ${fails.length}`);if(fails.length)console.log(fails.join('\n').slice(0,6000));process.exit(fails.length?1:0)})().catch(e=>{console.error(e);process.exit(2)});
