// 무작위 조작: 스크롤·메뉴·+·검색·상세·뒤로·글자 크기·회전을 섞어 메뉴가 사라진 채 멈추거나 겹치는지 (node monkey.js 회차 시작번호)
const L=require('./lib'),N=+process.argv[2]||20,S0=+process.argv[3]||1,file=process.argv[4]||__dirname+'/../../daebu/index.html',port=8320+S0%50,seed=require('./seed')(60);L.serve(file,port);
const D=[['iPhone 13',440,956,1],['iPhone 13',375,812,1],['iPhone 13',375,667,1],['iPhone 13',390,844,0],['Galaxy S9+',360,740,0],['Galaxy S9+',320,640,0],['Galaxy S9+',412,915,0],['Galaxy S9+',768,1024,0],['Galaxy S9+',884,1104,0]];
(async()=>{const b=await L.launch();let bad=0,steps=0;const seen={};
for(let k=S0;k<S0+N;k++){let z=k*7919;const R=n=>{z=(z*1103515245+12345)&0x7fffffff;return Math.floor(z/65536)%n},[dv,w,h,app]=D[k%D.length],log=[];
 const p=await L.page(b,{...L.devices[dv],viewport:{width:w,height:h},screen:{width:w,height:h},colorScheme:k%4===3?'dark':'light'},seed,port);
 if(app){await p.addInitScript(()=>Object.defineProperty(navigator,'standalone',{value:true}));await p.reload();await p.waitForTimeout(500)}
 const fail=m=>{bad++;console.log('XX',k,dv,w,app?'앱':'',m,'|',log.slice(-6).join(' > '))};
 for(let i=0;i<45;i++){steps++;const a=R(12);let nm='';try{
  const open=await p.evaluate(()=>!!document.querySelector('dialog[open]'));
  if(open){if(a<5){nm='창닫기(뒤로)';await p.goBack({timeout:1500}).catch(()=>{})}else if(a<8){nm='창 스크롤';await p.evaluate(()=>{const d=[...document.querySelectorAll('dialog[open]')].at(-1);d.scrollTop+=300})}else{nm='Esc';await p.keyboard.press('Escape')}}
  else if(a<4){const d=(R(9)-3)*160;nm='스크롤'+d;await p.evaluate(async d=>{for(let i=0;i<6;i++){scrollBy(0,d/6);await new Promise(r=>setTimeout(r,16))}},d)}
  else if(a<9&&a!==8&&await p.evaluate(()=>innerWidth>900)){nm='넓은 화면'}
  else if(a<7){const n=R(4);nm='메뉴'+n;const shown=await p.evaluate(()=>!document.documentElement.classList.contains('tbhide'));if(!shown){await p.evaluate(async()=>{for(let i=0;i<4;i++){scrollBy(0,-20);await new Promise(r=>setTimeout(r,20))}});await p.waitForTimeout(350)}await p.locator('#tabbar .tb').nth(n).click({timeout:2500})}
  else if(a===7){nm='+';const s=await p.evaluate(()=>!document.documentElement.classList.contains('tbhide'));if(s){await p.waitForTimeout(320);await p.click('#fab',{timeout:2500});await p.waitForTimeout(200);if(!await p.evaluate(()=>document.getElementById('dAdd').open))fail('+ 눌러도 등록 창 안 열림')}}
  else if(a===8){nm='줄 누르기';await p.evaluate(n=>{const r=[...document.querySelectorAll('main tr.click')].filter(e=>e.offsetParent);r[n%r.length]?.click()},R(30))}
  else if(a===9){nm='검색';const s=await p.evaluate(()=>!document.documentElement.classList.contains('tbhide'));if(s){await p.waitForTimeout(320);await p.fill('#q',['김','010','금','없는사람'][R(4)],{timeout:2500});await p.waitForTimeout(250);await p.evaluate(()=>{q.value='';q.dispatchEvent(new Event('input',{bubbles:true}));q.blur()})}}
  else if(a===10){nm='뒤로';await p.click('#backBtn',{timeout:600}).catch(()=>{})}
  else{nm='크기 변경';const f=R(2);await p.setViewportSize(f?{width:h,height:w}:{width:w,height:h})}}catch(e){fail('조작 막힘 '+nm+' '+String(e).split('\n').slice(0,1)+' '+(/<[^>]+>[^\n]*intercepts[^\n]*/.exec(String(e))||[''])[0].slice(0,140))}
  log.push(nm);seen[nm.replace(/[-\d]+/,'')]=(seen[nm.replace(/[-\d]+/,'')]||0)+1;await p.waitForTimeout(380);
  const r=await p.evaluate(()=>{const o=[],H=document.documentElement,dl=document.querySelector('dialog[open]'),t=document.getElementById('tabbar'),q=t.getBoundingClientRect(),F=document.getElementById('fab').getBoundingClientRect(),T=document.querySelector('.top').getBoundingClientRect(),hid=H.classList.contains('tbhide');
   if(H.scrollWidth>H.clientWidth+1)o.push('옆으로 밀림');if(dl||innerWidth>900)return o;const mx=H.scrollHeight-innerHeight;
   if(hid&&(scrollY<50||scrollY>=mx-2))o.push('맨 위/끝인데 메뉴 숨음 y='+scrollY+'/'+mx);if(!hid){if(q.bottom>innerHeight-10||q.left<0||q.right>innerWidth)o.push('메뉴 위치 '+JSON.stringify(q));if(F.bottom>q.top)o.push('+와 메뉴 겹침');if(T.top<-1)o.push('검색줄 안 나옴');if(getComputedStyle(t).visibility==='hidden')o.push('메뉴 안 보임')}
   for(const e of t.querySelectorAll('.tb'))if(e.scrollWidth>e.clientWidth+1)o.push('메뉴 글자 넘침');return o}).catch(e=>['평가 '+e]);for(const x of r)fail(x)}
 for(const x of p.errs)if(!/user gesture/.test(x))fail('오류 '+x);await p.context().close()}
console.log('회차',N,'조작',steps,'실패',bad,JSON.stringify(seen));process.exit(bad?1:0)})().catch(e=>{console.error(e);process.exit(2)});
