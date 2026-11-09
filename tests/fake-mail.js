// fake Brevo HTTP API (port 4778) + fake plain SMTP server (port 4779) + control endpoints, for tests
const http=require('http'),net=require('net');
const KEY='xkeysib-'+'a'.repeat(40),APPPW='abcdabcdabcdabcd';let mails=[],smtp=[],failNext=0;
http.createServer((req,res)=>{let b='';req.on('data',d=>b+=d);req.on('end',()=>{const out=(c,r)=>{res.statusCode=c;res.setHeader('content-type','application/json');res.end(JSON.stringify(r))};
 if(req.url==='/ctl/mails')return out(200,{mails,smtp});
 if(req.url==='/ctl/fail'){failNext=1;return out(200,{});}
 if(req.url==='/ctl/reset'){mails=[];smtp=[];return out(200,{});}
 if(req.url==='/v3/smtp/email'){if(req.headers['api-key']!==KEY)return out(401,{message:'Key not found'});if(failNext){failNext=0;return out(503,{message:'down'})}
  const p=JSON.parse(b);mails.push({from:p.sender.email,name:p.sender.name,to:p.to[0].email,subject:p.subject,text:p.textContent});return out(201,{messageId:'x'})}
 out(404,{})})}).listen(4778);
net.createServer(s=>{let buf='',mode='cmd',stage=0,data='',from='',to='';const w=t=>s.write(t+'\r\n');w('220 fake ESMTP');
 s.on('data',d=>{buf+=d.toString();for(;;){if(mode==='data'){const i=buf.indexOf('\r\n.\r\n');if(i<0)return;data=buf.slice(0,i);buf=buf.slice(i+5);mode='cmd';
   const lines=data.split('\r\n');const bi=lines.indexOf('');const hdr=lines.slice(0,bi).join('\n');const body=Buffer.from(lines.slice(bi+1).join(''),'base64').toString('utf8');
   smtp.push({from,to,hdr,text:body});w('250 queued');continue}
  const i=buf.indexOf('\r\n');if(i<0)return;const l=buf.slice(0,i);buf=buf.slice(i+2);
  if(stage===1){stage=2;w('334 UGFzc3dvcmQ6');continue}
  if(stage===2){stage=0;if(Buffer.from(l,'base64').toString()===APPPW)w('235 ok');else w('535 5.7.8 bad credentials');continue}
  if(/^EHLO/i.test(l)){s.write('250-fake\r\n250 AUTH LOGIN\r\n')}
  else if(/^AUTH LOGIN/i.test(l)){stage=1;w('334 VXNlcm5hbWU6')}
  else if(/^MAIL FROM:/i.test(l)){from=l.slice(10).replace(/[<>]/g,'');w('250 ok')}
  else if(/^RCPT TO:/i.test(l)){to=l.slice(8).replace(/[<>]/g,'');w('250 ok')}
  else if(/^DATA/i.test(l)){mode='data';w('354 go')}
  else if(/^QUIT/i.test(l)){w('221 bye');s.end();return}
  else w('250 ok')}})}).listen(4779,()=>console.log('fake mail on 4778/4779'));
