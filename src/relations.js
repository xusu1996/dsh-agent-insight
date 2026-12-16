import {isAudited,core,deps} from './architecture.js'

export const names={standard:'标准',minimal:'极简',chat:'对话',cordis:'创造',ptc:'PTC'}
export const scopeName=id=>names[id]?names[id]+' · '+id:id
const proof=[182,291,627,345,114,493,316,48]
const data=[
 ['sessionPersistence','dsh-session-persistence-jsonl','会话持久化','管理会话在磁盘上的保存与重新打开。','仍能创建内存会话。通过此实现新建的会话无法落盘，已保存的会话无法通过该服务重新打开。',347],
 ['webTools','dsh-tool-web','网页工具','向模型提供网页搜索和抓取工具。每个预设单独装配。','受影响的预设无法经此插件调用 web_search 和 web_fetch。其他实现需要单独核对。',28],
 ['web','dsh-web','网页服务','登记并选择搜索、抓取的提供方，向工具层提供统一接口。','依赖此服务的网页工具和提供方无法满足加载条件。',121],
 ['webSearch','dsh-web-search-deepseek','网页搜索','通过 web 服务登记 DeepSeek 搜索提供方。','此搜索提供方不可用。网页抓取有独立的实现。',46],
 ['webFetch','dsh-web-fetch-http','网页抓取','通过 web 服务登记 HTTP 抓取提供方。','此 HTTP 抓取途径受限。网页搜索有独立的实现。',29],
 ['deepseekAuth','dsh-deepseek-auth','DeepSeek 认证','提供 DeepSeek 的认证服务。此处只观察加载登记。','DeepSeek 网页搜索提供方无法满足依赖。其他使用方尚未全部核对。',102],
 ['mcpManager','dsh-mcp-manager','MCP 管理','管理外部 MCP 服务，向工具系统登记工具。','经这个管理器接入的 MCP 工具受影响。智能体运行循环没有直接要求这个服务。',90],
 ['computerUse','dsh-computer-use','电脑操作','登记本机的电脑操作执行方。应用已安装不能证明已有执行方可用。','依赖这个登记入口的电脑操作不可用。',20],
 ['inspector','dsh-neijing-guancha','智能体洞察','展示本地装配、服务关系和新活动，提供图像导出。','只影响本插件的观察、推演和导出。已核对的智能体运行循环未声明对本插件的依赖。',9]
]
const extra=data.map(([key,pkg,label,job,impact,line])=>({key,pkg,label,job,impact,line,full:key==='inspector'?pkg:'@deepseek-ai/'+pkg}))
export const nodes=[...core.map((c,i)=>({...c,line:proof[i],primary:true})),...extra]
export const byId=Object.fromEntries(nodes.map(c=>[c.key,c]))
export const byFull=Object.fromEntries(nodes.map(c=>[c.full,c]))
export const capabilityKeys=['sessionPersistence','webTools','mcpManager','computerUse','inspector']
export const relations={...deps,mcpManager:['tools'],webTools:['tools','web','systemPrompt','agents'],webFetch:['web'],webSearch:['web','deepseekAuth']}
const fallback={sessionData:['sessionPersistence'],agentLoop:['sessionPersistence']}
export const grade=c=>c.primary?'循环必需':c.key==='inspector'?'独立扩展':'功能相关'
export const binding=c=>({webTools:'工具入口',webSearch:'搜索提供方',webFetch:'抓取提供方',inspector:'观察插件'}[c.key]||c.key)
export const requires=c=>[...(relations[c.key]||[]).map(key=>({c:byId[key]})),...(fallback[c.key]||[]).map(key=>({c:byId[key],optional:true}))]
export const statusOf=rows=>rows.some(r=>r.phase==='active')?'已激活':rows.some(r=>r.phase==='failed')?'加载失败':rows.some(r=>r.phase==='pending')?'等待依赖':rows.some(r=>r.phase==='loading')?'加载中':rows.length&&rows.every(r=>r.enabled===false)?'未启用':rows.length?'未见激活':'未登记'
export const instances=(list,mod)=>list.filter(r=>r.module===mod)
export function status(s,c){
 if(!s.plugins?.length)return '待核实'
 return statusOf(instances(s.plugins,c.full))
}
export function pstate(p,mod){
 if(!p||p.broken||!Array.isArray(p.rows))return '待核实'
 return statusOf(instances(p.rows,mod))
}
export const activeIn=(s,c)=>s.presets.filter(p=>pstate(p,c.full)==='已激活')
export function applies(s,c,scope){
 if(c.key!=='webTools')return status(s,c)
 if(scope!=='all')return pstate(s.presets.find(p=>p.id===scope),c.full)
 const count=activeIn(s,c).length
 if(!s.presets.length||(!count&&s.presets.some(p=>p.broken||!p.rows)))return '预设待核实'
 return count+' 个预设激活'
}
export const isObserved=(s,c,scope)=>c.key==='webTools'&&scope==='all'?activeIn(s,c).length>0||status(s,c)==='已激活':applies(s,c,scope)==='已激活'
export function consumers(c){
 return nodes.flatMap(n=>requires(n).filter(r=>r.c.key===c.key).map(r=>({c:n,optional:r.optional})))
}
// Reverse breadth-first traversal. A degraded reader still serves its clients.
// A redundant provider only counts if the caller has verified the service and scope.
export function trace(key,edges=relations,optional=fallback){
 const found=new Map([[key,[key]]]),queue=[key],partial=new Map()
 for(let i=0;i<queue.length;i++){
  const k=queue[i]
  for(const [dep,needs] of Object.entries(edges)){
   if(!needs.includes(k)||found.has(dep))continue
   found.set(dep,[...found.get(k),dep]);queue.push(dep)
  }
  for(const [dep,needs] of Object.entries(optional)){
   if(needs.includes(k)&&!partial.has(dep))partial.set(dep,[...found.get(k),dep])
  }
 }
 const result=[]
 found.forEach((path,id)=>{if(id!==key)result.push({id,path,optional:false})})
 partial.forEach((path,id)=>{if(!found.has(id))result.push({id,path,optional:true})})
 return result
}
export function simulate(s,c,scope,mode,alternates=[]){
 if(!s.plugins?.length||!isAudited(s.version))return {reason:'当前 Host 或版本依据不完整，暂停推演。',affected:[],unknown:[]}
 if(mode==='package'){
  const replacement=alternates.find(a=>a.confirmed&&a.service===c.key&&a.scope===scope&&a.pkg!==c.pkg)
  return {reason:replacement?'同一范围内有已核实的另一实现 '+replacement.pkg+'，服务仍有来源。':'尚未核实可接替的实现。仅凭模块登记，无法断定移除该包会导致整项能力消失。',affected:[],unknown:[]}
 }
 const affected=[],unknown=[]
 if(mode!=='service'||!byId[c?.key])return {reason:'未核对服务声明，无法推演。',affected,unknown}
 if(!isObserved(s,c,scope))return {reason:'当前范围未确认这项实现已激活，无法判断新增影响。',affected,unknown}
 for(const row of trace(c.key)){
  const path=row.path.slice(1).map(k=>byId[k])
  if(path.some(n=>!isObserved(s,n,scope))){
   if(path.some(n=>['待核实','预设待核实','等待依赖'].includes(applies(s,n,scope))))unknown.push(row)
   continue
  }
  affected.push(row)
 }
 return {affected,unknown}
}
const priority=['dsh-tool-web','dsh-tool-fs','dsh-tool-fs-search','dsh-tool-bash','dsh-tool-bash-persistent','dsh-tool-document','dsh-tool-subagent','dsh-skill-filesystem','dsh-tool-workflow']
export const short=m=>m.startsWith('@deepseek-ai/')?m.slice(13):m
export function compare(a,b){
 const modules=new Set([...(a?.rows||[]),...(b?.rows||[])].map(r=>r.module).filter(Boolean))
 const rank=m=>priority.includes(short(m))?priority.indexOf(short(m)):99
 const complete=[a,b].every(p=>p&&!p.broken&&Array.isArray(p.rows))
 const members=arr=>arr.map(r=>String(r.enabled)+'/'+r.phase).sort().join('|')
 return [...modules].sort((x,y)=>rank(x)-rank(y)||x.localeCompare(y)).map(mod=>{
  const x=instances(a?.rows||[],mod),y=instances(b?.rows||[],mod)
  return {mod,x,y,a:pstate(a,mod),b:pstate(b,mod),different:complete&&members(x)!==members(y)}
 })
}
export function latest(rows,tool,scope=''){
 const called=rows.findLast(r=>r.type==='tool/call'&&(!scope||r.session===scope)&&(typeof tool==='string'?r.tool===tool:tool(r.tool||'')))
 if(!called)return null
 const result=called.call&&called.session&&rows.find(r=>r.type==='tool/result'&&r.key>called.key&&r.session===called.session&&r.call===called.call)
 return {at:result?.time||called.time,state:result?.failed===false?'成功':result?.failed===true?'失败':'结果未确认'}
}
export function summarizePresets(s){
 const records=s.plugins.filter(r=>r.phase==='active')
 const counts=new Map()
 for(const r of records)if(r.module)counts.set(r.module,(counts.get(r.module)||0)+1)
 return [...counts].filter(([,n])=>n>1).sort((a,b)=>b[1]-a[1])
}
export const selectedAbility={web:'webTools',browser:'computerUse',llm:'llm',mcp:'mcpManager'}
export function matchesScope(s,c,scope){
 if(c.key!=='webTools')return 'Host'
 if(scope==='all')return activeIn(s,c).map(p=>p.id).join('、')||'未见激活'
 return scope
}
