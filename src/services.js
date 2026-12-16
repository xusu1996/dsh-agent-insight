import {endpoint} from './signals.js'
import {modelDirectory} from './models.js'
export const names={mcp:'MCP 工具',llm:'大模型',browser:'电脑操作',web:'网页访问',shell:'命令行',remote:'远程主机'}
export const statuses={connected:'已连接',connecting:'连接中',disabled:'未启用',failed:'连接失败',reconnecting:'重连中','waiting-credentials':'等待凭据','waiting-authorization':'等待授权',closed:'已关闭'}
export function services(feed,apps,desktop){
  const rows={mcp:new Map(),browser:new Map(),web:new Map(),shell:new Map(),remote:new Map()}
  const inventory=feed.online?feed.inventory:null
  const r=inventory?.resources||{}
  function put(id,name,status,extra={}){
    if(!name||rows[id].has(name))return
    rows[id].set(name,{name,status,...extra})
  }
  for(const item of apps||[])put('browser',item.name,item.status,item)
  for(const item of r.mcp||[])put('mcp',item.name,statuses[item.state]||'已配置',{loaded:item.state==='connected'})
  for(const p of inventory?.plugins||[]){
    if(p.phase==='active'&&p.module==='@deepseek-ai/dsh-feishu')put('shell','飞书','已加载 · lark-cli')
    if(p.phase==='active'&&p.module==='@deepseek-ai/dsh-wecom')put('shell','企业微信','已加载 · wecom-cli')
    if(!r.mcp&&p.module?.endsWith('/dsh-mcp-manager/server')&&p.id?.includes('mcp-server-')){
      put('mcp',p.id.split('mcp-server-').at(-1),p.phase==='active'?'注册项已加载':'注册项',{loaded:p.phase==='active'})
    }
  }
  if(feed.online)for(const row of feed.rows){
    if(feed.scope&&feed.scope!==row.session)continue
    const target=endpoint(row)
    if(row.type==='fs/observed'&&row.otherHost)put('remote','其他执行主机','有文件事件')
    if(['web','shell'].includes(target?.id))put(target.id,target.name,'有调用记录')
    if(target?.id==='mcp')put(target.id,target.name,'本机有记录')
  }
  return {...Object.fromEntries(Object.entries(rows).map(([k,r])=>[k,[...r.values()]])),...modelDirectory(feed,desktop)}
}
