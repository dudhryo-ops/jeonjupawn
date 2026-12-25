// 아이폰 홈 화면 앱: 아래 메뉴·창 버튼이 홈 막대(아래 14px)와 겹치지 않는지, 다른 기기는 그대로인지
const L=require('./lib'),file=process.argv[2]||__dirname+'/../../daebu/index.html',shot=process.argv[3],port=8313,seed=require('./seed')(40);L.serve(file,port);
(async()=>{const b=await L.launch();let bad=0;const ck=(n,ok,x)=>{if(!ok)bad++;console.log(ok?'OK ':'XX ',n,x??'')};
for(const [name,dev,w,h,st,want]of[['아이폰 앱','iPhone 13',440,956,1,1],['아이폰 앱 작은','iPhone 13',375,812,1,1],['아이폰 SE 앱','iPhone 13',375,667,1,0],['아이폰 사파리','iPhone 13',390,844,0,0],['갤럭시 앱','Galaxy S9+',360,800,0,0]]){
 const p=await L.page(b,{...L.devices[dev],viewport:{width:w,height:h},screen:{width:w,height:h}},seed,port);
 if(st){await p.addInitScript(()=>Object.defineProperty(navigator,'standalone',{value:true}));await p.reload();await p.waitForTimeout(500)}
 const st1=()=>p.evaluate(()=>{const q=document.getElementById('tabbar').getBoundingClientRect(),T=document.querySelector('.top').getBoundingClientRect();return{gap:Math.round(innerHeight-q.bottom),top:q.top,hid:q.top>=innerHeight&&T.bottom<=1,shown:q.bottom<=innerHeight&&T.top>=-1}}),roll=async(to,n=8)=>{await p.evaluate(async([to,n])=>{const a=scrollY;for(let i=1;i<=n;i++){scrollTo(0,a+(to-a)*i/n);await new Promise(r=>setTimeout(r,30))}},[to,n]);await p.waitForTimeout(450)};
 for(const v of['home','customers','loans','payments','overdue']){await p.evaluate(v=>{location.hash=v},v);await p.waitForTimeout(400);await p.evaluate(()=>scrollTo(0,0));await p.waitForTimeout(400);let s=await st1();
  ck(name+' '+v+' 처음 보임',s.shown&&s.gap>=(want?16:10),JSON.stringify(s));if(shot&&v==='loans')await p.screenshot({path:shot+'-'+w+(st?'app':'')+'-1.png'});
  const mx=await p.evaluate(()=>document.documentElement.scrollHeight-innerHeight);if(mx<700){console.log('   짧은 화면',v,mx);continue}
  await roll(420);s=await st1();ck(name+' '+v+' 내리면 숨음',s.hid,JSON.stringify(s));if(shot&&v==='loans')await p.screenshot({path:shot+'-'+w+(st?'app':'')+'-2.png'});
  await roll(330);s=await st1();ck(name+' '+v+' 올리면 나옴',s.shown);await roll(500);await p.evaluate(()=>scrollTo(0,1e7));await p.waitForTimeout(500);s=await st1();
  const low=await p.evaluate(()=>Math.max(...[...document.querySelectorAll('main tr,main li,main .card,main button')].filter(e=>e.offsetParent).map(e=>e.getBoundingClientRect().bottom)));ck(name+' '+v+' 끝에서 보이고 안 가림',s.shown&&low<=s.top,Math.round(low)+' '+Math.round(s.top));
  await roll(300);await roll(600);await p.evaluate(v=>{location.hash=v==='home'?'loans':'home'},v);await p.waitForTimeout(500);s=await st1();ck(name+' '+v+' 화면 바꾸면 나옴',s.shown)}
 for(const id of['dAdd','dLoan','dCust','dPay']){const g=await p.evaluate(async id=>{const d=document.getElementById(id);if(!d)return 'x';d.showModal();await new Promise(r=>setTimeout(r,500));const b=d.querySelector('.dlgbar')||d,q=b.getBoundingClientRect(),dq=d.getBoundingClientRect(),bt=[...b.querySelectorAll('button')].filter(e=>e.offsetParent).map(e=>e.getBoundingClientRect().bottom).filter(y=>y<=dq.bottom+1);const g=Math.round(innerHeight-Math.max(...bt));d.close();return g},id);if(g!=='x')ck(name+' '+id+' 아래 버튼',g>=(want?16:0),g)}
 for(const x of p.errs)ck(name+' 오류',false,x);await p.context().close()}
console.log('실패',bad);process.exit(bad?1:0)})().catch(e=>{console.error(e);process.exit(2)})
