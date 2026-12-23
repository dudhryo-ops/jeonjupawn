// 모든 화면·상세 창의 모든 단추를 누른 뒤 뒤로(브라우저 뒤로 / 창의 X)로 왔을 때 보던 자리가 그대로인지
const L=require('./lib'),file=process.argv[2]||__dirname+'/../../daebu/index.html',port=+process.argv[3]||8260,devs=(process.argv[4]||'iPhone 15 Pro,Pixel 7').split(','),seed=require('./seed')(60);const T=new Date(Date.now()+9*36e5).toISOString().slice(0,10);
Object.assign(seed.settings,{useSales:true,useVault:true});for(let i=0;i<8;i++){const id='lx'+i;seed.loans[id]={...seed.loans.l0_0,id,customerId:'c0',no:'X'+i,method:'free',term:''}}for(let q=0;q<12;q++){const id='pz'+q;seed.payments[id]={id,loanId:'lx4',date:T,int:1000+q,prin:0,amount:1000+q,way:'현금',createdAt:T+'T01:00:00Z',createdBy:'local'}}
seed.notes={};for(let i=0;i<6;i++)seed.notes['n'+i]={id:'n'+i,customerId:'c0',text:'통화 '+i,next:T,promise:50000,at:new Date(Date.now()-864e5).toISOString(),createdBy:'local'};
L.serve(file,port);const SK=JSON.stringify(seed);
(async()=>{const b=await L.launch();let n=0;const bad=[];
for(const dv of devs){const p=await L.page(b,dv==='PC'?{viewport:{width:1366,height:700}}:L.devices[dv],seed,port);const W=ms=>p.waitForTimeout(ms);
 const bases={'고객 상세':['showCust','c0',330],'대출 상세':['showLoan','lx4',520]};for(const v of['home','customers','loans','payments','cal','bank','overdue','sales','stats','export','help'])bases['화면 '+v]=[v];
 const st=()=>p.evaluate(()=>{const D=document.querySelector('#dView');return{y:Math.round(scrollY),d:D.open?Math.round(D.scrollTop):-1,h:location.hash,dl:[...document.querySelectorAll('dialog[open]')].map(x=>x.id).join(),t:D.open?D.querySelector('h2,h3,.nm')?.textContent.slice(0,12):''}});
 for(const[name,bs]of Object.entries(bases)){if(process.argv[5]&&!process.argv[5].split(',').some(k=>name.includes(k)))continue;
  const setup=async()=>{await p.goto('about:blank');await p.goto(`http://localhost:${port}/#${bs[1]?'customers':bs[0]}`);await p.evaluate(([s,T])=>{localStorage.setItem('daebu-local',s);localStorage.setItem('daebu-sms-'+T,'1')},[SK,T]);await p.reload();await W(380);
   if(bs[1]){await p.evaluate(()=>scrollTo(0,300));await W(60);await p.evaluate(([f,i])=>window[f](i),bs);await W(560);await p.evaluate(()=>{for(const d of document.querySelectorAll('#dView details'))d.open=true})}await W(60)};
  const root=bs[1]?'#dView #vBody':'#v-'+bs[0],SEL='button,a[href^="#"],[data-cust],[data-loan],[data-go]';
  await setup();const list=await p.evaluate(([r,S])=>[...document.querySelectorAll(r+' :is('+S+')')].map((e,i)=>[i,(e.id||Object.keys(e.dataset).join()||e.getAttribute('href')||e.className)+'|'+(e.tagName==='TR'||e.className==='main'?'줄':(e.innerText||'').trim().replace(/[\d,.]+/g,'#').slice(0,12)),!!e.offsetParent&&!e.disabled]).filter(x=>x[2]),[root,SEL]);
  // 같은 종류는 가운데쯤 것 하나만
  const pick={};for(const x of list)(pick[x[1]]||=[]).push(x[0]);
  for(const[key,ix]of Object.entries(pick)){if(/sgOut|외부|undo/.test(key))continue;const i=ix[Math.floor(ix.length/2)];
   for(const how of['뒤로','X']){await setup();
    const a0=await p.evaluate(([r,S,i])=>{const e=[...document.querySelectorAll(r+' :is('+S+')')][i];if(!e)return 0;e.scrollIntoView({block:'center'});return 1},[root,SEL,i]);if(!a0)continue;await W(90);const a=await st();
    await p.evaluate(([r,S,i])=>[...document.querySelectorAll(r+' :is('+S+')')][i].click(),[root,SEL,i]);await W(620);const m=await st();
    if(m.dl===a.dl&&m.h===a.h&&m.t===a.t)break; // 창·화면이 바뀌지 않는 단추
    if(how==='X'&&m.dl===a.dl&&m.h!==a.h)continue;
    await p.evaluate(()=>{window.__f=[];const D=document.querySelector('#dView'),go=()=>{__f.push([D.open?1:0,location.hash,D.open?Math.round(D.scrollTop):-1,Math.round(scrollY)]);window.__r=requestAnimationFrame(go)};go()});
    if(how==='뒤로')await p.goBack({timeout:1500}).catch(()=>{});else await p.evaluate(()=>{const ds=[...document.querySelectorAll('dialog[open]')],d=ds.filter(x=>x.id!=='dView').at(-1)||ds[0];(d.id==='dView'?d.querySelector('#vBack'):d.querySelector('.mtop .back'))?.click()});
    await W(1000);const fr=await p.evaluate(()=>{cancelAnimationFrame(__r);return __f});const z=await st();n++;
    /* 돌아오는 동안 뒤 화면이 비치거나(상세가 닫힌 순간) 맨 위로 튄 순간이 있었는지 */
    const flash=a.d>=0&&fr.some(f=>!f[0])||fr.some(f=>f[1]===a.h&&(a.d>=0?f[0]&&f[2]===0&&a.d>20&&m.d===a.d&&m.dl!==a.dl:m.h===a.h&&Math.abs(f[3]-a.y)>4));const ok=!flash&&z.h===a.h&&z.dl===a.dl&&Math.abs(z.y-a.y)<4&&Math.abs(z.d-a.d)<4;if(!ok)bad.push((flash?'[깜박] ':'')+`${dv} · ${name} · ${key} · ${how} | 창 ${a.dl||'-'}→${z.dl||'-'} ${a.h}→${z.h} 쪽 ${a.y}→${z.y} 상세 ${a.d}→${z.d}`)}}
  if(p.errs.length)bad.push(dv+name+p.errs.splice(0).join())}}
console.log(bad.join('\n'));console.log('눌러 본 것',n,'자리 잃음',bad.length);process.exit()})().catch(e=>{console.error(e);process.exit(1)})
