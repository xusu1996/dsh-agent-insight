// The safe view uses provenance from the local directory adapter. Unrecognized
// paths, transient activity and user-selected items never contribute names.
const knownPlugins={
  'dsh-context':'上下文洞察','dsh-cognitive-bill':'认知账单','dsh-neijing-guancha':'智能体洞察',
  '@deepseek-ai/dsh-feishu':'飞书','@deepseek-ai/dsh-wecom':'企业微信'
}
const adapters={llm:'模型适配',browser:'Computer Use',shell:'命令行',remote:'远程主机',web:'网页访问',mcp:'MCP 客户端'}
export function fixedName({n,side}){
  if(n.event)return null
  if(n.adapter)return adapters[n.id]||null
  const h=n.h
  if(!h?.host)return null
  if(h.extension&&Object.hasOwn(knownPlugins,h.extension))return knownPlugins[h.extension]
  if(h.builtin&&side==='U'&&/^dsh-[a-z0-9-]+$/.test(h.name))return h.name
  if(h.config&&['package.json','cordis.patch.yml','cordis.yml'].includes(h.name))return h.name
  if(h.standard&&['.dsh','profiles','desktop','node_modules','@deepseek-ai'].includes(h.name))return h.name
  return null
}
export function publicLabel(box,counts){
  const name=fixedName(box)
  if(name)return name
  const {n,pid}=box
  const type=n.h?.extension?'扩展':n.dir||n.folder||n.event&&!pid?'目录':'文件'
  counts[type]=(counts[type]||0)+1
  return type+' '+String(counts[type]).padStart(2,'0')
}
export function shareSize(bounds){
  const width=Math.ceil(Math.max(1000,bounds.maxX-bounds.minX+150))
  const height=Math.ceil(Math.max(540,bounds.maxY-bounds.minY+150))
  return pixels(width,height+280)
}
export function pixels(width,height){
  const scale=Math.min(3,8192/width,8192/height,Math.sqrt(28000000/(width*height)))
  return {width,height,scale,w:Math.floor(width*scale),h:Math.floor(height*scale)}
}
export function groupsOf(rows){
  const groups=new Map()
  for(const b of rows){
    const {n,side}=b
    const title=b.icon?.core?'运行循环与依赖':n.h?.extension?'用户插件':n.h?.config?'桌面配置':n.adapter?'调用与连接':side==='U'?'应用模块':side==='D'?'工作区与文件':'应用数据'
    if(!groups.has(title))groups.set(title,[])
    groups.get(title).push(b)
  }
  const order=['运行循环与依赖','桌面配置','用户插件','应用模块','应用数据','调用与连接','工作区与文件']
  return order.filter(k=>groups.has(k)).map(k=>[k,groups.get(k)])
}
