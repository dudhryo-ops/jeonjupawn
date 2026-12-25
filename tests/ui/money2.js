// 12/26 여러 AI가 찾은 돈 계산 오류: 다시 생기지 않는지
const L=require('./lib');L.serve(process.argv[2]||__dirname+'/../../daebu/index.html',8666);(async()=>{const b=await L.launch(),x=await b.newContext({timezoneId:'Asia/Seoul',locale:'ko-KR'}),p=await x.newPage();let n=0,bad=0;p.on('pageerror',e=>{bad++;console.log('XX',e.message)});await p.clock.setFixedTime(new Date('2026-12-28T11:00:00+09:00'));await p.goto('http://localhost:8666/');await p.waitForTimeout(600);
const H='2026-12-28T00:00:00.000Z',l=o=>({id:'x',no:'x',customerId:'c',principal:5e6,rate:20,orate:0,method:'free',intT:'pre',start:'2026-07-29',createdAt:'2026-07-29T01:00:00.000Z',...o}),y=(date,int,o={})=>({id:date+int,loanId:'x',date,int,prin:0,amount:int,createdAt:date+'T03:00:00.000Z',...o});
const t=async(w,L,P,e)=>{const r=await p.evaluate(([L,P])=>{const s=freeState(L,P);return{st:s.status,ov:s.overAmt,pt:s.paidThru,pay:s.payoff}},[L,P]);n++;for(const k in e)if(r[k]!==e[k]){bad++;console.log('XX',w,JSON.stringify(r),JSON.stringify(e));break}};
await t('기준: 넉 달 밀림',l({}),[],{ov:333332});
await t('원금 앞으로만: 밀린 이자 그대로',l({principal:1e7,rh:[{r:20,at:H,p0:5e6}]}),[],{ov:333332});
await t('금리 뒤 원금 앞으로만: 가짜 연체 없음',l({principal:1e7,rate:12,rh:[{r:20,at:'2026-12-20T00:00:00.000Z'},{r:12,at:H,p0:5e6}]}),[y('2026-08-28',166666),y('2026-10-28',166666),y('2026-12-10',83333)],{st:'진행',ov:0});
await t('밀린 달 일부: 그때 금리로',l({start:'2026-10-29',createdAt:'2026-10-29T01:00:00.000Z',rate:10,rh:[{r:20,at:'2026-12-20T00:00:00.000Z'}]}),[y('2026-12-28',45000,{part:1})],{st:'연체',ov:38333});
await t('선이자 완제: 화면과 창이 같게',l({start:'2026-12-10',createdAt:'2026-12-10T01:00:00.000Z'}),[y('2026-12-20',30000,{part:1})],{pay:5e6});
await t('후이자 이자일 완제: 한 달 치에서 받은 만큼 뺌',l({intT:'post',start:'2026-11-29',createdAt:'2026-11-29T01:00:00.000Z'}),[y('2026-12-28',30000,{part:1})],{pay:5053333});
await t('둘째 달 미리',l({start:'2026-12-10',createdAt:'2026-12-10T01:00:00.000Z'}),[y('2026-12-10',83333,{pre:1,mon:1,owe:0}),y('2026-12-22',83333)],{pt:'2027-02-09'});
console.log('확인',n,'실패',bad);await b.close();process.exit()})().catch(e=>{console.log(e);process.exit(1)})
