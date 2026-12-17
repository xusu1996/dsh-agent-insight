// Start the installed host half against controlled events, exercise the packaged runtime over loopback.
const fs=require('node:fs'),assert=require('node:assert/strict'),net=require('node:net'),vm=require('node:vm'),path=require('node:path')
const {EventEmitter}=require('node:events')
const delay=ms=>new Promise(r=>setTimeout(r,ms))
;(async()=>{
 const c=net.createServer()
 await new Promise(r=>c.listen(0,'127.0.0.1',r))
 const port=c.address().port
 await new Promise(r=>c.close(r))
 const url='http://127.0.0.1:'+port
 const {start}=await import('../index.js')
 const bus=new EventEmitter(),subs=[]
 let stop,def
 vm.runInNewContext(fs.readFileSync(path.join(__dirname,'../client.js'),'utf8'),{window:{__ModuleLoader__:{load:x=>{def=x}}}})
 assert.equal(def.id,'dsh-agent-insight')
 def.factory(()=>({createElement:()=>null})).apply({slots:{inject:(k,f)=>f(),register:(o)=>subs.push(o)}})
 assert.equal(subs[1].key,'agent-insight')
 const home=fs.mkdtempSync(path.join(require('node:os').tmpdir(),'insight-smoke-'))
 const previous=process.env.HOME
 const desktop=path.join(home,'.dsh/profiles/desktop')
 fs.mkdirSync(path.join(desktop,'node_modules/fixture'),{recursive:true})
 fs.writeFileSync(path.join(desktop,'package.json'),JSON.stringify({dependencies:{fixture:'1'},dsh:{profile:{bundles:['fixture']}}}))
 const fiber={state:2}
 fiber.ctx={fiber}
 process.env.HOME=home
 try {start({on:bus.on.bind(bus),effect:f=>{stop=f()},loader:{entries:()=>[{options:{name:'fixture'},id:'example',fiber}]},get:()=>undefined},port)} finally {process.env.HOME=previous}
 const req=async op=>(await fetch(url+'/observe',{method:'POST',body:JSON.stringify({op,dirs:[]}),headers:{origin:url,'x-agent-insight':'viewer'}})).json()
 try{
   let s
   for(let n=0;n<90;n++){
     try{s=await req('state');if(s.inventory?.plugins.length&&s.last)break}catch{}
     await delay(250)
   }
   assert.equal(s?.bridge?.pid,process.pid)
   assert.equal(s?.inventory?.plugins[0].phase,'active')
   const session={id:'temp-test'},callId='private-id'
   bus.emit('session/event',session,{type:'tool/call',seq:3,data:{callId,name:'read'}})
   bus.emit('fs/observed',{displayPath:'/tmp/test.md'},{kind:'present'},{agent:{session},name:'read',callId})
   bus.emit('session/event',session,{type:'tool/result',seq:4,data:{message:{toolCallId:callId}}})
   bus.emit('llm/stream',{sessionId:session.id,messages:[{role:'tool',content:'PRIVATE',toolCallId:callId}]},()=>[])
   await delay(100)
   const events=(await req('state')).events.filter(e=>e.kind==='event')
   assert.equal(events.length,4)
   assert.equal(events[0].results[0],events[2].call)
   assert(!JSON.stringify(events).includes('PRIVATE'))
   const receiver={[Symbol.for('cordis.original')]:{[Symbol.for('cordis.caller')]:{fiber}}}
   let release
   const stream=bus.listeners('llm/stream')[0].call(receiver,{provider:'sample',model:'mock'},()=>(
     async function*(){
       await new Promise(r=>release=r)
       yield {type:'finish',reason:{kind:'stop'}}
     }
   )())
   const pending=stream.next()
   async function waitFor(phase){
     for(let i=0;i<25;i++){
       const view=await req('state')
       const row=view.activity?.models?.find(r=>r.plugin==='fixture')
       if(row?.state===phase)return view
       await delay(100)
     }
     assert.fail('Missing model state '+phase)
   }
   await waitFor('work')
   release()
   assert.equal((await pending).value.reason.kind,'stop')
   const settled=await waitFor('return')
   const seen=settled.events.filter(e=>e.plugin==='fixture')
   assert.equal(seen.length,1)
   assert.equal(seen[0].outcome,'return')
   assert.equal((await req('verify')).records.length,14)
   console.log('PASS · sidebar and main slots, native runtime, child IPC, inventory, plugin model flow, request and file correlation, isolated file read')
 }finally{stop();fs.rmSync(home,{recursive:true,force:true})}
})().catch(e=>{console.error(e);process.exitCode=1})
