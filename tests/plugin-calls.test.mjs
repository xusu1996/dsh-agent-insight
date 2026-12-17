import test from 'node:test'
import assert from 'node:assert/strict'
import {pluginCalls,pluginSource} from '../bridge/plugin-calls.js'
import {visibleCalls,pluginPlan,withSources,summaryFor} from '../src/pluginActivity.js'
import {layout} from '../src/layout.js'
import {modelKey,modelDirectory} from '../src/models.js'
import {describe} from '../src/observations.js'
import {simulation} from '../src/demos.js'

const opts={model:'same',provider:'sample',get messages(){throw Error('PRIVATE')}}
const ok={value:{type:'finish',reason:{kind:'stop'}},done:false}
const delta={value:{type:'text-delta',get text(){throw Error('PRIVATE')}},done:false}
const receiver=fiber=>({[Symbol.for('cordis.original')]:{[Symbol.for('cordis.caller')]:{fiber}}})
function fixture(){
  let now=5000,online=true
  const entries=[],events=[],ctx={loader:{entries:()=>entries}}
  const tracker=pluginCalls(ctx,s=>s&&'alias'+s.length+'-'+s.split('-').at(-1),()=>online,f=>events.push(f()),()=>now)
  function add(name){
    const fiber={state:2}
    fiber.ctx={fiber}
    const e={options:{name},fiber}
    entries.push(e)
    return e
  }
  const a=add('@demo/alpha'),b=add('beta')
  const names=new Set(entries.map(e=>e.options.name))
  tracker.extensions([...names])
  const begin=(e=a,options=opts)=>tracker.request(receiver({parent:e.fiber.ctx}),options)
  const start=(iterator,entry,options)=>tracker.watch(iterator,begin(entry,options))
  const rows=()=>tracker.snapshot(now)
  return {a,b,ctx,names,entries,events,rows,start,begin,tracker,tick:ms=>now+=ms,pause:()=>online=false}
}

test('Only a matching active loader entry in the installed set can claim a call',()=>{
  const f=fixture(),src=r=>pluginSource(r,f.ctx,f.names)
  const parent=f.a.fiber.ctx
  assert.equal(src(receiver({parent})),'@demo/alpha')
  assert.equal(src(receiver({...f.a.fiber})),undefined)
  assert.equal(src({ctx:parent}),undefined)
  f.b.fiber.parent=parent
  f.names.delete('beta')
  assert.equal(src(receiver(f.b.fiber)),undefined)
  f.a.disabled=true
  assert.equal(src(receiver({parent})),undefined)
  f.a.disabled=false
  f.a.fiber.state=5
  assert.equal(src(receiver({parent})),undefined)
  f.a.fiber.state=2
  f.entries.push({...f.a})
  assert.equal(src(receiver({parent})),undefined)
  assert.equal(src(new Proxy({},{get(){throw Error()}})),undefined)
  f.pause()
  assert.equal(f.begin(),undefined)
})

test('Interleaved pulls preserve promises, chunk identity, backpressure and independent outcomes',async()=>{
  const f=fixture()
  const pending=Promise.resolve(delta)
  let pulls=0,release
  const a=f.start({[Symbol.asyncIterator](){return this},next(){return ++pulls===1?pending:Promise.resolve(ok)}})
  const b=f.start({[Symbol.asyncIterator](){return {next(){return new Promise(r=>release=r)}}}},f.b)
  assert.equal(f.rows().length,0)
  assert.equal(a[Symbol.asyncIterator](),a)
  const first=a.next()
  assert.equal(first,pending)
  assert.equal(await first,delta)
  const other=b[Symbol.asyncIterator]().next()
  assert.equal(pulls,1)
  assert.deepEqual(f.rows().map(r=>r.plugin),['@demo/alpha','beta'])
  assert.notEqual(f.rows()[0].id,f.rows()[1].id)
  f.tick(30000)
  assert.equal(await a.next(),ok)
  assert.deepEqual(f.rows().map(r=>r.state),['return','work'])
  release({value:{type:'finish',reason:{kind:'error',failure:'PRIVATE'}}})
  await other
  assert.deepEqual(f.rows().map(r=>r.state),['return','failed'])
  assert.equal(f.events.length,2)
  assert.doesNotMatch(JSON.stringify([f.events,f.rows()]),/PRIVATE|signal|messages/)
  f.tick(2500)
  assert.equal(f.rows().length,0)
})

test('Rejected, incomplete, aborted and truncated streams never signal success',async()=>{
  for(const [reason,expected] of [['aborted','aborted'],['error','failed'],['max-tokens','limited'],['other','unknown'],['tool-calls','return']]){
    const f=fixture()
    await f.start({next:async()=>({value:{type:'finish',reason:{kind:reason}}})}).next()
    assert.equal(f.rows()[0].state,expected)
  }
  const f=fixture(),error=new Error('PRIVATE')
  await assert.rejects(f.start({next:async()=>{throw error}}).next(),e=>e===error)
  assert.throws(()=>f.start({next(){throw error}}).next(),e=>e===error)
  await f.start({next:async()=>({done:true})}).next()
  const controller=new AbortController()
  const abortable=f.start({next:async()=>delta},f.a,Object.assign(Object.create(opts),{signal:controller.signal}))
  await abortable.next()
  controller.abort()
  const src=f.start({[Symbol.asyncIterator](){return this},next:async()=>delta,return(value){return value}})
  await src.next()
  assert.equal(src.return(ok),ok)
  assert.deepEqual(f.rows().map(r=>r.state),['failed','failed','unknown','aborted','aborted'])
})

test('Idle clears late observations, caps active requests and expires lost completions',async()=>{
  const f=fixture()
  const lazy=f.start({next:async()=>delta})
  const pending=f.start({next:async()=>delta})
  await pending.next()
  f.tracker.clear()
  await lazy.next()
  await pending.next()
  assert.equal(f.rows().length,0)
  for(let i=0;i<70;i++)await f.start({next:async()=>delta}).next()
  assert.equal(f.rows().length,64)
  f.tick(600001)
  assert.ok(f.rows().every(r=>r.state==='unknown'))
  f.tick(3000)
  assert.equal(f.rows().length,0)
})

const graph=()=>({roots:{L:[],R:['llm'],U:[],D:[]},nodes:{llm:{id:'llm',name:'模型适配',kids:[]}}})
const flow=(plugin,state,extra={})=>({id:plugin,plugin,state,provider:'demo',model:'M',...extra})
test('Parallel return and outbound links coexist, without leaking ephemeral nodes into saved layout',()=>{
  const g=graph(),original=structuredClone(g)
  const calls=[flow('x','work'),flow('y','return',{ended:10})]
  const map=withSources(g,['x','y'],{})
  const plan=pluginPlan(map,layout(map),calls)
  assert.deepEqual(g,original)
  assert.deepEqual(plan.links.map(l=>l.row.state),['work','return'])
  assert.deepEqual(plan.paths.map(p=>p.reverse),[true,false,false,true])
  assert.equal(plan.models.size,1)
  assert.equal(plan.models.get(modelKey('demo','M')).state,'work')
  assert.equal(pluginPlan(map,layout(map),calls,[modelKey('demo','M')]).links.length,0)
  assert.match(summaryFor(calls).text,/模型已返回.*正在请求/)
  const failure=pluginPlan(map,layout(map),[flow('x','failed'),flow('y','aborted')])
  assert.equal(failure.paths.length+failure.links.length,0)
  assert.match(describe([],{type:'llm/stream',plugin:'x',model:'M',outcome:'failed'}).text,/请求失败/)
})
test('Hidden nodes, pinned sessions and earlier terminal states stay out of the flow',()=>{
  const g=graph()
  g.nodes.saved={id:'saved',name:'plugin',kids:[],h:{extension:'x'},hidden:true}
  g.roots.L.push('saved')
  g.nodes.llm.hidden=true
  const map=withSources(g,['x'],{})
  assert.equal(g,map)
  const models=[flow('x','work'),flow('y','return',{session:'s',ended:20})]
  assert.equal(pluginPlan(g,layout(g),models.slice(0,1)).paths.length,0)
  assert.equal(visibleCalls({models,time:40},'s',0).length,1)
  assert.equal(visibleCalls({models,time:40},'s',30).length,0)
  assert.equal(visibleCalls({models,time:2020},'',0).length,1)
  assert.equal(modelDirectory({online:true,plugins:models,rows:[]}).llm.length,1)
  assert.equal(modelDirectory({online:true,plugins:models,rows:[],scope:'other'}).llm.length,0)
  const steps=simulation('plugins').rows
  assert.deepEqual(steps[2].calls.map(c=>c.state),['return','work'])
  assert.equal(steps.at(-1).calls.length,0)
})

test('Bridge leaves ordinary traffic untouched and isolates synchronous downstream errors',async()=>{
  const {observe}=await import('../bridge/index.js')
  const f=fixture(),listeners={},events=[]
  const t=observe({...f.ctx,on:(k,fn)=>listeners[k]=fn},e=>events.push(e),()=>true,true)
  t.extensions([...f.names])
  const handler=listeners['llm/stream']
  let n=0
  const original=(async function*(){yield delta})()
  assert.equal(handler({provider:'demo',model:'M',messages:[]},()=>{n++;return original}),original)
  const error=new Error('PRIVATE')
  assert.throws(()=>handler.call(receiver(f.a.fiber),opts,()=>{n++;throw error}),e=>e===error)
  assert.equal(n,2)
  assert.equal(events[0].plugin,undefined)
  assert.equal(events[1].plugin,'@demo/alpha')
  assert.equal(t.snapshot().models[0].state,'failed')
  assert.doesNotMatch(JSON.stringify(events),/PRIVATE/)
})

test('Active plugins keep existing artwork and resolve new icons only by exact package name',()=>{
  const g=graph(),name='dsh-symbol-engine',other='dsh-cognitive-bill'
  const art={[name]:['符号引擎','symbol.svg'],[other]:['认知账单','bill.svg']}
  g.nodes.installed={id:'installed',name:'已添加的插件',h:{extension:other},icon:'saved.svg',kids:[]}
  g.roots.L.push('installed')
  const next=withSources(g,[name,other,name+'-other'],art)
  assert.equal(next.nodes.installed.icon,'saved.svg')
  assert.equal(next.nodes['plugin:'+other],undefined)
  assert.equal(next.nodes['plugin:'+name].icon,'symbol.svg')
  assert.equal(next.nodes['plugin:'+name+'-other'].icon,undefined)
  assert.deepEqual(g.roots.L,['installed'])
})
