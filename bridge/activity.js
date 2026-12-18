// Live registrations only. No session list, log replay, process matching, command
// arguments, output, task titles or agent names. IDs remain local to the Host.
const limit=64
const key=x=>typeof x==='string'&&x.length>0&&x.length<=512
const route=name=>name==='web_search'?'web_search':
  name==='web_fetch'?'web_fetch':name?.startsWith?.('mcp__')?'mcp':
  name?.startsWith?.('cua_')||name==='computer_use'?'browser':null

export function trackActivity(ctx,alias,enabled,clock=Date.now,sessionKey=alias){
  const owners=new Map(),runs=new Map(),ends=new Map()
  function clear(){owners.clear();runs.clear();ends.clear()}
  // A missing job provider must never turn a request into a sustained line.
  function watch(id){
    if(key(id)&&!owners.has(id)&&owners.size<limit)owners.set(id,new Set())
  }
  function safe(fn){
    return (...args)=>{try{if(enabled())fn(...args)}catch{/* Observation is optional. */}}
  }
  // The public event hub can also report output from a job that started
  // before the panel opened. Use only its owner as a cue to recheck list().
  ctx.inject?.(['jobs'],scope=>{
    try{
      scope.get('jobs')?.events?.subscribe({owners:'all'},safe(e=>{
        if(e.type==='output')watch(e.owner)
        else if(e.job?.kind==='bash')watch(e.job.owner)
      }))
    }catch{/* On older Hosts we can still observe registration events. */}
  })
  const event=safe((session,e)=>{
    const owner=session?.id
    if(!key(owner))return
    const d=e?.data
    if(e.type==='job/registered'||e.type==='job/settled'){
      if(d?.kind!=='bash'||d.owner!==owner||!key(d.jobId))return
      watch(owner)
      if(e.type==='job/settled'&&owners.get(owner)?.has(d.jobId)){
        const ok=d.status==='completed'
        ends.set(sessionKey(owner),{owner:sessionKey(owner),ended:clock(),ok})
        if(ends.size>limit)ends.delete(ends.keys().next().value)
      }
      return
    }
    if(['turn/start','turn/end','tool/call','tool/result','assistant/message','user/message'].includes(e.type))watch(owner)
    if(!runs.size)return
    const child=runs.get(sessionKey(owner))
    if(!child||child.ended)return
    if(e.type==='turn/end'){child.calls.clear();return}
    if(e.type==='tool/call'&&key(d?.callId)){
      const to=route(d.name)
      if(to&&child.calls.size<16)child.calls.set(alias(d.callId),to)
    }
    if(e.type==='tool/result')child.calls.delete(alias(d?.callId??d?.message?.toolCallId))
  })
  const start=safe(info=>{
    if(!key(info?.parentSessionId)||!key(info.id)||info.parentSessionId===info.id||!key(info.runId))return
    const parent=sessionKey(info.parentSessionId),id=sessionKey(info.id),run=alias(info.runId)
    if(runs.get(id)?.run===run)return
    if(runs.size>=limit&&!runs.has(id)){
      const old=[...runs.values()].find(r=>r.ended)
      if(!old)return
      runs.delete(old.id)
    }
    const used=new Set([...runs.values()].filter(r=>r.parent===parent&&r.id!==id).map(r=>r.slot))
    let slot=1
    while(used.has(slot))slot++
    runs.set(id,{parent,id,run,slot,since:clock(),calls:new Map()})
    watch(info.parentSessionId)
  })
  const end=safe(info=>{
    const r=runs.get(sessionKey(info?.id))
    if(!r||r.ended||r.run!==alias(info.runId)||r.parent!==sessionKey(info.parentSessionId))return
    r.calls.clear()
    r.ended=clock()
    r.ok=info.stopReason==='completed'
  })
  // Cordis scopes child sessions independently. Listen only to the lifecycle
  // edges and tool identities we need, with no access to the child transcript.
  ctx.on('subagent/start',start,{global:true})
  ctx.on('subagent/end',end,{global:true})
  ctx.on('session/event',event,{global:true})
  function snapshot(){
    if(!enabled()){clear();return null}
    const now=clock(),shell=[],children=[]
    let registry
    try{registry=ctx.get('jobs')}catch{}
    for(const raw of owners.keys()){
      try{
        const rows=registry?.list(raw)
        if(!Array.isArray(rows)){owners.delete(raw);continue}
        const pending=new Set(),owner=sessionKey(raw)
        for(const job of rows){
          if(job.owner!==raw||job.kind!=='bash'||!key(job.id)||job.status!=='running')continue
          if(pending.size<limit)pending.add(job.id)
        }
        if(pending.size){
          owners.set(raw,pending)
          ends.delete(owner)
          shell.push({owner})
        }else owners.delete(raw)
      }catch{owners.delete(raw)}
    }
    for(const [owner,row] of ends){
      if(now-row.ended>1800)ends.delete(owner)
      else shell.push(row)
    }
    for(const [id,row] of runs){
      if(row.ended&&now-row.ended>3600){runs.delete(id);continue}
      const {calls,...safeRow}=row
      children.push({...safeRow,targets:[...new Set(calls.values())]})
    }
    return {kind:'activity',time:now,shell,children}
  }
  return {clear,snapshot}
}
