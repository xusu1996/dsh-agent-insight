// Verified against the application shipped on this Mac. A declaration is a
// requirement on a service, not proof that this package is irreplaceable.
export const audited='0.4.0-alpha.1'
const auditedVersions=new Set(['0.3.0-rc.2','0.3.0-rc.3','0.3.0-rc.4',audited])
export const isAudited=v=>auditedVersions.has(v)
const rows=[
 ['dsh-agent-loop','agentLoop','智能体运行循环','协调每一轮模型请求、工具执行和结束条件。','没有循环实现时，当前智能体无法推进新一轮任务。'],
 ['dsh-agent','agents','智能体管理','登记智能体，供其他服务创建和恢复实例。','循环无法通过智能体注册服务创建和管理实例。'],
 ['dsh-session-store','sessions','会话记录','从会话日志整理模型所需的历史和消息。','循环无法通过会话服务组织历史。它和磁盘存储是两项能力。'],
 ['dsh-llm','llm','模型调用服务','提供统一的模型请求入口，具体型号由提供方接入。','循环失去统一的模型接口。单个型号停用不等于此服务缺失。'],
 ['dsh-tools','tools','工具注册与执行','登记工具，组织调用、执行和结果返回。','即使本轮没有调用工具，智能体运行循环也需要此服务才能激活。'],
 ['dsh-system-prompt','systemPrompt','系统提示词组装','组装当前智能体的系统指令与工具说明。','智能体运行循环和工具服务都需要它。'],
 ['dsh-session-projection','sessionProjections','会话状态汇总','把会话事件整理成可查询的当前状态。','循环与智能体管理无法通过它取得所需状态。'],
 ['dsh-session-data-persisted','sessionData','持久化会话数据','创建或打开会话数据，按需接入持久化后端。','缺少会话数据服务时，循环无法建立。只缺持久化后端时，新会话仍可保留在内存里。']
]
export const core=rows.map(([pkg,key,label,job,impact])=>({pkg,key,label,job,impact,full:'@deepseek-ai/'+pkg}))
export const loop=core[0]
export const byPkg=Object.fromEntries(core.map(c=>[c.pkg,c]))
export const deps={agentLoop:core.slice(1).map(c=>c.key),agents:['sessionProjections'],sessionProjections:['sessionData'],systemPrompt:['sessionProjections'],tools:['systemPrompt']}
export const official=new Set(['dsh-feishu','dsh-wecom','dsh-dingtalk','dsh-tencent-meeting','dsh-notion','dsh-tencent-docs','dsh-linear'].map(n=>'@deepseek-ai/'+n))
export const origin=e=>e.local?'本地开发':official.has(e.name)?'官方连接器':'独立安装'
export const validName=name=>/^(?:@[a-z0-9][a-z0-9._-]*\/)?[a-z0-9][a-z0-9._-]*$/i.test(name)
export const fullName=n=>n.h?.module||(n.adapter?'@deepseek-ai/'+n.pkg:'')
export const primaryRole=(n,v)=>isAudited(v)&&!n.adapter&&n.h?.builtin?byPkg[n.pkg]:null
export function moduleState(s,full){
 if(!s.plugins.length)return '待确认'
 const entries=s.plugins.filter(r=>r.module===full)
 return entries.some(e=>e.phase==='active')?'已加载':entries.some(e=>e.phase==='failed')?'加载失败':entries.some(e=>e.phase==='pending')?'等待依赖':entries.length?'未见激活':'未见登记'
}
export function identify(g,sys,items,protectedSet,boxes){
 if(!sys)return []
 return (items||[]).filter(e=>validName(e.name)).map(e=>{
   const id='host:'+sys.data+'/profiles/desktop/node_modules/'+e.name
   return {...e,id,shown:!!boxes.index[id],protected:protectedSet.has(id)}
 })
}
export const support={
 'dsh-session-persistence-jsonl':['会话持久化','将会话写入本地存储。','如果没有其他持久化后端，新会话只能留在内存中，无法重新打开已保存的会话。'],
 'dsh-mcp-manager':['MCP 管理','管理 MCP 服务及其工具登记。','经此管理器接入的工具将受影响。基础对话不直接依赖它。'],
 'dsh-computer-use':['电脑操作','为桌面操作提供执行方的登记入口。','依赖该入口的电脑操作不可用。'],
 'dsh-tool-web':['网页工具','提供网页访问工具，具体启用情况随预设变化。','当前预设无法再通过该插件访问网页。'],
 'dsh-tool-bash':['命令工具','提供命令行调用能力。','使用这一实现的命令工具不可用。']
}
