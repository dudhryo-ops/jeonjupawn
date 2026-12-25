// 창이 떠 있을 때 어떤 손짓을 해도 뒤 화면이 움직이지 않는지. node lock.js [장부파일]   (ONLY=dCust 처럼 일부 창만, DEV='iPhone SE' 처럼 한 기기만, PORT=8251 이면 동시에 여러 개)
// 샘   = 뒤 화면 scrollY가 실제로 변함
// 안 막음 = 크롬에서는 안 움직였지만, 창 안에 움직일 곳이 없는데 손짓을 막지 않음 (아이폰 사파리에서는 뒤 화면으로 넘어감)
const L=require('./lib'),file=process.argv[2]||__dirname+'/../../daebu/index.html',seed=require('./seed')(30);const PORT=+process.env.PORT||8250;L.serve(file,PORT);
const T=new Date(Date.now()+9*36e5).toISOString().slice(0,10),$=s=>`document.querySelector(${JSON.stringify(s)})`;
const raw=id=>[id,async p=>p.evaluate(i=>document.getElementById(i).showModal(),id)],js=(id,f)=>[id,async p=>p.evaluate(f)];
const plus=async(p,act)=>{await p.evaluate(()=>[...document.querySelectorAll('[data-act="add"]')].find(e=>e.getClientRects().length).click());await p.waitForTimeout(650);if(act){await p.tap(`#dAdd [data-act="${act}"]`)}};
const view=`${$('#custBody [data-cust]')}`;
const CASES={'＋':['dAdd',p=>plus(p)],'＋→고객만':['dCust',p=>plus(p,'newCust')],'＋→대출':['dLoan',p=>plus(p,'newLoan')],'＋→수납':['dPay',p=>plus(p,'newPay')],
 매도:js('dSale','openSale()'),지출:js('dExp','openExp()'),더보기:raw('dMore'),빠른수납:js('dQuick',"openQuick('c:c0')"),하루마감:js('dDay',"document.getElementById('dayBtn').click()"),안내문:js('dMsg',"openCert('l1_0')"),
 통장붙여넣기:raw('dPaste'),공유:raw('dShare'),금리맞추기:raw('dRt'),특수상태:raw('dSpec'),기한연장:raw('dExt'),중요날짜:raw('dEv'),연체표시:raw('dFix'),장부점검:raw('dAudit'),원금확인:raw('dRp'),
 고객상세:['dView',p=>p.evaluate(()=>{const b=document.createElement('button');b.dataset.cust='c0';document.querySelector('main').append(b);b.click();b.remove()})],
 '고객상세→정보수정':['dCust',async p=>{await CASES.고객상세[1](p);await p.waitForTimeout(600);await p.tap('#vBody [data-editcust]')}],
 '고객상세→대출등록':['dLoan',async p=>{await CASES.고객상세[1](p);await p.waitForTimeout(600);await p.tap('#vBody [data-newloan]')}]};
(async()=>{const b=await L.launch();let n=0,bad=0;const no=(...a)=>{bad++;console.log('XX',...a)};
for(const dev of['iPhone SE','iPhone 15 Pro','Pixel 7'].filter(d=>!process.env.DEV||d===process.env.DEV)){const p=await L.page(b,L.devices[dev],seed,PORT),c=await p.context().newCDPSession(p);
 await p.evaluate(T=>{for(const k of['daebu-sms-','demo-sms-'])localStorage.setItem(k+T,'1');
  window.__g=null;addEventListener('touchstart',()=>{__g={pv:[],y:scrollY,d:0}},{capture:true,passive:true});document.addEventListener('touchmove',e=>__g?.pv.push(!e.cancelable?2:e.defaultPrevented?1:0));/* 0 = 막을 수 있는데 안 막음 */
  window.__sum=id=>[document.getElementById(id),...document.getElementById(id).querySelectorAll('*')].reduce((a,e)=>a+e.scrollTop,0);
  addEventListener('scroll',()=>{if(__g)__g.d=Math.max(__g.d,Math.abs(scrollY-__g.y))},{passive:true})},T);
 const sw=async(x,y,pts)=>{await c.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x,y}]});for(const[dx,dy]of pts){await c.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{x:x+dx,y:y+dy}]});await p.waitForTimeout(16)}await p.waitForTimeout(110);await c.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});await p.waitForTimeout(280)};
 const line=(dy,k=10)=>[...Array(k)].map((_,i)=>[0,dy*(i+1)/k]),skew=dy=>[[2,0],[3,1*Math.sign(dy)],...line(dy).map(([,y])=>[3,y])],flat=dy=>[[10,Math.sign(dy)*2],[22,Math.sign(dy)*6],...line(dy).map(([,y])=>[24,y+Math.sign(dy)*8])];
 const shut=async()=>{for(let i=0;i<4;i++){await p.evaluate(()=>[...document.querySelectorAll('dialog[open]')].reverse().forEach(d=>{d.close()}));await p.waitForTimeout(150);if(!await p.evaluate(()=>document.querySelectorAll('dialog[open]').length))break}await p.waitForTimeout(500)};
 for(const[name,[id,fn]]of Object.entries(CASES)){if(process.env.ONLY&&!process.env.ONLY.split(',').some(o=>o===id||o===name))continue;
  const open=async()=>{await shut();await p.evaluate(()=>scrollTo(0,300));await p.waitForTimeout(120);await fn(p);await p.waitForTimeout(700)};
  const box=()=>p.evaluate(id=>{const d=document.getElementById(id);if(!d.open)return null;const r=d.getBoundingClientRect(),g=[...d.querySelectorAll('.dlgbar button')].filter(e=>e.getClientRects().length).pop()?.getBoundingClientRect();return{x:r.x+r.width/2,t:r.top,b:Math.min(innerHeight,r.bottom),top:d.scrollTop,sum:__sum(id),max:d.scrollHeight-d.clientHeight,g:g&&g.bottom<=innerHeight+1?{x:g.x+g.width/2,y:g.y+g.height/2}:null,y:scrollY,W:innerWidth,H:innerHeight}},id);
  try{await open()}catch(e){n++;no(dev,name,'못 엶',e.message.split('\n')[0]);continue}
  let q=await box();if(!q){n++;no(dev,name,'안 열림');continue}
  if(q.y<250)console.log('  참고',dev,name,'뒤 화면 위치',q.y);
  const chk=async(what,x,y,pts,{want}={})=>{const a=await box();if(!a)return no(dev,name,what,'창이 닫혀 있음');await sw(x,y,pts);n++;
   const r=await p.evaluate(id=>({pv:__g.pv,d:__g.d,y:scrollY,top:__sum(id),o:document.getElementById(id).open}),id);
   if(!r.o){if(what!=='바깥에서 아래로')return no(dev,name,what,'창이 닫힘');if(Math.abs(r.y-a.y)>1)no(dev,name,what,'샘',a.y,'→',r.y);return}
   if(r.d||r.y!==a.y)return no(dev,name,what,'샘',a.y,'→',r.y,'최대',r.d);
   const mv=Math.abs(r.top-a.sum);if(want){if(mv<8)no(dev,name,what,'창 안이 안 움직임',a.top,'/',a.max)}else if(mv<1&&r.pv.includes(0))no(dev,name,what,'안 막음')};
  const mid=()=>({x:q.x,y:Math.min(q.b-20,Math.max(q.t+70,(q.t+q.b)/2+Math.min(90,(q.b-q.t)/4)))}),up=-Math.min(200,mid().y-20),can=q.max>12;
  /* 글 상자·목록처럼 따로 스크롤되는 곳은 피하고 창의 빈 곳(왼쪽 가장자리)을 만짐 */
  const X=q.W>600?q.x:Math.max(34,q.x-q.W/2+34);
  const reset=async()=>{if(!(await box()))await open();await p.evaluate(id=>{document.getElementById(id).scrollTop=0;scrollTo(0,scrollY)},id);await p.waitForTimeout(60)};
  await chk('위로',X,mid().y,line(up),{want:can});
  await reset();await chk('비스듬히 위로',X,mid().y,skew(up),{want:can});
  await reset();await chk('옆으로 쏠려 위로',X,mid().y,flat(up));
  await reset();await chk('짧게 아래로',X,mid().y,line(36));
  await reset();await chk('비스듬히 짧게 아래로',X,mid().y,skew(36));
  await reset();if(q.t>24)for(const[w,f]of[['바깥에서 위로',line],['바깥에서 비스듬히',skew],['바깥에서 아래로',line]])await chk(w,q.x,w==='바깥에서 아래로'?8:q.t-6,f(w==='바깥에서 아래로'?120:-Math.min(150,q.t-8)));
  if(!(await box()))await open();if(q.g){await reset();await chk('저장 단추에서 위로',q.g.x,q.g.y,line(-160),{want:can});await reset();await chk('저장 단추에서 비스듬히',q.g.x,q.g.y,skew(-160),{want:can})}
  await reset();if(can){await p.evaluate(id=>{const d=document.getElementById(id);d.scrollTop=1e6},id);await p.waitForTimeout(80);await chk('끝에서 더 위로',X,mid().y,line(up));await chk('끝에서 비스듬히',X,mid().y,skew(up));
   await chk('끝에서 다시 아래로',X,mid().y-60,line(Math.min(140,q.b-mid().y+50)),{want:true});await p.evaluate(id=>{const d=document.getElementById(id);d.scrollTop=Math.max(0,d.scrollHeight-d.clientHeight-30)},id);await p.waitForTimeout(80);await chk('끝을 지나쳐 위로',X,mid().y,line(up),{want:true})}
  /* 닫은 뒤 */
  await open();const y1=(await box())?.y;await shut();const y2=await p.evaluate(()=>scrollY);n++;if(y1!==y2)no(dev,name,'닫은 뒤 위치',y1,'→',y2);
  await p.waitForTimeout(150);await sw(q.x,q.H*.6,line(-150));const y3=await p.evaluate(()=>scrollY);n++;if(Math.abs(y3-y2)<20)no(dev,name,'닫은 뒤 뒤 화면이 스크롤 안 됨',y2,'→',y3)}
 if(p.errs.length)no(dev,p.errs.slice(0,3).join(' | '));await p.context().close()}
console.log('확인',n,'실패',bad);process.exit()})().catch(e=>{console.error(e);process.exit(1)});
