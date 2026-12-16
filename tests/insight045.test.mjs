import test from 'node:test'
import assert from 'node:assert/strict'
import {primaryRole,validName,core,audited,fullName,identify,origin,moduleState} from '../src/architecture.js'
import {publicLabel,fixedName,groupsOf} from '../src/sharing.js'
import {layout,camera} from '../src/layout.js'
test('循环核心要求版本和安装位置一致，外部同名包及调用入口不冒充核心',()=>{
 const file={h:{builtin:true,module:'@deepseek-ai/dsh-tools'},pkg:'dsh-tools'}
 assert.equal(primaryRole(file,audited).key,'tools')
 assert.ok(!primaryRole(file,'0.2.0'))
 assert.ok(!primaryRole({...file,adapter:true},audited))
 assert.ok(!primaryRole({...file,h:{module:'dsh-tools'}},audited))
 assert.equal(moduleState({plugins:[{module:'dsh-tools',phase:'active'}]},fullName(file)),'未见登记')
 assert.equal(moduleState({plugins:[]},file.h.module),'待确认')
 assert.equal(core.length,8)
})
test('解析命名空间，保留常用保护',()=>{
 for(const id of ['@deepseek-ai/dsh-wecom','dsh-context','plugin'])assert.ok(validName(id))
 for(const id of ['../x','/a','@../bad','x/y','@foo/bar/other'])assert.ok(!validName(id))
 const id='host:/.dsh/profiles/desktop/node_modules/@deepseek-ai/dsh-wecom'
 const items=identify({}, {data:'/.dsh'},[{name:'@deepseek-ai/dsh-wecom'},{name:'dsh-context'}],new Set([id]),{index:{[id]:true}})
 assert.equal(items[0].protected,true);assert.equal(items[0].shown,true);assert.equal(items[1].shown,false)
 assert.equal(origin(items[0]),'官方连接器')
})
test('同名自选项、未知扩展和实际事件按类型匿名，已知组件取固定展示名',()=>{
 const box=(name,h,side='L')=>({n:{name,h:{name,host:'/mock/'+name,...h}},side})
 const c={}
 assert.equal(publicLabel(box('package.json',{config:true}),c),'package.json')
 assert.equal(publicLabel(box('cordis.patch.yml',{config:true}),c),'cordis.patch.yml')
 assert.equal(publicLabel(box('package.json',{},'D'),c),'文件 01')
 assert.equal(publicLabel(box('private',{extension:'dsh-context'}),c),'上下文洞察')
 assert.equal(publicLabel(box('private',{extension:'my-secret'}),c),'扩展 01')
 assert.equal(publicLabel(box('private',{builtin:true},'U'),c),'文件 02')
 const ev=box('dsh-tools',{builtin:true},'U')
 ev.n.event=true;assert.equal(fixedName(ev),null)
 assert.equal(publicLabel(box('dsh-tools',{builtin:true},'U'),c),'dsh-tools')
 assert.equal(publicLabel(box('dsh-tools',{},'D'),c),'文件 03')
})
test('分享卡按实际分支重组，不漏网页、命令和远程入口',()=>{
 const entries=['llm','shell','web','remote'].map(id=>({n:{id,adapter:true}}))
 const graph=[...entries,{n:{h:{extension:'mine'}}},{n:{},icon:{core:true}}]
 const groups=groupsOf(graph)
 assert.equal(groups.length,3);assert.equal(groups[2][1].length,4)
 assert.deepEqual(groupsOf(graph.slice(4)).map(g=>g[0]),['运行循环与依赖','用户插件'])
 assert.deepEqual(groupsOf([]),[])
})
test('3 到 8 个模块、5 到 7 个侧边节点的聚焦视图给上方和图例留空间',()=>{
 for(let size=3;size<=8;size++)for(const count of [5,7]){
  const g={roots:{U:[],D:[],L:[],R:[]},nodes:{}}
  const push=(side,name)=>{const id=side+name;g.roots[side].push(id);g.nodes[id]={id,name,kids:[],h:{builtin:side==='U'}}}
  for(const item of ['dsh-agent-loop','dsh-session-store','dsh-tools','dsh-system-prompt','dsh-session-projection','dsh-agent','dsh-llm','dsh-session-data-persisted'].slice(0,size))push('U',item)
  for(let i=0;i<count;i++)push('L',i===0?'cordis.patch.yml':'插件'+i)
  for(let i=0;i<5;i++)push('R','能力'+i)
  push('D','项目')
  const {bounds,items}=layout(g)
  for (const b of items.filter(b=>b.side==='U'&&b.n.name.length>20))assert.ok(b.w>=208)
  for(const [w,h] of [[814,459],[738,520],[902,605],[1180,720]]){
   const auto=camera(bounds,w,h,'fit',true)
   assert.ok((bounds.minY-auto.y)*auto.z+h/2>=62)
   assert.ok((bounds.maxY-auto.y)*auto.z+h/2<=h-62)
   const cam=camera(bounds,w,h,'focus')
   for(const b of items.filter(b=>b.side==='U'))assert.ok((Math.abs(b.x)+b.w/2)*cam.z<=w/2-24)
   assert.ok((bounds.minY-cam.y)*cam.z+h/2>=24)
   assert.ok((bounds.maxY-cam.y)*cam.z+h/2<=h-62)
  }
 }
})
