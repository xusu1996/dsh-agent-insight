import React,{useLayoutEffect,useState,useRef,useEffect} from 'react'
import {IconWorld,IconTerminal2,IconFileText,IconFileCode,IconCloud,IconMessageCircle,IconTerminal,IconCheck,IconX,IconStarFilled,IconChevronDown,IconChevronRight,IconArrowUpRight,IconPuzzle,IconDeviceDesktop,IconPlugConnected,IconExclamationMark} from '@tabler/icons-react'
import inside from './art/inside.svg'
import folder from './art/folder.svg'
import bill from './art/bill.svg'
import symbol from './art/symbol-engine.svg'
import cpu from './art/cpu.svg'
import {label} from './railModel.js'
import './rail.css'
const images={inside,dsh:cpu,folder,bill,symbol}
const icons={plugin:IconPuzzle,browser:IconDeviceDesktop,mcp:IconPlugConnected,web:IconWorld,shell:IconTerminal2,code:IconFileCode,md:IconFileText,cloud:IconCloud,command:IconTerminal,chat:IconMessageCircle}
export function Btn({title,children,...p}){return <button title={title} aria-label={title} className="ic" type="button" {...p}>{children}</button>}
function Agent(){return <svg viewBox="0 0 40 40" width="33" height="33" fill="none" aria-hidden="true"><g stroke="currentColor" strokeWidth="2.6" strokeLinecap="round"><path d="M20 6v5 M5 20v5 M35 20v5"/><rect x="9" y="11" width="22" height="20" rx="7" fill="white"/><path d="M16 19v4 M24 19v4" stroke="var(--hue)" strokeWidth="3.2"/></g></svg>}
function Unit({node,active,choose,dim}){
 const {type,state,note,name,lane}=node
 const Image=node.icon||images[type],Icon=icons[type],core=type==='dsh',fail=['failed','aborted','unknown'].includes(state)
 if(type==='blank')return <span className="unit" aria-hidden="true"/>
 return <button data-kind={type} data-lane={lane} data-stage={state} className={'unit '+(core?'core ':'')+(dim?'dim':'')} onClick={choose} aria-pressed={active} title={name+' · '+(note||label(state))}>
 {core&&<div className="railPins">{['top','bottom','left','right'].map(side=><i key={side} className={side}/>)}</div>}
 <span className="glyph">{Image?<img src={Image} alt=""/>:type==='agent'?<Agent/>:<Icon/>}
 {node.star?<i className="star"><IconStarFilled/></i>:fail?<i className="failed"><IconExclamationMark/></i>:['done','return'].includes(state)&&type!=='code'&&type!=='md'?<i className="success"><IconCheck/></i>:null}</span>
 <b>{name}</b>{note&&<small>{note}</small>}</button>
}
function Wire({path,mode,lane,dim,up}){
 const marker=React.useId()
 const go=['work','return','read','send'].includes(mode)
 const back=up??(mode==='return')
 const tip='url(#'+marker+')'
 return <g className={'path '+(back?'back ':'')+(go?'on ':'')+mode+(dim?' dim':'')} data-lane={lane}>
 {go&&<defs><marker id={marker} viewBox="0 0 11 10" markerWidth="11" markerHeight="10" refX="10" refY="5" orient="auto-start-reverse" markerUnits="userSpaceOnUse">
   <polygon points="0,0 11,5 0,10 2.6,5" fill="var(--hue)"/>
 </marker></defs>}
 <path d={path} className="bed" markerEnd={go&&!back?tip:undefined} markerStart={back?tip:undefined}/>
 {go&&<><path className="dash" d={path}/><path className="wave" d={path} pathLength="100"/></>}
 </g>
}
function MapView({levels,onPick,selected,paused}){
 const host=useRef(),[lines,setLines]=useState([])
 const shape=levels.map(row=>row.map(n=>n.type+':'+!!n.note).join(',')).join('/')
 const chosen=selected&&levels.flat().find(n=>(n.id||n.name)===selected)
 const faded=n=>chosen?.lane!==undefined&&n.lane!==undefined&&n.lane!==chosen.lane
 useLayoutEffect(()=>{
  const el=host.current
  const draw=()=>{
   const box=el.getBoundingClientRect(),sx=el.offsetWidth/box.width,sy=el.offsetHeight/box.height
   const layers=[...el.querySelectorAll('.level')].map(l=>[...l.children].map(v=>{
    const b=v.getBoundingClientRect()
    return {x:(b.left+b.width/2-box.left)*sx,y:(b.top-box.top)*sy-(v.classList.contains('core')?14:7),end:(b.bottom-box.top)*sy+(v.classList.contains('core')?14:7)}
   }))
   const edges=[]
   for(let r=1;r<layers.length;r++){
    const prev=layers[r-1],next=layers[r],num=Math.max(prev.length,next.length)
    if(!prev.length||!next.length)continue
    for(let j=0;j<num;j++){
     const a=prev[j%prev.length],b=next[j%next.length]
     const fan=k=>num>1?(k-(num-1)/2)*(num===3?35:48):0
     const x=a.x+(prev.length===1?fan(j):0),y=a.end,u=b.x+(next.length===1?fan(j):0),v=b.y
     const h=(y+v)/2
     const d=Math.min(12,Math.abs(x-u)/2,Math.max(0,(v-y)/2-10)),dir=Math.sign(u-x)
     const path=Math.abs(x-u)<1?'M '+x+' '+y+' V '+v:'M '+x+' '+y+' V '+(h-d)+' Q '+x+' '+h+' '+(x+dir*d)+' '+h+' H '+(u-dir*d)+' Q '+u+' '+h+' '+u+' '+(h+d)+' V '+v
     edges.push({r,j,path})
    }
   }
   setLines(edges)
  }
  const ro=new ResizeObserver(draw)
  ro.observe(el);for(const v of el.querySelectorAll('.unit,.level'))ro.observe(v)
  draw()
  return ()=>ro.disconnect()
 },[shape])
 return <div className="diagram" ref={host} data-rows={levels.length} data-pause={paused}>
 <svg className="railLinks" aria-hidden="true">{lines.map(({path,r,j})=>{
  if(!levels[r])return null
  const node=r===1?levels[0][j%levels[0].length]:levels[r][j%levels[r].length]
  if(!node||node.type==='blank')return null
  if(node.duplex)
    return <g key={r+'-'+j}><Wire path={path} mode="work"/><g transform="translate(-12 0)"><Wire path={path} mode="return"/></g></g>
  return <Wire key={r+'-'+j} path={path} mode={node.route??node.state} up={node.up} lane={node.lane} dim={faded(node)}/>
 })}</svg>
 {levels.map((list,k)=><div className="level" key={k} data-count={list.length}>{list.map(n=><Unit key={n.id||n.name} node={n} active={chosen===n} choose={()=>onPick(chosen===n?'':n.id||n.name)} dim={faded(n)}/>)}</div>)}
 </div>
}
export function Rail({all,setAll,toFull,model,paused,events,toolbar,status,extra,connected=true}){
 const [pick,select]=useState(''),[scope,setScope]=useState(false),[history,show]=useState(false)
 const node=model.levels.flat().find(n=>(n.id||n.name)===pick)
 useEffect(()=>{
  const esc=e=>{if(e.key==='Escape'){if(scope)setScope(false);else if(history)show(false);else if(pick)select('');}}
  window.addEventListener('keydown',esc)
  return()=>window.removeEventListener('keydown',esc)
 },[scope,history,pick])

 return <section className="rail" aria-label="智能体洞察侧边栏">
 {toolbar}
 <div className="railBody">
 <div className="obsBar">
 <button className="pick" onClick={()=>setScope(!scope)} aria-expanded={scope}>{all?'本机全部':'当前会话'}<IconChevronDown/></button>
 <span className="liveTag" data-connected={connected}><i/>{status}</span>
 {scope&&<><button aria-label="关闭范围选择" className="behind" onClick={()=>setScope(false)}/><div className="obsMenu">{['当前会话','本机全部'].map((title,i)=><button key={title} onClick={()=>{setAll(!!i);setScope(false);select('');show(false)}}><div>{title}<small>{i?'包括其他会话和独立插件':'仅当前会话及其协作分支'}</small></div>{all===!!i&&<IconCheck/>}</button>)}</div></>}
 </div>
 <div className="graphWrap">
 <MapView levels={model.levels} selected={pick} onPick={select} paused={paused}/>
 <div className="keyline"><span><i/>关联</span><span><i/>调用</span><span><i/>返回</span></div>
 </div>
 {extra&&<button className="outside" onClick={()=>select('outside')}><img src={images[extra.type]||inside} alt=""/><span>{extra.name}</span><span className="flowMini" data-stop={paused}/><IconCloud/>{extra.model}<small>{extra.note}</small></button>}
 <div className="log">
  {node||pick==='outside'&&extra?<div className="detail"><div><strong>{node?.name||extra.name}</strong><span>{node?.type==='dsh'?model.phase:node?label(node.state):'独立调用'}</span><Btn title="关闭详情" onClick={()=>select('')}><IconX/></Btn></div><p>{node?.text||extra?.text}</p></div>:<>
  <div className="loghead"><button onClick={()=>show(true)}>最近活动 <IconChevronRight/></button><button className="fullink" onClick={toFull}>完整视图 <IconArrowUpRight/></button></div>
  <div className="entries">{events.slice(0,2).map(({time,text},i)=><div key={i} title={text}><span>{text}</span><time>{time}</time></div>)}</div></>}
 </div>
 {history&&<div className="hist"><div className="loghead"><strong>最近活动</strong><Btn title="关闭活动" onClick={()=>show(false)}><IconX/></Btn></div>
 {events.map((e,i)=><p key={i}><time>{e.time}</time>{e.text}</p>)}</div>}
 </div>
 </section>
}
