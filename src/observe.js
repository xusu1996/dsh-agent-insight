import {useState,useEffect,useRef} from 'react'
import {visibleCalls} from './pluginActivity.js'
import {sinceVisit} from './activity.js'
import {clean} from './observations.js'

export async function observe(q){
 const res=await fetch('/observe',{method:'POST',headers:{'Content-Type':'application/json','X-Agent-Insight':'viewer'},body:JSON.stringify(q),cache:'no-store',signal:AbortSignal.timeout(q.op==='verify'?23000:4500)})
 if(!res.ok)throw Error('本机服务不可用')
 const result=await res.json()
 if(result.error)throw Error(result.error)
 return result
}
export function useFeed(initialScope=''){
 const [data,set]=useState({rows:[],status:'正在连接',online:false,inventory:null})
 const [scope,filter]=useState(initialScope)
 const [signal,flash]=useState(null)
 const watch=useRef(scope)
 watch.current=scope
 useEffect(()=>{
  let stop=false,timer,rev=-1,inventory,boot,highest=0,last=0,queue=[],expire=0,bufferMiss=false,seenScope=watch.current,after=Date.now()
  const clear=()=>{queue=[];clearTimeout(expire);expire=0;flash(null)}
  function pulse(){
    if(stop)return
    const e=queue.shift()
    if(!e){expire=0;flash(null);return}
    const ms=queue.length>3?330:queue.length?580:1250
    flash({key:e.key,at:performance.now(),ms,scope:watch.current})
    expire=setTimeout(pulse,ms)
  }
  async function poll(){
   try{
    const r=await observe({op:'state',rev,dirs:[]})
    if(stop)return
    if(boot!==r.boot){
     clear();inventory=null;rev=-1;highest=0;last=0;bufferMiss=false
     if(boot!=null)after=Date.now()
     boot=r.boot
    }
    if('inventory' in r){inventory=r.inventory;rev=r.rev}
    const rows=clean(r.events)
    const online=!!r.bridge
    const gap=r.events.find(e=>e.type==='gap')
    const min=r.events.at(-1)?.key
    if(highest&&min>highest+1&&r.events.length>=160)bufferMiss=true
    if(!online||seenScope!==watch.current){clear();last=0;after=Date.now()}
    seenScope=watch.current
    // A mounted view can show the current buffer without animating old events.
    const fresh=rows.filter(e=>e.key>highest&&(!watch.current||watch.current===e.session))
    if(online&&last&&fresh.length&&!document.hidden&&Date.now()-last<4000){
     const main=fresh.filter(e=>!e.request&&!['turn/start','assistant/attempt'].includes(e.type))
     const show=main.filter((e,i)=>!(e.type==='tool/result'&&main[i-1]?.type==='fs/observed'&&main[i-1]?.session===e.session&&main[i-1]?.call===e.call&&!e.failed))
     queue.push(...show)
     if(queue.length>7)queue=queue.slice(-7)
     if(queue.length&&!expire)pulse()
    }
    highest=Math.max(highest,r.events[0]?.key||0)
    last=Date.now()
    set({online,boot,salt:r.bridge?.salt,observedScope:watch.current,plugins:online?visibleCalls(r.activity,watch.current,after):[],activity:online?sinceVisit(r.activity,after):null,kernel:r.kernel||(r.version&&r.version===window.agentInsightBuild?.version?window.agentInsightBuild.kernel:null),status:online?'Host 已连接':'等待桌面 Host',rows,inventory,pid:r.bridge?.pid,rev,roots:r.roots,version:r.version,now:last,gap:bufferMiss||!!gap})
   }catch{
    if(stop)return
    clear();last=0;after=Date.now();rev=-1;highest=0;inventory=null
    set({online:false,rows:[],status:'连接中断，正在重连'})
   }
   if(!stop)timer=setTimeout(poll,document.hidden?1300:420)
  }
  function hide(){
    clear();last=0;after=Date.now()
    set(prev=>({...prev,plugins:[],activity:null}))
  }
  document.addEventListener('visibilitychange',hide)
  poll()
  return ()=>{stop=true;clearTimeout(timer);clearTimeout(expire);document.removeEventListener('visibilitychange',hide)}
 },[])
 const scoped=(data.online?data.rows:[]).filter(e=>!scope||e.session===scope)
 const event=signal&&signal.scope===scope&&data.online?scoped.find(e=>e.key===signal.key):null
 const matched=data.observedScope===scope
 return {...data,scope,filter,activity:matched?data.activity:null,plugins:matched?data.plugins:[],signal:event?signal:null,event:event||scoped.at(-1),latest:scoped.at(-1)}
}
