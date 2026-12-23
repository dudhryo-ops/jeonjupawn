const {chromium,webkit,devices}=require('/opt/npm-tools/node_modules/playwright');const http=require('http'),fs=require('fs');
exports.devices=devices;
exports.serve=(file,port)=>http.createServer((q,r)=>{const u=q.url.split('?')[0];if(u==='/'){r.setHeader('content-type','text/html;charset=utf-8');r.end(fs.readFileSync(file,'utf8').replace(/<script src="[^"]+"><\/script>/g,'').replace(/<link rel="stylesheet" href="https[^>]+>/,''))}else{r.statusCode=404;r.end()}}).listen(port);
exports.launch=()=>chromium.launch({executablePath:'/usr/bin/google-chrome'});
exports.page=async(b,dev,seed,port)=>{const {defaultBrowserType,...o}=dev;const x=await b.newContext({...o,locale:'ko-KR',timezoneId:'Asia/Seoul'});const p=await x.newPage();p.errs=[];p.on('pageerror',e=>p.errs.push(e.message+' '+(e.stack||'').split('\n')[1]));p.on('console',m=>{if(m.type()==='error'&&!/404|ERR_/.test(m.text()))p.errs.push('C:'+m.text())});
await p.addInitScript(s=>{if(location.protocol==='about:')return;if(!localStorage.getItem('daebu-local'))localStorage.setItem('daebu-local',s)},JSON.stringify(seed));await p.goto('http://localhost:'+port+'/');await p.waitForTimeout(900);return p};
