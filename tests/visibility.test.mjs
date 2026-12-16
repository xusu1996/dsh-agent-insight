import {test} from 'node:test'
import assert from 'node:assert/strict'
import {seed,example} from './samples.js'
import {addSource,branch,previewLevel,toggle,visibility} from '../src/tree.js'
import {layout} from '../src/layout.js'

test('查看子项不会展开目录。清空只改本层，原子树和同级顺序可找回',async()=>{
  const g=await seed(),root=g.roots.D[0],kids=g.nodes[root].kids
  const draft=await previewLevel(g,kids[0])
  assert.equal(g.nodes[kids[0]].kids.length,0)
  assert.equal(draft.nodes[kids[0]].kids.length,2)
  const file=draft.nodes[kids[0]].kids[1]
  const hidden=visibility(draft,file,false)
  const none=visibility(hidden,root,new Set())
  assert.equal(layout(none).index[kids[0]],undefined)
  const all=visibility(none,root,new Set(kids))
  assert.deepEqual(all.nodes[root].kids,kids)
  assert.equal(all.nodes[file].hidden,true)
  assert.ok(layout(all).index[kids[0]])
  assert.equal(layout(all).index[file],undefined)
  const restored=visibility(visibility(none,root,false),file,true,true)
  assert.ok(layout(restored).index[file])
  assert.equal(layout(restored).index[kids[1]],undefined)
})

test('同名分支互不影响，归入祖先后仍然按原来的身份隐藏',async()=>{
  let g=await seed()
  const root=g.roots.D[0],file=g.nodes[root].kids.at(-1)
  g=visibility(g,file,false)
  g=(await addSource(g,example('素材库/设计稿'))).g
  g=(await addSource(g,example('项目库'))).g
  assert.equal(g.nodes[file].hidden,true)
  assert.equal(branch(g,file).at(-2).id,root)
  assert.equal(g.roots.D.length,2)
  assert.ok(layout(g).index[g.roots.D[1]])
  assert.ok(layout(visibility(g,file,true,true)).index[file])
})

test('分批读取的其他文件默认不勾选，关闭设置不改变已有选择',async()=>{
  const g=await seed(),root=g.roots.D[0]
  const original=g.nodes[root].h.values
  g.nodes[root].h.values=async function*(){
    yield* original()
    for(let i=0;i<510;i++)yield example('项目库/作品集/设计稿/f'+i+'.md')
  }
  const more=await toggle(g,root,true)
  const first=await previewLevel(more,root)
  const rest=await previewLevel(first,root)
  assert.equal(more.nodes[root].kids.length,72)
  assert.equal(first.nodes[root].more,true)
  assert.equal(rest.nodes[root].more,false)
  assert.equal(rest.nodes[root].kids.length,513)
  assert.equal(rest.nodes[root].kids.filter(k=>!rest.nodes[k].hidden).length,72)
})
