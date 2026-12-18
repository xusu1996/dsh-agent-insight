// Collect new runtime facts on the Host. Only a capped, filtered stream crosses
// the private parent/child pipe. All file and macOS sampling runs off the Host.
import { fork } from 'node:child_process'
import { fileURLToPath } from 'node:url'
import { existsSync } from 'node:fs'
import catalog from './monitor/catalog.cjs'
import { observe, inventory } from './bridge/index.js'

export const name='agent-insight'
export const inject=['loader']
export function apply(ctx) {
  if(process.platform==='darwin')start(ctx,17326)
}
export function start(ctx,port) {
  const executable=catalog.app+'/Contents/Resources/runtime/primary-runtime/dependencies/node/bin/node'
  const script=fileURLToPath(new URL('./monitor/server.cjs',import.meta.url))
  let channel,enabled=false,busy=false,disposed=false,drops=0,inFlight=0
  function send(packet){
    if(!channel?.connected||disposed)return
    if(inFlight>96){drops++;return}
    const deliver=payload=>{
      inFlight++
      try{channel.send(payload,()=>{inFlight--})}catch{inFlight--}
    }
    if(drops){deliver({kind:'gap',count:drops});drops=0}
    deliver(packet)
  }
  const activity=observe(ctx,send,()=>enabled&&!disposed&&channel?.connected,true)
  function updateActivity(){
    if(!enabled||disposed||!channel?.connected)return
    try{send(activity.snapshot())}catch{activity.clear()}
  }
  async function snapshot(){
    if(busy||!enabled||disposed)return
    busy=true
    try{send(await inventory(ctx))}catch{send({kind:'inventory-error'})}finally{busy=false}
  }
  ctx.effect(()=>{
    let retry,attempt=0
    function launch(){
      if(disposed)return
      enabled=false
      const child=channel=fork(script,['--plugin',String(port)],{
        execPath:existsSync(executable)?executable:process.execPath,
        stdio:['ignore','ignore','ignore','ipc'],execArgv:[],
        env:{PATH:'/usr/bin:/bin:/usr/sbin:/sbin',HOME:process.env.HOME,TMPDIR:process.env.TMPDIR,LANG:'zh_CN.UTF-8',ELECTRON_RUN_AS_NODE:'1'}
      })
      child.on('message',msg=>{
        if(child!==channel||disposed)return
        if(msg?.type==='ready'){attempt=0;send({kind:'hello',pid:process.pid,salt:activity.salt})}
        if(msg?.type==='extensions')activity.extensions(msg.names)
        if(msg?.type==='open'){activity.extensions(msg.names);enabled=true;updateActivity();snapshot()}
        if(msg?.type==='idle'){enabled=false;activity.clear()}
      })
      child.on('error',()=>{})
      child.once('exit',()=>{
        if(disposed||child!==channel)return
        enabled=false;activity.clear()
        if(attempt++<2)retry=setTimeout(launch,3500)
      })
    }
    launch()
    const timer=setInterval(snapshot,4000)
    timer.unref?.()
    const ticker=setInterval(updateActivity,500)
    ticker.unref?.()
    return ()=>{
      disposed=true;enabled=false;clearTimeout(retry);clearInterval(timer);clearInterval(ticker);activity.clear()
      if(channel?.connected)channel.disconnect()
    }
  })
}
