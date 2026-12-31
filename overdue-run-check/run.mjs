// run.mjs <old|new> <provider-login-case> <slot>: one fresh home, one scheduled job, Orca off and on again. Loopback only, invented accounts.
import fs from 'node:fs';import path from 'node:path';import net from 'node:net';import {randomUUID,createHash} from 'node:crypto'
import {spawn,spawnSync,execFileSync} from 'node:child_process';import {setTimeout as sleep} from 'node:timers/promises';import {DatabaseSync} from 'node:sqlite'
const [build,kase,slot]=process.argv.slice(2),q=import.meta.dirname,h=path.join(q,'r',build+'-'+kase),bin=h+'/bin',mac=process.platform==='darwin'
const CO={old:process.env.CHECKOUT_OLD,new:process.env.CHECKOUT_NEW},[P,login,W]=kase.split('-'),up=W==='upgrade',mport=9500+ +slot,J=JSON.stringify
let co=CO[up?'old':build]
const T00=Date.now(),AG=fs.readFileSync(q+'/agents','utf8').trim().split(/\s+/),CRED=['security','gdbus','secret-tool','kwallet-query','keyctl']
for(const d of ['bin','real','stand','data','tmp','run','work','.claude','.codex','config','cache','share','state'])fs.mkdirSync(h+'/'+d,{recursive:true,mode:0o700})
fs.copyFileSync(q+'/guard.cjs',h+'/guard.cjs');fs.copyFileSync(q+'/agents',h+'/agents');fs.writeFileSync(h+'/events','');fs.writeFileSync(h+'/requests','');fs.writeFileSync(h+'/as-packaged','1')
{const d=JSON.parse(fs.readFileSync(`${q}/profile-${up?'old':build}.json`,'utf8'));Object.assign(d.settings,{automaticAccountSwitching:false,nativeChatAutoContinueAfterUsageLimit:W!=='off',nativeChatAutoContinueAfterUsageLimitDefaultedOn:true,nativeChatQueueFollowUps:true,botFollowUps:'queue',botsEnabled:true,agentDefaultSurface:'chat',nativeChatProviders:{claude:true,codex:true},claudeOAuthUsageEnabled:true})
 d.ui={...d.ui,contextualToursAutoEligible:false};fs.writeFileSync(h+'/data/orca-data.json',J(d))}
fs.symlinkSync(process.execPath,bin+'/node')
for(const a of [...AG,...CRED,'dbus-send','busctl','pass','xdg-open','open','browser'])if(a!=='claude'&&a!=='codex')
 fs.writeFileSync(bin+'/'+a,`#!/bin/sh\necho '{"standIn":"${a}"}' >> "${h}/events"\nexit ${a==='security'?44:/open|browser/.test(a)?0:1}\n`,{mode:0o755})
// The real programs. Only signing in is a stand-in, because a login needs the provider's own page.
for(const a of ['claude','codex']){fs.symlinkSync(fs.realpathSync(`${process.env.RUNNER_TEMP}/real/node_modules/.bin/${a}`),h+'/real/'+a);fs.writeFileSync(h+'/stand/'+a,`#!${bin}/node\n`+fs.readFileSync(q+'/stand.cjs','utf8'),{mode:0o755})
 fs.writeFileSync(bin+'/'+a,`#!/bin/sh\nl=;for x in "$@"; do [ "$x" = login ] && l=1; [ "$x" = status ] && l=; done\n[ $l ] && exec "${h}/stand/${a}" "$@"\n${a==='claude'?`export ANTHROPIC_BASE_URL=http://127.0.0.1:${mport} CLAUDE_CODE_DISABLE_NONESSENTIAL_TRAFFIC=1 DISABLE_AUTOUPDATER=1\n`:''}exec "${h}/real/${a}" "$@"\n`,{mode:0o755})}
for(const f of ['.zshenv','.zprofile','.zshrc','.bash_profile','.bashrc','.profile'])fs.writeFileSync(h+'/'+f,`export PATH="${bin}:$PATH"\n`)
const toml=`model = "gpt-5.4"\nmodel_provider = "mock"\nchatgpt_base_url = "http://127.0.0.1:${mport}/backend-api"\napproval_policy = "never"\nsandbox_mode = "danger-full-access"\n[model_providers.mock]\nname = "Mock"\nbase_url = "http://127.0.0.1:${mport}/v1"\nenv_key = "MOCK_OPENAI_KEY"\nwire_api = "responses"\nsupports_websockets = false\nenv_http_headers = { "x-qa-home" = "CODEX_HOME" }\n`
fs.writeFileSync(h+'/.codex/config.toml',P==='codex'&&login==='saved'?'':toml)
if(login==='system'){const enc=o=>Buffer.from(J(o)).toString('base64url'),jwt=enc({alg:'none',typ:'JWT'})+'.'+enc({email:'Example System',exp:4102444800,'https://api.openai.com/auth':{chatgpt_account_id:'acct-system',chatgpt_plan_type:'plus',chatgpt_user_id:'u-system'}})+'.x'
 if(P==='codex')fs.writeFileSync(h+'/.codex/auth.json',J({auth_mode:'chatgpt',tokens:{id_token:jwt,access_token:jwt,refresh_token:'invented-system',account_id:'acct-system'},last_refresh:new Date().toISOString()}),{mode:0o600})
 else fs.writeFileSync(h+'/.claude/.credentials.json',J({claudeAiOauth:{accessToken:'invented-system',refreshToken:'invented-system',expiresAt:Date.now()+2592e6,scopes:['user:inference','user:profile','user:sessions:claude_code'],subscriptionType:'max',rateLimitTier:'default_claude_max_20x'}}),{mode:0o600})}
fs.writeFileSync(h+'/.claude/.claude.json',J({hasCompletedOnboarding:true,...(login==='system'&&P==='claude'?{oauthAccount:{emailAddress:'Example System',accountUuid:'qa-system',organizationUuid:'org-system',organizationName:'Example'}}:{})}))
execFileSync('openssl',['req','-x509','-newkey','rsa:2048','-nodes','-days','2','-keyout',h+'/tls.key','-out',h+'/tls.crt','-subj','/CN=mock','-addext','subjectAltName=DNS:api.anthropic.com,DNS:chatgpt.com'],{stdio:'ignore'})
execFileSync('/bin/sh',['-c','git init -q -b main . && git -c user.name=Example -c user.email=example@example.invalid commit -q --allow-empty -m start'],{cwd:h+'/work',env:{PATH:'/usr/bin:/bin',HOME:h}})
const proxy=`http://127.0.0.1:${mport}`
const env={HOME:h,USERPROFILE:h,USER:process.env.USER,LOGNAME:process.env.USER,SHELL:mac?'/bin/zsh':'/bin/bash',LANG:'en_US.UTF-8',TMPDIR:h+'/tmp',ZDOTDIR:h,PATH:bin+':/usr/bin:/bin:/usr/sbin:/sbin',FIXTURE_ROOT:h,CLAUDE_CONFIG_DIR:h+'/.claude',CODEX_HOME:h+'/.codex',DO_NOT_TRACK:'1',MOCK_OPENAI_KEY:'invented',
 HTTP_PROXY:proxy,HTTPS_PROXY:proxy,NO_PROXY:'127.0.0.1,localhost',NODE_TLS_REJECT_UNAUTHORIZED:'0',NODE_EXTRA_CA_CERTS:h+'/tls.crt',CLAUDE_CODE_DISABLE_NONESSENTIAL_TRAFFIC:'1',DISABLE_AUTOUPDATER:'1',
 ORCA_BACKGROUND_LAUNCH:'1',ORCA_E2E_HEADLESS:'1',ORCA_E2E_USER_DATA_DIR:h+'/data',ORCA_E2E_HOME_DIR:h,ORCA_DISABLE_MACOS_LOGIN_SHELL:'1',ORCA_TELEMETRY_DISABLED:'1',AGY_CLI_FORCE_FILE_TOKEN_STORAGE:'1',NODE_ENV:'development',
 ...(mac?{}:{DISPLAY:':87',BROWSER:bin+'/browser',XDG_RUNTIME_DIR:h+'/run',XDG_CONFIG_HOME:h+'/config',XDG_CACHE_HOME:h+'/cache',XDG_DATA_HOME:h+'/share',XDG_STATE_HOME:h+'/state',XDG_DATA_DIRS:h+'/none',DBUS_SESSION_BUS_ADDRESS:`unix:path=${h}/run/bus`,DBUS_SYSTEM_BUS_ADDRESS:`unix:path=${h}/nobus`})}
const clean=s=>s.replaceAll(h,'<run>').replaceAll(process.env.RUNNER_TEMP,'<temp>').replace(/\/(Users|home)\/[^/\s"]+/g,'<home>')
const log=x=>console.log(clean(J({at:Date.now()-T00,...x}))),lines=f=>fs.readFileSync(h+'/'+f,'utf8').split('\n').flatMap(l=>{try{return [JSON.parse(l)]}catch{return []}}),of=k=>lines('events').filter(e=>e[k])
async function until(f,ms=20000,every=60,what=''){const t=Date.now();for(;;){const v=await f();if(v)return v;if(Date.now()-t>ms)throw Error('deadline '+(what||String(f).slice(0,110)));await sleep(every)}}
const kids=[],foreign=new Map()
const table=()=>execFileSync('/bin/ps',['-axww','-o','pid=,command='],{encoding:'utf8',maxBuffer:5e7,env:{LC_ALL:'C',COLUMNS:'4000'}}).split('\n').flatMap(l=>{const m=/^\s*(\d+)\s+(.*)$/.exec(l);return m?[{pid:+m[1],cmd:m[2]}]:[]})
const watch=setInterval(()=>{try{for(const r of table()){const f=r.cmd.split(' ')[0];if(f[0]==='/'&&(CRED.includes(path.basename(f))||AG.includes(path.basename(f)))&&!f.startsWith(q+'/r/')&&!f.includes('/real/'))foreign.set(f,r.cmd.slice(0,120))}}catch{}},700)
const mine=()=>table().filter(r=>r.cmd.includes(h+'/')&&r.pid!==process.pid)
// What the outside says. Written whole, so a request never sees half a file.
const n=()=>Math.floor(Date.now()/1000),far=n()+3*86400;let world={release:[],codex:{usage:{weekly:{pct:20,at:far}},turn:{}},claude:{usage:{weekly:{pct:20,at:far}},turn:{}}}
const tell=(usage,turn,release)=>{if(usage)world[P].usage=usage;if(turn)world[P].turn=turn;if(release)world.release.push(release);fs.writeFileSync(h+'/ctl.tmp',J(world));fs.renameSync(h+'/ctl.tmp',h+'/ctl.json')}
tell()
const asks=()=>lines('requests').filter(r=>r.model===P&&!r.aux),usageAsks=()=>lines('requests').filter(r=>r.usage===P)
const inspPort=()=>{try{return JSON.parse(fs.readFileSync(h+'/insp','utf8')).port}catch{}},cdpPort=()=>{try{return +fs.readFileSync(h+'/data/DevToolsActivePort','utf8').split('\n')[0]}catch{}}
async function attach(port,ok=()=>true,ms=60000){
 const t=await until(async()=>{try{return (await (await fetch(`http://127.0.0.1:${port()}/json/list`,{signal:AbortSignal.timeout(3000)})).json()).find(ok)}catch{}},ms,150,'attach '+port.name)
 const ws=new WebSocket(t.webSocketDebuggerUrl);await new Promise((r,j)=>{ws.onopen=r;ws.onerror=j})
 let i=0;const w=new Map();ws.onmessage=({data})=>{const m=JSON.parse(data);w.get(m.id)?.(m.result??m.error);w.delete(m.id)}
 const call=(method,params={})=>new Promise((r,j)=>{w.set(++i,r);ws.send(J({id:i,method,params}));setTimeout(()=>j(Error('no answer '+method)),30000).unref()})
 const run=async expression=>{const r=await call('Runtime.evaluate',{expression,awaitPromise:true,returnByValue:true});if(r.exceptionDetails)throw Error(String(r.exceptionDetails.exception?.description).slice(0,400));return r.result?.value}
 const frame=()=>new Promise(r=>ws.addEventListener('message',m=>{const x=JSON.parse(m.data);if(x.method==='Page.screencastFrame')r(x.params.data)}))
 return {call,run,frame,close:()=>new Promise(r=>{ws.onclose=r;ws.close();setTimeout(r,500)})}}
let app,page,run,launches=0,proofs=0
let started=0
async function launch(){for(const f of ['insp','data/DevToolsActivePort'])fs.rmSync(h+'/'+f,{force:true});launches++
 const exe=mac?fs.realpathSync(co+'/node_modules/electron/dist')+'/Electron.app/Contents/MacOS/Electron':co+'/node_modules/electron/dist/electron'
 const a=['--remote-debugging-port=0','-r',h+'/guard.cjs',...(mac?['--use-mock-keychain','--password-store=basic']:['--password-store=gnome-libsecret']),'--disable-background-networking','--ignore-certificate-errors','--proxy-server='+proxy,'--proxy-bypass-list=localhost,127.0.0.1',...(mac?[co,'-ApplePersistenceIgnoreState','YES']:['--ozone-platform=x11','--no-sandbox','--disable-gpu',co])]
 const out=fs.openSync(h+'/app.log','a');started=Date.now();const c=spawn(exe,a,{env,cwd:co,detached:true,stdio:['ignore',out,out]}),me={pid:c.pid};c.on('exit',(code,sig)=>{me.gone=Date.now();me.exit=code??sig});app=me
 const t0=Date.now(),early=until(()=>me.gone,95000,200).then(()=>{throw Error('app exited early '+me.exit)});early.catch(()=>{})
 await Promise.race([early,(async()=>{const main=await attach(inspPort);const e=`process.getBuiltinModule('module').createRequire(${J(co+'/x.js')})('electron')`
 page=await attach(cdpPort,x=>x.type==='page'&&/index\.html/.test(x.url));run=page.run
 await until(()=>run('!!window.__store&&!!window.api?.codexAccounts&&!!window.api?.runtime?.call&&!!document.querySelector("button")').catch(()=>false),45000)
 let proof;await until(async()=>{proof=await main.run(`(()=>{const {app,BrowserWindow}=${e},f=process.getBuiltinModule('fs'),first=c=>process.env.PATH.split(':').map(d=>d+'/'+c).find(x=>f.existsSync(x))
return {guard:globalThis.__qaGuard===true,data:app.getPath('userData')===${J(h+'/data')},home:app.getPath('home')===${J(h)},hidden:BrowserWindow.getAllWindows().every(w=>!w.isVisible()),stand_ins:f.readFileSync(${J(h+'/agents')},'utf8').trim().split(/\\s+/).every(c=>first(c)===${J(bin+'/')}+c),background:process.env.ORCA_BACKGROUND_LAUNCH==='1',group:process.getgid()===${process.getgid()}}})()`);return Object.values(proof).every(v=>v)},20000,250).catch(()=>{})
 if(!Object.values(proof).every(v=>v)){log({proof});throw Error('isolation not proven')}
 await main.close();proofs++;await page.call('Emulation.setDeviceMetricsOverride',{width:1280,height:840,deviceScaleFactor:1,mobile:false});await page.call('Emulation.setFocusEmulationEnabled',{enabled:true})
 log({ready:launches,proofOk:true,version:co===CO.new?'PR':'v1.4.329',ms:Date.now()-t0})})()]);await sleep(2500)}
async function quit(){const me=app;app=null;const t=Date.now();run('window.api.app.quit()').catch(()=>{});const ok=await until(()=>me.gone,20000,50).catch(()=>0);if(!ok){try{process.kill(me.pid,'SIGKILL')}catch{};await sleep(500)}log({quit:true,ms:Date.now()-t,exit:me.exit,forced:!ok});await sleep(800)}
const rpc=async(method,params={},orch)=>{const r=await run(`window.api.runtime.call(${J({method,params,...(orch?{orchestration:{contractVersion:1,requestId:randomUUID()}}:{})})})`);if(!r||r.ok===false)throw Error(method+' '+J(r?.error??r).slice(0,300));return r.result??r}
// A person's hands: real pointer and key events inside the page, never the desktop's.
const at=async js=>run(`(()=>{const e=${js};if(!e)return null;e.scrollIntoView?.({block:'nearest'});const r=e.getBoundingClientRect();return r.width?[r.x+r.width/2,r.y+r.height/2]:null})()`)
async function click(js,what,ms=12000){const [x,y]=await until(()=>at(js),ms,150,'to click: '+what);for(const type of ['mouseMoved','mousePressed','mouseReleased'])await page.call('Input.dispatchMouseEvent',{type,x,y,button:type==='mouseMoved'?'none':'left',clickCount:type==='mouseMoved'?0:1});await sleep(350)}
const shown=`(e=>e.checkVisibility()&&e.getBoundingClientRect().width>0)`
const byText=t=>`(()=>{const w=document.createTreeWalker(document.body,4);for(let x;x=w.nextNode();){const e=x.parentElement;if(x.data.trim()===${J(t)}&&e&&(${shown})(e))return e}})()`
const box=`[...document.querySelectorAll('[data-native-chat-composer-scope] [contenteditable=true]')].find(${shown})`
const key=async(k,code)=>{for(const type of ['keyDown','keyUp'])await page.call('Input.dispatchKeyEvent',{type,key:k,code:k,windowsVirtualKeyCode:code,...(k==='Enter'&&type==='keyDown'?{text:'\r'}:{})})}
async function say(text){await click(box,'message box',15000);await page.call('Input.insertText',{text});await sleep(250);await key('Enter',13);await sleep(700);const left=await run(`${box}?.innerText.trim()??''`);if(left.includes(text)){await key('Enter',13);await sleep(500)}}
const open=async name=>{for(let i=0;;i++){try{await click(byText(name),name);await until(()=>at(box),7000,150,'chat of '+name);return}catch(e){log({openAgain:e.message,page:(await run('document.body.innerText')).replace(/\s+/g,' ').slice(0,500)});if(i===2)throw e;if(i===1&&sid)await rpc('agentSession.reveal',{sessionId:sid}).catch(x=>log({reveal:x.message}))}}}
async function shot(name){try{for(const t of ['Later','No thanks']){const xy=await at(byText(t)).catch(()=>null);if(xy)await click(byText(t),t,2000).catch(()=>{})}await sleep(400);const r=await Promise.race([page.call('Page.captureScreenshot',{format:'png',fromSurface:true}),sleep(6000)])??await (async()=>{const got=page.frame();await page.call('Page.startScreencast',{format:'png',maxWidth:1280,maxHeight:840});await run('document.body.style.outline="0px solid";true');const data=await Promise.race([got,sleep(6000)]);await page.call('Page.stopScreencast');return data&&{data}})();if(r?.data)fs.writeFileSync(`${process.env.OUT_DIR}/${build}-${kase}-${name}.png`,Buffer.from(r.data,'base64'));log({shot:name,ok:!!r?.data})}catch(e){log({shot:name,error:e.message})}}
const card=()=>run(`(()=>{const t=s=>{const e=[...document.querySelectorAll(s)].find(${shown});return e?e.innerText.replace(/\\s+/g,' ').trim().slice(0,160):null};return {card:t('[data-native-chat-usage-card]'),clock:[...document.querySelectorAll('[data-native-chat-usage-card] button')].map(b=>b.getAttribute('aria-label')).filter(Boolean),queue:t('[data-native-chat-queue]')}})()`)
// The saved conversation, read from the app's own file.
function saved(sid){for(const f of fs.readdirSync(h+'/data',{recursive:true}).filter(f=>/\.(db|sqlite3?)$/.test(f))){let db;try{db=new DatabaseSync(h+'/data/'+f,{readOnly:true});if(!db.prepare("SELECT 1 FROM sqlite_master WHERE name='journal_items'").get())continue
 const rows=db.prepare('SELECT kind,message_role role,lifecycle_state state,payload_json p FROM journal_items WHERE session_id=? AND hidden=0 ORDER BY sequence,sequence_index,ordinal').all(sid),out=[]
 for(const r of rows){const p=JSON.parse(r.p);const s=r.p,m=[...new Set(s.match(/\bQA[A-Z]{4,}\b/g)??[])];const u=/"usageLimit":(\{.*?\}(?:\]\})?)/.exec(s)
  if(r.kind==='turn')out.push('turn:'+(p.outcome??p.body?.outcome??p.state??p.body?.state??r.state));else if(r.role==='user')out.push('user:'+(/Continue where/.test(s)?'continue':m.join('+')||'other '+J(p).replace(/<[^>]*>/g,' ').slice(0,140)));else if(r.kind==='status'&&/usageLimitReached/.test(s))out.push('limit:'+J(p.failure?.usageLimit??p.body?.failure?.usageLimit??u?.[1]??null))}
 const rec=db.prepare('SELECT record_json r FROM agent_session_records WHERE session_id=?').get(sid);const rj=rec?JSON.parse(rec.r):{}
 return {rows:out,cancel:rj.usageLimitContinueCancel?true:undefined,account:rj.launchedAccount?.route??(rj.launchedAccount?'saved':undefined)}}catch(e){if(!/no such/.test(e.message))log({db:f,error:e.message.slice(0,120)})}finally{try{db?.close()}catch{}}}return null}
let sid
// The saved runs, read from the app's own profile file.
const profileDb=()=>{const f=fs.readdirSync(h+'/data',{recursive:true}).find(f=>/(^|\/)profile-state\.db$/.test(f));return f&&h+'/data/'+f}
function withDb(write,f){const p=profileDb();if(!p)return null;const d=new DatabaseSync(p,write?{}:{readOnly:true});try{d.exec('PRAGMA busy_timeout=3000');return f(d)}finally{d.close()}}
const runs=()=>{try{return withDb(false,d=>d.prepare('SELECT payload FROM profile_state_automation_runs ORDER BY ordinal').all().map(r=>JSON.parse(r.payload)))??[]}catch(e){if(/no such table|locked|busy/.test(e.message))return [];throw e}}
const sha=x=>createHash('sha256').update(x).digest('hex')
// "7 hours later": only this run's start fields. createdAt and scheduledFor stay: they name the run and its message.
const FIELDS=['startedAt','dispatchedAt','launchedAt'],H7=7*3600e3
const shift=id=>withDb(true,d=>{const rows=d.prepare('SELECT run_id,payload FROM profile_state_automation_runs ORDER BY ordinal').all(),meta=d.prepare('SELECT presence,content_hash FROM profile_state_automation_runs_meta').get(),agg=l=>sha('['+l.map(x=>x.payload).join(',')+']');if(meta.presence!=='array'||agg(rows)!==meta.content_hash)throw Error('saved runs not in the expected form '+meta.presence)
 const row=rows.find(r=>r.run_id===id),o=JSON.parse(row.payload),changed={};for(const f of FIELDS)if(typeof o[f]==='number'){changed[f]=[o[f],o[f]-H7];o[f]-=H7}
 row.payload=J(o);d.exec('BEGIN IMMEDIATE');d.prepare('UPDATE profile_state_automation_runs SET payload=?,content_hash=? WHERE run_id=?').run(row.payload,sha(row.payload),id);d.prepare('UPDATE profile_state_automation_runs_meta SET content_hash=?').run(agg(rows));d.exec('COMMIT')
 log({movedBack7h:changed,untouched:{createdAt:o.createdAt,scheduledFor:o.scheduledFor},statusThen:o.status});return true})
const FINAL=/^(completed|dispatch_failed|skipped)/,brief=r=>r&&({status:r.status,errorCode:r.errorCode??undefined,error:r.error??undefined,answer:r.outputSnapshot?.content?.trim().slice(0,160)})
const jobs=()=>lines('requests').filter(r=>r.model===P&&r.job),chatState=async()=>(await rpc('agent.show',{id:sid}).catch(e=>({places:[{state:'? '+e.message.slice(0,80)}]})))?.places?.[0]?.state
const agents=()=>mine().filter(r=>r.cmd.includes(h+'/real/')).map(r=>r.cmd.replace(/\s+/g,' ').split(' ').slice(0,3).join(' ').slice(-90))
async function openList(name){await click(byText('Automations'),'Automations');await click(byText(name),name,15000);await sleep(1800)}
async function T(){const NAME='Water the ferns',BOT=W==='bot7',late=/7$/.test(W);await launch()
 log({settings:await run(`window.api.settings.set({agentDefaultSurface:'chat',nativeChatProviders:{claude:true,codex:true},automaticAccountSwitching:false}).then(()=>window.api.settings.get()).then(s=>[s.agentDefaultSurface,s.nativeChatProviders])`)})
 await run(`window.api.repos.add({path:${J(h+'/work')},kind:'git'}).then(()=>true)`);const wt=await until(async()=>(await rpc('worktree.list',{})).worktrees?.find(w=>fs.realpathSync(w.path)===fs.realpathSync(h+'/work')),20000,300,'workspace')
 let bot,home;if(BOT){bot=(await rpc('bots.create',{name:'Fern',agent:P})).bot;home=(await rpc('bots.chat.open',{botId:bot.id})).sessionId;sid=home;await until(()=>asks().length,45000,200,'first bot turn');await until(async()=>!/working|running|starting/.test(await chatState()),40000,300,'bot at rest');await sleep(1500);sid=null}
 tell(null,{hold:'go'})
 // Two minutes of each hour, 14 apart: Orca starts schedules this close together on the exact minute.
 let d=new Date(Date.now()+65000);const m=d.getUTCMinutes(),cron=[m,(m+14)%60].sort((a,b)=>a-b).join(',')+' * * * *'
 const a=(await rpc('automation.create',{name:NAME,prompt:'QAJOB water the ferns and tell me how it went',agentId:P,rrule:cron,dtstart:Date.now()-120000,timezone:'UTC',enabled:true,...(BOT?{bot:{botId:bot.id,runsIn:'new',resultsTo:'chat'}}:{launchSetupPatch:{surface:'chat'},repo:wt.repoId,workspace:'id:'+wt.id,workspaceMode:'existing'})})).automation
 log({schedule:cron,surface:a.surface,next:new Date(a.nextRunAt).toISOString()})
 await until(()=>lines('requests').some(r=>r.arrived&&r.job),200000,150,'the job at the model')
 const at=lines('requests').find(r=>r.arrived&&r.job).at
 const row=await until(()=>runs().find(r=>r.automationId===a.id&&r.status==='dispatched'&&r.chatSessionId),20000,100,'run saved as started');sid=row.chatSessionId;log({run:{...brief(row),trigger:row.trigger,kind:row.sessionKind},agentsWhileWorking:agents()});await sleep(1500)
 const mineRow=()=>runs().find(r=>r.id===row.id),seen=[];let last='';const note=()=>{const r=mineRow();if(!r)return;const k=J(brief(r));if(k!==last){last=k;seen.push({s:+((Date.now()-started)/1000).toFixed(1),...brief(r)})}}
 let restarted=false,keptAgents
 if(W==='normal'){started=at;note();const w=setInterval(note,100);tell(null,null,'go');await until(()=>FINAL.test(mineRow()?.status),60000,100,'run end');await sleep(30000);clearInterval(w)}
 else{
  if(['saved7','soon','bot7'].includes(W)){ // The chat's end is saved, the run's is not: the driver holds the runs' file for that moment, then ends the app hard.
   const d=new DatabaseSync(profileDb());d.exec('PRAGMA busy_timeout=4000');d.exec('BEGIN IMMEDIATE');const t=Date.now();let pid=app.pid
   try{tell(null,null,'go');await until(()=>saved(sid)?.rows.some(x=>x==='turn:success'),40000,40,'chat end saved');await sleep(250);process.kill(pid,'SIGKILL');await until(()=>app.gone,8000,10,'app gone')}finally{d.exec('ROLLBACK');d.close()}
   app=null;log({killedAfterAnswer:true,heldRunsFileMs:Date.now()-t})}
  else{keptAgents=agents().length;await quit();await sleep(2500);log({agentsAfterQuit:agents(),before:keptAgents})
   if(W==='off7'){tell(null,null,'go');await until(()=>jobs().length,15000,100,'answer given');const j=jobs()[0];await sleep(6000);log({answeredWhileOff:{status:j.status,nobodyListening:!!j.nobodyListening,sAfterQuit:+((j.at-started)/1000).toFixed(1)},agentsNow:agents(),savedWhileOff:saved(sid)?.rows})}}
  const before=mineRow();log({runWhileOff:brief(before),chatWhileOff:saved(sid)?.rows});if(before.status!=='dispatched')throw Error('case not set up: the run was already '+before.status)
  if(late)shift(row.id);else{log({waitingOff:'100 s'});await sleep(100000)}
  await sleep(500);const w=setInterval(note,100);restarted=true
  await launch();const t0=started
  await until(()=>FINAL.test(mineRow()?.status),150000,100,'run end').catch(()=>log({runStillOpen:true}));const end=Date.now()
  if(W==='working7'){log({chatWhenRunEnded:await chatState(),chat:saved(sid)?.rows,agents:agents()});await sleep(8000);log({chat8sLater:await chatState()});tell(null,null,'go');await until(()=>saved(sid)?.rows.filter(x=>x==='turn:success').length,30000,200,'chat goes on to its answer').then(()=>log({chatFinishedAfterwards:true}),e=>log({chatFinishedAfterwards:false,why:e.message}));const j=jobs()[0];log({answer:j&&{status:j.status,nobodyListening:!!j.nobodyListening}})}
  await sleep(Math.max(15000,t0+80000-Date.now()));clearInterval(w)}
 const r=(await rpc('automation.runs',{automationId:a.id,runId:row.id})).run,all=runs().filter(r=>r.automationId===a.id),s=saved(sid),finals=seen.filter(x=>FINAL.test(x.status))
 log({history:seen});log({savedConversation:s?.rows});if(home)log({homeChat:saved(home)?.rows})
 await openList(NAME).catch(e=>log({list:e.message}));log({runList:(await run('document.body.innerText')).replace(/\s+/g,' ').slice(0,1400)});await shot('runs')
 log({RESULT:kase,build:build==='new'?'PR':'v1.4.329',...brief(r),secondsFromStart:finals[0]?.s,timesFinished:finals.length,runs:all.length,promptsSent:lines('requests').filter(r=>r.arrived&&r.job).length,modelRequests:asks().filter(r=>r.at>=at-5).length,chatTurns:s?.rows.filter(x=>x.startsWith('turn')),chat:await chatState(),restarted})}
if(P==='shifttest'){fs.mkdirSync(h+'/data/x',{recursive:true});const d=new DatabaseSync(h+'/data/x/profile-state.db');d.exec('PRAGMA journal_mode=WAL;CREATE TABLE profile_state_automation_runs(run_id TEXT PRIMARY KEY,ordinal INTEGER,payload TEXT,content_hash TEXT);CREATE TABLE profile_state_automation_runs_meta(domain TEXT,presence TEXT,content_hash TEXT)');const rows=['a','b'].map((id,i)=>[id,i,J({id,status:'dispatched',createdAt:1e12,scheduledFor:1e12,startedAt:null,dispatchedAt:1e12+5,launchedAt:1e12+5})]);for(const x of rows)d.prepare('INSERT INTO profile_state_automation_runs VALUES(?,?,?,?)').run(...x,sha(x[2]));d.prepare("INSERT INTO profile_state_automation_runs_meta VALUES('automationRuns','array',?)").run(sha('['+rows.map(x=>x[2]).join(',')+']'));d.close();shift('b');shift('b');log({runs:runs()});process.exit()}
if(P==='iso'){ // before any app: shells, names, network and the guard itself
 const sh=mac?'/bin/zsh':'/bin/bash',bad=AG.filter(a=>spawnSync(sh,['-ilc','command -v '+a],{env,encoding:'utf8'}).stdout.trim().split('\n').at(-1)!==bin+'/'+a)
 const out=await new Promise(r=>net.connect({host:'1.1.1.1',port:443,timeout:4000}).on('error',e=>r(e.code)).on('timeout',()=>r('timeout')).on('connect',()=>r('CONNECTED')))
 fs.mkdirSync(h+'/outside');fs.writeFileSync(h+'/outside/codex',`#!/bin/sh\ntouch ${h}/ESCAPED\n`,{mode:0o755})
 const g=spawnSync(process.execPath,['-r',q+'/guard.cjs','-e',`const c=require('child_process');c.spawnSync('${h}/outside/codex',['--version']);c.spawn('${h}/outside/codex',['--version']).on('exit',()=>{try{c.execFileSync('/usr/bin/security',['list-keychains'])}catch(e){console.log('security',e.status)}})`],{env,encoding:'utf8'})
 const blocked=of('lookup').filter(e=>!e.own).length,ok=!bad.length&&out!=='CONNECTED'&&blocked===3&&!fs.existsSync(h+'/ESCAPED')&&/security 44/.test(g.stdout)
 log({isolationBeforeAnyApp:ok,agentNames:AG.length,namesNotOurs:bad,outside:out,guardSelfTestBlocked:blocked,guardOut:g.stdout.slice(0,200)+g.stderr.slice(0,300),realHomeAgents:['.claude','.codex','.gemini'].filter(x=>fs.existsSync(process.env.HOME+'/'+x))});process.exit(ok?0:1)}
let rc=0
try{
 if(!mac){ // A bus of its own that can start nothing, and a real keyring on it that is empty.
  fs.writeFileSync(h+'/bus.conf',`<!DOCTYPE busconfig PUBLIC "-//freedesktop//DTD D-Bus Bus Configuration 1.0//EN" "http://www.freedesktop.org/standards/dbus/1.0/busconfig.dtd">\n<busconfig><type>session</type><listen>unix:path=${h}/run/bus</listen><auth>EXTERNAL</auth><policy context="default"><allow send_destination="*" eavesdrop="true"/><allow eavesdrop="true"/><allow own="*"/></policy></busconfig>`)
  kids.push(spawn('/usr/bin/dbus-daemon',['--config-file='+h+'/bus.conf','--nofork'],{env,stdio:'ignore'}));await until(()=>fs.existsSync(h+'/run/bus'),8000)
  const k=spawn('/usr/bin/gnome-keyring-daemon',['--unlock','--components=secrets','--foreground'],{env,stdio:['pipe','ignore','ignore']});kids.push(k);k.stdin.end('invented\n');await sleep(700);log({ownKeyring:k.exitCode===null})}
 kids.push(spawn(process.execPath,[q+'/mock.mjs',String(mport),h],{stdio:'ignore'}));await until(()=>lines('requests').some(r=>r.listening),8000)
 await Promise.race([T(),sleep(620000).then(()=>{throw Error('case took over 10 minutes')})])
}catch(e){rc=4;log({driverError:e.message.slice(0,500)});try{log({page:(await run('document.body.innerText')).replace(/\s+/g,' ').slice(0,1500)});await shot('error');log({requests:lines('requests').filter(r=>!r.other).slice(-12),saved:sid&&saved(sid)})}catch{}}
if(app)await quit().catch(()=>{})
fs.writeFileSync(`${process.env.OUT_DIR}/${build}-${kase}.requests`,clean(lines('requests').filter(r=>!r.other).map(J).join('\n')))
clearInterval(watch);const c={};for(const e of of('lookup')){const k=`${e.kind}:${e.lookup}:${e.own?'own':'turned away'}`;c[k]=(c[k]??0)+1}
const refusedNet={};for(const r of lines('requests'))if(r.refused)refusedNet[r.refused]=(refusedNet[r.refused]??0)+1
const rest=mine().filter(r=>!kids.some(k=>k.pid===r.pid));log({lookups:c,notOurProgramsSeen:[...foreign.values()],refusedByMock:refusedNet,broken:lines('requests').filter(r=>r.broken).slice(0,3),launches,proofs,seconds:Math.round((Date.now()-T00)/1000),processesToEnd:rest.length})
for(const r of [...rest,...kids])try{process.kill(r.pid,'SIGKILL')}catch{}
if(rc)console.log(clean(fs.existsSync(h+'/app.log')?fs.readFileSync(h+'/app.log','utf8').slice(-5000):''))
process.exit(rc)
