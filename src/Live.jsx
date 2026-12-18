import {IconPuzzle} from '@tabler/icons-react'
import {PluginWires,PluginLinks} from './PluginFlow.jsx'
import {withSources,summaryFor,pluginPlan,outcome,describeCall} from './pluginActivity.js'
import {useActivity,Partners,Stream,StudyBar} from './Cooperation.jsx'
import {keys,readPreferences,unresolvedLayout} from './preferences.js'
import {Choice} from './Choice.jsx'
import {lesson} from './lesson'
import {Architecture,ModuleList} from './Insight.jsx'
import {identify,primaryRole,fullName,core,isAudited,support,origin} from './architecture.js'
import owl from './art/inside.svg'
import {byFull,selectedAbility} from './relations.js'
import {IconHierarchy2} from '@tabler/icons-react'
import {useState,useRef,useMemo,useLayoutEffect,useEffect} from 'react'
import React from 'react'
import {IconEye,IconFocus2,IconMaximize,IconAdjustmentsHorizontal,IconArrowBackUp,IconArrowForwardUp,IconFolderPlus,IconMinus,IconPlus,IconChevronRight,IconPlugConnected,IconApi,IconDeviceDesktop,IconServer,IconMessageCircle,IconPlayerPlay,IconPlayerPause,IconFileText,IconBrandTypescript,IconFileTypeJs,IconFileCode,IconMapPin,IconPhoto,IconChevronDown,IconStack2,IconCheck,IconPlayerTrackNext,IconPlayerTrackPrev} from '@tabler/icons-react'
import {IconDots,IconPhotoDown,IconServer2,IconWorld,IconTerminal2,IconRestore,IconPlayerPlayFilled} from '@tabler/icons-react'
import {Share} from './Share.jsx'
import {captureMap} from './painter.js'
import {Details,Favorites,Metrics,SummaryPanel,Scope} from './Details.jsx'
import {Panel} from './panels.jsx'
import {IconStarFilled,IconStar} from '@tabler/icons-react'
import {protectedIds,blocked,ownership,updateUsage} from './protection.js'
import {summarize} from './inventory.js'
import {version as pluginVersion} from '../package.json'
import {pluginArt,empty,system,prefs,save,activity} from './catalogue.js'
import {services} from './services.js'
import {modelKey} from './models.js'
import {useDesktop} from './desktop.js'
import {Drawer,Options,FileOptions,Cards} from './panels.jsx'
import {observe,useFeed} from './observe.js'
import {transmission} from './signals.js'
import {proofEvents} from './observations.js'
import {addSource,removeSource,reorder,toggle,branch,peers,visibility,skipLevel} from './tree.js'
import {layout,camera,wire,snap} from './layout.js'
import folder from './art/folder.svg'
import app from './art/cpu.svg'
import finder from './art/device-desktop.svg'
import md from './art/markdown.svg'
import {recommendations,initialMap,viewPreference} from './startup.js'
import {Modal,ChooseDemo,ResourceInfo,NodeInfo,ActivityInfo} from './Inspector.jsx'
import {Connection} from './Flow.jsx'
import {simulation,scenarios,demoGroups} from './demos.js'
import {names} from './services.js'
const isolated=empty()
isolated.roots.D=['test']
isolated.nodes.test={id:'test',name:'临时目录',sub:'隔离实测',folder:true,loaded:true,open:true,kids:['read','control']}
isolated.nodes.read={id:'read',name:'读我.md',kids:[],path:'临时目录/读我.md'}
isolated.nodes.control={id:'control',name:'备忘.md',kids:[],sub:'未见读取',path:'临时目录/备忘.md'}
const adapters={mcp:IconPlugConnected,llm:IconApi,browser:IconDeviceDesktop,web:IconWorld,remote:IconServer2,shell:IconTerminal2}
const showcase=empty()
const pluginShowcase=withSources(showcase,['dsh-symbol-engine','dsh-cognitive-bill'],pluginArt)
function workspaceHint(g){
  if(g.roots.D.some(k=>!g.nodes[k].hidden))return g
  const id='workspaceHint'
  return {...g,roots:{...g.roots,D:[id]},nodes:{...g.nodes,[id]:{id,name:'工作区',folder:true,sub:'等待文件活动',kids:[],event:true}}}
}
function Btn({title,children,...rest}){
  return <button aria-label={title} title={title} type="button" {...rest}>{children}</button>
}
function Symbol({n}){
  if(n.icon)return <img src={n.icon} alt=""/>
  if(n.source)return <IconPuzzle/>
  if(n.adapter){const A=adapters[n.id];return <A size={26}/>}
  if(n.dir||n.folder)return <img src={folder} alt=""/>
  if(n.name.endsWith('.md'))return <img src={md} alt=""/>
  const Icon=({js:IconFileTypeJs,ts:IconBrandTypescript,json:IconFileCode,png:IconPhoto,jpg:IconPhoto})[n.name.split('.').pop()]||IconFileText
  return <Icon size={32}/>
}
function Chip({study,appIcon,pulse,phase,version,kernel,open,stats,online}){
  return <button className={'chip'+(pulse?' active':'')} aria-label="运行环境与架构洞察" onClick={open} type="button">
    <svg preserveAspectRatio="none" viewBox="-132 -93 264 186" className="pins">{[-1,1].map(k=><g key={k}>{[-3,-2,-1,0,1,2,3].map(j=><path key={j} d={`M ${j*25} ${k*83} v${k*6} M ${k*122} ${j*19} h${k*6}`}/>)}</g>)}</svg>
    <img src={appIcon||app} alt=""/>
    {study?.active?<><strong className="mainAgent">主智能体</strong>
     <span className="phase">{study.phase}</span>
     {study.command==='work'&&study.hiddenShell&&<i className="insidePath" aria-label="命令行运行中"/>}
     <div className="chipMeta">DSH · v{version} <i/> <span>架构洞察</span> <IconChevronRight/></div>
    </>:<><strong>{version?'DSH · v'+version:'DeepSeek Harness'}</strong>
    <span className="phase">{phase}</span>
    <div className="pair"><span><IconStack2/>{kernel?'Cordis '+kernel:'插件框架'}</span><i className={pulse?.id==='ui'?'passing':''}/><span><IconServer/>{online?'本机 Host':'Host 待连接'}</span></div>
    {stats&&<div className="chipMeta">{stats.total} 个已加载模块 · 架构洞察 <IconChevronRight/></div>}</>}
  </button>
}
function Wires({edges,active,reverse,pulse,paused}){
  const still=paused||window.matchMedia('(prefers-reduced-motion: reduce)').matches
  const external=!!pulse?.service
  const segment=(pulse?.ms||1000)/(active.length+Number(external)||1)
  return <svg className="wires" width="1" height="1" overflow="visible">
    {edges.map(e=><g key={e.id} className={e.root?'rootline':'tree'}>
      <path className={e.via.length?'through':undefined} d={wire(e.points)}/>
      {e.points.filter((_,i)=>i===0||i===3).map(([x,y],i)=><circle key={i} cx={x} cy={y} r={2.4}/>)}
    </g>)}
    {pulse&&edges.filter(e=>active.includes(e.id)).map(e=>{
      const path=wire(reverse?[...e.points].reverse():e.points)
      const index=active.indexOf(e.id)
      const delay=(reverse?active.length-1-index+Number(external):index)*segment
      return <g className="liveWire" key={pulse.key+':'+reverse+':'+e.id+':'+still}>
        <path d={path}/>{!still&&<circle r="4.6" visibility="hidden">
          <set attributeName="visibility" to="visible" begin={delay+'ms'} dur={segment+'ms'}/>
          <animateMotion path={path} begin={delay+'ms'} dur={segment+'ms'}/>
        </circle>}
      </g>
    })}
  </svg>
}
function pathTitle(g,id){
  const n=g.nodes[id]
  return n?.h?.host||n?.path||branch(g,id).map(b=>b.name).join(' / ')
}
export function Live(){
  const feed=useFeed()
  const desktop=useDesktop()
  const [appIcon,setAppIcon]=useState(null)
  const appPath=feed.roots?.find(r=>r.art==='dsh')?.path
  useEffect(()=>{
    if(!appPath)return
    let live=true
    observe({op:'icons',paths:[appPath]}).then(icons=>{
      if(live&&icons[appPath])setAppIcon('data:image/png;base64,'+icons[appPath])
    }).catch(()=>{})
    return ()=>{live=false}
  },[appPath])
  const [share,setShare]=useState(null)
  const [stars,mark]=useState([]),[parked,setParked]=useState([])
  const [selectedResource,resource]=useState('')
  const [preference,prefer]=useState(viewPreference)
  const [usage,setUsage]=useState(()=>readPreferences('usage'))
  const [base,setG]=useState(empty),[edit,setEdit]=useState(false),[drawer,setDrawer]=useState(false)
  const [muted,setMuted]=useState(()=>prefs().muted||{}),[pin,setPin]=useState(()=>prefs().pin||'')
  const [panel,inspect]=useState(''),[apps,setApps]=useState([]),[ready,loaded]=useState(false)
  const [test,setTest]=useState(null),[step,seek]=useState(0),[playing,run]=useState(false)
  const [note,setNote]=useState('')
  const rootKey=JSON.stringify(feed.roots||[])
  const sys=useMemo(()=>feed.roots?system(feed.roots):null,[rootKey])
  const unresolved=useRef(null)
  const reasons=useMemo(()=>sys?recommendations(sys):{},[sys])
  useEffect(()=>{
    if(!sys)return
    let stop=false
    const prev=prefs()
    sys.seed(prev).then(({g,errors})=>{
      if(stop)return
      unresolved.current=unresolvedLayout(prev,g.nodes,errors)
      setG(g);mark((prev.stars||[]).filter(id=>g.nodes[id]&&!blocked(g,[id])))
      setParked((prev.parked||[]).filter(id=>g.nodes[id]))
      loaded(true)
      if(errors||unresolved.current)tell('部分目录不可用，已保留原有设置。')
    }).catch(()=>{if(!stop)tell('目录初始化失败，请刷新重试。')})
    sys.browsers().then(rows=>{if(!stop)setApps(rows)}).catch(()=>{})
    return()=>{stop=true}
  },[sys])
  useEffect(()=>{if(ready&&!save(base,muted,pin,stars,parked,unresolved.current))tell('此窗口无法保存布局')},[ready,base,muted,pin,stars,parked])
  const protectedSet=useMemo(()=>protectedIds(base,stars),[base,stars])
  const day=new Date(feed.now||Date.now()).toDateString()
  useEffect(()=>{
    if(ready&&feed.online)setUsage(old=>updateUsage(old,base,feed))
  },[ready,base,day,feed.online,feed.boot,feed.rows.at(-1)?.key])
  useEffect(()=>{if(ready)try{localStorage.setItem(keys.usage,JSON.stringify(usage))}catch{tell('使用统计暂时无法保存')}},[usage,ready])
  const demo=test?.kind,proof=demo==='file',teach=demo==='cycle'
  const ticks=test?.rows.length||0
  const demoAt=useMemo(()=>performance.now(),[test,step,playing])
  useEffect(()=>{
    if(!test||!playing)return
    const t=setTimeout(()=>step>=ticks-1?run(false):seek(step+1),test.rows[step].ms||(teach?3300:2050))
    return()=>clearTimeout(t)
  },[test,step,playing,ticks])
  const study=useActivity(feed,ready&&!edit&&!test,!!(panel||share))
  const showing=study.active,simulated=study.preview&&showing
  const target=simulated?null:test?test.rows[step]:feed.event
  const pluginDemo=demo==='plugins'
  const calls=pluginDemo?target.calls:study.fresh&&!test&&feed.plugins?feed.plugins.filter(r=>!feed.scope||r.session===feed.scope):[]
  const calling=calls.length>0
  const modelSummary=calling?summaryFor(calls):null
  const sourceKey=JSON.stringify([...new Set(calls.map(r=>r.plugin))])
  const transmissionInfo=useMemo(()=>transmission(test?.rows||feed.rows,target,proof),[test,feed.rows,target,proof])
  const {info,flow,target:route,reverse:back}=transmissionInfo
  const detail=test&&!proof?{...info,label:target.phase,text:target.text}:info
  const filesKey=JSON.stringify(detail.files.map(f=>[f.key,f.path]))
  const overlay=useMemo(()=>test?{g:teach?base:proof?isolated:pluginDemo?pluginShowcase:showcase,id:'read'}:edit?{g:base}:activity(base,detail,base.nodes[pin]),[base,test,edit,filesKey,pin])
  const g=useMemo(()=>{
    if(!simulated){
      if(edit||test||!ready)return overlay.g
      const graph=workspaceHint(overlay.g)
      return sourceKey==='[]'?graph:withSources(graph,JSON.parse(sourceKey),pluginArt)
    }
    const sample=empty()
    sample.roots.R=['mcp','web','llm','shell','browser']
    for(const id of sample.roots.R)sample.nodes[id].hidden=false
    return {...base,roots:{...base.roots,R:sample.roots.R},nodes:{...base.nodes,...sample.nodes}}
  },[overlay.g,edit,test,ready,simulated,base,sourceKey])
  const registrations=useMemo(()=>new Set((!test||teach)&&feed.online?feed.inventory?.plugins?.filter(p=>p.phase==='active').map(p=>p.module):[]),[feed.inventory,feed.online,test])
  const resources=useMemo(()=>services(feed,apps,desktop),[feed.rows,feed.online,feed.inventory,feed.scope,feed.plugins,apps,desktop])
  const stats=summarize(feed,resources,desktop)
  const groups=simulated?{...demoGroups(study.scene,apps),shell:[{name:'bash',status:'示例'}],web:[{name:'网页搜索',status:'示例'}]}:
    test?demoGroups(demo,apps):{...resources}
  if(showing&&!simulated&&study.hot('shell')){
    // The matching call may already have left the 160-event buffer.
    groups.shell=[{name:'bash',status:'运行中'},...groups.shell.filter(r=>r.name!=='bash')]
  }
  const displayed=g.roots.R.filter(k=>!g.nodes[k].hidden&&(!test||groups[k]))
  const scopes=[...new Set([feed.scope,...(feed.activity?.shell||[]).map(r=>r.owner),...(feed.activity?.children||[]).flatMap(r=>[r.parent,r.id]),...feed.rows.map(r=>r.session).reverse()].filter(Boolean))]
  const workspaces=feed.online?feed.inventory?.resources?.workspaces||[]:[]
  const reverse=back||flow==='read'||flow==='back'||!!(test&&target.inbound)
  const fileStep=flow==='read'||flow==='write'||(proof&&flow==='toTool'&&info.paths.includes('-notes'))
  const chatStep=flow==='ui'||flow==='back'||(proof&&flow==='ret'&&!target.failed)
  const terminal=fileStep?overlay.id:flow==='cu'?'browser':names[flow]?flow:chatStep?'ui':null
  const destination=terminal==='llm'?(test?groups.llm[0].key:target.model?modelKey(target.provider,target.model):null):
    terminal==='browser'?(demo==='desktop'?'Chrome':null):route?.name
  const covered=showing&&(simulated||study.hot(terminal)||(study.command&&terminal==='shell')||study.branches.some(b=>b.child===target?.session&&['web','mcp','browser'].includes(terminal)))
  const pulse=!pluginDemo&&!covered&&(test||feed.signal)&&!edit&&terminal?{id:terminal,key:target.key,service:destination,
    failed:!!target.failed,at:test?demoAt:feed.signal.at,ms:test?1550:Math.max(230,feed.signal.ms-45)}:null
  const link=pulse?.service&&displayed.includes(terminal)&&!(test?[]:muted[terminal]||[]).includes(destination)
    ?{...pulse,ms:pulse.ms/2,at:pulse.at+(reverse?0:pulse.ms/2)}:null
  const phase=test?detail.label:calling?modelSummary.phase:feed.online?detail.label:'等待 Host'
  const [size,setSize]=useState([1040,780]),[mode,setMode]=useState(viewPreference),[custom,move]=useState(null)
  const [highlight,select]=useState(''),[hover,over]=useState(''),[drag,setDrag]=useState(null),[drop,setDrop]=useState(false)
  const [busy,setBusy]=useState(false)
  const area=useRef(null),viewport=useRef(null),action=useRef(null),undo=useRef([]),redo=useRef([]),timeout=useRef(),skipped=useRef(false)
  const lock=useRef(false)
  const partners=showing?study.branches.length:0
  const lanes=partners+(partners%2&&study.command?1:0)
  const stacked=pluginDemo&&size[0]<560&&size[1]>375
  const boxes=useMemo(()=>{
    if(!stacked)return layout(g,lanes)
    return layout({...g,roots:{U:g.roots.L,L:[],R:[],D:['llm']}},0,212)
  },[g,lanes,stacked])
  const plan=pluginPlan(g,boxes,calls,test?[]:muted.llm)
  const active=pulse?branch(g,pulse.id).filter(n=>boxes.index[n.id]).map(n=>n.id):[]
  const preview=useMemo(()=>drag?.target&&drag.target!==drag.id
    ? layout(reorder(g,drag.id,drag.target)):boxes,[g,boxes,drag?.id,drag?.target])
  const extensions=identify(g,sys,feed.inventory?.extensions,protectedSet,boxes)
  const [width,height]=size
  // In focus mode allow for the label above the first row and the edge fade.
  const frame=teach&&mode==='focus'?{...boxes.bounds,minY:boxes.bounds.minY-40}:boxes.bounds
  const auto=camera(frame,width,height,mode,edit)
  const scale=Math.max(.12,Math.min(mode==='fit'?1.04:1.25,(width-42)/(frame.maxX-frame.minX),(height-104)/(frame.maxY-frame.minY)))
  const tight=!calling&&partners<=2&&width<580&&mode==='focus'
  const portrait=tight&&width<498&&height>278&&(simulated||(!partners&&displayed.includes("shell"))||(partners===2&&!study.command&&study.outputs.every(t=>["web","shell"].includes(t.id))))
  const verticalZ=Math.min(1.15,(width-20)/343,(height-80)/356)
  const studyCam=portrait?{x:0,y:119+17/verticalZ,z:verticalZ}:tight?{x:168,y:9,z:Math.max(.17,Math.min((width-28)/630,(height-76)/301))}:{x:(frame.maxX+frame.minX)/2,y:(frame.minY+frame.maxY)/2+12/scale,z:Math.max(.12,scale*(mode==='fit'?.91:1))}
  const zoomTeam=showing&&(partners||simulated||portrait)
  const cam=custom||(stacked?{x:0,y:0,z:Math.min(1.2,(width-52)/263,(height-96)/510)}:zoomTeam?studyCam:auto)
  const sx=x=>width/2+(x-cam.x)*cam.z,sy=y=>height/2+(y-cam.y)*cam.z
  const world=(x,y)=>[(x-width/2)/cam.z+cam.x,(y-height/2)/cam.z+cam.y]
  const pt=e=>{const r=area.current.getBoundingClientRect();return [e.clientX-r.left,e.clientY-r.top]}
  function tell(text,ms=3000){
    clearTimeout(timeout.current);setNote(text);timeout.current=setTimeout(()=>setNote(''),ms)
  }
  function view(which){setMode(which);move(null)}
  function storeView(which){
    prefer(which)
    try{localStorage.setItem(keys.view,which)}catch{tell('此窗口无法保存视角偏好。')}
  }
  function chooseView(which){
    if(!edit&&!test&&!simulated)storeView(which)
    view(which)
  }
  function show(id){
    const b=boxes.index[id]
    if(b){move({x:b.x,y:b.y,z:Math.max(cam.z,1)});select(id);setDrawer(false)}
  }
  function toggleStar(id){
    const n=base.nodes[id]
    if(!n||lock.current||test)return
    const on=stars.includes(id)
    if(!on&&blocked(base,[id])){
      const next=visibility(base,id,true,true)
      next.nodes[id].skipLevel=false
      if(!record(next,id))return
    }
    setParked(parked.filter(k=>k!==id))
    mark(on?stars.filter(k=>k!==id):[...stars,id])
    tell(on?'已取消常用 · '+n.name:'已保护 '+n.name+(n.h?.host?'，取消常用后可隐藏。':'，仅本次打开有效。'))
  }
  function allowed(next){
    if(!blocked(next,stars))return true
    tell('分支内有常用项，请先在「常用」中取消保护。')
    return false
  }
  function remember(){
    return {graph:base,muted,pin,preference,stars,parked,mode}
  }
  function push(){
    undo.current=[...undo.current.slice(-34),remember()];redo.current=[]
  }
  function record(next,id=''){
    if(!allowed(next))return false
    if(base!==next){push();setG(next)}
    if(next!==base&&(!custom||edit)){
      const before=layout(base).index,after=layout(next).items
      if(after.some(b=>!before[b.id]&&(sx(b.x)-b.w*cam.z/2<16||sx(b.x)+b.w*cam.z/2>width-16||sy(b.y)-43*cam.z<55||sy(b.y)+43*cam.z>height-55)))view('fit')
    }
    select(id);over('');return true
  }
  function history(back){
    if(lock.current)return
    const from=back?undo:redo,to=back?redo:undo
    if(!from.current.length)return
    const prev=from.current.at(-1)
    if(!prev.reset&&!allowed(prev.graph))return
    if(prev.reset&&stars.some(k=>!prev.stars.includes(k)&&!prev.parked.includes(k))){
      tell('恢复后新增了常用项，请先取消该星标再撤销。');return
    }
    const inverse=remember()
    inverse.reset=prev.reset
    to.current.push(inverse);from.current.pop()
    setG(prev.graph);setMuted(prev.muted);setPin(prev.pin)
    if(prev.reset){
      storeView(prev.preference);mark(prev.stars);setParked(prev.parked)
    }
    inspect('');select('');over('');setDrawer(false);view(prev.mode)
    tell(back?'已撤销':'已重做',1300)
  }
  async function guard(f){
    if(lock.current)return
    lock.current=true;setBusy(true)
    try{await f()}catch(e){
      if(e.name!=='AbortError')tell(e instanceof DOMException?'无法访问这个目录，原布局已保留。':e.message,4400)
    }finally{setBusy(false);lock.current=false}
  }
  function join(handles){
    setDrawer(false);setDrop(false);inspect('')
    return guard(async()=>{
      const list=(await Promise.all(handles)).filter(h=>h?.kind==='directory')
      if(!list.length)throw Error('请用 Chrome 将 Finder 文件夹拖入画布。')
      let next=base,id,msg
      for(const h of list){
        const result=await addSource(next,h)
        next=result.g;id=result.id
        const title='「'+h.name+'」'
        msg={above:title+'已归并 '+result.merged.length+' 个目录，原分支已保留',same:title+'已在图中，未重复添加',new:title+'已加入画布',inside:title+'已按实际路径归入现有目录'}[result.type]
      }
      if(id&&blocked(next,[id]))next=visibility(next,id,true,true)
      if(!record(next,id))return
      view('fit');tell(list.length>1?'已核对 '+list.length+' 个目录，当前有 '+next.roots.D.length+' 个目录':msg,4000)
    })
  }
  function pick(){
    if(!window.showDirectoryPicker)return tell('当前浏览器不支持目录身份核对，请用 Chrome 打开。',4400)
    join([window.showDirectoryPicker({mode:'read'})])
  }
  function onDrop(e){
    e.preventDefault();setDrop(false);if(!edit||test||!ready||busy)return
    const items=Array.from(e.dataTransfer.items).filter(a=>a.kind==='file')
    if(items.some(a=>!a.getAsFileSystemHandle))return tell('无法核实目录层级，请用 Chrome 拖入目录。')
    join(items.map(a=>a.getAsFileSystemHandle()))
  }
  function activate(id,more=false){
    if(skipped.current)return
    const n=g.nodes[id]
    if(!edit){panelFor(id);return}
    if(n.adapter){inspect(id);return}
    if(!n.dir){select(id);inspect(id);return}
    if(!more&&n.open&&n.kids.some(k=>protectedSet.has(k))){tell('分支内有常用项，已保留展开。');inspect(id);return}
    if(!more&&n.kids.length&&n.kids.every(k=>g.nodes[k].hidden)){inspect(id);return}
    guard(async()=>{
      const next=n.h?.host&&!n.loaded&&!n.open&&!more?await sys.first(base,id):await toggle(base,id,more)
      record(next,id)
      if(!next.nodes[id].kids.length)tell('目录为空')
    })
  }
  function changePlugins(rows,on){
    guard(async()=>{
      let next=base
      if(on){
        const result=await sys.showPlugins(base,rows.map(r=>r.name))
        if(result.found.length!==rows.length)throw Error('部分安装位置已变化，原布局已保留。')
        next=result.next
      }else{
        for(const r of rows)if(!protectedSet.has(r.id))next=visibility(next,r.id,false)
      }
      if(next!==base&&record(next)){
        view('fit');tell((on?'已显示 ':'已隐藏 ')+rows.length+' 个用户插件，未改变运行状态。')
      }
    })
  }
  const pluginControl=<ModuleList items={extensions} stats={stats} change={changePlugins} busy={busy}/>
  const coreControl=sys&&isAudited(feed.version)&&<details className="coreControl">
    <summary>智能体运行循环与直接依赖 <small>{core.filter(c=>boxes.index['host:'+sys.modules+'/'+c.pkg]).length} / 8</small></summary>
    {core.map(c=>{
      const k='host:'+sys.modules+'/'+c.pkg,on=!!boxes.index[k]
      return <button className="extRow" key={k} aria-pressed={on} disabled={busy||on&&protectedSet.has(k)}
        onClick={()=>guard(async()=>{if(record(on?visibility(base,k,false):await sys.showCore(base,c.pkg)))view('fit')})}>
        {on?<IconCheck/>:<i/>}<span>{c.pkg}</span></button>
    })}
  </details>
  function start(kind){
    if(kind==='team'||kind==='background'){
      inspect('');setDrawer(false);tell('');over('');select('');setTest(null);run(false);view('focus');study.start(kind);return
    }
    inspect('');setDrawer(false);tell('');over('');select('')
    guard(async()=>{
      const result=kind==='cycle'?lesson():kind==='file'?{kind,rows:proofEvents((await observe({op:'verify'})).records)}:simulation(kind)
      study.start('');setTest(result);seek(0);run(true);view('fit')
    })
  }
  function changes(id){
    if(lock.current)return
    const n=base.nodes[id]
    if(!record(visibility(base,id,!!n.hidden,!!n.hidden)))return
    if(id===panel)inspect('')
    tell(n.hidden?'已显示 '+n.name:'已隐藏 '+n.name+'，可在「图层」恢复。')
  }
  function compress(id,source=base){
    if(lock.current)return
    const n=base.nodes[id]
    const next=skipLevel(source,id,!n.skipLevel)
    if(next===source)return
    if(!record(next))return
    inspect('')
    tell(n.skipLevel?'已恢复 '+n.name:'已略过 '+n.name+'，下级仍按原路径显示。可在「图层」恢复。')
  }
  function mute(id,name){
    push()
    const list=muted[id]||[]
    setMuted({...muted,[id]:list.includes(name)?list.filter(n=>n!==name):[...list,name]})
  }
  function reset(){
    guard(async()=>{
      const {g:fresh,errors}=await sys.seed({})
      if(errors)throw Error('部分目录暂时不可用，已保留原布局。')
      const next=initialMap(base,fresh)
      push();undo.current.at(-1).reset=true
      setG(next);mark([]);setParked([...new Set([...stars,...parked])])
      setMuted({});setPin('');setDrawer(false);inspect('');select('');over('')
      storeView('focus');view('focus')
      tell('已恢复默认画面。原有常用和加入的目录已收起，可撤销。',4800)
    })
  }
  function zoom(f,x=width/2,y=height/2){
    const [a,b]=world(x,y),z=Math.min(2.7,Math.max(Math.min(.12,cam.z),cam.z*f))
    move({x:a-(x-width/2)/z,y:b-(y-height/2)/z,z})
  }
  useLayoutEffect(()=>{
    // The lesson header owns its own row. Measure only the space available for the map.
    const el=viewport.current
    setSize([el.clientWidth,el.clientHeight])
    const r=new ResizeObserver(([e])=>setSize(prev=>
      prev[0]===e.contentRect.width&&prev[1]===e.contentRect.height
        ? prev : [e.contentRect.width,e.contentRect.height]))
    r.observe(el)
    return()=>r.disconnect()
  },[edit,teach])
  useEffect(()=>{
    const el=area.current
    function wheel(e){
      if(!edit||e.target.closest('.drawer,dialog,.control'))return
      e.preventDefault()
      if(e.ctrlKey||e.metaKey)zoom(Math.exp(-e.deltaY*.012),...pt(e))
      else move({x:cam.x+e.deltaX/cam.z,y:cam.y+e.deltaY/cam.z,z:cam.z})
    }
    el.addEventListener('wheel',wheel,{passive:false})
    return()=>el.removeEventListener('wheel',wheel)
  })
  useEffect(()=>{
    function key(e){
      if(share||document.querySelector('dialog[open]')||e.target.matches('input,[role=combobox]'))return
      if(e.key==='Escape'){if(!edit)move(null);skipped.current=false;action.current=null;setDrag(null);setDrawer(false);inspect('');setDrop(false);select('');tell('')}
      if(edit&&(e.metaKey||e.ctrlKey)&&e.key.toLowerCase()==='z'){e.preventDefault();history(!e.shiftKey)}
    }
    window.addEventListener('keydown',key);return()=>window.removeEventListener('keydown',key)
  })
  function down(e){
    if(e.button!==0||busy||test||(!edit&&mode!=='focus')||e.target.closest('.control,.drawer,.more,.nodeMenu,.edge,.chip,dialog'))return
    setDrawer(false);inspect('');tell('');skipped.current=false
    const b=e.target.closest('[data-id]')
    const [x,y]=pt(e)
    action.current={id:edit?b?.dataset.id:null,x,y,cam,pointer:e.pointerId,el:area.current}
  }
  function moving(e){
    const a=action.current
    if(!a||e.pointerId!==a.pointer)return
    const [x,y]=pt(e),dx=(x-a.x)/a.cam.z,dy=(y-a.y)/a.cam.z
    if(!skipped.current&&Math.hypot(dx,dy)*a.cam.z<6)return
    skipped.current=true;if(!a.el.hasPointerCapture(e.pointerId))a.el.setPointerCapture(e.pointerId)
    if(!edit&&(x<0||x>=width||y<0||y>=height)){up(e);return}
    if(!a.id){move({...a.cam,x:a.cam.x-dx,y:a.cam.y-dy});return}
    const b=boxes.index[a.id]
    if(!b)return
    const target=snap(boxes,a.id,b.x+dx,b.y+dy)
    a.target=target?.id
    setDrag({id:a.id,target:a.target,x,y})
  }
  function up(e){
    const a=action.current
    if(!a||e.pointerId!==a.pointer)return
    action.current=null;setDrag(null)
    if(!edit)move(null)
    if(skipped.current){
      if(a.id&&e.type==='pointerup'){
        if(a.target&&a.target!==a.id){record(reorder(g,a.id,a.target),a.id);tell('已调整同级顺序，文件归属不变',2000)}
        else if(!a.target||peers(g,a.id).length===1)tell('只能与同一分支的同级节点换位')
      }
      setTimeout(()=>{skipped.current=false},0)
    }
  }
  useEffect(()=>{
    const restore=()=>{if(!edit){action.current=null;setDrag(null);move(null);skipped.current=false}}
    window.addEventListener('blur',restore)
    return ()=>window.removeEventListener('blur',restore)
  },[edit])
  const dragSiblings=drag?peers(g,drag.id):[]
  const out=boxes.items.filter(b=>sx(b.x)-b.w*cam.z/2<18||sx(b.x)+b.w*cam.z/2>width-18||sy(b.y)-43*cam.z<44||sy(b.y)+43*cam.z>height-44)
  const off=pulse&&out.find(b=>b.id===active.at(-1))
  const highlighted=hover||highlight
  const subject=teach?core.find(c=>c.key===target.part):null
  const focusForLesson=subject&&boxes.items.find(b=>primaryRole(b.n,feed.version)?.key===subject.key)
  const message=teach?('职责示意 · '+subject?.pkg+(focusForLesson?'':'（目录未显示）')):drag?(preview!==boxes?'松开后调整同级顺序':'只能与同一分支的同级节点换位'):busy?'正在读取本机信息…':note|| (test||pulse?detail.text:highlighted&&g.nodes[highlighted]?pathTitle(g,highlighted):edit?'拖动同级节点换位，右键管理分支。':feed.gap?'部分事件缺失 · '+detail.text:detail.text)
  const goEdit=()=>{study.focus('');study.start('');setEdit(true);view('fit');setDrawer(false);inspect('');select('');over('')}
  const done=()=>{setEdit(false);view(preference);setDrawer(false);inspect('');select('');over('');tell('')}
  const close=()=>{inspect('');resource('');setDrawer(false)}
  const panelFor=(id,key='')=>{if(test)run(false);if(simulated&&!names[id]&&id!=='demos')return;setDrawer(false);resource(key);inspect(panel===id?'':id)}
  const selected=g.nodes[panel]
  const role=!test&&selected&&!selected.adapter&&isAudited(feed.version)&&(primaryRole(selected,feed.version)||byFull[fullName(selected)])
  const arch={stats,feed,boxes,groups:resources,initialKey:panel==='environment'?selectedResource:''}
  const ext=extensions.find(e=>e.id===panel)
  const supplemental=selected?.h?.builtin&&isAudited(feed.version)?support[selected.pkg]:null
  const fav={g:base,sys,stars,parked,reasons,editable:edit,toggleStar,usage,clear:()=>setUsage({byId:{},boot:feed.boot,skip:feed.rows.at(-1)?.key||0}),locate:id=>{
    if(!edit)return
    if(!boxes.index[id]){
      if(!record(visibility(base,id,true,true),id))return
      view('fit');close()
    }else{show(id);close()}
  }}
  const blockedEdges=new Set(showing?study.outputs.map(t=>t.id):[])
  if(showing&&study.command)blockedEdges.add('shell')
  const wires=showing?portrait?[]:preview.edges.filter(e=>(!tight||!partners&&!simulated||preview.index[e.id]?.side==='R')&&!blockedEdges.has(e.id)):preview.edges
  const liveLabel=calling&&!test?modelSummary.text:showing&&!simulated?study.phase+(study.command==='work'&&!displayed.includes('shell')?' · 命令行已隐藏，可在图层中显示':''):''
  const selectedCall=plan.states.get(panel)
  const modelLabel=row=>row.state==='work'?'请求中':outcome(row.state)
  return <><main data-stacked-plugins={stacked?'yes':undefined} data-plugin-flow={calling?'true':undefined} data-plugin-paused={pluginDemo&&!playing?'true':undefined} data-portrait={showing&&portrait?'true':undefined} data-closeup={showing&&tight&&(partners||simulated||portrait)?'true':undefined}
    data-study={showing?study.scene:undefined} data-simulation={simulated?'true':undefined}
    data-search={showing&&study.outputs.some(t=>t.service==='网页搜索')?'yes':undefined} data-web={showing&&study.hot('web')?'work':undefined} data-shell={showing?study.hot('shell')?'work':study.command:undefined}
    data-frozen={showing&&study.paused?'yes':undefined} data-version={pluginVersion} data-mode={test||simulated?'demo':edit?'edit':'live'} data-view={mode} className={(pulse?.failed?'hasError ':'')+(window.parent!==window?'inset':'')}>
    <header>
      <div className="brand"><img className="owlMark" src={owl} alt=""/><h1>智能体洞察</h1><small title="插件版本">v{pluginVersion}</small></div>
      <div className={'status'+(feed.online&&!test&&!simulated?' online':test||simulated?' testing':'')}>{simulated?'模拟演示':test?scenarios[demo][1]:feed.status}</div>
      <div className="zoom">
        {edit&&<div className="zoomSteps">
          <Btn title="缩小" onClick={()=>zoom(.84)}><IconMinus/></Btn>
          <Btn title="重置视角" onClick={()=>view(mode)}>{Math.round(cam.z*100)}%</Btn>
          <Btn title="放大" onClick={()=>zoom(1/.84)}><IconPlus/></Btn>
        </div>}
        {!test&&!simulated&&!edit&&<Btn title="架构洞察" className="archEntry" onClick={()=>panelFor('environment')}><IconHierarchy2/><span>架构洞察</span></Btn>}
        {!test&&!simulated&&<Btn title="导出图片" className="exportButton" disabled={!ready||busy} onClick={()=>setShare(captureMap(area.current,showing||calling||g.nodes.workspaceHint?layout(overlay.g):boxes,stats))}><IconPhotoDown/><span>导出图片</span></Btn>}
        {!test&&!simulated?<Btn title={edit?'完成编辑':'编辑显示'} disabled={!ready||busy} className={'modeButton'+(edit?' primary':'')} onClick={edit?done:goEdit}>
          {edit?<><IconCheck/>完成编辑</>:<><IconAdjustmentsHorizontal/>编辑显示</>}</Btn>:
          <Btn title="退出演示" className="modeButton" onClick={()=>{study.start('');setTest(null);run(false);done()}}>退出演示</Btn>}
      </div>
    </header>
    <div className={'body'+(!displayed.length?' noChannels':'')}>
      <div ref={area} className={'world'+(teach?' lessonView':'')+(edit?' editing':'')+(drop?' drop':'')+(drag?' dragging':'')}
        onPointerDown={down} onPointerMove={moving} onPointerUp={up} onPointerCancel={up}
        onPointerLeave={e=>{if(!edit&&action.current)up(e)}} onLostPointerCapture={up}
        onDragOver={e=>{e.preventDefault();if(!edit)return;setDrop(true);e.dataTransfer.dropEffect='copy'}}
        onDragLeave={e=>{if(!area.current.contains(e.relatedTarget))setDrop(false)}} onDrop={onDrop}>
          {teach&&<div className="lessonBar">
            {test.rows.map((row,i)=><div key={row.key} aria-hidden={i!==step}>
              <b>原理示意 · {row.phase}</b><span>{row.text}</span>
            </div>)}
          </div>}
          <div ref={viewport} className={'viewport' +(mode==='focus'||custom?' feather':'')}>
          <div key={!ready?'loading':edit?'edit':'view'} className={'map'+(custom?' manual':'')+(test&&!playing?' paused':'')} style={{transform:`translate(${sx(0)}px,${sy(0)}px) scale(${cam.z})`}}>
            <Wires key={String(pulse?.key)+"-"+playing} edges={wires} active={active} reverse={reverse} pulse={link?pulse:pulse&&{...pulse,service:null}} paused={!!test&&!playing}/>
            {calling&&<PluginWires plan={plan} edges={wires}/>}
             {showing&&study.team&&<Partners study={study}/>}
            <Chip study={{...study,hiddenShell:!displayed.includes('shell')}} appIcon={appIcon} pulse={pulse} phase={phase} version={feed.version} kernel={test?null:feed.kernel} stats={test?null:stats} online={feed.online} open={test?()=>panelFor('evidence'):()=>{if(!skipped.current)panelFor('environment')}}/>
            {preview.items.map(({id,n,w,x,y,pid,via})=>
              <div key={id} data-side={preview.index[id].side} className={'anchor'+(dragSiblings.includes(id)?' eligible':'')+(drag?.id===id&&preview!==boxes?' slot':'')+(drag?.id===id?' origin':'')}
                style={{left:x,top:y,width:w}} onMouseEnter={()=>over(id)} onMouseLeave={()=>over('')}>
                <button className={'node'+(n.source?' pluginOrigin':'')+(n.adapter?' adapter':'')+(primaryRole(n,feed.version)?' coreNode':'')+(registrations.has(fullName(n))?' loaded':'')+(highlight===id?' chosen':'')+(teach&&primaryRole(n,feed.version)?.key===target.part?' teaching':'')+(active.includes(id)?' firing':'')+(stars.includes(id)?' starred':'')}
                  data-model-state={plan.states.get(id)?.state} data-working={showing&&study.hot(id)&&!['web','shell'].includes(id)?'true':undefined} data-id={id} data-parent={pid||''} title={(primaryRole(n,feed.version)?'智能体运行循环与依赖 · ':'')+pathTitle(g,id)} aria-label={n.name} aria-description={[primaryRole(n,feed.version)?.label,registrations.has(fullName(n))?'Host 已加载':''].filter(Boolean).join(' ')} aria-expanded={edit&&n.dir?n.open:undefined}
                  onContextMenu={e=>{e.preventDefault();panelFor(id)}} onClick={()=>activate(id)}>
                  {teach&&primaryRole(n,feed.version)?.key===target.part&&<span className="partHint">{target.hint}</span>}
                  <span className="graphic"><Symbol n={n}/>{stars.includes(id)?<IconStarFilled className="starBadge" aria-label="已设为常用"/>:null}{registrations.has(fullName(n))&&<i className="loadDot"/>}</span>
                  <span className="label">{via.length>0&&<i className="via" title={'已略过 '+via.map(k=>g.nodes[k].name).join(' / ')}>…</i>}<span>{n.name}</span>{edit&&n.dir&&(n.open?<IconChevronDown/>:<IconChevronRight/>)}</span>
                  {plan.states.has(id)&&id!=='llm'?<small>{modelLabel(plan.states.get(id))}</small>:detail.sourceFiles.some(f=>f.path===(n.h?.host||n.path))?<small>请求已引用</small>:(n.sub||(!pid&&n.h))&&<small>{n.sub||(n.h?.host?'本机目录':'临时目录')}</small>}
                </button>
                {edit&&!n.event&&!n.adapter&&<Btn className="nodeMenu" title={'设置 '+n.name} aria-expanded={panel===id} onClick={()=>panelFor(id)}><IconDots/></Btn>}
                {edit&&!n.event&&n.open&&(!n.loaded||n.more)&&<Btn title={'显示更多 · '+n.name} className="more" onClick={()=>activate(id,true)}>+</Btn>}
              </div>)}
          </div>
        </div>
        {edit&&<div className="control top"><Btn title="查看观察范围" className="mac" onClick={()=>panelFor('mac')}><img src={finder} alt=""/>我的 Mac<IconChevronDown/></Btn>
          <div className="tools editTools">
            <Btn title="撤销" disabled={!undo.current.length||busy} onClick={()=>history(true)}><IconArrowBackUp/></Btn>
            <Btn title="重做" disabled={!redo.current.length||busy} onClick={()=>history(false)}><IconArrowForwardUp/></Btn>
            <span className="divider"/>
            <Btn title="加入目录" disabled={busy} aria-expanded={drawer} onClick={()=>{inspect('');setDrawer(!drawer)}}><IconFolderPlus/><span>加入目录</span></Btn>
            <Btn title="常用" aria-expanded={panel==='stars'} onClick={()=>panelFor('stars')}><IconStar/><span>常用{stars.length?' '+stars.length:''}</span></Btn>
            <Btn title="图层" aria-expanded={panel==='layers'} onClick={()=>panelFor('layers')}><IconStack2/><span>图层</span></Btn>
            <Btn title="恢复默认画面" disabled={busy} onClick={reset}><IconRestore/><span>恢复默认</span></Btn>
          </div>
        </div>}
        {edit&&!g.roots.D.some(k=>!g.nodes[k].hidden)&&ready&&sy(166)<height-82&&<button className="emptyAdd control" style={{left:sx(0),top:sy(166)}} onClick={()=>{inspect('');setDrawer(true)}}><IconFolderPlus/>加入目录</button>}
        <div className="control bottom">
          <div className="legend"><span><i/>包含</span><span><i/>关联</span><span><i/>已加载</span><span><i/>{simulated?'示例路径':showing?'运行中':proof?'实测路径':test?'示例路径':'数据流'}</span>{!test&&!simulated&&isAudited(feed.version)&&<button className="keyCore" onClick={()=>panelFor('environment')}><i/>循环与依赖</button>}{!test&&!!stars.length&&<span className="gold"><IconStarFilled/>常用 {stars.length}</span>}</div>
          <div className="tools views">
            <Btn title="聚焦" aria-pressed={(!edit||!custom)&&mode==='focus'} onClick={()=>chooseView('focus')}><IconFocus2/>聚焦</Btn>
            <Btn title="全景" aria-pressed={(!edit||!custom)&&mode==='fit'} onClick={()=>chooseView('fit')}><IconMaximize/>全景</Btn>
          </div>
        </div>
        {off&&<Btn title="定位活动" className="edge" style={{left:Math.max(85,Math.min(width-85,sx(off.x))),top:Math.max(80,Math.min(height-83,sy(off.y)))}} onClick={()=>panelFor(off.id)}><IconMapPin/>{off.n.name}</Btn>}
        {edit&&(panel==='environment'?<Architecture {...arch} close={close}/>:panel==='mac'?<Panel title="我的 Mac" kind="macScope" close={close}>
          {pluginControl}
          <Scope/>
        </Panel>:panel==='stars'?<Panel title="常用与保护" close={close}><Favorites {...fav}/></Panel>:
          selected&&!selected.adapter?<FileOptions key={panel} id={panel} reason={reasons[panel]} g={base} first={sys?.first} path={pathTitle(base,panel)} left={boxes.index[panel]?.x>cam.x}
          owner={ownership(selected,sys)} protectedSet={protectedSet} starred={stars.includes(panel)} toggleStar={()=>toggleStar(panel)} loaded={registrations.has(fullName(selected))} Symbol={Symbol} close={close} hide={()=>changes(panel)} skip={draft=>compress(panel,selected.kids.length?base:draft)}
          apply={next=>{if(!lock.current)record(next,panel)}} reveal={()=>{if(!selected.open)activate(panel);close()}}/>:
          panel&&panel!=='evidence'&&<Options protectedSet={protectedSet} key={panel} id={panel} g={base} groups={groups} muted={muted} mute={mute} flip={changes} restore={compress} manage={id=>inspect(id)} showPlugins={<>{pluginControl}{coreControl}</>} close={close}/>)}
        {drawer&&<Drawer protectedSet={protectedSet} g={base} sys={sys} workspaces={workspaces} flip={changes} join={join} close={close} pick={pick} locate={id=>fav.locate(id)} remove={id=>{if(parked.some(k=>branch(base,k).some(n=>n.id===id)))return tell('此分支内有已收起的常用项，请先在「常用」中重新显示。');if(!record(removeSource(base,id)))return;view('fit');tell('已从画布移除，磁盘文件不受影响')}}/>}
        {drop&&<div className="dropLabel"><IconFolderPlus/>松开后核对目录层级</div>}
        {drag&&<div className="ghost" style={{left:drag.x,top:drag.y}}>{g.nodes[drag.id].name}</div>}
      </div>
      {!!displayed.length&&<Cards models={plan.models} ids={displayed} demo={simulated?study.scene:demo} edit={edit} groups={groups} pulse={pulse} muted={test||simulated?{}:muted} manage={panelFor}/>}
      {showing&&<Stream study={study} vertical={portrait} layoutKey={[cam.x,cam.y,cam.z,displayed.join('/'),width,height].join(',')}/>}
      {calling&&<PluginLinks plan={plan} paused={pluginDemo&&!playing} layoutKey={[cam.x,cam.y,cam.z,displayed.join('/'),width,height,boxes.index.llm?.y].join(',')}/>}
      <Connection pulse={link} reverse={reverse} paused={!!test&&!playing}/>
    </div>
    <footer>
      {simulated?<StudyBar study={study} switchDemo={()=>panelFor('demos')}/>:<>
      {test?<span className="tag">{scenarios[demo][0]} · {step+1} / {ticks}</span>:edit?
        <Choice label="工作区模式" value={base.nodes[pin]?pin:''} onPick={id=>{push();setPin(id)}}
          choices={[[ '', '跟随工作区'],...base.roots.D.map(id=>[id,'固定 · '+base.nodes[id].name])]}/>:
        <Choice label="选择会话" value={feed.scope} onPick={feed.filter}
          choices={[[ '', '跟随活动'],...scopes.map(id=>[id,'会话 '+id])]}/>}
      <button className="msg" aria-label="查看本机依据" title={liveLabel||message} disabled={edit} onClick={()=>panelFor('evidence')}>{liveLabel&&!note&&!pulse&&!highlighted?liveLabel:message}</button>
      {test?<div className="playback">
        <Btn title="上一步" disabled={!step} onClick={()=>{run(false);seek(step-1)}}><IconPlayerTrackPrev/></Btn>
        <Btn title={playing?'暂停':'播放'} onClick={()=>{if(step===ticks-1)seek(0);run(!playing)}}>{playing?<IconPlayerPause/>:<IconPlayerPlay/>}</Btn>
        <Btn title="下一步" disabled={step===ticks-1} onClick={()=>{run(false);seek(step+1)}}><IconPlayerTrackNext/></Btn>
        <button className="minor" onClick={()=>panelFor('demos')}>切换演示</button>
      </div>:!edit&&<button className="primary demoButton" disabled={busy||!ready} onClick={()=>panelFor('demos')}><IconPlayerPlayFilled/>运行演示</button>}</>}
    </footer>
    {!test&&!edit&&<Metrics stats={stats} open={panelFor}/>}
    {!edit&&panel&&(panel==='environment'||role?<Architecture {...arch} start={role} path={selected?.h?.host} starred={stars.includes(panel)} close={close}/>:panel==='demos'?<ChooseDemo close={close} start={start}/>:
      panel==='evidence'?<ActivityInfo info={calling&&!test&&!pulse?{...detail,target:null,text:modelSummary.text,all:[]}:detail} feed={feed} demo={demo} close={close}/>:
      panel==='scope'?<Architecture {...arch} close={close}/>:['plugins','cli'].includes(panel)?<SummaryPanel id={panel} stats={stats} close={close}/>:
      names[panel]?<ResourceInfo openArchitecture={!test&&!simulated&&selectedAbility[panel]?()=>panelFor('environment',selectedAbility[panel]):null} id={panel} groups={groups} focus={selectedResource} demo={simulated?study.scene:demo} close={close}/>:
      selected?.source?<Modal title={selected.name} close={close}>
        <p>{pluginDemo?'模拟示例':selected.source}</p>
        <p>{selectedCall?describeCall(selectedCall):'当前没有观察到此插件发起的请求。'}</p>
        <p>只观察经过 Harness 的模型请求。插件内部渲染和保存进度未知。</p>
      </Modal>:
      selected?<NodeInfo toggle={!test&&!simulated&&selected.h?.host?()=>toggleStar(panel):null} extra={supplemental} source={ext&&origin(ext)} node={selected} reason={reasons[panel]} starred={stars.includes(panel)} loaded={registrations.has(fullName(selected))} path={selected.h?.host||selected.path}
        owner={proof?'隔离实测':test?'模拟示例':panel==='workspaceHint'?'活动文件将按实际路径在这里出现。':ownership(selected,sys)} close={close}/>:null)}
    {share&&<Share scene={share} canSave={desktop?.canSave} close={()=>setShare(null)}/>}
  </main>{!test&&!simulated&&!edit&&<Details openModule={key=>panelFor('environment',key)} stats={stats} groups={resources} feed={feed} fav={fav}/>}</>
}
