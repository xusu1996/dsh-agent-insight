import test from 'node:test'
import assert from 'node:assert/strict'
import {EventEmitter} from 'node:events'
import {createHash} from 'node:crypto'
import {trackActivity} from '../bridge/activity.js'
import {family,positionBranches} from '../src/activity.js'

const alias=v=>v?createHash('sha256').update(v).digest('hex').slice(0,10):undefined
const parent='PRIVATE_PARENT'
function harness(){
  const bus=new EventEmitter(),jobs=[]
  let enabled=true,time=10000,notice
  const service={
    list:owner=>jobs.filter(job=>job.owner===owner||!job.owner),
    events:{subscribe:(_,handler)=>{notice=handler}}
  }
  const ctx={get:()=>service,on:bus.on.bind(bus),inject:(_,listen)=>listen(ctx)}
  const tracker=trackActivity(ctx,alias,()=>enabled,()=>time)
  const signal=(id,type,data)=>bus.emit('session/event',{id},{type,data})
  function register(id,owner=parent){
    const row={id,owner,kind:'bash',status:'running',label:'PRIVATE_COMMAND'}
    jobs.push(row)
    signal(owner,'job/registered',{jobId:id,...row})
    return row
  }
  function finish(row,status='completed'){
    row.status=status
    signal(row.owner,'job/settled',{jobId:row.id,...row})
  }
  function spawn(name,owner=parent,runId='PRIVATE_RUN_'+name){
    const info={parentSessionId:owner,id:name,runId,provider:'PRIVATE_PROVIDER'}
    bus.emit('subagent/start',info)
    return info
  }
  const end=(info,stopReason='completed')=>bus.emit('subagent/end',{...info,stopReason,lastAssistantMessage:'PRIVATE_REPLY'})
  const frame=()=>tracker.snapshot()
  return {ctx,jobs,notice,signal,register,finish,spawn,end,frame,step:ms=>time+=ms,
    allow:value=>enabled=value,view:(scope,latest)=>family(frame(),alias(scope),alias(latest))}
}

test('A request, an unowned job and a missing registry cannot sustain a line',()=>{
  const h=harness()
  h.jobs.push({id:'PRIVATE_UNOWNED',kind:'bash',status:'running'})
  h.signal(parent,'tool/call',{name:'bash',callId:'PRIVATE_CALL'})
  assert.equal(h.view(),null)
  h.register('PRIVATE_JOB')
  h.ctx.get=()=>{throw Error('unavailable')}
  assert.equal(h.view(),null)
})

test('Only the final matching command closes a shared path',()=>{
  const h=harness(),a=h.register('PRIVATE_A'),b=h.register('PRIVATE_B')
  assert.equal(h.view().command,'work')
  h.step(120000)
  h.finish(a)
  assert.equal(h.view().command,'work')
  assert.equal(h.view().team,false)
  h.finish(b)
  assert.equal(h.view().command,'return')
  h.step(1900)
  assert.equal(h.view(),null)
  const c=h.register('PRIVATE_C')
  assert.equal(h.view().command,'work')
  h.finish(c,'failed')
  assert.equal(h.view().command,'failed')
})

test('A live output cue rechecks current jobs without output or command text',()=>{
  const h=harness()
  const job={id:'PRIVATE_WHILE_CLOSED',owner:parent,kind:'bash',status:'running'}
  h.jobs.push(job)
  assert.equal(h.view(),null)
  h.notice({type:'output',owner:parent,get text(){throw Error('private')}})
  assert.equal(h.view().command,'work')
  job.status='completed'
  assert.equal(h.view(),null)
})

test('Children are separate from commands and return independently, including failure',()=>{
  const h=harness(),a=h.spawn('PRIVATE_CHILD_A'),b=h.spawn('PRIVATE_CHILD_B')
  assert.deepEqual(h.view().branches.map(c=>c.state),['send','send'])
  h.step(1000)
  h.signal(a.id,'tool/call',{name:'web_search',callId:'PRIVATE_SEARCH',arguments:'PRIVATE_QUERY'})
  h.signal(b.id,'tool/call',{name:'bash',callId:'PRIVATE_SHELL'})
  assert.equal(h.view().branches[1].targets.length,0)
  h.register('PRIVATE_JOB',b.id)
  assert.deepEqual(h.view().branches.map(c=>c.targets[0].id),['web','shell'])
  assert.doesNotMatch(JSON.stringify(h.frame()),/PRIVATE_/)
  h.signal(a.id,'tool/result',{message:{toolCallId:'PRIVATE_SEARCH',content:'PRIVATE_RESULT'}})
  assert.equal(h.view().branches[0].targets.length,0)
  h.end(a)
  assert.deepEqual(h.view(parent).branches.map(c=>c.state),['return','work'])
  h.step(1600)
  h.end(b,'aborted')
  assert.deepEqual(h.view(parent).branches.map(c=>c.state),['done','failed'])
  assert.doesNotMatch(JSON.stringify(h.frame()),/PRIVATE_/)
  h.step(3700)
  assert.equal(h.view(parent),null)
})

test('A previous run, a different parent, or a missing start cannot close another branch',()=>{
  const h=harness(),a=h.spawn('PRIVATE_CHILD')
  h.spawn(a.id,parent,'PRIVATE_UPDATED')
  h.end(a)
  h.end({...a,runId:'PRIVATE_UPDATED',parentSessionId:'PRIVATE_OTHER'})
  h.end({...a,id:'PRIVATE_UNKNOWN'})
  h.step(1000)
  assert.deepEqual(h.view().branches.map(c=>c.state),['work'])
  h.allow(false)
  assert.equal(h.frame(),null)
  h.spawn('PRIVATE_DURING_PAUSE')
  h.allow(true)
  assert.equal(h.view(),null)
})

test('Follow and pinned views keep different families and unrelated commands apart',()=>{
  const h=harness(),a=h.spawn('PRIVATE_CHILD_1')
  h.spawn('PRIVATE_CHILD_2')
  h.spawn('PRIVATE_OTHER','PRIVATE_ELSEWHERE')
  h.register('PRIVATE_PARENT_JOB')
  assert.equal(h.view(null,a.id).branches.length,2)
  assert.equal(h.view('PRIVATE_ELSEWHERE').branches.length,1)
  assert.equal(h.view('PRIVATE_ELSEWHERE').command,undefined)
  assert.equal(h.view(a.id).branches.length,1)
  assert.equal(h.view(a.id).command,null)
  assert.equal(h.view('PRIVATE_MISSING'),null)
  h.spawn('PRIVATE_GRANDCHILD',a.id)
  assert.equal(h.view(parent).branches.length,2)
  assert.equal(h.view(a.id).branches[0].child,alias('PRIVATE_GRANDCHILD'))
})

test('Extra children leave the shared command lane clear and state stays bounded',()=>{
  const h=harness()
  for(let i=0;i<70;i++)h.spawn('PRIVATE_CHILD_'+i)
  assert.equal(h.frame().children.length,64)
  const rows=positionBranches(h.view().branches.slice(0,3),'work')
  assert.ok(rows.every(b=>Math.abs(b.y)>50))
  assert.ok(rows[2].y-rows[1].y>=110)
})
