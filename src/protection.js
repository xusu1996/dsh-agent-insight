import {branch} from './tree.js'
import {actualPath} from './observations.js'

export function protectedIds(g,stars){
  return new Set(stars.flatMap(id=>branch(g,id).map(n=>n.id)))
}
export function blocked(next,stars){
  return stars.some(id=>{
    const path=branch(next,id)
    return !path.length||path.some(n=>n.hidden||(n.id===id?n.skipLevel:!n.open))
  })
}
export function ownership(n,sys){
  const p=n.h?.host||n.path
  if(!sys||!p)return 'Mac · 临时目录'
  const under=d=>p===d||p.startsWith(d+'/')
  if(under(sys.app))return 'Harness · 应用本体'
  if(under(sys.data+'/profiles/desktop/node_modules')||under(sys.data+'/extensions'))return 'Harness · 用户扩展'
  if(under(sys.data)||under(sys.lib+'/Application Support/DeepSeek Harness')||under(sys.lib+'/Caches/com.deepseek.dsh')||under(sys.lib+'/Preferences/com.deepseek.dsh.plist'))return 'Harness · 应用数据'
  return 'Mac · 本机文件'
}
const day=t=>{const d=new Date(t);return Date.UTC(d.getFullYear(),d.getMonth(),d.getDate())/86400000}
export const recommended=r=>Object.keys(r.days).length>=3&&Object.values(r.days).reduce((a,b)=>a+b,0)>=5
// Counts include only granted, on-map entries, and successful results in the same call.
// Recent turn keys deduplicate buffer replays without retaining session IDs.
export function updateUsage(state,g,feed,now=Date.now()){
  const today=day(now),boot=feed.boot
  const byId={}
  for(const [id,row] of Object.entries(state.byId||{})){
    if(!g.nodes[id]?.h?.host)continue
    const days=Object.fromEntries(Object.entries(row.days).filter(([d])=>d>=today-6&&d<=today))
    if(Object.keys(days).length)byId[id]={...row,days}
  }
  const skip=state.boot===boot?state.skip||0:0
  const turns=new Map(),observed=new Map(),calls=new Map()
  const mapped=new Map()
  for(const node of Object.values(g.nodes)){
    if(node.h?.host&&node.pkg&&feed.inventory?.plugins?.some(p=>p.phase==='active'&&p.module==='@deepseek-ai/'+node.pkg))mapped.set(node.pkg,node.id)
  }
  for(const e of feed.rows){
    if(!e.session||e.key<=skip)continue
    if(e.type==='turn/start')turns.set(e.session,e.key)
    if(e.type==='turn/end')turns.delete(e.session)
    const turn=turns.get(e.session)
    if(!turn||!e.call)continue
    const key=JSON.stringify([e.session,turn,e.call])
    if(e.type==='tool/call')calls.set(key,e.tool)
    if(e.type==='fs/observed'&&actualPath(e,false)&&e.exists&&['read','read_image','write','edit'].includes(e.tool))observed.set(key,e.path)
    if(e.type!=='tool/result'||e.failed!==false||!Number.isFinite(e.time))continue
    const d=day(e.time)
    if(d<today-6||d>today)continue
    const tool=calls.get(key)||''
    const pkg=/^mcp__.+__/.test(tool)?'dsh-mcp-manager':/^cua_/.test(tool)||tool==='computer_use'?'dsh-computer-use':null
    const id=observed.has(key)?'host:'+observed.get(key):mapped.get(pkg)
    if(!g.nodes[id]?.h?.host)continue
    const row=byId[id]||{days:{}}
    if(row.boot!==boot){row.boot=boot;row.recent=[]}
    if(row.recent.includes(turn))continue
    row.recent=[...row.recent.slice(-159),turn]
    row.days[d]=(row.days[d]||0)+1
    byId[id]=row
  }
  return {byId,boot,skip}
}
