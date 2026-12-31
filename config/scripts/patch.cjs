const fs=require('fs')
function edit(file,from,to){
 const p='src/main/'+file+'.ts',s=fs.readFileSync(p,'utf8'),r=s.replace(from,to)
 if(s===r) throw Error(file)
 fs.writeFileSync(p,r)
}
const file='process.getBuiltinModule("fs")'
edit('rate-limits/service/rate-limit-service','return this.parts.antigravity.accounts.list', 'return JSON.parse('+file+'.readFileSync(process.env.QA_TABLE,"utf8"))')
edit('telemetry/client','props: events.EventProps<N>): boolean {','$&\n if(name==="native_chat_early_continue") '+file+'.appendFileSync(process.env.QA_EVENTS,JSON.stringify(props)+"\\n")')
const deny=file+'.appendFileSync(process.env.QA_DENY,"blocked\\n"); throw Error("Credential access blocked");'
for(const platform of ['linux','macos'])edit('antigravity/credentials/native-'+platform+'-credentials',/  require(?:Linux|MacOS)\(\)/g,'  '+deny)
edit('antigravity/credentials/native-windows-credentials',/^(\s+)(?:bytes = addon.readGenericCredential|wrote = addon.compareAndWriteGenericCredential).*$/gm,'$1'+deny)
fs.appendFileSync('src/main/native-chat/agent-session-wire/host/structured-agent-session-registry.ts',`
import {sendAgentTurn as deliverSample} from '../../../runtime/orchestration/turn-delivery/send-agent-turn'
import * as testFiles from 'node:fs'
import {structuredAgentSessionPayloadFingerprint as pickPrint} from '#shared/agent-session/lifecycle/operations/structured-agent-session-mutation'
if(process.env.QA_EVENTS){
 const inbox=process.env.QA_EVENTS+'.request'
 let last=-1
 setInterval(async()=>{
  if(!host||!testFiles.existsSync(inbox))return
  const {index,ids,stage}=JSON.parse(testFiles.readFileSync(inbox,'utf8'))
  if(index<=last)return
  last=index
  const log=(entry)=>testFiles.appendFileSync(process.env.QA_EVENTS,JSON.stringify({index,...entry})+'\\n')
  try {
   for(const [n,sessionId] of ids.entries()){
    const {journal}=await host.conversation(sessionId)
    const cut=await journal.reads.usageLimitCut()
    if(stage==='pick'){
     const fields={key:'model',value:'claude-sonnet-4'}
     const picked=await host.mutations.setOption({callerKey:'sample-person'},{...fields,envelope:{sessionId,clientOperationId:Date.now()+'-'+crypto.randomUUID().replaceAll('-',''),expectedRuntimeFence:host.deps.store.getRecord(sessionId).lease.runtimeFence,payloadFingerprint:pickPrint({method:'agentSession.setOption',sessionId,fields})}})
     log({n,ok:picked.ok,model:host.deps.store.getRecord(sessionId).options?.model})
     continue
    }
    if(stage==='queue'){
     if(n===2)await host.usageLimitContinue.cancel({sessionId,turnItemId:cut.turnItemId,resetsAt:cut.resetsAt})
     const response=await deliverSample({kind:'structured-session',host,sessionId,callerKey:'sample-agent',admissionOnly:true,turn:{
       body:{kind:'message',role:'user',blocks:[{type:'text',text:'WAITING_MAIL_SAMPLE'}],from:{kind:'agent',senders:[],orchestration:null}},
       delivery:'queue',expectedRuntimeFence:host.deps.store.getRecord(sessionId).lease.runtimeFence,
       operationId:Date.now()+'-'+crypto.randomUUID().replaceAll('-','')
     }})
     log({n,delivery:response.kind})
    }else{
     const state=host.usageLimitContinue.readState(sessionId,cut);const after=host.deps.usageLimitAutoContinue.manualSwitchAt('antigravity')
     log({n,predatesChoice:cut?.turnEndedAt<=after,state:state?.state,original:!!cut&&state?.resetsAt===cut.resetsAt&&!state?.continueAt,waiting:journal.queuedMessages.waitingCount(),released:!!journal.queuedMessages.releasedMailTurn})
    }
   }
   log({done:true})
  }catch(e){log({error:e.name+' '+String(e.message).slice(0,160),done:true})}
 },250).unref()
}
`)
