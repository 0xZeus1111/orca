const fs=require('fs'),path=require('path'),root=__dirname
const log=x=>fs.appendFileSync(path.join(root,'inputs'),JSON.stringify(x)+'\n')
if(process.argv.includes('--version')||process.argv.includes('-v')){console.log('agy 1.6.5');process.exit(0)}
if(!process.argv.includes('acp'))process.exit(0)
const send=m=>console.log(JSON.stringify({jsonrpc:'2.0',...m}))
const model='gemini-2.5-pro',models={currentModelId:model,availableModels:[{modelId:model,name:'Gemini'},{modelId:'claude-sonnet-4',name:'Claude'}]}
const option=(id,value)=>({id,name:id,category:id==='mode'||id==='model'?id:'other',type:typeof value==='boolean'?'boolean':'select',currentValue:value,...(typeof value==='boolean'?{}:{options:(id==='model'?[model,'claude-sonnet-4']:[value]).map(v=>({value:v,name:v}))})})
let configOptions=[option('mode','default'),option('model',model)]
require('readline').createInterface({input:process.stdin}).on('line',line=>{
 let q;try{q=JSON.parse(line)}catch{return}
 const {id,method,params:p}=q
 if(id==null||!method)return
 const reply=result=>send({id,result})
 log({method})
 if(method==='initialize')return reply({protocolVersion:1,agentCapabilities:{loadSession:true,promptCapabilities:{image:true,audio:true,embeddedContext:true},mcpCapabilities:{http:true,sse:true},sessionCapabilities:{resume:{},list:{}},_meta:{antigravity:{tier:true,systemPrompt:{append:true}}}},agentInfo:{name:'Antigravity ACP Server',version:'1.6.5'},authMethods:[]})
 if(method==='session/new')return reply({sessionId:require('crypto').randomUUID(),configOptions})
 if(method==='session/load'||method==='session/resume')return reply({configOptions})
 if(method==='session/set_config_option'){
   configOptions=[...configOptions.filter(o=>o.id!==p.configId),option(p.configId,p.value)]
   return reply({configOptions})
 }
 if(method==='session/list')return reply({sessions:[]})
 if(method==='session/prompt'){
 const sessionId=p.sessionId,continued=JSON.stringify(p.prompt).includes('Continue where')
 const account=JSON.parse(fs.readFileSync(path.join(root,'login-path'),'utf8'))
 const mail=JSON.stringify(p.prompt).includes('WAITING_MAIL_SAMPLE')
 log({sessionId,continued,mail,a:JSON.parse(fs.readFileSync(account,'utf8')).id_token_email==='qa-agy-a@example.test'})
 const text=mail?'MAIL_RECEIVED':continued?'COMPLETE':'\n⚠ Individual quota reached. Please upgrade your subscription to increase your limits. Resets in 4d2h.\n'
 send({method:'session/update',params:{sessionId,update:{sessionUpdate:'agent_message_chunk',messageId:require('crypto').randomUUID(),content:{type:'text',text}}}})
 return reply({stopReason:'end_turn'})
 }
 reply({})
})
