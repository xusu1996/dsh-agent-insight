import React,{useEffect,useState,useRef,useLayoutEffect} from 'react'
import {IconPlayerPlayFilled,IconPlayerPauseFilled,IconChevronRight,IconCheck,IconX,IconTerminal2,IconUsers} from '@tabler/icons-react'

import {demoFamily,family,positionBranches} from './activity.js'

// Only the two explicit demos use a clock. These states are authored fixtures, never inferred from call age.
const stories={
 team:[
  ['分派','分派任务',2150,'send','send'],
  ['并行','并行协作中',7200,'work','work'],
  ['检索返回','收到检索结果',2000,'return','work'],
  ['继续验证','等待验证结果',3400,'done','work'],
  ['验证返回','收到验证结果',2000,'done','return'],
  ['汇合','结果已汇合',2600,'done','done']
 ],
 background:[
  ['发起调用','请求调用 bash',1900,null,'send'],
  ['持续运行','命令行仍在运行',7200,null,'work'],
  ['信号中断','运行状态未知',2950,null,'unknown'],
  ['恢复连接','确认仍在运行',4600,null,'work'],
  ['结果返回','收到命令结果',2050,null,'return'],
  ['完成','后台任务已完成',2400,null,'done']
 ]
}
export function useActivity(feed,visible,blocked){
 const [scene,setScene]=useState(''),[step,setStep]=useState(0)
 const [playing,play]=useState(false),[solo,focus]=useState('')
 const [stale,setStale]=useState(false)
 const stamp=feed.activity?.time
 useLayoutEffect(()=>{
   if(!stamp)return
   const delay=stamp+2200-Date.now()
   setStale(delay<=0)
   if(delay<=0)return
   const timer=setTimeout(()=>setStale(true),delay)
   return()=>clearTimeout(timer)
 },[stamp])
 const [hidden,hide]=useState(document.hidden)
 useEffect(()=>{
   const fn=()=>hide(document.hidden)
   document.addEventListener('visibilitychange',fn)
   return()=>document.removeEventListener('visibilitychange',fn)
 },[])
 const parts=stories[scene],team=scene==='team'
 const [,phase,ms,web,shell]=parts?.[step]||[]
 const paused=hidden||blocked||!visible||!scene
 useEffect(()=>{
   if(paused||!playing)return
   const id=setTimeout(()=>setStep(i=>(i+1)%parts.length),ms)
   return()=>clearTimeout(id)
 },[scene,step,paused,playing,ms])
 useEffect(()=>{const esc=e=>{if(e.key==='Escape')focus('')};window.addEventListener('keydown',esc);return()=>window.removeEventListener('keydown',esc)},[])
 function start(k){setScene(k);setStep(0);focus('');play(!!k)}
 function choose(i){setStep(i);play(false)}
 const live=visible&&!scene&&feed.online&&!stale&&family(feed.activity,feed.scope,feed.latest?.session)
 const model=scene?demoFamily(team,phase,web,shell):live
 const branches=positionBranches(model?.branches||[],model?.command)
 const selected=branches.some(b=>b.id===solo)?solo:''
 const outputs=branches.flatMap(b=>b.targets)
 if(model?.command==='work')outputs.push({id:'shell',service:'bash'})
 const hot=id=>outputs.some(t=>t.id===id)
 return {...model,branches,fresh:visible&&!scene&&feed.online&&!stale&&!hidden,active:visible&&!!model,preview:!!scene,
   scene:scene||(live?.team?'team':'background'),step,playing,play,parts,hot,outputs,
   solo:selected,focus,paused:hidden||(!!scene&&paused),start,choose}
}

export function Partners({study:s}){
 return s.branches.map(({id,title,y,color,state})=>{
   const chosen=s.solo===id
   return <button type="button" key={id} className={'partner '+color+' '+state+' control'+(s.solo&&!chosen?' dimmed':'')} aria-pressed={chosen}
     aria-label={(chosen?'取消聚焦':'聚焦')+title} title={chosen?'再次点击查看全部分支':'单独看'+title+'的路径'}
     onClick={()=>s.focus(chosen?'':id)} style={{top:y-26.5,left:211}} data-partner={id} data-state={state}>
     <span className="portrait">
       <svg viewBox="0 0 40 40" fill="none" aria-hidden="true">
         <path stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" d="M20 6v5 M5 20v5 M35 20v5"/>
         <circle cx="20" cy="5" r="2.6" fill="currentColor"/>
         <rect x="7" y="10" width="26" height="23" rx="8" fill="currentColor"/>
         <rect x="10" y="15" width="20" height="12" rx="5" fill="var(--inkbot)"/>
         <path d="M16 20v2.6 M24 20v2.6" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round"/>
       </svg>
       {state==='done'&&<i><IconCheck/></i>}{state==='failed'&&<i><IconX/></i>}
     </span>
     <b>{title}</b>
   </button>
 })
}

// Place endpoints from actual on-screen rectangles. Each route has one owner.
// Hide the continuation if the target has been hidden or scrolled out of view.
function paths(root,branches,command,vertical){
 const body=root.parentElement,world=body.querySelector('.viewport')
 const rect=body.getBoundingClientRect(),clip=world.getBoundingClientRect()
 const chip=world.querySelector('.chip').getBoundingClientRect()
 const z=chip.width/(vertical?224:240)
 const xy=(x,y)=>[+(x-rect.x).toFixed(2),+(y-rect.y).toFixed(2)]
 const mid=r=>r.top+r.height/2
 const shown=(r,box)=>r&&box&&r.left>=box.left-1&&r.right<=box.right+1&&r.top>=box.top-1&&r.bottom<=box.bottom+1
 const curve=(a,b)=>{
   if(vertical){
     const center=(a[1]+b[1])/2
     return 'M'+a+' C'+[a[0],center,b[0],center,...b]
   }
   const k=(b[0]-a[0])*.51
   return 'M'+a+' C'+[a[0]+k,a[1],b[0]-k,b[1],...b]
 }
 const data={}
 const edge=(r,right=false)=>vertical?xy(r.left+r.width/2,right?r.bottom+6*z:r.top-7*z):xy(right?r.right+6*z:r.left-6*z,mid(r))
 const source=offset=>vertical?xy(chip.left+chip.width/2+offset*z,chip.bottom+11*z):xy(chip.right+12*z,mid(chip)+offset*z)
 if(!shown(chip,clip))return data
 function adapter(id){return world.querySelector('[data-id="'+id+'"] .graphic')?.getBoundingClientRect()}
 function outside(entry,{id,service}){
   if(!service||vertical)return
   const dest=body.querySelector('[data-group="'+id+'"] [data-key="'+service+'"] .logo')
   if(!dest)return
   const card=dest.getBoundingClientRect(),side=dest.closest('aside').getBoundingClientRect()
   if(!shown(card,side)||!shown(card,dest.closest('.brands').getBoundingClientRect())||side.top>clip.bottom-1)return
   const out=edge(entry,true),to=xy(card.left-6,mid(card)),gutter=clip.right-rect.x+2
   return 'M'+out+' C'+[gutter,out[1],gutter,to[1],gutter+21,to[1]]+' L'+to
 }
 const extended=new Set()
 for(const [i,b] of branches.entries()){
   const partner=world.querySelector('[data-partner="'+b.id+'"]')
   const bot=partner?.querySelector('.portrait').getBoundingClientRect()
   if(!bot?.width||!shown(bot,clip))continue
   const lead=branches.length===1?(command?-38:0):(i/(branches.length-1)*2-1)*(vertical?55:38)
   const a=source(lead),end=edge(bot)
   const route={send:curve(a,end),back:curve(end,a),paths:[]}
   data[b.id]=route
   for(const output of b.targets){
     const entry=adapter(output.id)
     if(!entry?.width||!shown(entry,clip))continue
     const start=vertical?edge(partner.querySelector('b').getBoundingClientRect(),true):edge(bot,true)
     route.paths.push(curve(start,edge(entry)))
     if(!extended.has(output.id)){route.paths.push(outside(entry,output));extended.add(output.id)}
   }
 }
 const terminal=adapter('shell')
 if(command&&terminal?.width&&shown(terminal,clip)){
   const a=source(0),end=edge(terminal)
   const elbow=xy(chip.right+203*z,mid(chip))
   const withTurn=branches.length&&!vertical
   const send=withTurn?'M'+a+' L'+elbow+curve(elbow,end).slice(('M'+elbow).length):curve(a,end)
   const back=withTurn?curve(end,elbow)+' L'+a:curve(end,a)
   data.direct={send,back,paths:extended.has('shell')?[]:[outside(terminal,{id:'shell',service:'bash'})]}
 }
 return data
}
export function Track({d,action,lane=0}){
 if(!d)return null
 const moving=action==='work',signal=action==='send'||action==='return'
 return <g className={'track '+action} style={{'--lane':lane}}>
    <path className="quiet" d={d}/>
    {(moving||signal)&&<><path className="underlay" d={d}/><path className="thread" d={d}/></>}
    {moving&&<path className="crest" d={d} pathLength="100"/>}
    {signal&&<>
      <path className="glint aura" d={d} pathLength="100"/>
      <path className="glint" d={d} pathLength="100"/>
    </>}
 </g>
}
export function Stream({study:s,vertical,layoutKey}){
 const svg=useRef()
 const shape=JSON.stringify([s.branches.map(b=>[b.id,b.y,b.targets]),!!s.command])
 const [routes,draw]=useState({})
 useLayoutEffect(()=>{
  const root=svg.current,body=root.parentElement
  let frame,last='',until=0
  function update(){
    const data=paths(root,s.branches,s.command,vertical),key=JSON.stringify(data)
    if(key!==last){last=key;draw(data)}
    if(performance.now()<until)frame=requestAnimationFrame(update)
  }
  function follow(){
    cancelAnimationFrame(frame);until=performance.now()+400;update()
  }
  const ro=new ResizeObserver(follow)
  for(const el of body.querySelectorAll('.viewport,.card,.brands,aside,.chip'))ro.observe(el)
  body.addEventListener('scroll',follow,true)
  body.addEventListener('transitionrun',follow)
  follow()
  return()=>{cancelAnimationFrame(frame);ro.disconnect();body.removeEventListener('scroll',follow,true);body.removeEventListener('transitionrun',follow)}
 },[shape,layoutKey,vertical])
 return <svg ref={svg} className="studyStream" aria-hidden="true">
  {[...s.branches,...(s.command?[{id:'direct',state:s.command,color:'shell'}]:[])].map(({id,color,state})=>{
    const r=routes[id]
    if(!r)return null
    return <g className={'branch '+color+(s.solo&&s.solo!==id?' dimmed':'')} data-path={id} data-state={state} key={id}>
      <Track key={state} d={state==='return'?r.back:r.send} action={state}/>
      {state==='work'&&r.paths.map((d,i)=><Track key={i} d={d} action={state} lane={i+1}/>)}
    </g>
  })}
 </svg>
}
export function StudyBar({study:s,switchDemo}){
 return <>
   <div className="studyPick" role="group" aria-label="演示场景">
    <button aria-pressed={s.team} onClick={()=>s.start('team')}><IconUsers/>智能体协作</button>
    <button aria-pressed={!s.team} onClick={()=>s.start('background')}><IconTerminal2/>后台运行</button>
   </div>
   <div className="steps" aria-label="演示阶段">
    <button className="advanceStudy" aria-label={s.playing?'停留在当前阶段':'自动切换阶段'} title={s.playing?'停留在当前阶段，保留流动效果':'自动切换阶段'}
      onClick={()=>{if(!s.playing&&s.step===s.parts.length-1)s.start(s.scene);else s.play(!s.playing)}}>
      {s.playing?<IconPlayerPauseFilled/>:<IconPlayerPlayFilled/>}
    </button>
    {s.parts.map(([title],i)=><React.Fragment key={i}>
       {i>0&&<IconChevronRight/>}
       <button aria-current={s.step===i?'step':undefined} onClick={()=>s.choose(i)} title={'停留在「'+title+'」阶段'}>{title}</button>
    </React.Fragment>)}
   </div>
   <button className="quitStudy" onClick={switchDemo} aria-label="切换演示"><IconChevronRight/><span>切换演示</span></button>
 </>
}
