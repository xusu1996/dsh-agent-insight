// Optional standalone Host plugin. Never enumerate sessions or retain message bodies.
// When no viewer is connected, ignore all callbacks. No external endpoint.
import {pluginCalls} from './plugin-calls.js'
import {trackActivity} from './activity.js'
import local from '../monitor/local.cjs'
import { connect } from 'node:net'
import { lstatSync } from 'node:fs'
import { createHash, createHmac, randomBytes } from 'node:crypto'

export const name = 'agent-insight-observer'
export const inject = ['loader']
const phases = ['pending','loading','active','failed',null,'unloading']
const label = v => typeof v === 'string' ? v.slice(0,250) : ''
const entry = (id,mod,enabled,state) => ({
  id:label(id), module:label(mod), enabled, phase:phases[state] || ''
})
// Read only in-memory registrations. listModels may refresh a vendor endpoint.
export function resources(ctx){
  const items={}
  try{
    const rows=ctx.get('mcpManager')?.list()
    if(Array.isArray(rows))items.mcp=rows.filter(r=>r.configured).map(r=>({name:label(r.name),state:label(r.status?.state)}))
  }catch{}
  try{
    const rows=ctx.get('llm')?.listProviders()
    if(Array.isArray(rows))items.providers=rows.map(r=>({id:label(r.id),name:label(r.name)}))
  }catch{}
  try{
    const model=ctx.get('agentDefaultModel')?.currentSelection()
    if(model?.model)items.selected={provider:label(model.provider),model:label(model.model)}
  }catch{}
  try{
    const registry=ctx.get('workspaceRegistry')
    const rows=registry?.list()
    if(Array.isArray(rows))items.workspaces=rows.map(w=>{
      try{
        if(typeof w?.path==='string')return w.path
        const id=w?.defaultEnvironmentId
        return typeof id==='string'?registry.environments?.mainDirectory?.(id):undefined
      }catch{}
    }).filter(p=>typeof p==='string'&&p.startsWith('/')&&!local.protectedDir(p)).slice(0,100)
  }catch{}
  return items
}
export async function inventory(ctx) {
  const plugins=[]
  for (const e of ctx.loader.entries()) if (!e.options.group)
    plugins.push(entry(e.id,e.options.name,!e.disabled,e.fiber?.state))
  const presets=await ctx.get('agentPresets')?.compositionInventory()
  return { kind:'inventory', resources:resources(ctx), plugins, presets:presets?.map(g=>({
    id:label(g.id),broken:!!g.broken,rows:g.rows.map(r=>entry(r.entryId,r.moduleName,r.enabled,r.fiberState))
  })) }
}

const accepted=new Set(['turn/start','turn/end','step/start','step/end','tool/call','tool/result',
  'assistant/message','assistant/attempt','request/header','user/message','system/message','developer/message'])
const number=n=>Number.isSafeInteger(n)?n:undefined
// Only a web_fetch target's hostname may cross the observer boundary.
function webHost(data){
  if(data.name!=='web_fetch')return
  try{
    const args=data.arguments
    if(typeof args==='string'&&args.length>65536)return
    const url=(typeof args==='string'?JSON.parse(args):args)?.url
    if(typeof url!=='string'||url.length>8192)return
    const u=new URL(url)
    if((u.protocol==='https:'||u.protocol==='http:')&&u.hostname&&u.hostname.length<=253)return u.hostname
  }catch{}
}
export function observe(ctx, sink, active, track=false) {
  const hashKey=randomBytes(24)
  // Only a session pseudonym must be reproducible in the desktop renderer.
  // The per-process public salt is separate from the private call/run key.
  const salt=randomBytes(24).toString('hex')
  const sessionKey=id=>id?createHash('sha256').update('insight:'+salt+':'+id).digest('hex').slice(0,16):undefined
  const alias=x=>x ? createHmac('sha256',hashKey).update(String(x)).digest('hex').slice(0,10):undefined
  // A missing observer, a full pipe or an observer failure must not abort an operation.
  const note=build=>{ try{if(active())sink({kind:'event',time:Date.now(),...build()})}catch{} }
  ctx.on('session/event',(session,e)=>{
    if(!accepted.has(e?.type))return
    note(()=>{
      const d=e.data||{}
      return {type:e.type,session:sessionKey(session.id),seq:number(e.seq),turn:number(d.turn),step:number(d.step),
        domain:e.type==='tool/call'?webHost(d):undefined,
        tool:e.type==='tool/call'?label(d.name):undefined,
        call:alias(d.callId??d.message?.toolCallId),
        failed:e.type==='tool/result'?!!d.message?.isError:undefined,
        end:e.type==='turn/end'?label(d.reason?.kind):undefined}
    })
  })
  ctx.on('fs/observed',(target,state,exec)=>note(()=>({
    type:'fs/observed',session:sessionKey(exec?.agent?.session?.id),call:alias(exec?.callId),
    tool:label(exec?.name),path:local.protectedDir(target.displayPath)?'私人会话目录':String(target.displayPath||'').slice(0,4096),
    exists:state.kind==='present',otherHost:!!exec?.host
  })))
  const calls=track?pluginCalls(ctx,alias,active,note,Date.now,sessionKey):null
  ctx.on('llm/stream',function(options,next){
    const req=calls?.request(this,options)
    if(req){
      let source
      try{source=next()}catch(error){try{req.fail()}catch{}throw error}
      return calls.watch(source,req)
    }
    // All other callers keep the original iterable and event format.
    note(()=>{
      const roles={},results=[]
      for(const m of options.messages||[]){
        if(!['user','system','developer','assistant','tool'].includes(m.role))continue
        roles[m.role]=(roles[m.role]||0)+1
        if(m.role==='tool')results.push(alias(m.toolCallId))
      }
      return {type:'llm/stream',session:sessionKey(options.sessionId),provider:label(options.provider),
        model:label(options.model),roles,results:results.slice(-64),tools:options.tools?.length||0}
    })
    return next()
  })
  if(track){
    const activity=trackActivity(ctx,alias,active,Date.now,sessionKey)
    return {
      salt,extensions:calls.extensions,
      clear(){calls.clear();activity.clear()},
      snapshot(){
        const state=activity.snapshot()
        if(!state){calls.clear();return null}
        return {...state,models:calls.snapshot(state.time)}
      }
    }
  }
}
export function apply(ctx) { attach(ctx) }
export function attach(ctx,socketDir) {
  const uid=process.getuid?.()
  if(uid==null)return
  let pipe,disposed=false,busy=false,dropped=0
  const directory=socketDir||'/tmp/dsh-agent-insight-'+uid
  const ready=()=>!!pipe?.writable && !pipe.connecting && !disposed
  const send=packet=>{
    if(!ready())return
    if(pipe.writableLength>512000){dropped++;return}
    if(dropped){pipe.write(JSON.stringify({kind:'gap',count:dropped})+'\n');dropped=0}
    pipe.write(JSON.stringify(packet)+'\n')
  }
  observe(ctx,send,ready)
  async function poll(){
    if(disposed||busy)return
    if(!pipe){
      try{
        const d=lstatSync(directory)
        if(!d.isDirectory() || (d.mode&0o077) || d.uid!==uid)return
        const socket=connect(directory+'/viewer.sock')
        pipe=socket
        socket.on('error',()=>socket.destroy())
        socket.on('close',()=>{if(pipe===socket)pipe=undefined})
        socket.once('connect',()=>{send({kind:'hello',pid:process.pid});poll()})
        socket.unref()
      }catch{}
      return
    }
    if(!ready())return
    busy=true
    try{send(await inventory(ctx))}catch{send({kind:'inventory-error'})}finally{busy=false}
  }
  ctx.effect(()=>{
    const interval=setInterval(poll,3000)
    interval.unref?.()
    poll()
    return ()=>{disposed=true;clearInterval(interval);pipe?.destroy()}
  })
}
