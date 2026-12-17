import React,{useLayoutEffect,useRef} from 'react'
import {IconUsers,IconTerminal2,IconX,IconChevronRight,IconStar,IconStarFilled,IconFileCheck,IconCloud,IconPlugConnected,IconDeviceDesktop,IconCheck,IconMessageCircle} from '@tabler/icons-react'
import {channels} from './startup.js'
import {names} from './services.js'
import {scenarios} from './demos.js'
import {clock,summary} from './observations.js'

export function Modal({title,children,close}){
 const ref=useRef()
 useLayoutEffect(()=>{
   const el=ref.current
   el.showModal()
   return ()=>el.close()
 },[])
 return <dialog className="inspector" ref={ref} aria-label={title}
   onCancel={e=>{e.preventDefault();close()}}
   onClick={e=>{if(e.target===ref.current)close()}}>
   <article><div className="modalHead"><h3>{title}</h3><button aria-label="关闭" onClick={close}><IconX/></button></div>
   <div className="modalContent">{children}</div></article>
 </dialog>
}
export function ChooseDemo({close,start}){
 const icons={plugins:IconPlugConnected,team:IconUsers,background:IconTerminal2,cycle:IconMessageCircle,file:IconFileCheck,model:IconCloud,mcp:IconPlugConnected,desktop:IconDeviceDesktop}
 return <Modal title="运行演示" close={close}>
  {Object.entries(scenarios).map(([k,[title,kind,text]])=>{
    const Icon=icons[k]
    return <button key={k} className="scenario" onClick={()=>start(k)}>
      <Icon/><span><b>{title}</b><small>{text}</small></span><em className={k==='file'?'real':''}>{kind}</em><IconChevronRight/>
    </button>
  })}
  <p>演示不会访问你的文档、调用外部服务或计入使用统计。</p>
 </Modal>
}
export function NodeInfo({toggle,extra,source,node,reason,starred,path,owner,loaded,close}){
 return <Modal title={node.name} close={close}>
   <small>{owner}{source&&' · '+source}</small>
   {extra&&<><h4>{extra[0]}</h4><p>{extra[1]}</p><h4>缺少这项能力时</h4><p>{extra[2]}</p></>}
   {node.h?.config&&<><h4>桌面配置</h4><p>{node.name==='package.json'?'声明桌面组合包及依赖，决定启动时装配哪些插件。':node.name==='cordis.patch.yml'?'自定义调整层。缺少它时，组装过程跳过这些调整。':'桌面配置的根入口。组合包和自定义调整在其上叠加。'}</p></>}
   {source&&<p>该插件由 desktop 配置额外安装。画布显隐不会影响它的加载。</p>}
   {reason&&!node.h?.config&&<><h4 className="reason">{starred?<IconStarFilled/>:<IconStar/>}系统推荐</h4><p>{reason}</p></>}
   {node.pkg&&<p>{loaded?'Host 已加载此模块。':'未取得此模块的加载记录。'}</p>}
   {toggle?<div className="quickStar"><button aria-pressed={starred} onClick={toggle}>{starred?<><IconStarFilled/>已设为常用 · 取消</>:<><IconStar/>设为常用</>}</button><small>{starred?'批量隐藏时会保留此项。':'设为常用后，画布会保留此项并显示金色星标。'}</small></div>:starred&&<p className="gold">已设为我的常用</p>}
   {node.sub&&<p>{node.sub}</p>}
   {path&&<div className="pathBlock">{path}</div>}
   {node.dir&&<p>需要展开目录或更改显示内容时，请进入「编辑显示」。</p>}
 </Modal>
}
export function ResourceInfo({openArchitecture,id,groups,focus,close,demo}){
 const rows=groups[id]||[]
 const selected=focus?rows.filter(r=>(r.key||r.name)===focus):rows
 return <Modal title={names[id]} close={close}>
   {openArchitecture&&<button className="archJump" onClick={openArchitecture}>查看架构与依赖<IconChevronRight/></button>}
   <p>{demo?(demo==='file'?'隔离实测仅在本机截获请求。剪映和浏览器作为示意，未参与读取。':'以下为模拟示例，没有调用实际服务。'):channels[id][2]}</p>
   {selected.map(r=><div key={r.key||r.name} className="listRow">
     <span>{r.display||r.name}{r.source&&<small>　{r.source}</small>}</span>
     <small>{r.status}{r.observed?' · 有调用记录':''}</small></div>)}
   {!selected.length&&<p>暂未取得可核实的目标。</p>}
   {id==='llm'&&!demo&&<><p>可选型号来自桌面选择器。独立浏览器页只显示可以核实的默认选择与实际请求记录。</p>
    {groups.providers?.map(p=><div className="listRow" key={p.id}><span>{p.name}</span><small>{p.kind}</small></div>)}</>}
 </Modal>
}
export function ActivityInfo({info,feed,demo,close}){
 const simulated=demo&&demo!=='file'
 return <Modal title={simulated?'示例步骤':demo?'隔离实测依据':'本机观察依据'} close={close}>
   <p>{simulated?'模拟示例 · 未执行相关操作':demo?'本机临时目录 · 未联网':feed.status+(feed.pid?' · PID '+feed.pid:'')}</p>
   {info.target&&!simulated&&<p>{clock(info.target.time)} · {info.target.type} · {summary(info,!!demo)}</p>}
   <p>{info.text}</p>
   {info.all.map(f=><p key={f.key}>{f.tool} · {f.path} {info.sourceFiles.includes(f)?'· 请求已引用':''}</p>)}
   {!demo&&<p>这里只能核对本机事件，不能确认远端是否已收到请求。</p>}
 </Modal>
}
export function Channels({g,flip,manage}){
 return <div className="channelList"><h3>调用与连接</h3>
   {g.roots.R.map(k=><div className="channelRow" key={k}>
    <button aria-pressed={!g.nodes[k].hidden} onClick={()=>flip(k)}>{!g.nodes[k].hidden?<IconCheck/>:<i/>}{names[k]}</button>
    <button title={'管理'+names[k]} onClick={()=>manage(k)}>管理<IconChevronRight/></button>
   </div>)}
   <p>勾选后在画布和资源栏显示。这里只改变观察范围，不启用或安装服务。</p>
 </div>
}
