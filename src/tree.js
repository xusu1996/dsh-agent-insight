// An immutable display forest. Keys never depend on the drop point or a directory name.
// Only verified handle relationships may change the forest during import.
export const sides=['U','L','D','R']
const problem='目录身份无法核实，原布局已保留。请重新选择目录。'
const ensure=value=>{if(!value)throw Error(problem)}
const parents=new WeakMap()
export function parentOf(g,id){
  if(!parents.has(g)){
    const m=new Map()
    for(const n of Object.values(g.nodes))for(const k of n.kids)m.set(k,n)
    parents.set(g,m)
  }
  return parents.get(g).get(id)
}
export const branch=(g,id)=>{
  const path=[]
  for(let n=g.nodes[id];n;n=parentOf(g,n.id))path.unshift(n)
  return path
}
export const peers=(g,id)=>parentOf(g,id)?.kids || sides.map(s=>g.roots[s]).find(a=>a.includes(id))
export function copy(g){
  return {next:g.next, roots:Object.fromEntries(sides.map(s=>[s,[...g.roots[s]]])),
    nodes:Object.fromEntries(Object.values(g.nodes).map(n=>[n.id,{...n,kids:[...n.kids]}]))}
}
export function reorder(g,id,other){
  const a=peers(g,id)
  if(!a||!a.includes(other)||other===id)return g
  const result=copy(g), row=peers(result,id)
  row.splice(a.indexOf(id),1)
  row.splice(a.indexOf(other),0,id)
  return result
}
const create=(g,h)=>{
  const id=h.host?'host:'+h.host:'entry-'+g.next++
  const dir=h.kind==='directory'
  g.nodes[id]={id,name:h.label||h.name,dir,h,kids:[],open:false,loaded:!dir,real:true,folder:h.folder,host:h.host,pkg:h.pkg,icon:h.icon}
  return id
}
const compare=(a,b)=>Number(b.kind==='directory')-Number(a.kind==='directory')||a.name.localeCompare(b.name,'zh',{numeric:true})
const relative=async(a,b)=>{
  if(Boolean(a.host)!==Boolean(b.host))return null
  if(await a.isSameEntry(b))return []
  const parts=await a.resolve(b)
  if(parts===null)return null
  ensure(parts.length && parts.every(k=>k&&k!=='.'&&k!=='..'&&!k.includes('/')))
  return parts
}
const protect=(n)=>n.name==='sessions'||n.name==='会话记录'
async function list(g,id,limit=36){
  const n=g.nodes[id]
  if(protect(n))throw Error('会话目录仅显示入口。')
  const batch=[]
  n.more=false
  for await(const child of n.h.values()){
    if(batch.length>=limit){n.more=true;break}
    batch.push(child)
  }
  const known=new Map(n.kids.map(key=>[g.nodes[key].h?.name,key]))
  for(const h of batch.sort(compare)){
    const old=known.get(h.name)
    if(old)ensure(await h.isSameEntry(g.nodes[old].h))
    else{
      const key=create(g,h)
      known.set(h.name,key)
      n.kids.push(key)
    }
  }
  n.loaded=true
  n.limit=limit
}
export async function toggle(g,id,more=false){
  const result=copy(g),n=result.nodes[id]
  if(!n.dir)return g
  if((!n.open&&!n.loaded)||more)await list(result,id,(n.limit||0)+36)
  n.open=more||!n.open
  return result
}

// Inspect one level on a copy. Opening or dismissing a menu must never
// change the map, reveal siblings, or consume an undo step.
export async function previewLevel(g,id,first=toggle){
  const n=g.nodes[id]
  if(!n?.dir||n.loaded&&!n.more)return g
  let draft=g
  if(!n.loaded&&!n.kids.length)draft=await first(g,id)
  const dir=draft.nodes[id]
  if(dir.loaded&&!dir.more)return draft
  const result=copy(draft),parent=result.nodes[id]
  const keep=new Set(dir.kids)
  // Bound the initial read for very large folders. Later pages are explicit.
  await list(result,id,(dir.limit||0)+432)
  if(!parent.more)parent.limit=Math.max(36,Math.ceil(parent.kids.length/36)*36)
  for(const key of parent.kids)if(!keep.has(key))result.nodes[key].hidden=true
  return result
}

export function visibility(g,id,visible,expand=false){
  const next=copy(g)
  const n=next.nodes[id]
  if(typeof visible==='boolean')n.hidden=!visible
  else{
    for(const k of n.kids)next.nodes[k].hidden=!visible.has(k)
    n.open=true
  }
  if(expand)for(const p of branch(next,id).slice(0,-1)){
    p.hidden=false
    p.open=true
  }
  return next
}
// Only project the selected children through this directory. Its identity,
// child order and true parent remain in the physical tree.
export function skipLevel(g,id,skip){
  const n=g.nodes[id]
  if(!n?.dir||skip&&!n.kids.some(k=>!g.nodes[k].hidden))return g
  const next=visibility(g,id,true,true)
  next.nodes[id].skipLevel=skip
  next.nodes[id].open=true
  return next
}
// Follow every intermediate level from the granted ancestor, then verify the endpoint.
// Never search the disk recursively, and never substitute a similarly named entry.
async function connect(g,start,steps,target,adopt){
  let id=start
  for(const [i,name] of steps.entries()){
    const p=g.nodes[id]
    if(protect(p))throw Error('会话目录仅显示入口。')
    const h=await p.h.getDirectoryHandle(name)
    const end=i===steps.length-1
    if(end)ensure(await h.isSameEntry(target))
    p.open=true
    const existing=p.kids.find(k=>g.nodes[k].h?.name===name)
    if(existing){
      ensure(await h.isSameEntry(g.nodes[existing].h))
      ensure(!(end&&adopt&&existing!==adopt))
      id=existing
    }else{
      id=end&&adopt?adopt:create(g,h)
      if(end&&adopt){
        // Chrome disambiguates e.g. two folders in one drop as "name (1)".
        // The verified parent supplies the real directory entry after adoption.
        g.nodes[id].h=h
        g.nodes[id].name=h.name
      }
      p.kids.push(id)
    }
  }
  return id
}
export async function addSource(original,h){
  ensure(h?.kind==='directory'&&h.isSameEntry&&h.resolve)
  if(h.name==='sessions')throw Error('会话目录仅显示入口。')
  const g=copy(original), roots=g.roots.D
  const covered=[]
  for(const key of [...roots,...g.roots.L,...g.roots.U]){
    const root=g.nodes[key].h
    if(!root)continue
    const down=await relative(root,h)
    if(down!==null){
      const before=g.next
      const id=await connect(g,key,down,h)
      return {g,id,type:g.next===before?'same':'inside',merged:[]}
    }
    const up=await relative(h,root)
    if(up&&!roots.includes(key))throw Error('此目录包含系统分支，请选择具体工作目录。')
    if(up)covered.push({key,steps:up})
  }
  const id=create(g,h)
  const merged=covered.map(c=>c.key)
  const at=covered.length?roots.indexOf(merged[0]):roots.length
  for(const {key,steps} of covered)await connect(g,id,steps,g.nodes[key].h,key)
  g.roots.D=roots.filter(k=>!merged.includes(k))
  g.roots.D.splice(at,0,id)
  return {g,id,type:covered.length?'above':'new',merged}
}
export function removeSource(g,id){
  if(!g.roots.D.includes(id))return g
  const next=copy(g)
  next.roots.D=next.roots.D.filter(k=>k!==id)
  function clear(k){next.nodes[k].kids.forEach(clear);delete next.nodes[k]}
  clear(id)
  return next
}
