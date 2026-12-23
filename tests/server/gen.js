// 가상 업체 자료: 고객 n명, 대출, 수납
module.exports=(n,seed=1)=>{let r=seed;const R=()=>(r=(r*16807)%2147483647)/2147483647,o=[],D=k=>new Date(Date.now()+324e5-k*864e5).toISOString().slice(0,10),now=new Date(Date.now()-9e6).toISOString(),p=(c,id,d)=>o.push({col:c,id,data:{id,...d,createdAt:now,updatedAt:now,createdBy:'x',updatedBy:'x'}});
const N='김이박최정강조윤장임',M='민서지현우진영수미경호성';for(let i=0;i<n;i++){const c='c'+i;p('customers',c,{name:N[i%10]+M[(i*7)%12]+M[(i*5+3)%12],tel:'010-'+String(1000+i%9000)+'-'+String(1000+(i*37)%9000),birth:'1970-01-01',addr:'전주시 덕진구 시험로 '+i,memo:'시험 메모 '+i});
 const k=1+(i%3===0?1:0);for(let j=0;j<k;j++){const l='l'+i+'_'+j,st=30+Math.floor(R()*600),P=(1+Math.floor(R()*90))*1e5,mi=P*.02;p('loans',l,{no:'E'+i+j,customerId:c,principal:P,rate:24,orate:0,method:'free',term:'',start:D(st),collateral:'24k(3돈)',memo:'',kind:'일반'});const mm=Math.max(0,Math.floor(st/30.4)-(i%4===0?1:0));for(let q=1;q<=mm;q++)p('payments','p'+l+'_'+q,{loanId:l,date:D(Math.max(0,Math.round(st-q*30.4)+1)),int:mi,prin:0,amount:mi,way:'계좌이체'})}
 if(i%2)p('notes','n'+c,{customerId:c,text:'통화함',at:now,ch:'전화'})}
return o};
