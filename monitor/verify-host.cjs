// Optional reproducibility check. Load only application modules in a temporary directory.
// No desktop startup or real session. The DSH read tool uses a temporary fixture.
const fs=require("node:fs"), path=require("node:path");
const {archive:src}=require('./catalog.cjs');
const assert=require('node:assert/strict');
const dir=fs.mkdtempSync(path.join(require('node:os').tmpdir(),'dsh-example-'));
(async()=>{try {
const fd=fs.openSync(src,"r");
function bytes(start,n) {
  const b=Buffer.alloc(n);
  if(fs.readSync(fd,b,0,n,start)!==n)throw Error("ASAR truncated");
  return b;
}
const head=bytes(0,16),offset=8+head.readUInt32LE(4);
const {files:pkgs}=JSON.parse(bytes(16,head.readUInt32LE(12))).files.dsh.files.node_modules;
function unpack(entry,dir){
  for(const [key,item] of Object.entries(entry.files)){
    if(!key || /[\\/]/.test(key)||key==="."||key==="..")throw Error("Invalid path");
    const dst=path.join(dir,key);
    if(item.files) unpack(item,dst);
    else if(/\.(m?js|cjs|json)$/.test(key)&&item.offset!=null) {
      fs.mkdirSync(dir,{recursive:true});
      fs.writeFileSync(dst,bytes(offset+Number(item.offset),item.size));
    }
  }
}
const needed=new Set(["@deepseek-ai/dsh-session-store","@deepseek-ai/dsh-session-data","@deepseek-ai/dsh-tool-fs"]);
for(const name of needed){
  if(!/^(@[a-z0-9._-]+\/)?[a-z0-9_-][a-z0-9._-]*$/i.test(name))throw Error('Invalid dependency name');
  const entry=name.split("/").reduce((v,k)=>v?.files?.[k],{files:pkgs});
  if(!entry?.files?.['package.json'])continue;
  const file=entry.files['package.json'];
  const pkg=JSON.parse(bytes(offset+Number(file.offset),file.size));
  if(name==='@deepseek-ai/dsh-session-store'&&!['0.3.0-rc.2','0.3.0-rc.3'].includes(pkg.version))throw Error(pkg.version);
  unpack(entry,path.join(dir,'node_modules',name));
  for(const dep of Object.keys({...pkg.dependencies,...pkg.peerDependencies})){
    if(!pkg.peerDependenciesMeta?.[dep]?.optional)needed.add(dep);
  }
}
fs.closeSync(fd);

const local=require('node:module').createRequire(path.join(dir,'example.cjs'));
const {Session,validateSessionLog}=local('@deepseek-ai/dsh-session-store');
const {ArraySessionData}=local('@deepseek-ai/dsh-session-data');
const {checkSessionLog,buildSessionHeader}=local('@deepseek-ai/dsh-session');
const {createAssistantMessage,createUserMessage,createSystemMessage,createToolResultMessage}=local('@deepseek-ai/dsh-llm');

const {Context}=local('@deepseek-ai/cordis')
const {SessionStore}=local('@deepseek-ai/dsh-session-store')
const observer=await import('../bridge/index.js')
const ctx=new Context()
const store=new SessionStore(ctx)
const header=buildSessionHeader('secret-session-label')
const log=checkSessionLog(header.id,header,undefined,undefined,'snapshot')
const s=store.prepare(new ArraySessionData(log),{mode:'create'})
const detach=store.enter(s)
store.announce(s)
// Exercise the real viewer socket in a private directory, never the user's Host.
const net=require('node:net')
const frames=[]
let pending='',release
const unix=net.createServer(c=>{
  c.setEncoding('utf8')
  c.on('data',buf=>{
    pending+=buf
    const rows=pending.split('\n')
    pending=rows.pop()
    for(const r of rows)frames.push(JSON.parse(r))
  })
})
const wait=ms=>new Promise(r=>setTimeout(r,ms))
async function until(cb){
 for(let n=0;n<150;n++){if(cb())return;await wait(10)}
 throw Error('No Host signal in isolated socket')
}
const endpoint=path.join(dir,'viewer.sock')
await new Promise((resolve,reject)=>unix.listen(endpoint,resolve).on('error',reject))
try{
  // The Cordis event bus is real. One fixed Loader row exercises the inventory protocol.
  observer.attach({
   loader:{entries:()=>[{id:'fixture',options:{name:'@deepseek-ai/dsh-tool-fs'},fiber:{state:2}}]},
   get:()=>undefined,on:(...a)=>ctx.on(...a),effect:fn=>{release=fn()}
  },dir)
  await until(()=>frames.some(r=>r.kind==='inventory'))
  assert.equal(frames.find(r=>r.kind==='inventory').plugins[0].phase,'active')
const feed=[]
let watching=true
observer.observe(ctx,m=>feed.push(m),()=>watching)
const workspace=path.join(dir,'workspace')
fs.mkdirSync(workspace)
fs.writeFileSync(path.join(workspace,'备忘.md'),'仅作对照')
const fixture=path.join(workspace,'读我.md')
const secret='明早先验收文件回放。'
const question='读我.md 里说，明早先做什么？'
fs.writeFileSync(fixture,secret)
const tool=local('@deepseek-ai/dsh-tool-fs')
let read
// DSH tool registration, argument validation, line window and fs/observed are real.
// The provider only resolves the generated file. No personal directory is mounted.
tool.apply({
  inject(){},tools:{register(t){read=t}},
  emit:(...args)=>ctx.emit(...args),
  workingDirectory:{ensure:()=>workspace},
  fs:{
    resolve:async p=>{assert.equal(p,fixture);return {displayPath:p,targetKey:p}},
    stat:async t=>({type:'file',version:1,size:fs.statSync(t.displayPath).size}),
    readText:async t=>fs.readFileSync(t.displayPath,'utf8'),
    processPath:t=>t.displayPath
  }
},{read:true,readLimit:50,readMaxLineLength:150,readMaxBytes:1000,readStreamMinSize:10000})
const source={provider:'isolated',model:'no-network'}
const call={type:'tool-call',id:'secret-call-id',name:'read',arguments:JSON.stringify({file_path:fixture})}
const text=t=>[{type:'text',text:t}]
const add=(type,data,visible=false)=>s.append(type,data,...(visible?[{surfaceOp:'append'}]:[]))
const inputs=[]
const stream=()=>{
 inputs.push(s.deriveMessages())
 const iterable=(async function*(){})()
 let n=0
 const result=ctx.waterfall('llm/stream',{...source,sessionId:s.id,messages:inputs.at(-1),tools:[{name:read.name,description:read.description,parameters:read.parameters}]},()=>{n++;return iterable})
 assert.equal(result,iterable);assert.equal(n,1)
}
let pos={turn:1,step:1}
add('turn/start',{turn:1})
add('step/start',pos)
add('user/message',createUserMessage({source:{kind:'user'},content:text(question)}),true)
stream()
add('assistant/message',{...pos,message:createAssistantMessage({source,content:[call]}),stream:[]},true)
add('tool/call',{...pos,callId:call.id,name:'read',arguments:call.arguments})
const outcome=await read.execute({file_path:fixture},{agent:{session:s},callId:call.id,name:'read',signal:new AbortController().signal})
assert.equal(outcome.path,fixture)
assert(JSON.stringify(outcome).includes(secret))
add('tool/result',{...pos,message:createToolResultMessage({callId:call.id,content:read.output.render({file_path:fixture},outcome),isError:false})},true)
add('step/end',pos)
pos={turn:1,step:2}
add('step/start',pos)
stream()
add('assistant/message',{...pos,message:createAssistantMessage({source,content:text(secret)}),stream:[]},true)
add('step/end',pos)
add('turn/end',{turn:1,reason:{kind:'completed'}})
validateSessionLog(header,log.events)
assert(!JSON.stringify(inputs[0]).includes(secret))
assert(inputs[1].find(m=>m.role==='tool').content[0].text.includes(secret))
assert.equal(feed.length,14)
const [first,second]=feed.filter(e=>e.type==='llm/stream')
assert.deepEqual(first.roles,{user:1});assert.deepEqual(second.roles,{user:1,assistant:1,tool:1})
const observed=feed.find(e=>e.type==='fs/observed')
assert.deepEqual(fs.readdirSync(workspace).sort(),['备忘.md','读我.md'].sort())
assert.equal(feed.filter(e=>e.type==='fs/observed').length,1)
assert(observed.exists);assert.equal(observed.path,fixture)
assert.equal(observed.call,second.results[0])
assert.equal(observed.session,second.session)
assert.equal(observed.call,feed.find(e=>e.type==='tool/result').call)
for(const token of [secret,question,call.id,s.id])assert(!JSON.stringify(feed).includes(token))
await until(()=>frames.filter(e=>e.kind==='event').length>=feed.length)
const received=frames.filter(e=>e.kind==='event')
assert.deepEqual(received.map(e=>e.type),feed.map(e=>e.type))
assert.equal(received.find(e=>e.type==='fs/observed').call,received.filter(e=>e.type==='llm/stream')[1].results[0])
assert(!JSON.stringify(received).includes(secret))
watching=false
stream()
assert.equal(feed.length,14)
detach()
console.log('通过 · DSH SessionStore、read 实读临时文件、两次隔离请求、14 个事件、无原文和原始标识')
if(process.argv[2]==='--json') console.log(JSON.stringify(received.map((r,i)=>({...r,key:i+1,path:r.path?'临时目录/读我.md':undefined}))))
}finally{release?.();unix.close()}
}finally{ fs.rmSync(dir,{recursive:true,force:true}) }})()
