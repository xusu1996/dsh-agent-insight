const vm=require('node:vm'),fs=require('node:fs'),assert=require('node:assert/strict')
const file=process.argv[2]||require('node:path').resolve(__dirname,'../client.js')
const sent=[],testOrigin='http://127.0.0.1:17326',contentWindow={postMessage:(msg,origin)=>{assert.equal(origin,testOrigin);sent.push(msg)}}
const slots={},hooks=[]
let owner,definition,listener,count=0
const React={createElement:(type,props)=>typeof type==='function'?type(props):null,useRef:()=>({current:{contentWindow}}),useState:()=>[0,()=>{}],useEffect:f=>hooks.push(f)}
const window={__ModuleLoader__:{load:d=>definition=d},addEventListener:(_,f)=>listener=f,removeEventListener:()=>{},dshDesktop:{fileActions:{save:async arg=>{
 assert.equal(arg.mode,'saveAs');assert.ok(arg.url.startsWith('blob:'));assert.ok(arg.name.startsWith('智能体洞察-'));count++;return {status:'saved',path:'PRIVATE'}
}}}}
vm.runInNewContext(fs.readFileSync(file,'utf8'),{window,location:{protocol:'dsh-app:',hostname:'app'},URL,Blob,ArrayBuffer,Uint8Array,setTimeout,clearTimeout,setInterval,clearInterval})
const ctx={slots:{inject:(_,f)=>f(),register:(s,f)=>slots[s.name]=f},get:id=>{
 if(id==='modelDirectories')return {catalog:{store:{getSnapshot:()=>({status:'ready',value:{default:{provider:'google',model:'gemini-test',name:'PRIVATE'},groups:[{id:'google',name:'Google',description:'PRIVATE',models:[{name:'Gemini',id:'gemini-test',secret:'PRIVATE'}]}],failures:[{id:'bad',name:'Bad',message:'PRIVATE'}]}})}}}
 if(id==='remote')return {llm:{listProviders:async()=>({ok:true,value:[{id:'google',name:'Google',extra:'PRIVATE'}]})}}
 throw Error('out of scope')
}}
definition.factory(()=>React).apply(ctx)
slots.main({})
const dispose=hooks[0]()
const send=(data,origin=testOrigin,source=contentWindow)=>listener({source,origin,data})
;(async()=>{
 try{
 send('agent-insight:viewer','http://not-viewer');send('agent-insight:viewer',testOrigin,{})
 assert.equal(sent.length,1)
 send('agent-insight:viewer')
 await new Promise(r=>setImmediate(r))
 const result=sent.at(-1)
 assert.equal(result.providers[0].name,'Google')
 assert.equal(result.catalog.groups[0].models[0].id,'gemini-test')
 const png=new Uint8Array(36)
 png.set([137,80,78,71,13,10,26,10])
 const req={type:'agent-insight:save',seq:9,png:png.buffer}
 send(req,'http://not-viewer')
 assert.equal(count,0)
 send(req)
 await new Promise(r=>setImmediate(r))
 assert.equal(count,1);assert.equal(sent.at(-1).status,'saved')
 assert.ok(!JSON.stringify(sent).includes('PRIVATE'))
 console.log('PASS · model selector snapshot, source + origin, limited PNG save, field filtering')
 }finally{dispose()}
})().catch(e=>{console.error(e);process.exitCode=1})
