import {family} from './activity.js'
import {base,describe,actualPath} from './observations.js'
import {transmission} from './signals.js'
import {pluginName,summaryFor,outcome,describeCall} from './pluginActivity.js'
import {modelKey} from './models.js'

export const label=s=>({idle:'',read:'已读取',work:'运行中',send:'已发出',return:'已返回',done:'已完成',failed:'失败或中断',aborted:'已取消',unknown:'状态未知',limited:'达到输出上限'}[s]||'')
const names={web:'网页访问',shell:'命令行',browser:'电脑操作',mcp:'MCP 客户端',cloud:'大模型',chat:'当前会话'}
const node=(type,name,state='idle',note='',text='')=>({type,name,state,note,text})
const pluginType=k=>k==='dsh-symbol-engine'?'symbol':k==='dsh-cognitive-bill'?'bill':k==='dsh-agent-insight'?'inside':'plugin'
const age=(now,time)=>!time?'':now-time<2000?'刚刚':now-time<60000?Math.floor((now-time)/1000)+' 秒前':new Date(time).toLocaleTimeString('zh-CN',{hour12:false})
const groupState=rows=>rows.find(r=>r.state==='work')?.state||rows.find(r=>r.state==='return')?.state||rows.at(-1)?.state
const duplex=rows=>rows.some(r=>r.state==='work')&&rows.some(r=>r.state==='return')
const hiddenPath=(prefs,path)=>(prefs.hidden||[]).some(v=>v.startsWith('host:')&&(v==='host:'+path||('host:'+path).startsWith(v+'/')))
const hiddenPlugin=(prefs,k)=>(prefs.hidden||[]).some(v=>v.startsWith('host:')&&v.includes('/profiles/desktop/node_modules/'+k)&&v.endsWith('/'+k))
const visible=(prefs,id,name)=>!prefs.hidden?.includes(id)&&!prefs.muted?.[id]?.includes(name)
const group=(rows,key)=>{
 const result=new Map()
 for(const r of rows){const k=key(r);if(!result.has(k))result.set(k,[]);result.get(k).push(r)}
 const groups=[...result.values()]
 return groups.length<=2?groups:groups.sort((a,b)=>Number(groupState(b)==='work')-Number(groupState(a)==='work'))
}

// The middle chip separates sources (above) and destinations (below).
// Scope is supplied by the desktop. Missing scope is never treated as all.
export function railModel(feed,prefs={},icon,now=Date.now()){
 const {scope,online,activity}=feed
 const fresh=online&&typeof scope==='string'&&scope!=='pending'&&activity&&now-activity.time<2200&&now>=activity.time
 const rows=online?feed.rows.filter(r=>scope===''||scope&&r.session===scope):[]
 const event=rows.find(r=>r.key===feed.event?.key)||rows.at(-1)
 const latest=rows.at(-1)
 const pulse=!!(online&&feed.signal&&feed.signal.key===event?.key)
 const team=fresh?family(activity,scope,latest?.session):null
 const calls=fresh?(feed.plugins||[]).filter(r=>(scope===''||scope&&scope===r.session)&&!hiddenPlugin(prefs,r.plugin)):[]
 const active=team?.branches.length||team?.command
 const target=active&&team.root!==event?.session?rows.findLast(r=>r.session===team.root):event
 const {info,flow,reverse,target:dest}=transmission(rows,target)
 const events=rows.slice(-12).reverse().map(e=>({text:e.plugin?describeCall(e):describe(rows,e).label,time:age(now,e.ended||e.time)}))
 let phase=online?info.label:'等待 Host'
 let sources=[],outputs=[],tools=[],extra
 const inFlight=target&&pulse&&target===event
 function channel(id,s,service){
   if(!names[id]||!visible(prefs,id,service))return null
   return node(id,names[id],s,service||'',service||'这里只显示观察到的工具类别。')
 }
 const model=(name,provider,state,properties={})=>visible(prefs,'llm',modelKey(provider,name))?
   {...node('cloud',name||'大模型',state,provider||'本机请求','只确认本机的请求信号，不推断远端采用了哪些内容。'),...properties}:null
 if(!active&&calls.length){
   phase=summaryFor(calls).phase
   for(const list of group(calls,c=>c.plugin).slice(0,2)){
     const {plugin}=list[0],state=groupState(list)
     sources.push({...node(pluginType(plugin),pluginName(plugin),state,outcome(state),list.map(describeCall).join(' · ')),id:plugin,duplex:duplex(list)})
   }
   for(const list of group(calls,c=>modelKey(c.provider,c.model)).slice(0,2)){
     const {model:name,provider}=list[0]
     outputs.push(model(name,provider,groupState(list),{id:modelKey(provider,name),duplex:duplex(list)}))
   }
 }else{
   // One conversation per graph. Never draw another session's latest file
   // as the source of a running command or branch.
   const files=info.files.filter(f=>f.exists&&actualPath(f,false)&&!hiddenPath(prefs,f.path))
   for(const f of files){
     const path=f.path
     const state=inFlight&&f.key===target.key?(flow==='read'?'read':flow==='write'?'send':'idle'):'idle'
     sources.push({...node(path.endsWith('.md')?'md':'code',base(path),state,'',describe(rows,f).text),id:path,up:flow==='write',star:prefs.stars?.includes('host:'+path)})
   }
   const dir=files[0]?.path.split('/').slice(0,-1).join('/')
   const pinned=prefs.sources?.find(p=>prefs.stars?.includes('host:'+p)&&!hiddenPath(prefs,p))
   const path=dir&&files.every(f=>f.path.slice(0,f.path.lastIndexOf('/'))===dir)?dir:!files.length?pinned:null
   if(path)sources.splice(files.length===1?0:1,0,{...node('folder',base(path),'idle','',dir?'文件所在目录':'常用目录，未确认本轮访问。'),star:prefs.stars?.includes('host:'+path),id:path})
   if(active){
     phase=team.phase
     const branches=team.branches
     const command=team.command&&visible(prefs,'shell','bash')
     const limit=command?1:2
     const running=b=>b.state==='work'||b.state==='send'
     const shown=branches.length<=limit?branches:[...branches].sort((a,b)=>Number(running(b))-Number(running(a))).slice(0,limit)
     for(const b of shown){
       const lane=outputs.length
       outputs.push({...node('agent',b.title,b.state,'','根据直接父子关系显示协作分支。'),id:b.id,lane})
       const t=b.targets.find(t=>visible(prefs,t.id,t.service))
       const tool=t&&channel(t.id,'work',t.service)
       tools.push(tool?{...tool,lane,id:'tool:'+b.id}:{type:'blank',id:'empty:'+b.id})
     }
     if(branches.length>limit)phase=branches.length+' 个分支 · 显示 '+limit+' 个'
     if(command){
       outputs.push({...channel('shell',team.command,'bash'),lane:outputs.length})
       tools.push({type:'blank',id:'empty:command'})
     }
     const call=calls.find(c=>c.state==='work'&&visible(prefs,'llm',modelKey(c.provider,c.model)))
     if(call)extra={name:pluginName(call.plugin),type:pluginType(call.plugin),model:call.model,note:call.session?'并行':'会话外',text:describeCall(call)}
   }else{
     const tool=flow==='cu'?'browser':flow
     if(['shell','web','browser','mcp'].includes(tool)){
       outputs.push(channel(tool,!inFlight?'idle':target.failed?'failed':reverse?'return':'send',dest?.name))
     }else if(!target?.plugin&&info.request){
       const q=info.request
       outputs.push(model(q.model,q.provider,inFlight&&q===target?'send':'idle'))
     }
     if(!target?.plugin){
       // Incoming message travels up to the chip. A reply travels down.
       outputs.push({...node('chat',scope?'当前会话':'会话消息',!inFlight?'idle':flow==='ui'?'send':flow==='back'?'return':'idle','','只观察消息事件，不读取正文。'),up:flow==='ui'})
     }
   }
 }
 if(!sources.length)sources.push(node('folder','工作区','idle','','尚无可显示的文件目标。'))
 if(active){
   const recent=[...activity.children.filter(c=>c.parent===team.root&&(!scope||scope===c.parent||scope===c.id)),...activity.shell.filter(c=>c.owner===team.root&&(!scope||scope===team.root))]
     .filter(c=>c.ended||c.since).sort((a,b)=>(b.ended||b.since)-(a.ended||a.since))
   for(const r of recent.slice(0,2).reverse()){
     const time=r.ended||r.since
     if(time>=(latest?.time||0))events.unshift({text:(r.slot?'子智能体 '+r.slot:'后台命令')+(r.ended?r.ok?' 已返回':' 已中断或失败':' 已启动'),time:age(now,time)})
   }
 }
 const chip={...node('dsh',active?'主智能体':'DeepSeek Harness','idle',phase,feed.version?'DSH · v'+feed.version:'本机观察器'),icon}
 const levels=[sources,[chip],outputs.filter(Boolean)]
 if(tools.some(t=>t.type!=='blank'))levels.push(tools)
 if(!events.length)events.push({text:online?'等待新的活动':feed.status,time:''})
 if(feed.gap)events.unshift({text:'部分事件缺失',time:''})
 return {model:{levels,phase},events,extra}
}
