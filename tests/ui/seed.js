// 가상 자료
const d2=n=>String(n).padStart(2,'0');const T=new Date(Date.now()+9*36e5).toISOString().slice(0,10);
const add=(s,k)=>{const d=new Date(s+'T00:00:00Z');d.setUTCDate(d.getUTCDate()+k);return d.toISOString().slice(0,10)};
let r=7;const R=()=>(r=(r*16807)%2147483647)/2147483647,pick=a=>a[Math.floor(R()*a.length)];
module.exports=(N=60)=>{const S={customers:{},loans:{},payments:{},notes:{},sales:{},deposits:{},settings:{name:'한빛대부',tel:'02-000-0000',bank:'한빛은행 000-000-000000',rate:20,orate:0}};
const sn='김이박최정강조윤장임한오서신권황안송류홍'.split(''),gn=['민수','영희','철수','지훈','서연','도윤','하은','준호','수빈','예진','동현','미경','성호','은주','태양'];
let no={};
for(let i=0;i<N;i++){const id='c'+i;S.customers[id]={id,name:pick(sn)+pick(gn),tel:'010-0000-'+String(1000+i),addr:'전주시 덕진구 가상로 '+i,createdAt:add(T,-200)+'T01:00:00Z',createdBy:'local'};
 for(let k=0;k<1+(R()<.3);k++){const st=add(T,-Math.floor(R()*300)-1),m=R()<.75?'free':pick(['bullet','annuity','equal','daily']),L={id:'l'+i+'_'+k,customerId:id,principal:pick([500000,1000000,3000000,5000000,10000000,30000000]),rate:pick([20,15,12,18]),orate:0,method:m,term:m==='free'?'':m==='daily'?100:12,start:st,kind:'일반',collateral:pick(['','아파트','자동차','금','시계']),createdAt:st+'T01:00:00Z',createdBy:'local'};
  const p=st.slice(2,4)+st.slice(5,7);no[p]=(no[p]||0)+1;L.no=p+'-'+String(no[p]).padStart(3,'0');if(m==='free')L.intT=R()<.8?'pre':'post';S.loans[L.id]=L;
  if(m==='free'){const mi=Math.round(L.principal*L.rate/1200);const months=Math.floor((new Date(T)-new Date(st))/864e5/30.5);const pd=Math.max(0,months-(R()<.3?1+Math.floor(R()*3):0));for(let q=1;q<=pd;q++){const dt=add(st,Math.round(q*30.4)-1);if(dt>T)continue;const pid='p'+L.id+q;S.payments[pid]={id:pid,loanId:L.id,date:dt,int:mi,prin:0,amount:mi,way:pick(['계좌이체','현금']),createdAt:dt+'T05:00:00Z',createdBy:'local'}}}}}
return S};
if(require.main===module)console.log(JSON.stringify(module.exports()).length)
