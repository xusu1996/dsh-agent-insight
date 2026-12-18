// Map only a single direct family at a time. Changing the observed session
// cannot combine unrelated jobs and children into a fictitious collaboration.
const destination={
 bash:['shell','bash'],web_search:['web','网页搜索'],web_fetch:['web'],
 mcp:['mcp'],browser:['browser']
}
const route=t=>({id:destination[t][0],service:destination[t][1]})
const running=r=>!r.ended
const status=(r,now)=>!r.ended?'work':!r.ok?'failed':now-r.ended<1550?'return':'done'
// Terminal rows can outlive the view. Keep live work, never replay a
// completion observed before mount, resume or a change in observation scope.
export function sinceVisit(snapshot,after){
 if(!snapshot)return null
 const current=row=>!row.ended||row.ended>=after
 return {...snapshot,shell:(snapshot.shell||[]).filter(current),children:(snapshot.children||[]).filter(current)}
}
export function family(snapshot,scope,latest){
 if(!snapshot)return null
 const {children,shell,time}=snapshot
 const child=children.find(c=>c.id===latest)
 const candidate=child?.parent||latest
 const byActivity=[...children,...shell]
 const rootOf=r=>r.parent||children.find(c=>c.id===r.owner&&!c.ended)?.parent||r.owner
 const active=byActivity.filter(running)
 const choices=active.length?active:byActivity
 // A pinned child should retain its incoming edge, without its siblings or
 // its parent's unrelated jobs. A pinned parent sees its own direct children.
 const pinned=scope&&!children.some(c=>c.parent===scope)&&children.find(c=>c.id===scope)
 const root=pinned?.parent||scope||(choices.length&&rootOf(choices.find(r=>rootOf(r)===candidate)||choices.at(-1)))
 if(!root)return null
 const own=pinned?null:shell.find(row=>row.owner===root)
 const members=pinned?[pinned]:children.filter(c=>c.parent===root).sort((a,b)=>a.slot-b.slot)
 if(!members.length&&!own)return null
 const branches=members.map(r=>{
   const state=status(r,time)
   const job=shell.find(j=>j.owner===r.id&&running(j))
   const names=new Set(r.targets)
   if(job)names.add('bash')
   const targets=state==='work'?[...names].filter(t=>Object.hasOwn(destination,t)).map(route):[]
   return {id:r.run,child:r.id,title:'子智能体 '+r.slot,color:r.slot%2?'web':'shell',targets,
      state:state==='work'&&time-r.since<900&&!targets.length?'send':state}
 })
 const command=own&&status(own,time)
 const working=members.filter(running).length
 const team=!!members.length
 const phase=working>1?'并行协作中':working?'子智能体运行中':
    command==='work'?'命令行运行中':team?(members.some(r=>!r.ok)?'协作结束 · 有中断':'子智能体已结束'):
    command==='failed'?'命令行已中断或失败':'命令行已结束'
 return {root,team,branches,command,phase}
}
export function positionBranches(branches,command){
 const count=branches.length
 const pitch=count===2?182:112
 return branches.map((b,i)=>{
   const slot=i-(count-1)/2
   const offset=command&&count%2===1?(slot<=0?-60:52):0
   return {...b,y:slot*pitch+offset-10}
 })
}
export function demoFamily(team,phase,web,shell){
 return {team,phase,command:team?null:shell,branches:team?[
   {id:'search',color:'web',title:'检索助手',state:web,targets:web==='work'?[route('web_search')]:[]},
   {id:'verify',color:'shell',title:'验证助手',state:shell,targets:shell==='work'?[route('bash')]:[]}
 ]:[]}
}
