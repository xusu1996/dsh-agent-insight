import test from 'node:test'
import assert from 'node:assert/strict'
import {seed,example} from './samples.js'
import {blocked,protectedIds,recommended,updateUsage,ownership} from '../src/protection.js'
import {summarize} from '../src/inventory.js'
import {addSource,removeSource,visibility,skipLevel,toggle} from '../src/tree.js'

test('只隐藏父级不改变归属，保护覆盖折叠、清空、移除与跨级归并',async()=>{
  const g=await seed()
  const child=await addSource(g,example('项目库/作品集/设计稿'))
  const parent=await addSource(child.g,example('项目库'))
  const stars=[child.id]
  assert.equal(blocked(parent.g,stars),false)
  assert.equal(protectedIds(parent.g,stars).size,3)
  assert.equal(blocked(skipLevel(parent.g,parent.id,true),stars),false)
  assert.equal(blocked(visibility(parent.g,parent.id,false),stars),true)
  assert.equal(blocked(visibility(parent.g,parent.id,new Set()),stars),true)
  assert.equal(blocked(await toggle(parent.g,parent.id),stars),true)
  assert.equal(blocked(removeSource(parent.g,parent.id),stars),true)
  assert.equal(blocked(removeSource(parent.g,parent.id),[]),false)
})
const path='/mock/project/article.md',id='host:'+path
const g={nodes:{[id]:{id,h:{host:path}},mcp:{id:'mcp',pkg:'dsh-mcp-manager',h:{host:'/mock/app/dsh-mcp-manager'}}}}
const now=Date.UTC(2026,11,16,9)
const event=(index,daysAgo,extra={})=>{
 const common={session:'local',time:now-daysAgo*86400000,call:'job'+index}
 return [{...common,key:index*10,type:'turn/start'},{...common,key:index*10+1,type:'fs/observed',path,tool:'read',exists:true,...extra},
 {...common,key:index*10+2,type:'tool/result',failed:false},{...common,key:index*10+3,type:'tool/result',failed:false}]
}
test('常用候选按本地自然日与成功轮次统计，重放不重复，明确清空不回填',()=>{
 const feed={boot:10,rows:[...event(1,6),...event(2,5),...event(3,5),...event(4,5),...event(5,0)]}
 const counts=updateUsage({},g,feed,now)
 assert.ok(recommended(counts.byId[id]))
 assert.equal(Object.values(counts.byId[id].days).reduce((a,b)=>a+b),5)
 assert.deepEqual(updateUsage(counts,g,feed,now),counts)
 assert.ok(!recommended(updateUsage(counts,g,feed,now+86400000).byId[id]))
 assert.deepEqual(updateUsage({boot:10,skip:53},g,feed,now).byId,{})
 assert.ok(!JSON.stringify(counts).includes('job5'))
})
test('会话路径、隔离相对路径、其他 Host、失败与过期事件均不计数',()=>{
 const failed=event(1,0).map(r=>({...r,failed:true}))
 const rows=[...failed,...event(2,0,{otherHost:true}),...event(3,7),...event(4,0,{exists:false}),...event(5,0,{path:'/mock/.dsh/sessions/a'}),...event(6,0,{path:'临时目录/读我.md'})]
 assert.deepEqual(updateUsage({},g,{boot:1,rows},now).byId,{})
})
test('插件调用要求明确工具名、成功结果和模块登记',()=>{
 const rows=event(1,0)
 rows[1]={...rows[1],type:'tool/call',tool:'mcp__abc__list'}
 const feed={boot:1,rows}
 assert.deepEqual(updateUsage({},g,feed,now).byId,{})
 feed.inventory={plugins:[{module:'@deepseek-ai/dsh-mcp-manager',phase:'active'}]}
 assert.ok(updateUsage({},g,feed,now).byId.mcp)
})
test('归属按物理路径段判断，保护不改变归属',()=>{
 const sys={app:'/App',data:'/user/.dsh',lib:'/user/Library'}
 const check=path=>ownership({path},sys)
 assert.equal(check('/App/file'),'Harness · 应用本体')
 assert.equal(check('/App1/file'),'Mac · 本机文件')
 assert.equal(check('/user/Library'),'Mac · 本机文件')
 assert.equal(check('/user/.dsh/profiles/desktop/node_modules/mod'),'Harness · 用户扩展')
 assert.equal(check('/user/.dsh/profiles/desktop/node_modules-bak/mod'),'Harness · 应用数据')
})
test('去重统计不采信预览历史记录，桌面选择器只统计真实型号',()=>{
 const active={module:'@deepseek-ai/dsh-feishu',phase:'active'}
 const feed={online:true,inventory:{plugins:[active,active,{module:'@deepseek-ai/dsh-wecom',phase:'disabled'}]},reference:{groups:[{id:'google',models:[{id:'stale'}]}]}}
 const groups={llm:[],browser:[],mcp:[{name:'a',status:'本机有记录'},{name:'b',status:'已配置'}]}
 const s=summarize(feed,groups,null)
 assert.deepEqual([s.entries,s.total,s.cliCount,s.mcp,s.modelCount,s.unknown,s.api],[2,1,1,1,'—',0,0])
 const llm=['google','deepseek-account','deepseek-api-key'].map(provider=>({provider}))
 const desktop=summarize(feed,{...groups,llm},{catalog:{groups:[{}]}})
 assert.deepEqual([desktop.selector,desktop.modelCount,desktop.account,desktop.unknown,desktop.api],[true,3,1,1,1])
 assert.equal(summarize({...feed,online:false},groups,null).total,'—')
})
