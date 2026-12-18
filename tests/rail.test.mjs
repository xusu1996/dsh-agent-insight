import {test} from 'node:test'
import assert from 'node:assert/strict'
import {EventEmitter} from 'node:events'
import {readFileSync} from 'node:fs'
import {runInNewContext} from 'node:vm'
import {webcrypto} from 'node:crypto'
import {observe} from '../bridge/index.js'
import {railModel} from '../src/railModel.js'
import {sinceVisit} from '../src/activity.js'
import {unresolvedLayout,preserveMissing} from '../src/preferences.js'

const view=(patch={})=>railModel({rows:[],scope:'A',online:true,activity:{time:1000,shell:[],children:[]},...patch},{},null,1000)
test('Right tab uses the session prop and sends only a transient alias matching Host events',async()=>{
 const raw='PRIVATE-session-X',bus=new EventEmitter(),events=[]
 const obs=observe({on:bus.on.bind(bus),get:()=>undefined},e=>events.push(e),()=>true,true)
 bus.emit('session/event',{id:raw},{type:'turn/start',data:{}})
 bus.emit('fs/observed',{displayPath:'/test'},{kind:'present'},{agent:{session:{id:raw}},name:'read'})
 bus.emit('llm/stream',{sessionId:raw,messages:[]},()=>[])
 bus.emit('subagent/start',{id:'PRIVATE-child',parentSessionId:raw,runId:'PRIVATE-run'})
 const tabs={},slots={},sent=[],origin='http://127.0.0.1:17326'
 let def,listen,dispose,frame,selected
 const contentWindow={postMessage:(data,target)=>{assert.equal(target,origin);sent.push(data)}}
 const window={crypto:webcrypto,__ModuleLoader__:{load:d=>def=d},addEventListener:(_,f)=>listen=f,removeEventListener(){}}
 const react={createElement:(tag,props)=>{if(typeof tag==='function')return tag(props);if(tag==='iframe')frame=props},
  useEffect:f=>{dispose=f()},useRef:()=>({current:{contentWindow}}),useState:init=>[init,()=>{}]}
 runInNewContext(readFileSync(new URL('../client.js',import.meta.url),'utf8'),{window,location:{protocol:'dsh-app:',hostname:'app'},TextEncoder,Uint8Array,setInterval,clearInterval,setTimeout,clearTimeout})
 const ctx={effect:f=>f(),get:k=>{assert.equal(k,'layout');return {selectPanel:s=>selected=s}},
  inject:(deps,f)=>f(ctx),sidebarRightTabs:{register:t=>{tabs[t.kind]=t;return ()=>{}}},
  slots:{inject:(n,f)=>f(),register:(o,C)=>{slots[o.name]=C;return ()=>{}}}}
 def.factory(()=>react).apply(ctx)
 const t=tabs['agent-insight']
 assert.equal(t.guide[0].title(),'智能体洞察')
 assert.equal(t.keepMounted,false)
 const show=visible=>slots['sidebar.right.pane.tab']({sessionId:raw,useTabInfo:()=>({tab:{visible}})})
 show(false);assert.equal(frame,undefined)
 show(true)
 try{
  assert.equal(frame.src,origin+'/#rail')
  const send=(data,source=contentWindow,from=origin)=>listen({source,origin:from,data})
  send('agent-insight:viewer')
  const bind={type:'agent-insight:bind',salt:obs.salt}
  send(bind,{});send(bind,contentWindow,'https://example.invalid');send(bind)
  for(let i=0;i<30&&sent.length===1;i++)await new Promise(r=>setTimeout(r,5))
  assert.equal(sent.length,2)
  const {scope}=sent[1]
  assert.match(scope,/^[a-f0-9]{16}$/)
  assert.ok(events.every(e=>e.session===scope))
  assert.equal(obs.snapshot().children[0].parent,scope)
  assert.doesNotMatch(JSON.stringify([sent,events,obs.snapshot()]),/PRIVATE/)
  send('agent-insight:full');assert.equal(selected,'agent-insight')
 }finally{dispose()}
})
test('Before connection, while pending and after errors, no other conversation is selected',()=>{
 const row={key:1,type:'llm/stream',session:'B',model:'OTHER'}
 for(const patch of [{online:false},{scope:'pending'},{scope:undefined},{}]){
  assert.doesNotMatch(JSON.stringify(view({...patch,rows:[row]})),/OTHER/)
 }
 assert.match(JSON.stringify(view({rows:[row],scope:''})),/OTHER/)
})
test('Real requests pulse once towards a model. An old request is not in flight.',()=>{
 const row={key:3,type:'llm/stream',session:'A',model:'Flash'}
 const rows=[row]
 assert.equal(view({rows,signal:{key:3}}).model.levels[2][0].state,'send')
 assert.equal(view({rows}).model.levels[2][0].state,'idle')
})
test('Reopening does not replay terminal events from either job owners or children',()=>{
 const s={time:1111,shell:[{owner:'A',ended:910,ok:true}],children:[{ended:920},{ended:1010},{}]}
 assert.deepEqual(sinceVisit(s,1000),{time:1111,shell:[],children:[{ended:1010},{}]})
 assert.equal(s.children.length,3)
})
test('A returning branch stays in its lane when another is working. Stale snapshots stop.',()=>{
 const children=[1,2].map(slot=>({id:'C'+slot,parent:'A',run:'run'+slot,since:10,slot,targets:['web_fetch']}))
 const activity={time:1000,children,shell:[]}
 children[0].ended=900;children[0].ok=true
 const m=view({activity}).model
 assert.deepEqual(m.levels[2].map(b=>[b.lane,b.state]),[[0,'return'],[1,'work']])
 assert.equal(m.levels[3][0].type,'blank')
 assert.equal(m.levels[3][1].type,'web')
 activity.time=-1700
 assert.ok(!view({activity}).model.levels.flat().some(n=>n.state==='work'))
})
test('Independent plugin returns coexist on the same model and stay outside a pinned session',()=>{
 const plugins=[{plugin:'dsh-symbol-engine',state:'return',ended:990,model:'Flash'},{plugin:'dsh-cognitive-bill',state:'work',model:'Flash'}]
 assert.equal(view({plugins,scope:''}).model.levels[2][0].duplex,true)
 assert.doesNotMatch(JSON.stringify(view({plugins})),/Flash/)
 plugins[0].state='failed';plugins[1].state='aborted';plugins[1].ended=999
 assert.ok(!view({plugins,scope:''}).model.levels.flat().some(n=>['work','return'].includes(n.state)))
})
test('A missing volume retains its source, star, order and descendants without reverting other edits',()=>{
 const gone='host:/External',live='host:/Local',kid=gone+'/docs'
 const saved={stars:[live,gone],pin:gone,sources:['/External','/Local'],order:{D:[gone,live],[gone]:[kid]},open:[gone],hidden:[kid],limits:{[gone]:36}}
 const nodes={[live]:{}}
 const gaps=unresolvedLayout(saved,nodes,1)
 const layout=preserveMissing({stars:[],pin:'',sources:['/Local'],order:{D:[live]},open:[],hidden:[],limits:{},parked:[],partial:[],skipped:[]},gaps,nodes)
 assert.deepEqual(layout.stars,[gone])
 for(const k of ['sources','order','pin','open','hidden','limits'])assert.deepEqual(layout[k],saved[k])
})
