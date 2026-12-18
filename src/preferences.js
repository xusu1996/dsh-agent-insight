// Keep the original keys intact so that rolling back the desktop plugin is safe.
export const keys = {
  map: 'agent-insight.map.v4',
  usage: 'agent-insight.usage.v1',
  view: 'agent-insight.view.v1'
}
const legacy = {map:'neijing.map.v4', usage:'neijing.usage.v1', view:'neijing.view.v1'}
const oldInstall = /^(host:)?(\/.*\/\.dsh\/profiles\/desktop\/node_modules\/)dsh-neijing-guancha(?=\/|$)/
const rename = id => typeof id === 'string' ? id.replace(oldInstall, '$1$2dsh-agent-insight') : id
const ids = list => Array.isArray(list) ? [...new Set(list.map(rename))] : list
function rekey(record, project = v => v) {
  return Object.fromEntries(Object.entries(record).map(([id, value]) => [rename(id), project(value)]))
}
function migrate(data, kind) {
  if (kind === 'usage') return data.byId ? {...data, byId:rekey(data.byId)} : data
  const next = {...data}
  for (const k of ['parked','stars','partial','skipped','open','hidden','sources']) {
    if (Array.isArray(data[k])) next[k] = ids(data[k])
  }
  if (data.order) next.order = rekey(data.order, ids)
  if (data.limits) next.limits = rekey(data.limits)
  if (data.pin) next.pin = rename(data.pin)
  return next
}
export function readPreferences(kind, storage) {
  try {
    const store = storage ?? localStorage
    const current = store.getItem(keys[kind])
    const raw = current ?? store.getItem(legacy[kind])
    if (kind === 'view') return raw
    const data = JSON.parse(raw) || {}
    return current == null ? migrate(data, kind) : data
  } catch {
    return kind === 'view' ? null : {}
  }
}

// Only keep entries absent from the initial, incomplete load. Explicit
// removals of items that did load must remain removable.
export function preserveMissing(state,{saved,missing},nodes){
  const merge=(current,old,asId=v=>v)=>{
    const out=[...current]
    for(const [i,v] of (old||[]).entries()){
      const id=asId(v)
      if(missing.has(id)&&!nodes[id]&&!out.includes(v))out.splice(i,0,v)
    }
    return out
  }
  for(const k of ['sources','partial'])state[k]=merge(state[k],saved[k],v=>'host:'+v)
  for(const k of ['stars','parked','hidden','skipped','open'])state[k]=merge(state[k],saved[k])
  for(const [k,list] of Object.entries(saved.order||{})){
    const merged=merge(state.order[k]||[],list)
    if(merged.length)state.order[k]=merged
  }
  for(const [k,v] of Object.entries(saved.limits||{}))if(missing.has(k))state.limits[k]=v
  if(!state.pin&&missing.has(saved.pin))state.pin=saved.pin
  return state
}
export function unresolvedLayout(saved,nodes,errors){
  const ids=[...(saved.sources||[]).map(p=>'host:'+p),...(saved.stars||[]),...(saved.parked||[])]
  if(errors)ids.push(...(saved.partial||[]).map(p=>'host:'+p),...(saved.open||[]),...(saved.hidden||[]),
    ...(saved.skipped||[]),...Object.values(saved.order||{}).flat(),saved.pin)
  const missing=new Set(ids.filter(id=>id?.startsWith('host:')&&!nodes[id]))
  return missing.size?{saved,missing}:null
}
