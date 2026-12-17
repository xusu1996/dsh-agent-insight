import {modelKey} from './models.js'
import {branch} from './tree.js'

const titles=new Map([['dsh-symbol-engine','符号引擎'],['dsh-cognitive-bill','认知账单']])
export const pluginName=name=>titles.get(name)||name
const states={work:'正在请求',return:'模型已返回',failed:'请求失败',aborted:'请求已取消',limited:'达到输出上限',unknown:'结果未确认'}
export const outcome=state=>Object.hasOwn(states,state)?states[state]:'已发出请求'
export const describeCall=r=>[pluginName(r.plugin),r.model,outcome(r.outcome||r.state)].join(' · ')

// A returned call may still be in the snapshot when the viewer opens. Only
// animate it if it ended during this visit. Unfinished calls resume immediately.
export function visibleCalls(snapshot,scope,after){
  return (snapshot?.models||[]).filter(r=>(!scope||r.session===scope)&&
    (!r.ended||r.ended>=after&&snapshot.time-r.ended<2000))
}
export function summaryFor(calls){
  const working=calls.filter(c=>c.state==='work')
  const ended=calls.filter(c=>c.ended).sort((a,b)=>b.ended-a.ended)
  const latest=ended[0]
  const count=new Set(working.map(c=>c.plugin)).size
  const phase=count>1?count+' 个插件并行请求':working.length>1?working.length+' 个模型请求中':
    working.length?pluginName(working[0].plugin)+' · 请求模型':outcome(latest?.state)
  const text=[...ended,...working].map(describeCall).join('　｜　')
  return {phase,text}
}

// A transient plugin is a presentation-only root, never a disk entry. Respect
// hidden paths, collapsed ancestors, and any existing user-arranged position.
export function withSources(g,names,icons){
  const sources=new Set(names)
  for(const n of Object.values(g.nodes))if(n.h?.extension)sources.delete(n.h.extension)
  if(!sources.size)return g
  const nodes={...g.nodes},L=[...g.roots.L]
  for(const name of sources){
    const id='plugin:'+name
    nodes[id]={id,name:pluginName(name),source:name,event:true,icon:icons[name]?.[1],kids:[]}
    L.push(id)
  }
  return {...g,nodes,roots:{...g.roots,L}}
}
export function pluginPlan(g,boxes,calls,muted=[]){
  const states=new Map(),models=new Map(),paths=new Map(),links=new Map()
  if(!calls.length)return {states,models,paths:[],links:[]}
  const ids=new Map(boxes.items.filter(b=>b.n.source||b.n.h?.extension).map(b=>[b.n.source||b.n.h.extension,b.id]))
  const put=(map,k,row)=>{
    const prev=map.get(k)
    if(!prev||row.state==='work'||prev.state!=='work'&&row.ended>prev.ended)map.set(k,row)
  }
  function line(id,row,inbound){
    if(row.state!=='work'&&row.state!=='return')return
    const reverse=inbound!==(row.state==='return')
    paths.set(id+':'+row.state,{id,reverse,state:row.state,source:inbound,key:row.id})
  }
  for(const call of calls){
    const id=ids.get(call.plugin)
    if(id){
      put(states,id,call)
      for(const n of branch(g,id))if(boxes.index[n.id])line(n.id,call,true)
    }
    if(!boxes.index.llm)continue
    put(states,'llm',call)
    line('llm',call,false)
    const key=modelKey(call.provider,call.model)
    if(muted.includes(key))continue
    put(models,key,call)
    if(['work','return'].includes(call.state))links.set(key+call.state,{service:key,row:call})
  }
  return {states,models,paths:[...paths.values()],links:[...links.values()]}
}
