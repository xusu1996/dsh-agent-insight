// A route is a provider + model pair, not the adapter package or an account.
export const modelKey=(provider,id)=>JSON.stringify([provider||'',id])
const displayProvider=p=>/^google$/i.test(p)?'Google':/^deepseek(-api-key)?$/i.test(p)?'DeepSeek':p
export function modelDirectory(feed,desktop){
  if(!feed.online)return {llm:[],providers:[]}
  const resources=feed.inventory?.resources||{}
  const catalog=desktop?.catalog
  const selected=catalog?.selected?.model?catalog.selected:resources.selected
  const models=new Map(),sources=new Map(),first=new Set()
  function register(p,kind){
    if(!p?.id)return
    const name=displayProvider(p.name||p.id)
    sources.set(p.id,{id:p.id,name,kind})
  }
  for(const p of [...resources.providers||[],...desktop?.providers||[]])register(p,'已登记')
  for(const p of catalog?.failed||[])register(p,'清单获取失败')
  function add(provider,name,title,kind){
    if(!name)return
    const key=modelKey(provider,name)
    const hit=models.get(key)
    if(hit){
      if(kind==='observed')hit.observed=true
      return
    }
    const chosen=provider===selected?.provider&&name===selected?.model
    const source=sources.get(provider)?.name||displayProvider(provider)
    const status=chosen?'默认模型':kind==='catalog'?'可选':kind==='observed'?'有调用记录':'已设为默认'
    const priority=chosen?0:first.has(provider)?2:1
    first.add(provider)
    models.set(key,{key,name,provider,source,title,display:title||name,status,observed:kind==='observed',priority})
  }
  const groups=catalog?.groups||[]
  for(const p of groups)register(p,'可选 '+p.models.length+' 个型号')
  if(selected?.model){
    const found=groups.find(p=>p.id===selected.provider)?.models.find(m=>m.id===selected.model)
    add(selected.provider,selected.model,found?.name,'default')
  }
  for(const p of groups)for(const m of p.models)add(p.id,m.id,m.name,'catalog')
  for(const row of feed.rows){
    if(row.type!=='llm/stream'||!row.model||feed.scope&&feed.scope!==row.session)continue
    add(row.provider,row.model,'','observed')
  }
  for(const row of feed.plugins||[])if(!feed.scope||feed.scope===row.session)add(row.provider,row.model,'','observed')
  return {llm:Array.from(models.values()).sort((a,b)=>a.priority-b.priority),providers:Array.from(sources.values())}
}
