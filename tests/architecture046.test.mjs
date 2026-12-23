import {test} from 'node:test'
import assert from 'node:assert/strict'
import {audited,isAudited} from '../src/architecture.js'
import {byId,nodes,requires,consumers,trace,simulate,pstate,compare,latest,applies,status,summarizePresets} from '../src/relations.js'
const active=c=>({module:c.full,phase:'active',enabled:true,id:c.key})
const standard={id:'standard',rows:[active(byId.webTools)]},minimal={id:'minimal',rows:[]}
const state={version:audited,plugins:nodes.map(c=>c.key==='webTools'?{module:c.full,phase:'',enabled:false}:active(c)),presets:[standard,minimal]}
test('The architecture audit includes the current 0.4.0-alpha.1 runtime',()=>{
 assert.equal(audited,'0.4.0-alpha.1')
 for(const version of ['0.3.0-rc.2','0.3.0-rc.3','0.3.0-rc.4','0.4.0-alpha.1'])assert.equal(isAudited(version),true)
 for(const version of ['0.3.0-rc.5','0.4.0','—',undefined])assert.equal(isAudited(version),false)
})
test('The loop requires seven services, resume uses persistence on demand',()=>{
 const rows=requires(byId.agentLoop)
 assert.deepEqual(rows.filter(r=>!r.optional).map(r=>r.c.key),['agents','sessions','llm','tools','systemPrompt','sessionProjections','sessionData'])
 assert.deepEqual(rows.filter(r=>r.optional).map(r=>r.c.key),['sessionPersistence'])
 assert.deepEqual(consumers(byId.tools).map(r=>r.c.key).sort(),['agentLoop','mcpManager','webTools'])
})
test('A missing service is distinct from an unverified package replacement',()=>{
 const result=simulate(state,byId.tools,'all','service')
 assert.deepEqual(result.affected.map(r=>r.id).sort(),['agentLoop','mcpManager','webTools'])
 const alternative={confirmed:true,scope:'standard',service:'tools',pkg:'another'}
 assert.match(simulate(state,byId.tools,'standard','package',[alternative]).reason,/仍有来源/)
 assert.match(simulate(state,byId.tools,'minimal','package',[alternative]).reason,/尚未核实/)
 assert.match(simulate(state,byId.tools,'standard','package',[{...alternative,confirmed:false}]).reason,/尚未核实/)
 assert.equal(simulate(state,byId.tools,'standard','package').affected.length,0)
})
test('Host-level disabled web tools and active preset-specific tools stay distinct',()=>{
 assert.equal(status(state,byId.webTools),'未启用')
 assert.equal(applies(state,byId.webTools,'standard'),'已激活')
 assert.equal(applies(state,byId.webTools,'minimal'),'未登记')
 assert.equal(simulate(state,byId.tools,'minimal','service').affected.some(x=>x.id==='webTools'),false)
 assert.equal(simulate(state,byId.webTools,'minimal','service').affected.length,0)
 assert.equal(compare(standard,minimal)[0].different,true)
})
test('Discard cyclic revisits, select shortest influence path and stop at optional edges',()=>{
 const out=trace('a',{a:['c'],b:['a'],c:['b','a'],d:['b','c'],f:['e']},{e:['a'],d:['b']})
 assert.deepEqual(out.map(x=>x.id),['b','c','d','e'])
 assert.deepEqual(out[1].path,['a','c'])
 assert.equal(out[2].optional,false)
 assert.equal(out[3].optional,true)
 const {affected}=simulate(state,byId.sessionPersistence,'all','service')
 assert.equal(affected.length,2)
 assert.ok(affected.every(x=>x.optional))
})
test('A disconnected host, unknown build or incomplete preset cannot yield a definite diagnosis',()=>{
 for(const patch of [{plugins:[]},{version:'0.4.0'}]){
  const result=simulate({...state,...patch},byId.tools,'all','service')
  assert.equal(result.affected.length,0)
  assert.match(result.reason,/暂停/)
 }
 for(const preset of [{broken:true,rows:[]},{}]){
  assert.equal(pstate(preset,byId.webTools.full),'待核实')
  assert.ok(compare(standard,preset).every(r=>!r.different))
 }
 assert.equal(simulate({...state,presets:[{id:'standard',broken:true}]},byId.tools,'standard','service').unknown[0]?.id,'webTools')
})
test('Calls and results must match by session, tool, ID and order',()=>{
 const row={type:'tool/call',key:4,tool:'web_fetch',time:1,call:'a',session:'1'}
 const res={type:'tool/result',key:5,time:2,session:'1',call:'a',failed:false}
 const rows=[row,{...res,session:'2'},{...res,call:'b'},{...res,key:2}]
 assert.equal(latest(rows,'web_fetch').state,'结果未确认')
 assert.equal(latest([...rows,res],'web_search'),null)
 assert.equal(latest([...rows,res],'web_fetch','2'),null)
 assert.deepEqual(latest([...rows,res],'web_fetch'),{at:2,state:'成功'})
 assert.equal(latest([...rows,{...res,failed:true}],'web_fetch').state,'失败')
})
test('Count live registration instances, compare repeated instances without depending on order',()=>{
 const x=active(byId.tools),y={...x,id:'other',phase:'pending'}
 assert.deepEqual(summarizePresets({plugins:[x,y,x]}),[[x.module,2]])
 assert.equal(compare({rows:[x,y]},{rows:[y,x]})[0].different,false)
 assert.equal(compare({rows:[x,x]},{rows:[x]})[0].different,true)
})
