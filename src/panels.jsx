import React,{useEffect,useState,useRef} from 'react'
import {IconEye,IconChevronRight,IconFolderOpen,IconTrash,IconFolderPlus,IconMapPin,IconX,IconCheck,IconPlugConnected,IconCloud,IconBrowser,IconAdjustmentsHorizontal,IconArrowUp,IconArrowBackUp} from '@tabler/icons-react'

import {IconStar,IconStarFilled,IconEyeOff,IconArrowRight,IconBrandGoogleFilled} from '@tabler/icons-react'
import {branch,previewLevel,visibility} from './tree.js'
import {names} from './services'
import {IconWorld,IconTerminal2,IconServer,IconChevronRight as Go} from '@tabler/icons-react'
import {channels} from './startup'
import {Channels} from './Inspector'
import folder from './art/folder.svg'
import deepseek from './art/cloud.svg'
import github from './art/brand-github.svg'
import mcp from './art/plug.svg'
const icons={mcp:IconPlugConnected,llm:IconCloud,browser:IconBrowser,web:IconWorld,shell:IconTerminal2,remote:IconServer}
function Card({id,rows,muted,manage,pulse,edit,demo,providers,models}){
 const Icon=icons[id],box=useRef()
 const shown=rows.filter(r=>!muted.includes(r.key||r.name))
 const tracked=id==='llm'?models:null
 const hot=pulse?.id===id?pulse.service:tracked?.keys().next().value
 useEffect(()=>{
   if(!hot)return
   const item=Array.from(box.current?.children||[]).find(el=>el.dataset.key===hot)
   if(item){
     const aside=box.current.closest('aside')
     const pos=aside.getBoundingClientRect(),rect=item.getBoundingClientRect()
     if(rect.bottom>pos.bottom||rect.top<pos.top)aside.scrollTop+=rect.top-pos.top-(pos.height-rect.height)/2
     if(rect.left<pos.left||rect.right>pos.right)aside.scrollLeft+=rect.left-pos.left-(pos.width-rect.width)/2
     box.current.scrollTo({left:item.offsetLeft+item.offsetWidth/2-box.current.clientWidth/2,top:item.offsetTop+item.offsetHeight/2-box.current.clientHeight/2,behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'instant':'smooth'})
   }
 },[hot,pulse?.key])
 return <section className={'card '+id} data-group={id}>
   <h2><button className="resourceHead" aria-label={(edit?'管理':'查看')+names[id]} title={(edit?'管理':'查看')+names[id]} onClick={()=>manage(id)}>
     <Icon/>{names[id]}<small>{demo?(demo==='file'&&id==='llm'?'本机截获':'示例'):rows.length?shown.length+'/'+rows.length:'详情'}</small>{edit?<IconAdjustmentsHorizontal/>:<Go/>}</button></h2>
   {shown.length?<div ref={box} className="brands" onWheel={e=>{if(e.currentTarget.scrollWidth>e.currentTarget.clientWidth&&Math.abs(e.deltaY)>Math.abs(e.deltaX))e.currentTarget.scrollLeft+=e.deltaY}}>
    {shown.map(r=>{
      const art=r.icon||(/deepseek/i.test(r.name)?deepseek:/^github$/i.test(r.name)?github:id==='mcp'?mcp:null)
      const key=r.key||r.name
      const label=[...new Set([r.source,r.title,r.name,r.status,r.provider,r.observed?'有调用记录':'',r.path].filter(Boolean))].join(' · ')
      const google=id==='llm'&&/google|gemini/i.test([r.provider,r.source,r.name].join(' '))
      return <button key={key} data-key={key} data-name={r.name} data-model-state={tracked?.get(key)?.state} title={label} className={(hot===key&&pulse?.id===id?'firing ':'')+(r.loaded?'loaded':'')} onClick={()=>manage(id,key)}>
        <span className="logo">{art?<img alt="" src={art}/>:google?<IconBrandGoogleFilled color="#4285f4"/>:<Icon/>}</span>
        <span>{r.display||r.name}</span><small>{r.source?r.source+' · ':''}{r.status}</small>
      </button>
    })}
   </div>:<button className="unavailable" onClick={()=>manage(id)}>{rows.length?'已全部隐藏':id==='llm'?window.parent===window?<span className="standalone"><IconCloud/>等待模型请求<small>完整型号清单在桌面端显示</small></span>:providers?.length?'已登记提供方 · 查看详情':'暂未取得型号':'暂无可确认的目标'}</button>}
 </section>
}
export function Cards({groups,muted,manage,pulse,edit,demo,ids,models}){
 const crowded=ids.length>3
 return <aside className={crowded?'extended':''} style={{'--total':ids.length}}>
   {ids.map(id=><Card key={id} id={id} edit={edit} demo={demo} providers={groups.providers} models={models} rows={groups[id]||[]} muted={muted[id]||[]} manage={manage} pulse={pulse}/>)}
   {!ids.length&&<span className="emptyGroup">已隐藏全部连接</span>}
 </aside>
}
function Picker({sys,join,workspaces}){
 const [path,set]=useState(''),[dirs,show]=useState([]),[msg,note]=useState('')
 const [advanced,expand]=useState(false),[query,filter]=useState('')
 const [quick,shortcuts]=useState([])
 const navigate=p=>{filter('');set(p)}
 useEffect(()=>{
   let dead=false
   ;(async()=>{
     const found=[]
     for await(const r of sys.children(sys.home,false)){
       if(r.dir&&!r.link&&['Downloads','Desktop','Documents'].includes(r.name))found.push(r.path)
       if(!r.dir&&!r.link)break
     }
     if(!dead)shortcuts(found)
   })().catch(()=>{})
   return ()=>{dead=true}
 },[sys])
 useEffect(()=>{
   if(!path)return
   let dead=false
   show([]);note('正在列出目录…')
   ;(async()=>{
     const list=[]
     for await(const r of sys.children(path,false)){
       if(r.dir&&!r.link&&!r.path.endsWith('/.dsh/sessions')&&!r.name.endsWith('.app'))list.push(r)
       if(!r.dir&&!r.link)break
     }
     if(!dead){show(list);note(list.length?'':'没有可加入的下级目录')}
   })().catch(()=>!dead&&note('目录不可访问'))
   return()=>{dead=true}
 },[path])
 const tucked=r=>r.name.startsWith('.')||['/System','/usr','/dev','/bin','/sbin','/private','/cores','/opt','/Library',sys.lib].includes(r.path)
 const list=dirs.filter(r=>advanced||!tucked(r)),hidden=dirs.length-list.length
 const locations=list.filter(r=>r.name.toLowerCase().includes(query.toLowerCase().trim()))
 const names={[sys.home]:'个人目录','/':'Macintosh HD','/Volumes':'已挂载的磁盘',[sys.home+'/Desktop']:'桌面',[sys.home+'/Documents']:'文稿',[sys.home+'/Downloads']:'下载'}
 const row=(p,label)=><div className="rootItem" key={p}>
    <button title={p} onClick={()=>navigate(p)}><img width="19" src={folder}/><span>{label||names[p]||p.split('/').pop()}</span><IconChevronRight/></button>
    {p!=='/'&&p!==sys.home&&p!=='/Volumes'&&<button title={'加入 '+(names[p]||p.split('/').pop())} onClick={()=>join([sys.authorize(p)])}><IconFolderPlus/></button>}
 </div>
 const quicks=[...new Set([...quick,sys.home,'/','/Volumes'])]
 const spaces=[...new Set(workspaces)].filter(p=>!quicks.includes(p))
 return <div className="picker">
   {!path?<>{!!spaces.length&&<><h3>Harness 工作区</h3>{spaces.map(p=>row(p))}</>}
      <h3>常用位置</h3>{quicks.slice(0,-2).map(p=>row(p))}
      <h3>磁盘与位置</h3>{row('/')}{row('/Volumes')}
   </>:<>
     <h3><button onClick={()=>navigate(path==='/'?'':path.slice(0,path.lastIndexOf('/'))||'/')} title="上一级"><IconArrowUp/>{path}</button></h3>
     <button className="homeLink" onClick={()=>navigate('')}>返回常用位置</button>
     {dirs.length>8&&<input className="findFiles" type="search" placeholder="筛选当前目录" aria-label="筛选当前目录" value={query} onChange={e=>filter(e.target.value)}/>}
     {msg?<p>{msg}</p>:<small>显示 {locations.length} / {dirs.length} 个目录{hidden?' · 已收起 '+hidden+' 个':''}</small>}
     {locations.map(r=>row(r.path,r.name))}
   </>}
   <label className="opt advanced"><input type="checkbox" checked={advanced} onChange={e=>expand(e.target.checked)}/>显示隐藏及系统目录</label>
   <p>仅列出可选目录，跳过链接、应用包和私人会话。点加号加入画布，Finder 拖入仅本页有效。</p>
 </div>
}
export function Drawer({protectedSet,g,sys,workspaces,close,join,remove,pick,locate,flip}){
 return <Panel title="加入目录" close={close} kind="sourceDrawer">
   {!!g.roots.D.length&&<><h3>已加入的目录 · {g.roots.D.length}</h3>
   {g.roots.D.map(id=>{
     const n=g.nodes[id],p=n.h.host||'',device=p.startsWith('/dev/')
     return <div key={id} className="rootItem sourceLine">
       <button title={p||n.name} onClick={()=>locate(id)}><IconMapPin/><span>{n.name}<small>{device?'系统设备目录 · '+p:p?'本机目录':'临时目录'}</small></span></button>
       <button className="sourceToggle" disabled={protectedSet.has(id)} aria-pressed={!n.hidden} title={(n.hidden?'显示 ':'隐藏 ')+n.name} onClick={()=>flip(id)}>{n.hidden?<IconEyeOff/>:<IconEye/>}{n.hidden?'已隐藏':'显示中'}</button>
       <button disabled={protectedSet.has(id)} title={'从画布移除 '+n.name} onClick={()=>remove(id)}><IconX/></button>
     </div>
   })}<p>隐藏和移除只影响画布，磁盘文件不变。</p></>}
   {window.showDirectoryPicker&&window.top===window&&<button className="choose" onClick={pick}><IconFolderOpen/>从 Finder 选择<IconChevronRight/></button>}
   {sys&&<Picker sys={sys} join={join} workspaces={workspaces}/>}
 </Panel>
}
export function Panel({title,children,close,kind=''}){
 return <section className={'drawer '+kind} onPointerDown={e=>e.stopPropagation()}>
   <div className="drawerHead"><strong>{title}</strong><button title="关闭" onClick={close}><IconX/></button></div>{children}
 </section>
}
export function FileOptions({reason,owner,protectedSet,starred,toggleStar,id,g,path,first,Symbol,loaded,apply,hide,skip,reveal,close,left}){
 const node=g.nodes[id]
 const [side]=useState(left?'fileOptions leftSide':'fileOptions')
 const [query,filter]=useState(''),[limit,extend]=useState(72)
 const [source,setSource]=useState(null),[result,setResult]=useState(null)
 const [initial]=useState(g)
 const from=source?.base===g?source.draft:g
 const needs=node.dir&&(!from.nodes[id].loaded||from.nodes[id].more&&(g===initial||source?.base===g))
 useEffect(()=>{
   if(!needs)return
   let cancelled=false
   previewLevel(from,id,first).then(draft=>{
     if(!cancelled)setResult({from,draft})
   }).catch(()=>{if(!cancelled)setResult({from,error:true})})
   return ()=>{cancelled=true}
 },[from,id,first,needs])
 const error=needs&&result?.from===from&&result.error
 const draft=needs?(result?.from===from?result.draft:null):from
 const kids=draft?.nodes[id].kids||[]
 const shown=new Set(kids.filter(k=>!draft.nodes[k].hidden))
 const matches=kids.filter(k=>draft.nodes[k].name.toLowerCase().includes(query.trim().toLowerCase()))
 const choose=selection=>apply(visibility(draft,id,new Set([...selection,...kids.filter(k=>protectedSet.has(k))])))
 const flip=k=>{
   const selection=new Set(shown)
   if(selection.has(k))selection.delete(k)
   else selection.add(k)
   choose(selection)
 }
 const partial=draft?.nodes[id].more
 return <Panel kind={side} close={close} title={<><Symbol n={node}/><span title={node.name}>{node.name}</span></>}>
   <p className="location" title={path}>{path}</p>
   <div className="lockLine"><small>{owner}</small><button className={starred?'gold':''} aria-pressed={starred} onClick={toggleStar}>{starred?<><IconStarFilled/>取消常用</>:<><IconStar/>设为常用</>}</button></div>
   {reason&&<small className="recommendation">{reason}</small>}
   {loaded&&<small className="loadedHint">Host 已加载</small>}
   {protectedSet.has(id)&&<small>常用保护中，清空时保留常用项。</small>}
   {node.dir&&(error?<p>无法列出此目录，原有显示设置已保留。</p>:!draft?<p>正在列出本层项目…</p>:<>
    <div className="choices">
      <strong aria-live="polite">显示 {shown.size} / {kids.length}{partial?'⁺':''}</strong>
      <button disabled={!kids.length||shown.size===kids.length&&node.open} onClick={()=>choose(new Set(kids))}>全选</button>
      <button disabled={!shown.size} title="仅隐藏本层项目，保留磁盘文件" onClick={()=>choose(new Set())}>清空</button>
    </div>
    {kids.length>10&&<input type="search" className="findFiles" placeholder="筛选本层文件" aria-label="筛选本层文件" value={query} onChange={e=>{filter(e.target.value);extend(72)}}/>}
    <div className="childrenList">
      {matches.slice(0,limit).map(k=>{
        const child=draft.nodes[k]
        return <button key={k} className="fileRow" disabled={protectedSet.has(k)} title={child.h?.host||child.name} aria-pressed={shown.has(k)} onClick={()=>flip(k)}>
          <Symbol n={child}/><span>{child.name}</span>{protectedSet.has(k)?<IconStarFilled className="gold"/>:shown.has(k)?<IconCheck/>:<IconEyeOff/>}
        </button>
      })}
      {!matches.length&&<p>{kids.length?'本层未找到匹配项目':'目录为空'}</p>}
      {matches.length>limit&&<button className="nextFiles" onClick={()=>extend(limit+72)}>显示更多</button>}
      {partial&&<button className="nextFiles" onClick={()=>setSource({base:g,draft})}>继续列出本层</button>}
    </div>
    {partial&&<small>全选、清空仅作用于已列出的 {kids.length} 项。</small>}
   </>)}
   <div className="fileActions">
    <button disabled={protectedSet.has(id)} onClick={hide} title="仅从画布隐藏，可在图层中恢复"><IconEyeOff/>{node.dir?'隐藏整支':'隐藏'}</button>
    {node.dir&&<button onClick={()=>skip(draft)} disabled={starred||!shown.size} title="保留下级和真实路径，可在图层中恢复">只隐藏本级</button>}
    {node.dir&&<button onClick={reveal} disabled={!!kids.length&&!shown.size}>查看分支<IconArrowRight/></button>}
   </div>
 </Panel>
}
export function Options({showPlugins,protectedSet,id,g,groups,muted,mute,flip,restore,close,manage}){
 const items=groups[id],roots=Object.values(g.roots).flat()
 const skipped=Object.values(g.nodes).filter(n=>n.skipLevel)
 const hidden=Object.values(g.nodes).filter(n=>n.hidden&&!roots.includes(n.id))
 const [query,filter]=useState('')
 const row=n=>{
   const path=n.h?.host||branch(g,n.id).map(b=>b.name).join(' / ')
   const parent=path.slice(0,path.lastIndexOf('/')).trim().split('/').pop()
   return <button key={n.id} className="item layerRow" title={path} disabled={protectedSet.has(n.id)&&!n.hidden} aria-pressed={!n.hidden} onClick={()=>flip(n.id)}>
     {n.hidden?<IconEyeOff/>:<IconCheck/>}<span>{n.name}</span>
     {!roots.includes(n.id)&&<small>{parent}</small>}
   </button>
 }
 return <Panel title={items?names[id]:'图层'} close={close}>
   {items?<><p>勾选要显示的项目。只影响本页显示。</p>

     {items.map(r=><button className="item" key={r.key||r.name} title={[r.source,r.provider,r.name,r.status].filter(Boolean).join(' · ')} onClick={()=>mute(id,r.key||r.name)}>{!(muted[id]||[]).includes(r.key||r.name)&&<IconCheck/>}<span>{r.display||r.name}</span><small>{[r.source,r.status].filter(Boolean).join(' · ')}</small></button>)}
     {id==='llm'&&!!groups.providers?.length&&<><h3>模型提供方</h3>{groups.providers.map(p=><div className="providerRow" key={p.id} title={p.id}><span>{p.name}</span><small>{p.kind}</small></div>)}</>}
     {!items.length&&<p>暂无可核实的目标。</p>}<p>{channels[id][2]}</p>
     <button className="choose" onClick={()=>manage('layers')}>管理调用与连接<IconChevronRight/></button></>:
     <>{showPlugins}{!!skipped.length&&<><h3>只隐藏本级 · {skipped.length}</h3>
       {skipped.map(n=><button className="item layerRow" key={n.id} title={n.h?.host||branch(g,n.id).map(b=>b.name).join(' / ')} onClick={()=>restore(n.id)}>
        <IconEyeOff/><span>{n.name}</span><small>恢复本级</small></button>)}</>}

     <Channels g={g} manage={manage} flip={flip}/><h3>一级分支</h3>
     {roots.filter(k=>!g.nodes[k].adapter&&!g.nodes[k].skipLevel).map(k=>row(g.nodes[k]))}
     {!!hidden.length&&<><h3>已隐藏的子项 · {hidden.length}</h3>
       {(hidden.length>10||query)&&<input className="findFiles" type="search" aria-label="筛选隐藏项" placeholder="筛选隐藏项" value={query} onChange={e=>filter(e.target.value)}/>}
       {hidden.filter(n=>n.name.toLowerCase().includes(query.toLowerCase())).map(row)}</>}
     </>}
 </Panel>
}
