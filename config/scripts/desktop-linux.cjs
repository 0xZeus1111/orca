process.umask(0o077)
const fs=require('node:fs'),{join}=require('node:path'),cp=require('node:child_process'),http=require('node:http'),https=require('node:https'),crypto=require('node:crypto'),{DatabaseSync}=require('node:sqlite')
const work=process.cwd(),{_electron}=require(join(work,'node_modules/playwright-core'))
const run=(f,args,opts={})=>cp.execFileSync(f,args,{encoding:'utf8',timeout:16000,stdio:['pipe','pipe','pipe'],...opts})
const sleep=ms=>new Promise(r=>setTimeout(r,ms))
const assert=(v,m)=>{if(!v)throw Error(m)}
const wait=async(fn,n=55000)=>{for(let e=Date.now()+n;Date.now()<e;){if(await fn())return;await sleep(500)}throw Error('timeout '+fn)}
const mkdir=p=>fs.mkdirSync(p,{recursive:true}),read=p=>fs.readFileSync(p,'utf8'),write=fs.writeFileSync,exists=fs.existsSync
const log=(...x)=>console.log('RECOVERY',...x)
const enc=x=>Buffer.from(JSON.stringify(x)).toString('base64url')
function token(k){
 const email='qa-agy-'+k+'@example.test',now=Math.floor(Date.now()/1000)
 return JSON.stringify({auth_method:'consumer',id_token:enc({alg:'none',typ:'JWT'})+'.'+enc({iss:'https://accounts.google.com',sub:'qa_'+k,email,email_verified:true,iat:now,exp:now+3600})+'.qa',id_token_email:email,token:{access_token:'ya29.qa-fake-agy-access-'+k,refresh_token:'1//qa-fake-agy-refresh-'+k,token_type:'Bearer',expiry:new Date((now+3600)*1000).toISOString()}})
}
const temp=process.env.RUNNER_TEMP,root=join(temp,'sample'),home=process.platform==='linux'?process.env.HOME:join(root,'home')
const data=join(root,'data'),repo=join(root,'repo'),tmp=join(root,'tmp'),bin=join(root,'bin'),app=join(home,'.gemini','antigravity-cli'),file=join(app,'antigravity-oauth-token')
const proxy='http://127.0.0.1:1',cert=undefined,win=process.platform==='win32'
 const env={PSModuleAnalysisCachePath:process.env.PSModuleAnalysisCachePath,HOME:home,USER:process.env.USER,LOGNAME:process.env.LOGNAME,PATH:process.env.PATH,SHELL:'/bin/bash',XDG_SESSION_TYPE:'x11',XDG_CURRENT_DESKTOP:'GNOME',DISPLAY:process.env.DISPLAY,XAUTHORITY:process.env.XAUTHORITY,XDG_RUNTIME_DIR:process.env.XDG_RUNTIME_DIR,DBUS_SESSION_BUS_ADDRESS:process.env.DBUS_SESSION_BUS_ADDRESS,GNOME_KEYRING_CONTROL:process.env.GNOME_KEYRING_CONTROL,LANG:'en_US.UTF-8',USERPROFILE:home,TMP:tmp,TEMP:tmp,TMPDIR:tmp,CLAUDE_CONFIG_DIR:join(root,'.claude'),CODEX_HOME:join(root,'.codex'),ORCA_BACKGROUND_LAUNCH:'1',ORCA_E2E_HEADLESS:'1',NODE_ENV:'development',...(process.env.SECURITYSESSIONID?{SECURITYSESSIONID:process.env.SECURITYSESSIONID}:{}),...(process.env.__CF_USER_TEXT_ENCODING?{__CF_USER_TEXT_ENCODING:process.env.__CF_USER_TEXT_ENCODING}:{}),ORCA_E2E_HOME_DIR:home,ORCA_E2E_USER_DATA_DIR:data,ORCA_DISABLE_MACOS_LOGIN_SHELL:'1',AGY_CLI_FORCE_FILE_TOKEN_STORAGE:'1',AGY_CLI_DISABLE_AUTO_UPDATE:'true',DISABLE_AUTOUPDATER:'1',DO_NOT_TRACK:'1',HTTP_PROXY:proxy,HTTPS_PROXY:proxy,NO_PROXY:'127.0.0.1,localhost',SSL_CERT_FILE:cert,NODE_EXTRA_CA_CERTS:cert,XDG_CONFIG_HOME:join(root,'.config'),XDG_CACHE_HOME:join(root,'.cache'),XDG_DATA_HOME:join(root,'.local','share'),XDG_STATE_HOME:join(root,'.local','state'),COREPACK_ENABLE_NETWORK:'0'}
delete env.SSL_CERT_FILE;delete env.NODE_EXTRA_CA_CERTS
for(const d of [data,tmp,repo,app,bin,env.APPDATA,env.LOCALAPPDATA,env.XDG_CONFIG_HOME,env.XDG_DATA_HOME,env.XDG_CACHE_HOME])if(d)mkdir(d)
env.PATH=bin+require('path').delimiter+env.PATH
env.QA_DENY=join(root,'deny')
env.QA_EVENTS=join(root,'events')
env.QA_TABLE=join(root,'table')
write(env.QA_DENY,'');write(env.QA_EVENTS,'');write(env.QA_TABLE,'[]')
write(file,token('a'));write(join(bin,'login-path'),JSON.stringify(file))
if(win)run('icacls.exe',[file,'/inheritance:r','/grant:r',process.env.USERNAME+':F'])
const stub=join(bin,'agent.cjs')
fs.copyFileSync(join(temp,'agent.cjs'),stub)
const cmd=n=>join(bin,n+(win?'.cmd':''))
for(const name of ['agy','claude','codex','gemini','grok','opencode','cursor-agent','amp','copilot','droid','pi','aider','kilo','omp','qwen','vibe','muse','goose','kiro-cli','security','secret-tool','cmdkey','vaultcmd']){
 const line=name==='agy'?'"'+process.execPath+'" "'+stub+'"':name==='security'||name==='secret-tool'||name==='cmdkey'||name==='vaultcmd'?'echo blocked >> "'+env.QA_DENY+'"':'exit 1'
 write(cmd(name),win?'@echo off\r\n'+line+' %*\r\n':'#!/bin/sh\n'+(name==='agy'?'exec '+line+' "$@"':line)+'\n',{mode:0o700})
}
const git=args=>run('git',args,{cwd:repo,env})
git(['init','-q','-b','main']);git(['-c','user.name=QA','-c','user.email=qa@example.test','commit','--allow-empty','-qm','initial'])
const agy=cmd('agy'),cli=cmd('claude')
 const settings={agentPermissionDefault:'full-access',agentPermissionOverrides:{},workspaceDir:join(root,'workspaces'),agentStatusHooksEnabled:true,automaticAccountSwitching:true,automaticAccountSwitchingByProvider:{antigravity:false,claude:false},nativeChatAutoContinueAfterUsageLimit:true,nativeChatAutoContinueAfterUsageLimitDefaultedOn:true,nativeChatInheritShellEnvironment:false,agentDefaultSurface:'chat',nativeChatProviders:{antigravity:true,claude:true},agentCmdOverrides:{antigravity:agy,claude:cli},automaticAccountSwitchFloors:{antigravity:Date.now()-60000},telemetry:{optedIn:false}}
delete settings.agentCmdOverrides.antigravity
write(join(data,'settings.json'),JSON.stringify(settings))
write(join(data,'orca-data.json'),JSON.stringify({settings,onboarding:{flowVersion:4,closedAt:1,outcome:'completed',lastCompletedStep:5}}))
const inputs=join(bin,'inputs')
const lines=p=>exists(p)?read(p).trim().split('\n').filter(Boolean).map(x=>JSON.parse(x)):[]
const prompts=()=>lines(inputs).filter(x=>x.sessionId)
let desktop,db,page,appProcess
async function main(){
log('revision',process.env.QA_HEAD)
 const boot=async()=>{ const addr='http://127.0.0.1:9661'
 appProcess=cp.spawn(join(work,'node_modules/electron/dist/electron'),[work,'--no-sandbox','--disable-gpu','--ozone-platform=x11','--password-store=gnome-libsecret','--remote-debugging-port=9661','--user-data-dir='+data],{env,stdio:'ignore'})
 await wait(()=>fetch(addr+'/json/version').then(r=>r.ok).catch(()=>false),45000)
 desktop=await require(join(work,'node_modules/playwright-core')).chromium.connectOverCDP(addr)
 const c=desktop.contexts()[0];await wait(()=>c.pages().length);page=c.pages()[0]
 await page.setViewportSize({width:1440,height:900})
 await page.waitForFunction(()=>window.api?.runtime?.call!==undefined)
 }
 await boot()
 const rpc=async(method,params,orch=false)=>{const r=await page.evaluate(a=>window.api.runtime.call(a),{method,params,...(orch?{orchestration:{contractVersion:1,requestId:crypto.randomUUID()}}:{})});if(r.ok===false)throw Error(method+' '+(r.error?.message||'failed'));return r.result??r.data??r}
const target={runtime:'host'}
await sleep(2200)
await page.evaluate(path=>window.api.repos.add({path,kind:'git'}),repo)
const a=await rpc('accounts.antigravityAddCurrent',target)
const A=a.accounts.find(x=>x.email==='qa-agy-a@example.test').id
const selected=async()=> (await rpc('accounts.antigravityList',target)).selectedAccountId
if(await selected()!==A)await rpc('accounts.antigravitySelect',{target,accountId:A})
assert(await selected()===A,'selection')
log('saved A')
const rows=()=>db.prepare('select session_id,payload_json from journal_items order by ordinal').all().map(x=>({...JSON.parse(x.payload_json).body,id:x.session_id}))
const limits=()=>rows().filter(x=>x.failure?.kind==='usageLimitReached')
const model='gemini-2.5-pro'
await rpc('agent.launch',{agent:'antigravity',surface:'chat',sessionOptions:{permissionMode:'full-access',model},target:{kind:'existing',worktree:'path:'+repo},prompt:{text:'Check the example',delivery:'submit'},presentation:'background'})
await wait(()=>exists(join(data,'agent-session-domain.db')))
db=new DatabaseSync(join(data,'agent-session-domain.db'),{readOnly:true})
await wait(()=>limits().length>=1)
log('chat paused')
const chatId=limits()[0].id
await rpc('bots.create',{name:'Sample',agent:'antigravity',launch:{model}})
await wait(()=>new Set(limits().map(x=>x.id)).size===2)
assert(limits().every(x=>x.failure.usageLimit.resetsAt>Date.now()+3*86400000),'deadline')
log('bot paused, both deadlines over three days')
const botId=limits().find(x=>x.id!==chatId).id
await rpc('agent.launch',{agent:'antigravity',surface:'chat',sessionOptions:{permissionMode:'full-access',model},target:{kind:'existing',worktree:'path:'+repo},prompt:{text:'Check cancellation',delivery:'submit'},presentation:'background'})
await wait(()=>new Set(limits().map(x=>x.id)).size===3)
const cancelledId=limits().find(x=>x.id!==chatId&&x.id!==botId).id
await rpc('agent.launch',{agent:'antigravity',surface:'chat',sessionOptions:{permissionMode:'full-access',model},target:{kind:'existing',worktree:'path:'+repo},prompt:{text:'Check the other model',delivery:'submit'},presentation:'background'})
await wait(()=>new Set(limits().map(x=>x.id)).size===4)
const pickedId=limits().find(x=>![chatId,botId,cancelledId].includes(x.id)).id
const sample=async(index,stage,ids)=>{
 const dest=env.QA_EVENTS+'.request'
 write(dest+'.next',JSON.stringify({index,stage,ids}));fs.renameSync(dest+'.next',dest)
 const results=()=>lines(env.QA_EVENTS).filter(x=>x.index===index)
 await wait(()=>results().some(x=>x.done),20000)
 log(stage,JSON.stringify(results()))
 assert(!results().some(x=>x.error),'mail fixture error')
 return results().filter(x=>!x.done)
}
const ids=[chatId,botId,cancelledId]
const deliveries=await sample(0,'queue',ids)
assert(deliveries.length===3&&deliveries.every(x=>x.delivery==='queued'),'mail must queue')
await page.evaluate(()=>window.api.settings.set({nativeChatAutoContinueAfterUsageLimit:false}))
const pick=await sample(0.5,'pick',[pickedId])
assert(pick[0].ok&&pick[0].model==='claude-sonnet-4','model pick')
const untouched=()=>assert(prompts().length===4&&prompts().every(x=>x.a&&!x.continued),'unexpected activity')
await sleep(66000);untouched();log('no newer reading, no Continue')
function room(accountId,usedPercent=50,fiveHour=0){
 const bucket={windowMinutes:10080,resetsAt:Date.now()+345600000,resetDescription:null}
 write(env.QA_TABLE,JSON.stringify([{accountId,email:null,active:true,rateLimits:{provider:'antigravity',updatedAt:Date.now(),status:'ok',error:null,session:null,weekly:null,buckets:[{...bucket,windowMinutes:300,resetsAt:Date.now()+7200000,id:'gemini-5h',name:'Gemini',usedPercent:fiveHour},{...bucket,id:'gemini-weekly',name:'Gemini',usedPercent},{...bucket,id:'3p-weekly',name:'Other',usedPercent:100}]}}]))
}
room('other');await sleep(41000);untouched();log('other account, no Continue')
room(A);await sleep(42000);untouched()
const off=await sample(1,'disabled',ids)
assert(off.length===3&&off.every(x=>x.waiting===1&&!x.released&&x.original),'early mail or card change')
room(A,99)
await page.evaluate(()=>window.api.settings.set({nativeChatAutoContinueAfterUsageLimit:true}))
await sleep(41000);untouched();log('99 percent used, no Continue')
room(A,51);await sleep(41000);untouched();log('51 percent used, no Continue')
room(A,50);log('50 percent used on original account')
await sleep(2000);await sample(2,"reenabled",ids);await wait(()=>prompts().length>=8,90000);await sleep(16000)
const cancelled=await sample(3,'cancelled',[cancelledId])
assert(cancelled[0].state==='cancelled'&&cancelled[0].waiting===1&&!cancelled[0].released&&cancelled[0].original,'cancelled mail')
for(const id of [chatId,botId]){
 const turns=rows().filter(x=>x.id===id&&x.kind==='turn')
 assert(turns.map(x=>x.outcome).join(',')==='failure,success,success','expected two completed turns after limit')
}
for(const start of prompts().slice(0,2)){
 const turns=prompts().filter(x=>x.sessionId===start.sessionId)
 assert(turns.length===3&&turns[1].continued&&!turns[1].mail&&turns[2].mail&&!turns[2].continued&&turns[2].a,'mail order')
}
log('waiting mail delivered once after each successful Continue, cancelled mail held')
assert(await selected()===A,'selection changed')
const sent=prompts().filter(x=>x.continued&&x.a)
assert(prompts().length===8&&sent.length===2&&new Set(sent.map(x=>x.sessionId)).size===2,'unexpected sends')
assert(new Set(rows().filter(x=>x.kind==='turn'&&x.outcome==='success').map(x=>x.id)).size===2,'completion')
log('chat and bot each continued once on A',JSON.stringify(lines(env.QA_EVENTS).filter(x=>x.result)))
assert(lines(env.QA_EVENTS).filter(x=>x.provider==='antigravity'&&x.result==='sent'&&x.named===false).length===2,'early sends')
await rpc('agent.launch',{agent:'antigravity',surface:'chat',sessionOptions:{permissionMode:'full-access',model},target:{kind:'existing',worktree:'path:'+repo},prompt:{text:'Check both meters',delivery:'submit'},presentation:'background'})
await wait(()=>new Set(limits().map(x=>x.id)).size===5)
const metersId=limits().find(x=>![...ids,pickedId].includes(x.id)).id
const own=id=>prompts().filter(x=>x.sessionId===id)
const metersPrompt=prompts().at(-1).sessionId
await sleep(41000);assert(own(metersPrompt).length===1,'continued without a newer reading')
room(A,10,60);await wait(()=>own(metersPrompt).length===2,60000);await sleep(41000)
assert(own(metersPrompt).length===2&&own(metersPrompt)[1].continued&&own(metersPrompt)[1].a,'meters continue')
assert(rows().filter(x=>x.id===metersId&&x.kind==='turn').map(x=>x.outcome).join(',')==='failure,success','meters turns')
log('weekly 10 percent, 5 hours 60 percent, continued once')
const other=await sample(11,'other model',[pickedId])
assert(other[0].state==='scheduled'&&other[0].original&&own(prompts()[3].sessionId).length===1&&!prompts()[3].continued&&rows().filter(x=>x.id===pickedId&&x.kind==='turn').length===1,'other model continued')
assert(prompts().length===10,'unexpected total')
log('picked model of the other group spent, no Continue')
}
main().catch(e=>{
 log('failure',String(e).slice(0,300),JSON.stringify(lines(inputs).slice(-14)))
 for(const row of [...new Set(lines(env.QA_EVENTS).map(x=>JSON.stringify(x)))].slice(-20))log('observed',row)
 if(db)log('journal',JSON.stringify(db.prepare('select payload_json from journal_items order by ordinal desc limit 10').all().map(r=>JSON.parse(r.payload_json).body).map(b=>[b.kind,b.state,b.outcome,b.failure?.kind,b.failure?.usageLimit?.resetsAt,b.failure?.startProblem,b.failure?.detail?.code])))
 process.exitCode=1
}).finally(async()=>{
 log('blocked credential calls',read(env.QA_DENY).trim().split('\n').filter(Boolean).length)
 db?.close()
 if(appProcess){await (await desktop?.newBrowserCDPSession())?.send('Browser.close').catch(()=>{}); await sleep(3000);if(appProcess.exitCode===null)appProcess.kill()}
 else if(desktop){ const child=desktop.process();await Promise.race([desktop.close().catch(()=>{}),sleep(5000)]);if(child.exitCode===null)child.kill() }
 process.exit(process.exitCode||0)
})
