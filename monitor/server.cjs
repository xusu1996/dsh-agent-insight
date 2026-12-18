// Local-only dashboard. No endpoint accepts a shell command or reads a document.
const fs=require('node:fs'),os=require('node:os'),path=require('node:path'),http=require('node:http')
const net=require('node:net'),{execFile,execFileSync}=require('node:child_process')
const {app,archive,openArchive}=require('./catalog.cjs')
const home=os.homedir(), project=path.dirname(__dirname)
const files=['index.html']
const handle=(fn)=>{try{return fn()}catch{}}
const sorted=(a,b)=>Number(b.dir)-Number(a.dir)||a.name.localeCompare(b.name,'zh-CN',{numeric:true})
const {sameUser,protectedDir,directPath}=require('./local.cjs')
const inAsar=p=>p===archive||p.startsWith(archive+'/')
const child=(p,n,dir,link=false)=>({path:path.join(p,n),name:n,dir:dir&&!link,link})
const blank=()=>({cpu:null,memory:0,read:null,write:null})
function diff(previous,rows,time){
  const before=new Map(previous?.processes?.map(r=>[r.pid+':'+r.start,r]))
  const seconds=(time-previous?.time)/1000
  const total=blank()
  const processes=rows.map(r=>{
    const old=before.get(r.pid+':'+r.start)
    const rate=key=>old&&seconds>0?Math.max(0,(r[key]-old[key])/seconds):null
    const cpu=rate('cpuTime'), item={...r,cpu:cpu===null?null:cpu/10,readRate:rate('read'),writeRate:rate('write')}
    total.memory+=r.memory
    if(item.cpu!=null){
      total.cpu+=item.cpu
      total.read+=item.readRate
      total.write+=item.writeRate
    }
    return item
  }).sort((a,b)=>a.pid-b.pid)
  return {time,processes,total}
}
// Only profile bundle dependencies are extensions. Never send ranges, target
// paths or custom configuration to the viewer. Treat a symlink as a leaf.
function desktopExtensions(root=path.join(home,'.dsh','profiles','desktop')){
  try{
    if(!directPath(root))return null
    const file=path.join(root,'package.json')
    const st=fs.lstatSync(file)
    if(!st.isFile()||st.size>1024*1024)return null
    const meta=JSON.parse(fs.readFileSync(file,'utf8'))
    if(!Array.isArray(meta?.dsh?.profile?.bundles)||!meta.dependencies)return null
    const bundles=new Set(meta.dsh.profile.bundles)
    const valid=/^(?:@[a-z0-9][a-z0-9._-]*\/)?[a-z0-9][a-z0-9._-]*$/i
    return Object.entries(meta.dependencies).filter(([name])=>valid.test(name)&&bundles.has(name)).map(([name,range])=>{
      const dir=path.join(root,'node_modules')
      const parts=name.split('/')
      const item=handle(()=>{
        if(!fs.lstatSync(dir).isDirectory())return
        if(parts.length===2&&!fs.lstatSync(path.join(dir,parts[0])).isDirectory())return
        return fs.lstatSync(path.join(dir,name))
      })
      const link=!!item?.isSymbolicLink()
      return {name,installed:link||!!item?.isDirectory(),local:link||/^(link:|file:)/.test(range)}
    })
  }catch{return null}
}
function buildServer({port=17326,projectPath=project,ipc=true,socketDir,embedded=false}={}){
  const tmp=fs.mkdtempSync(path.join(os.tmpdir(),'agent-insight-mac-')),native=path.join(tmp,'mac')
  const build=handle(()=>{
    // Avoid invoking the compiler shim on fresh Macs without developer tools.
    execFileSync('/usr/bin/xcode-select',['-p'],{stdio:'ignore',timeout:3000})
    execFileSync('/usr/bin/clang',['-O2','-fobjc-arc','-framework','AppKit',path.join(__dirname,'mac.m'),'-o',native],{timeout:25000})
    return true
  })
  const asar=handle(openArchive)
  const roots=[
    {name:'Macintosh HD',path:'/',art:'macdisk'},
    {name:'应用程序',path:'/Applications',art:'apps'},
    {name:'个人目录',path:home,art:'folder'},
    {name:'DeepSeek Harness.app',path:app,art:'dsh'},
    {name:'.dsh',path:home+'/.dsh',art:'folder'},
    {name:path.basename(projectPath),path:projectPath,art:'folder'}
  ].map(r=>({...r,dir:true}))
  const permitted=new Set([archive,...roots.map(r=>r.path)])
  const events=[],samples=[],watchers=new Map(),icons=new Map(),clients=new Set(),pendingNames=new Map()
  let activity=null
  let serial=0,last,boot=Date.now(),bridge=null,inventory=null,rev=0,checking=false,lastSeen=0,closed=false,failed=!build
  let viewerUntil=0
  function notice(e){
    events.unshift({...e,time:e.time||Date.now(),key:++serial})
    // Leave room for actual tool activity even during sustained process I/O.
    if(e.type==='io'){
      let count=0
      const old=events.findIndex(row=>row.type==='io'&&++count>20)
      if(old>=0)events.splice(old,1)
    }
    events.length=Math.min(160,events.length)
  }
  function watch(dir){
    if(inAsar(dir)||dir==='/'||watchers.has(dir)||protectedDir(dir))return
    while(watchers.size>=20){const key=watchers.keys().next().value;watchers.get(key).close();watchers.delete(key)}
    const stop=()=>{watchers.get(dir)?.close();watchers.delete(dir)}
    const w=handle(()=>fs.watch(dir,{recursive:false},(what,name)=>{
      if(!name||name.includes('/')||name.startsWith('.DS_Store'))return
      const target=path.join(dir,name)
      if(protectedDir(target)||pendingNames.size>160)return
      clearTimeout(pendingNames.get(target))
      pendingNames.set(target,setTimeout(()=>{
        pendingNames.delete(target)
        if(!watchers.has(dir)||!directPath(dir))return
        const info=handle(()=>fs.lstatSync(target))
        notice({type:'directory',path:target,dir,what:info?(what==='change'?'内容或属性有变化':'目录项有变化'):'原位置已不可见'})
      },180))
    }))
    if(w){w.on('error',stop);watchers.set(dir,w)}
  }
  function unwatch(){
    for(const w of watchers.values())w.close()
    watchers.clear()
  }
  function processTick(){
    if(!build||checking||closed)return
    if(!lastSeen||Date.now()-lastSeen>15000)return
    checking=true
    execFile(native,[],{timeout:last?4000:25000},(err,stdout)=>{
      checking=false
      if(closed||!lastSeen)return
      const result=!err&&handle(()=>JSON.parse(stdout))
      if(!Array.isArray(result)){failed=true;return}
      const now=diff(last,result,Date.now())
      failed=false
      const key=r=>r.pid+':'+r.start
      if(last){
        for(const r of last.processes)if(!now.processes.some(x=>key(r)===key(x)))notice({type:'process',pid:r.pid,name:r.name,what:'进程退出'})
        for(const r of now.processes)if(!last.processes.some(x=>key(r)===key(x)))notice({type:'process',pid:r.pid,name:r.name,what:'进程出现'})
      }else notice({type:'connect',count:result.length})
      if(now.total.read||now.total.write)notice({type:'io',read:now.total.read,write:now.total.write})
      last=now
      samples.push(now.total)
      if(samples.length>60)samples.shift()
    })
  }
  const interval=setInterval(()=>{
    if(embedded&&viewerUntil&&Date.now()>viewerUntil){
      events.length=0;activity=null;viewerUntil=0;boot=Date.now()
      permitted.clear();for(const r of roots)permitted.add(r.path)
      permitted.add(archive)
      process.send?.({type:'idle'})
    }
    if(lastSeen && Date.now()-lastSeen>15000){
      lastSeen=0;last=null;unwatch();samples.length=0;if(!embedded){events.length=0;stopSocket()}
      permitted.clear();icons.clear()
      if(embedded)for(const e of events)if(e.type==='fs/observed'&&!e.otherHost&&e.path?.startsWith('/')&&!protectedDir(e.path))permitted.add(e.path)
      for(const r of roots)permitted.add(r.path)
      permitted.add(archive)
      if(!embedded)boot=Date.now()
    }else processTick()
  },1000)
  // Optional, local, same-user Unix socket. Never reuse another viewer's live endpoint.
  const dir=socketDir||'/tmp/dsh-agent-insight-'+process.getuid(), endpoint=dir+'/viewer.sock'
  let socketServer,activeSocket
  function stopSocket(){
    for(const c of clients)c.destroy()
    socketServer?.close()
    socketServer=undefined
    bridge=inventory=null
  }
  const installed=rows=>(rows||[]).filter(r=>r.installed).map(r=>r.name)
  function receive(msg){
            if(msg?.kind==='hello'){activity=null;bridge={pid:msg.pid,...(embedded?{salt:msg.salt}:{})};notice({type:'host/on'})}
            else if(embedded&&viewerUntil&&bridge&&msg?.kind==='activity'){
              if(Array.isArray(msg.shell)&&Array.isArray(msg.children)){
                activity=msg
                for(const row of msg.models||[]){
                  if(!row.ended)continue
                  const e=events.find(e=>e.type==='llm/stream'&&e.request===row.id&&e.plugin===row.plugin)
                  if(e){e.outcome=row.state;e.ended=row.ended}
                }
              }
            }else if(bridge&&msg?.kind==='inventory'&&Array.isArray(msg.plugins)){
              // Inventory arrives on the isolated observer's pipe every four seconds.
              const extensions=desktopExtensions()
              if(extensions)msg={...msg,extensions}
              if(JSON.stringify(inventory)!==JSON.stringify(msg)){
                if(embedded)process.send?.({type:'extensions',names:installed(extensions)})
                if(inventory)notice({type:'inventory'})
                rev++;inventory=msg
              }
            }else if(bridge&&msg?.kind==='inventory-error'){inventory=null;rev++}
            else if(bridge&&msg?.kind==='event'&&typeof msg.type==='string'){
              if(msg.type==='fs/observed'&&protectedDir(msg.path))msg={...msg,path:'私人会话目录'}
              if(msg.type==='fs/observed'&&!msg.otherHost&&msg.path?.startsWith('/')&&directPath(msg.path))permitted.add(msg.path)
              notice(msg)
            }
            else if(bridge&&msg?.kind==='gap')notice({type:'gap',count:msg.count})
  }
  function listenHost(){
    if(!ipc||socketServer||closed)return
    handle(()=>{
      if(!fs.existsSync(dir))fs.mkdirSync(dir,{mode:0o700})
      const stat=fs.lstatSync(dir)
      if(stat.uid!==process.getuid()||!stat.isDirectory()||(stat.mode&0o077))return
      const serve=net.createServer(c=>{
        if(activeSocket){c.destroy();return}
        activeSocket=c
        clients.add(c)
        let buffer=''
        c.setEncoding('utf8')
        c.on('error',()=>c.destroy())
        c.on('close',()=>{
          clients.delete(c)
          if(c===activeSocket){activeSocket=null;bridge=inventory=null;rev++;notice({type:'host/off'})}
        })
        c.on('data',data=>{
          buffer+=data
          if(buffer.length>2e6)return c.destroy()
          let n
          while((n=buffer.indexOf('\n'))!==-1){
            const msg=handle(()=>JSON.parse(buffer.slice(0,n)));buffer=buffer.slice(n+1)
            receive(msg)
          }
        })
      })
      socketServer=serve
      serve.on('error',e=>{
        if(e.code!=='EADDRINUSE'){socketServer=null;return}
        // Remove a stale socket only after a refused connection, never a file.
        const probe=net.connect(endpoint,()=>probe.destroy())
        probe.on('error',err=>handle(()=>{
          if(err.code==='ECONNREFUSED'&&fs.lstatSync(endpoint).isSocket()&&socketServer===serve){
            fs.unlinkSync(endpoint);serve.listen(endpoint)
          }
        }))
      })
      serve.listen(endpoint)
    })
  }
  const allowed=p=>typeof p==='string'&&permitted.has(p)&&!protectedDir(p)&&path.resolve(p)===p
  function safe(p){
    if(!allowed(p))return false
    if(inAsar(p))return directPath(archive)
    return directPath(p)
  }
  async function list(p,skip=0,hidden=false,focus){
    if(!safe(p))return {error:protectedDir(p)?'私人会话目录不展开':'目录不可用或没有权限'}
    try{
      let arr
      if(inAsar(p)){
        const folder=asar?.find(p.slice(archive.length))?.files
        if(!folder)return {error:'此项没有可读的包内目录'}
        arr=Object.entries(folder).map(([n,o])=>child(p,n,!!o.files,!!o.link))
      }else{
        const rows=await fs.promises.readdir(p,{withFileTypes:true})
        arr=rows.map(d=>child(p,d.name,d.isDirectory()||path.join(p,d.name)===archive,d.isSymbolicLink()))
      }
      const all=arr.filter(x=>hidden||!x.name.startsWith('.')).sort(sorted)
      if(focus){
        const target=all.findIndex(x=>x.name===focus)
        if(target>=0)all.unshift(...all.splice(target,1))
      }
      const rows=all.slice(skip,skip+60)
      for(const r of rows)permitted.add(r.path)
      return {rows,count:all.length}
    }catch{return {error:'无法列出此目录，可能受 macOS 权限限制'}}
  }
  async function artwork(paths){
    const names=[...new Set(paths)].filter(p=>allowed(p)&&!inAsar(p)).slice(0,40)
    const missing=names.filter(p=>!icons.has(p)&&safe(p)&&!handle(()=>fs.lstatSync(p).isSymbolicLink()))
    if(missing.length&&build)await new Promise(resolve=>{
      const c=execFile(native,['icons'],{timeout:20000,maxBuffer:4e6},(err,out)=>{
        if(!err)handle(()=>JSON.parse(out).forEach((png,i)=>icons.set(missing[i],png)))
        if(icons.size>1200)icons.clear()
        resolve()
      })
      c.stdin.on('error',()=>{})
      c.stdin.end(JSON.stringify(missing))
    })
    return Object.fromEntries(names.map(p=>[p,icons.get(p)]))
  }
  function stat(p){
    if(!safe(p))return {error:'此项不可访问'}
    if(inAsar(p)&&p!==archive)return {size:asar?.find(p.slice(archive.length))?.size,virtual:true}
    const x=handle(()=>fs.lstatSync(p))
    return x?{mtime:x.mtimeMs,size:x.isDirectory()?undefined:x.size,link:x.isSymbolicLink()}:{error:'原位置已不可见'}
  }
  const snapshot=()=>({boot,roots,last,failed,samples,events,bridge,rev,watched:[...watchers.keys()],version:asar?.version,kernel:asar?.kernel})
  // The test is intentionally disconnected from the real viewer, inventory and event buffer.
  let checkingFixture
  function verify(){
    if(!checkingFixture)checkingFixture=new Promise(resolve=>{
      execFile(process.execPath,[path.join(__dirname,'verify-host.cjs'),'--json'],{timeout:20000},(err,out)=>{
        const records=!err&&handle(()=>JSON.parse(out.trim().split('\n').at(-1)))
        resolve(Array.isArray(records)?{records}:{error:'未能完成隔离验证，请核对 DSH 版本及本机 Node。'})
      })
    }).finally(()=>{checkingFixture=null})
    return checkingFixture
  }
  async function api(q){
    if(q.op==='verify')return verify()
    if(q.op==='state'){
      lastSeen=Date.now()
      if(embedded){
        if(!viewerUntil)process.send?.({type:'open',names:installed(desktopExtensions())})
        viewerUntil=lastSeen+15*60000
      }
      if(!last)processTick()
      listenHost()
      const active=(q.dirs||[]).slice(-20).filter(p=>safe(p)&&!inAsar(p)&&p!=='/')
      for(const [p,w] of watchers)if(!active.includes(p)){w.close();watchers.delete(p)}
      active.forEach(watch)
      const age=Date.now()-activity?.time
      const current=bridge&&age>=0&&age<2200?activity:null
      return {...snapshot(),activity:current,...(q.rev===rev?{}:{inventory})}
    }
    if(q.op==='list')return list(q.path,Number.isSafeInteger(q.skip)&&q.skip>0?q.skip:0,!!q.hidden,q.focus)
    if(q.op==='icons')return artwork(q.paths)
    if(q.op==='stat')return stat(q.path)
    return {error:'请求不可用'}
  }
  const server=http.createServer(async(req,res)=>{
    const host='127.0.0.1:'+server.address().port
    res.setHeader('Cache-Control','no-store')
    res.setHeader('X-Content-Type-Options','nosniff')
    if(!embedded)res.setHeader('X-Frame-Options','DENY')
    res.setHeader('Referrer-Policy','no-referrer')
    res.setHeader('Content-Security-Policy',"default-src 'none'; connect-src 'self'; style-src 'self' 'unsafe-inline'; script-src 'self' 'unsafe-inline'; img-src data:; frame-ancestors "+(embedded?"dsh-app://app":"'none'")+"; base-uri 'none'; form-action 'none'")
    if(req.headers.host!==host||!await sameUser(req.socket)){res.writeHead(403);res.end();return}
    try{
      if(req.method==='POST'&&req.url==='/observe'&&req.headers.origin==='http://'+host&&req.headers['x-agent-insight']==='viewer'){
        let data=''
        req.setEncoding('utf8')
        for await(const chunk of req){data+=chunk;if(data.length>131072)throw Error()}
        const answer=await api(JSON.parse(data))
        res.setHeader('Content-Type','application/json; charset=utf-8')
        res.end(JSON.stringify(answer));return
      }
      const url=req.url.split('?')[0]
      const file=url==='/'?'index.html':url.slice(1)
      if(req.method!=='GET'||!files.includes(file)){res.writeHead(404);res.end();return}
      const data=await fs.promises.readFile(path.join(project,file))
      res.setHeader('Content-Type',({js:'text/javascript',css:'text/css',html:'text/html'})[file.split('.').pop()]+'; charset=utf-8')
      res.end(data)
    }catch{res.writeHead(400);res.end()}
  })
  function close(){closed=true;clearInterval(interval);unwatch();stopSocket();server.close();server.closeAllConnections();fs.rmSync(tmp,{recursive:true,force:true})}
  return {server,close,api,receive,listen:cb=>server.listen(port,'127.0.0.1',cb)}
}
if(require.main===module){
  const embedded=!!process.send&&process.argv[2]==='--plugin'
  const m=buildServer({embedded,ipc:!embedded,port:embedded?Number(process.argv[3]):17326})
  if(embedded){
    process.on('message',msg=>{if(msg?.kind==='stop'){m.close();process.exit(0)}else m.receive(msg)})
    process.on('disconnect',()=>{m.close();process.exit(0)})
  }
  m.server.on('error',e=>{m.close();console.error('智能体洞察未启动',e.code);if(embedded)process.exit(1);process.exitCode=1})
  m.listen(()=>embedded?process.send({type:'ready'}):console.log('智能体洞察 http://127.0.0.1:17326/ · Ctrl+C 关闭'))
  const shutdown=()=>{m.close();if(embedded)process.exit(0)}
  process.on('SIGINT',shutdown);process.on('SIGTERM',shutdown)
  if(embedded)process.on('SIGHUP',shutdown)
}
module.exports={buildServer,diff,desktopExtensions}
