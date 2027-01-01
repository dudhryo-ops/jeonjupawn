// 금리가 최고이자율(연 20%)보다 높을 때: 새로 등록하는 첫 저장에서만 한 번 알리고, 그 뒤(수정·계약서)에는 알리지 않음. 돌리는 법은 run.js와 같음
const fs=require('fs'),path=require('path');
const src=fs.readFileSync(path.join(__dirname,'run.js'),'utf8'),head=src.slice(0,src.indexOf('(async()=>{\n // 1.'));
eval(head.replace(/const FILE=[^\n]+/,"var FILE=process.argv[2]||path.join(__dirname,'../../daebu/index.html');").replace("const {JSDOM,VirtualConsole}=require('jsdom');const fs=require('fs'),path=require('path');","var {JSDOM,VirtualConsole}=require('jsdom');").replace('let fails=[],oks=0;const ok=','var fails=[],oks=0;var ok=').replace('const sleep=','var sleep=').replace('const mk=','var mk=').replace('const pre=','var pre=').replace('const st=','var st='));
(async()=>{
 const $=(w,i)=>w.document.getElementById(i),set=(w,i,v)=>{$(w,i).value=String(v);$(w,i).dispatchEvent(new w.Event('input',{bubbles:true}))},sub=async w=>{$(w,'fLoan').requestSubmit();await sleep(50)},n=w=>Object.keys(w.X('S').loans).length;
 const neu=async(w,mi)=>{w.X('openLoan')({customerId:'c1'});await sleep(30);set(w,'loP',1e7);set(w,'loMI',mi)};
 {const w=await open({seed:mk([],[])});w.__T.set('2026-12-05');await neu(w,200000);await sub(w);ok($(w,'dLoan').open&&n(w)===0&&/연 24%/.test($(w,'toast').textContent)&&/최고이자율 연 20%/.test($(w,'toast').textContent),'24%: 첫 저장에서 알림',$(w,'toast').textContent);await sub(w);ok(!$(w,'dLoan').open&&n(w)===1,'한 번 더 누르면 저장');
  const L=Object.values(w.X('S').loans)[0];w.X('openLoan')(L,L);await sleep(30);set(w,'loMemo','메모');await sub(w);ok(!$(w,'dLoan').open&&w.X('S').loans[L.id].memo==='메모','수정할 때는 알리지 않음',$(w,'toast').textContent);
  w.X('printContract')(L.id);const t=$(w,'printArea').textContent;ok(!/최고이자율 연 20%보다 높음/.test(t),'계약서에도 알림 없음');ok(/대부이자율연 24%/.test(t.replace(/\s/g,'').replace('대부이자율','대부이자율'))||/연 24% \(월 2\.00%\)/.test(t),'계약서 금리는 이자 금액으로 계산한 그대로',t.slice(0,300));
  await neu(w,166666);await sub(w);ok(!$(w,'dLoan').open&&n(w)===2,'20% 이하는 알림 없이 바로 저장',$(w,'toast').textContent);
  await neu(w,6000000);await sub(w);ok($(w,'dLoan').open&&/720%/.test($(w,'toast').textContent),'아주 높은 금리도 한 번만 물음',$(w,'toast').textContent);await sub(w);ok(!$(w,'dLoan').open&&n(w)===3,'두 번째에 저장(두 번 묻지 않음)',$(w,'toast').textContent);ok(!w.__errs.length,'예외 없음',w.__errs[0])}
 console.log(`\n통과 ${oks} · 실패 ${fails.length}`);if(fails.length)console.log(fails.join('\n').slice(0,3000));process.exit(fails.length?1:0)})().catch(e=>{console.error(e);process.exit(2)});
