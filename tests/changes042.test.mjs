import {test} from 'node:test'
import assert from 'node:assert/strict'
import {seed} from './samples.js'
import {skipLevel,branch,reorder,visibility} from '../src/tree.js'
import {layout,snap} from '../src/layout.js'
import {modelDirectory,modelKey} from '../src/models.js'
import {publicLabel,shareSize} from '../src/sharing.js'
test('连跳 .dsh 和 mobile-access，不能凭投影后的距离重排非同级项',async()=>{
 const g=await seed()
 g.nodes.personal.name='.dsh'
 g.nodes.profiles.name='mobile-access'
 const h=skipLevel(skipLevel(g,'personal',true),'profiles',true)
 const shown=layout(h),child=shown.index.desktop
 assert.ok(!shown.index.personal&&!shown.index.profiles)
 assert.deepEqual(child.via,['personal','profiles'])
 assert.equal(child.pid,'profiles')
 assert.deepEqual(branch(h,child.id).map(n=>n.name),['.dsh','mobile-access','desktop'])
 assert.equal(reorder(h,child.id,'attachments'),h)
 assert.notEqual(snap(shown,child.id,shown.index.attachments.x,shown.index.attachments.y)?.id,'attachments')
 const one=skipLevel(h,'personal',false)
 assert.ok(layout(one).index.personal)
 assert.deepEqual(layout(one).index.desktop.via,['profiles'])
 const all=skipLevel(one,'profiles',false)
 assert.equal(layout(all).index.desktop.pid,'profiles')
 assert.equal(layout(visibility(h,'personal',false)).index.desktop,undefined)
})
test('按提供方和型号去重。同名的两条路由分开，适配器、提供方和失败信息不充当型号',()=>{
 const feed={online:true,rows:[],inventory:{plugins:[{module:'dsh-llm-pi-ai',phase:'active'}]}}
 assert.deepEqual(modelDirectory(feed).llm,[])
 const desktop={providers:[{id:'xxx'}],catalog:{selected:{provider:'a',model:'same'},groups:[
 {id:'a',name:'A',models:[{id:'same',name:'One'},{id:'extra'}]},
 {id:'google',name:'Google',models:[{id:'same',name:'Two'},{id:'gemini-test'}]}],failed:[{id:'no'}]}}
 feed.rows=[{type:'llm/stream',provider:'google',model:'same',session:'a'},{type:'llm/stream',provider:'x',session:'b'}]
 const {llm,providers}=modelDirectory(feed,desktop)
 assert.equal(llm.length,4)
 assert.equal(providers.length,4)
 assert.equal(llm[0].name,'same')
 assert.equal(llm[0].status,'默认模型')
 assert.equal(llm[1].source,'Google')
 assert.equal(llm[1].key,modelKey('google','same'))
 assert.equal(llm[1].observed,true)
 assert.equal(llm[0].observed,false)
 assert.deepEqual(modelDirectory({...feed,online:false},desktop).llm,[])
})
test('分享只采用展示名，本地文件、目录与临时事件均不泄露原名',()=>{
 const counters={}
 for(const side of ['D','L','U']){
   for(const event of [true,false]){
     if(side==='U'&&!event)continue
     for(const dir of [false,true]){
       const box={id:'private',n:{name:'private',dir,event},pid:'user',side}
       assert.ok(!publicLabel(box,counters).includes('private'))
     }
   }
 }
 const {w,h}=shareSize({minX:-40000,maxX:60000,minY:-40000,maxY:23300})
 assert.ok(w<=8192&&h<=8192&&w*h<=28e6)
})
