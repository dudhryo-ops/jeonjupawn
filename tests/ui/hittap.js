// 검색 결과: 이름·번호 어디를 어떻게 눌러도 그 고객이 열리는지 (입력이 끝나며 창이 움직이거나 목록이 새로 그려져도)
const L=require('./lib'),seed=require('./seed')(60),f=process.argv[2]||__dirname+'/../../daebu/index.html',port=8363;L.serve(f,port);
(async()=>{const b=await L.launch();let bad=0,n=0;for(const [dv,w]of[['iPhone 15 Pro Max',440],['iPhone 15 Pro',375],['Galaxy S9+',360],['Galaxy S9+',320],['Galaxy S9+',768]]){const p=await L.page(b,{...L.devices[dv],viewport:{width:w,height:800}},seed,port);p.setDefaultTimeout(5000);const c=await p.context().newCDPSession(p);
for(const v of['home','customers','loans'])for(const mode of['바로','꾹','입력끝','두번째','스크롤'])for(const where of[.04,.12,.5,.92]){await p.evaluate(v=>{location.hash=v},v);await p.waitForTimeout(120);await p.tap('#q');await p.fill('#q','김');await p.waitForTimeout(160);
 if(mode==='두번째'){await p.evaluate(()=>document.getElementById('q').blur());await p.waitForTimeout(120)}
 if(mode==='입력끝')await p.evaluate(()=>addEventListener('touchend',()=>{const q=document.getElementById('q');q.dispatchEvent(new Event('input',{bubbles:true}))},{once:true,capture:true}));
 const l=p.locator('#hits [data-cust]').nth(1),x=await l.boundingBox(),id=await l.getAttribute('data-cust');const pt={x:x.x+x.width*where,y:x.y+x.height/2};
 await c.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[pt]});await p.waitForTimeout(mode==='꾹'?300:60);if(mode==='스크롤'){for(let i=1;i<5;i++)await c.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{x:pt.x,y:pt.y-i*14}]})}await c.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});await p.waitForTimeout(560);
 const r=await p.evaluate(()=>[document.getElementById('dView').open,document.querySelector('#vBody h3')?.textContent]);n++;const ok=mode==='스크롤'?!r[0]:r[0]&&r[1]===seed.customers[id].name;if(!ok){bad++;console.log('XX',dv,w,v,mode,where,r.join())}
 await p.evaluate(()=>{const d=document.getElementById('dView');if(d.open)d.close();const q=document.getElementById('q');q.value='';q.dispatchEvent(new Event('input',{bubbles:true}));q.blur()});await p.waitForTimeout(330)}
 for(const e of p.errs){bad++;console.log('XX 오류',e)}await p.context().close()}
console.log('눌러 본 것',n,'실패',bad);process.exit(bad?1:0)})().catch(e=>{console.error(e);process.exit(2)})
