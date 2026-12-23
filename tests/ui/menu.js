// 위쪽 + · 검색 · 아래 메뉴 · 더보기로 연 창과 화면에서 뒤로/X로 왔을 때 보던 자리 그대로인지, 다른 창이 비치지 않는지
const L=require('./lib'),file=process.argv[2]||__dirname+'/../../daebu/index.html',port=8297,seed=require('./seed')(60);const T=new Date(Date.now()+9*36e5).toISOString().slice(0,10);seed.settings.useSales=true;L.serve(file,port);
(async()=>{const b=await L.launch();let n=0;const bad=[];for(const dv of(process.argv[3]||'iPhone 15 Pro,Pixel 7').split(',')){const p=await L.page(b,L.devices[dv],seed,port),W=ms=>p.waitForTimeout(ms);await p.evaluate(T=>localStorage.setItem('daebu-sms-'+T,'1'),T);
 const st=()=>p.evaluate(()=>({y:Math.round(scrollY),h:location.hash,dl:[...document.querySelectorAll('dialog[open]')].map(d=>d.id).join()}));
 const setup=async v=>{await p.goto('about:blank');await p.goto(`http://localhost:${port}/#${v}`);await W(420);await p.evaluate(()=>scrollTo(0,420));await W(120);return st()};
 for(const v of['home','customers','loans','payments','overdue','cal'])for(const menu of['add','more','tab','search']){
  const sel={add:'#dAdd button[data-act]',more:'#dMore .mlist a,#dMore .mlist button',tab:'#tabbar .tb:not([data-act=more])',search:'#hits [data-cust],#hits [data-loan]'}[menu];
  const open=async()=>{if(menu==='add'||menu==='more')await p.evaluate(m=>document.querySelector(`[data-act="${m}"]`).click(),menu);if(menu==='search')await p.evaluate(()=>{const q=document.querySelector('#q');q.value='010';q.dispatchEvent(new Event('input',{bubbles:true}))});await W(480)};
  await setup(v);await open();const items=await p.evaluate(s=>[...document.querySelectorAll(s)].map((e,i)=>[i,e.innerText.trim().split('\n')[0].slice(0,14),!!e.offsetParent]).filter(x=>x[2]),sel);
  for(const[i,t]of items.slice(0,menu==='search'?1:99)){if(/로그아웃/.test(t))continue;for(const how of['뒤로','X']){const a=await setup(v);await open();await p.evaluate(([s,i])=>document.querySelectorAll(s)[i].click(),[sel,i]);await W(700);const m=await st();if(m.h===a.h&&m.dl===a.dl)break;if(how==='X'&&!m.dl)continue;
   await p.evaluate(()=>{window.__f=[];const go=()=>{__f.push([[...document.querySelectorAll('dialog[open]')].map(d=>d.id).join(),location.hash,Math.round(scrollY)]);requestAnimationFrame(go)};go()});
   if(how==='뒤로')await p.goBack({timeout:1500}).catch(()=>{});else await p.evaluate(()=>{const d=[...document.querySelectorAll('dialog[open]')].at(-1);d.querySelector(d.id==='dView'?'#vBack':'.mtop .back').click()});await W(1000);
   const z=await st(),fr=await p.evaluate(()=>__f);n++;const fl=fr.filter(f=>f[0]&&f[0]!==m.dl).length||fr.some(f=>f[1]===a.h&&m.h===a.h&&Math.abs(f[2]-a.y)>4);if(fl||z.h!==a.h||z.dl!==a.dl||Math.abs(z.y-a.y)>4)bad.push(`${fl?'[깜박] ':''}${dv} ${v} ${menu} ${t} ${how} | ${a.h}→${m.h}→${z.h} 창 ${m.dl}→${z.dl||'-'} 자리 ${a.y}→${z.y}`)}}}
 if(p.errs.length)bad.push(p.errs.join());await p.context().close()}
console.log(bad.map(x=>'XX '+x).join('\n'));console.log('눌러 본 것',n,'문제',bad.length);process.exit()})().catch(e=>{console.error(e);process.exit(1)})
