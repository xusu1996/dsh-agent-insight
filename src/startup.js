import {readPreferences} from './preferences.js'
import {copy} from './tree.js'

export const channels={
  mcp:['MCP 客户端','dsh-mcp-manager','可连接本机或远端的 MCP 服务。登记和加载状态不表示已经调用。'],
  llm:['模型适配','dsh-llm','把本机组装的请求交给模型提供方。此处不能确认远端是否收到内容。'],
  browser:['Computer Use','dsh-computer-use','操作桌面应用和窗口。浏览器图标来自本机安装目录，普通桌面事件无法确定具体应用。'],
  web:['网页访问','dsh-tool-web','列出网页搜索和抓取。仅当事件提供目标时显示主机名，不推断浏览器。'],
  shell:['命令行','dsh-tool-bash','显示已识别的命令行插件和命令工具。普通命令事件不能证明调用了某个插件。'],
  remote:['远程主机','dsh-exec-host-ssh','仅标记明确来自其他执行主机的文件事件。不推断远端设备或连接方式。']
}
export const primary=['mcp','llm','browser']
export function recommendations(sys){
  const at=sys.data+'/profiles/desktop/'
  return {
   ['host:'+sys.modules+'/dsh-agent-loop']:'智能体运行循环组织每一轮模型请求和工具执行，决定何时继续或结束。',
   ['host:'+sys.modules+'/dsh-session-store']:'会话存储负责记录事件，整理后续模型请求需要的历史。',
   ['host:'+sys.modules+'/dsh-tools']:'工具服务负责注册和调度，是智能体调用各类工具的入口。',
   ['host:'+at+'package.json']:'桌面配置清单声明本机使用的组合包和插件依赖。',
   ['host:'+at+'cordis.patch.yml']:'桌面配置会在组合包之后应用这份文件，用于调整插件和配置。'
  }
}
// A reset projects the verified startup items onto the existing tree. Granted
// sources, including transient Finder handles, keep their identity for undo.
export function initialMap(current,fresh){
  const g=copy(current)
  for(const [id,node] of Object.entries(fresh.nodes)){
    const saved=g.nodes[id]
    g.nodes[id]={...node,...saved,kids:[...new Set([...node.kids,...(saved?.kids||[])])],
       starter:node.starter,open:!!node.open,hidden:!!node.hidden,skipLevel:!!node.skipLevel}
  }
  // Hide only the first non-default level. When a saved personal source
  // is restored it retains the disclosure and visibility choices under it.
  const boundary=new Set([...g.roots.D,...Object.values(fresh.nodes).flatMap(n=>g.nodes[n.id].kids)])
  for(const k of boundary)if(!fresh.nodes[k])g.nodes[k].hidden=true
  for(const side of ['L','U','R'])g.roots[side]=[...new Set([...fresh.roots[side],...g.roots[side]])]
  return g
}
export function viewPreference(){
  return readPreferences('view')==='fit'?'fit':'focus'
}
