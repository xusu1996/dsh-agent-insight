import React,{useState} from 'react'
import {IconChevronRight,IconStack2,IconCheck,IconEyeOff,IconStarFilled,IconArrowLeft} from '@tabler/icons-react'
import {moduleState,origin} from './architecture.js'
export {Architecture} from './Explorer.jsx'

export function ModuleList({items,change,busy,stats}){
 const [open,set]=useState(false)
 const shown=items.filter(i=>i.shown),hideable=shown.filter(i=>!i.protected)
 const available=items.filter(i=>i.installed&&!i.shown)
 return <div className="pluginPicker">
  <button className="groupTitle" aria-expanded={open} onClick={()=>set(!open)}><IconStack2/>用户插件 <small>{shown.length} / {items.length}</small><IconChevronRight/></button>
  <div className="groupActions"><button disabled={busy||!available.length} onClick={()=>change(available,true)}>显示全部</button><button disabled={busy||!hideable.length} onClick={()=>change(hideable,false)}>隐藏全部</button></div>
  {open&&items.map(e=><button key={e.id} className="extRow" title={e.name} disabled={busy||e.protected||!e.installed} aria-pressed={e.shown} onClick={()=>change([e],!e.shown)}>
    {e.protected?<IconStarFilled className="gold"/>:e.shown?<IconCheck/>:<IconEyeOff/>}
    <span>{e.name}<small>{origin(e)} · {e.installed?moduleState(stats,e.name):'未找到安装目录'}</small></span>
  </button>)}
  {!items.length&&<p>暂未取得安装清单</p>}
  {shown.some(i=>i.protected)&&<small>隐藏全部时保留已设为常用的插件。</small>}
 </div>
}
