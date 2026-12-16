import {test} from 'node:test'
import assert from 'node:assert/strict'
import {seed,example} from './samples.js'
import {addSource,toggle,branch,peers,reorder,removeSource} from '../src/tree.js'
import {layout,snap,camera} from '../src/layout.js'
const add=async(g,p)=>(await addSource(g,example(p))).g
test('先子后祖，多个分支一次接管，保留孙级顺序和展开状态',async()=>{
 let g=await seed()
 const id=g.roots.D[0],kids=g.nodes[id].kids
 g=reorder(g,kids[2],kids[0])
 g=await toggle(g,kids[0])
 g=await add(g,'项目库/归档')
 g=await add(g,'素材库')
 const result=await addSource(g,example('项目库'))
 assert.equal(result.merged.length,2)
 const t=result.g
 assert.deepEqual(t.roots.D.map(k=>t.nodes[k].name),['项目库','素材库'])
 assert.deepEqual(branch(t,id).map(n=>n.name),['项目库','作品集','设计稿'])
 assert.equal(t.nodes[kids[0]].open,true)
 assert.deepEqual(t.nodes[id].kids,[kids[2],kids[0],kids[1]])
 assert.equal(g.roots.D[0],id)
 const duplicate=await addSource(t,example('项目库/作品集'))
 assert.equal(duplicate.type,'same')
 assert.equal(duplicate.g.next,t.next)
})
test('先父后子、同名异源、重复加入、跨级拖动与移除',async()=>{
 const start=await seed()
 let g=removeSource(start,start.roots.D[0])
 g=await add(g,'项目库')
 g=await add(g,'项目库/作品集/设计稿')
 g=await add(g,'素材库/设计稿')
 g=await add(g,'素材库')
 const ids=Object.values(g.nodes).filter(n=>n.name==='设计稿').map(n=>n.id)
 assert.equal(ids.length,2)
 assert.notEqual(branch(g,ids[0])[0].id,branch(g,ids[1])[0].id)
 assert.equal(reorder(g,...ids),g)
 assert.equal(reorder(g,'mcp','library'),g)
 assert.equal(reorder(g,'mcp','llm').roots.R[0],'llm')
 assert.deepEqual((await add(g,'项目库')).roots.D,g.roots.D)
 const box=layout(g),other=box.index[ids[1]]
 assert.notEqual(snap(box,ids[0],other.x,other.y)?.id,ids[1])
 assert.equal(peers(g,ids[0]).length,1)
})
test('不可信目录与身份冲突不改变布局',async()=>{
 const g=await seed()
 await assert.rejects(addSource(g,{name:'设计稿',kind:'directory'}))
 const fake=example('项目库')
 fake.getDirectoryHandle=async()=>example('素材库')
 await assert.rejects(addSource(g,fake))
 assert.equal(g.roots.D.length,1)
})
test('所有组合的空间排斥、线路与全景边界',async()=>{
 const g=await add(await seed(),'项目库')
 const keys=['loop','client','src','lib','locale','library','personal','profiles','modules','entry-1','entry-2']
 let count=0
 for(let mask=0;mask<2**keys.length;mask++){
  keys.forEach((key,i)=>g.nodes[key].open=Boolean(mask&(1<<i)))
  const {items,bounds,edges}=layout(g)
  const c=camera(bounds,782,593,'fit')
  for(const a of items){
   assert.ok((Math.abs(a.x-c.x)+a.w/2)*c.z<=391-25)
   assert.ok((Math.abs(a.y-c.y)+a.h/2)*c.z<=296.5-58)
   for(const b of items){
    if(a===b)continue
    assert.ok(Math.abs(a.x-b.x)>=(a.w+b.w)/2||Math.abs(a.y-b.y)>=(a.h+b.h)/2,a.id+' '+b.id)
   }
   for(const e of edges){
    if(a.id===e.id||a.id===e.source)continue
    e.points.slice(1).forEach(([x,y],i)=>{
      const [u,v]=e.points[i]
      const hit=Math.max(x,u)>a.x-a.w/2&&Math.min(x,u)<a.x+a.w/2&&Math.max(y,v)>a.y-a.h/2&&Math.min(y,v)<a.y+a.h/2
      assert.ok(!hit,e.id+' cuts '+a.id)
    })
   }
  }
  count++
 }
 assert.equal(count,2048)
})
test('曾经只显示已归并分支的上级目录也要分批列出',async()=>{
 const g=await add(await seed(),'项目库')
 const root=g.roots.D[0]
 const h=g.nodes[root].h
 const original=h.values
 let reads=0
 h.values=async function*(){
   for(let i=0;i<60;i++){reads++;yield example('项目库/file-'+i)}
   yield* original()
 }
 const folded=await toggle(g,root)
 assert.equal(reads,0)
 assert.equal(folded.nodes[root].open,false)
 const more=await toggle(g,root,true)
 assert.equal(reads,37)
 assert.equal(more.nodes[root].more,true)
 const all=await toggle(more,root,true)
 assert.equal(all.nodes[root].more,false)
 assert.equal(all.nodes[root].kids.length,63)
})
test('6 个目录的 720 种加入顺序，最终同名目录互不混淆，中间层无缺失',async()=>{
 const base=await seed(),empty=removeSource(base,base.roots.D[0])
 const expected=['项目库','项目库/作品集','项目库/作品集/设计稿','项目库/归档','素材库','素材库/设计稿'].sort()
 let runs=0
 async function permute(g,pending){
   if(pending.length){
     for(const p of pending)await permute(await add(g,p),pending.filter(q=>q!==p))
     return
   }
   const unique=new Set()
   const paths=[]
   function check(id,above=[]){
     assert.ok(!unique.has(id))
     unique.add(id)
     const n=g.nodes[id],parts=[...above,n.name]
     assert.equal(parts.join('/'),n.h.example)
     paths.push(n.h.example)
     for(const k of n.kids)check(k,parts)
   }
   assert.equal(g.roots.D.length,2)
   for(const k of g.roots.D)check(k)
   assert.deepEqual(paths.sort(),expected)
   assert.equal(Object.values(g.nodes).filter(n=>n.h).length,6)
   runs++
 }
 await permute(empty,expected)
 assert.equal(runs,720)
})
