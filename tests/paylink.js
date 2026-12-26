// 계좌 복사 링크(pay.html)에 입금계좌 등록. 계좌는 암호로 바꿔 넣으므로 저장소에 그대로 적히지 않음.
// 쓰는 법: node tests/paylink.js "은행 번호 예금주"   (대부장부 설정의 입금계좌와 똑같이)
const fs=require('fs'),c=require('crypto'),R=__dirname+'/../',a=process.argv[2]||'',m=/^(\S+)\s+([\d\s-]+\d)\s+(\D+)$/.exec(a.trim());
if(!m){console.log('"은행 번호 예금주" 모양으로 적어 주세요.');process.exit(1)}
const app=fs.readFileSync(R+'daebu/index.html','utf8'),cyr=eval(/const cyr=(.*);\n/.exec(app)[1]);
const k=cyr(a.replace(/[\s-]/g,'')),id=cyr(k,7),s=c.randomBytes(16),i=c.randomBytes(12),q=c.createCipheriv('aes-256-gcm',c.pbkdf2Sync(k,s,100000,32,'sha256'),i);
const t=Buffer.concat([q.update(JSON.stringify({b:m[1],n:m[2].trim(),h:m[3].trim()}),'utf8'),q.final(),q.getAuthTag()]),B=x=>x.toString('base64');
let p=fs.readFileSync(R+'pay.html','utf8');const D=JSON.parse(/\/\*D\*\/(.*?)\/\*E\*\//.exec(p)[1]);D[id]={s:B(s),i:B(i),c:B(t)};
fs.writeFileSync(R+'pay.html',p.replace(/\/\*D\*\/.*?\/\*E\*\//,()=>'/*D*/'+JSON.stringify(D)+'/*E*/'));
fs.writeFileSync(R+'daebu/index.html',app.replace(/const PAYREG=\[.*?\];/,()=>`const PAYREG=${JSON.stringify(Object.keys(D))};`));
console.log('등록했습니다. 등록된 계좌',Object.keys(D).length,'개');
