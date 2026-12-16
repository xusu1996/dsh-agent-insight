import {Choice} from './Choice.jsx'
import React,{useState,useLayoutEffect,useRef} from 'react'
import {IconChevronRight,IconX,IconArrowLeft,IconArrowsExchange,IconHierarchy2,IconEyeOff,IconArrowRight,IconStack2,IconSearch,IconArrowNarrowRight,IconWorld,IconPlugConnected,IconDeviceDesktop,IconDatabase,IconChevronDown} from '@tabler/icons-react'
import {isAudited,fullName} from './architecture.js'
import {nodes,byId,byFull,capabilityKeys,applies,status,requires,consumers,binding,grade,compare,latest,summarizePresets,instances,short,simulate,scopeName,pstate,isObserved} from './relations.js'
import {clock} from './observations.js'
import labels from './labels.json'
import logo from './art/cpu.svg'
import owl from './art/inside.svg'

const tabs={overview:'运行概览',graph:'依赖关系',simulate:'缺少它会怎样',compare:'预设对比'}
const icons={sessionPersistence:IconDatabase,webTools:IconWorld,mcpManager:IconPlugConnected,computerUse:IconDeviceDesktop}
const roles={agentLoop:'循环入口',sessionPersistence:'按需使用',inspector:'独立扩展'}
const webKeys=['webTools','webSearch','webFetch','web']
function Badge({v}){
 const cls=v==='Host 已连接'||v==='已激活'||/^[1-9]\d* 个预设激活/.test(v)?'on':v==='加载失败'?'error':v==='等待依赖'?'pending':''
 return <span className={'axBadge '+cls}><i/>{v==='已激活'?'已加载':v.replace(/ 个预设激活$/,' 个预设已加载')}</span>
}
function Overview({s,show,go}){
 const main=nodes.filter(c=>c.primary)
 const repeated=summarizePresets(s)
 return <>
  <div className="cycleIntro">
    <div><b>一轮对话是怎样完成的？</b><p>智能体整理会话并请求模型。需要工具时，它会调用工具，把结果交给模型，再决定是否继续。</p></div>
  </div>
  <div className="axSummary">
   <section>
    <h3><span className="axCore"/>智能体运行循环与依赖<small>{main.filter(n=>isObserved(s,n,'all')).length} / {main.length} 已加载</small></h3>
    <p className="axIntroText">运行循环推进对话，另外 7 个模块提供它所需的服务。</p>
    {main.map(c=><button className="axItem byJob" key={c.key} onClick={()=>show(c.key)}>
      <b>{c.label}</b><small className="axPkg">{c.pkg}</small><Badge v={status(s,c)}/><IconChevronRight/>
    </button>)}
   </section>
   <section>
    <h3>功能与扩展</h3>
    <p className="axIntroText">选一项，看它依赖哪些模块。</p>
    {capabilityKeys.map(key=>{
     const c=byId[key],Icon=icons[key]
     return <button className="axItem axCapability" key={key} onClick={()=>show(key)}>
       {Icon?<Icon/>:<img src={owl} alt=""/>}<span>{c.label}</span><Badge v={applies(s,c,'all')}/><IconChevronRight/>
     </button>
    })}
    <button className="axOpenCompare" onClick={()=>go({tab:'compare'})}><IconArrowsExchange/><span>{s.presets.length>1?'对比 '+s.presets.length+' 套预设':'预设对比'}<small>{s.presets.length>1?'查看不同预设启用了哪些模块':'尚未取得两套完整预设'}</small></span><IconChevronRight/></button>
   </section>
  </div>
  <p className="scopeNote">本页只展示已核对的 {nodes.length} 个模块的部分关系。已加载的模块不一定在本轮用过。</p>
  <details className="axProof">
  <summary><IconStack2/>运行环境与加载记录　·　{ s.total } 个模块<IconChevronDown/></summary>
  <div className="axEnvironment">
   <img src={logo} alt=""/><div><b>DeepSeek Harness</b><small>v{s.version} · desktop</small></div>
   <div><small>桌面窗口</small>Electron</div><div><small>本机 Host</small>Node.js</div><div><small>插件框架</small>{s.kernel}</div>
   <div><small>已加载模块</small><b>{s.total}</b></div>
  </div>
   <p>{s.entries} 条已激活登记按模块名合并为 {s.total} 个模块。</p>
   {repeated.map(([m,n])=><div key={m}><b>{short(m)} · {n} 个实例</b><p>{instances(s.active,m).map(x=>x.id).join('　')}</p></div>)}
   <p>这里只列出已核对的关系。完整登记见画布下方的「模块清单」。</p>
  </details>
 </>
}

function Proof({c,s,feed,starred,path,shown}){
 const records=instances(s.plugins,c.full)
 const refs=[c.key==='inspector'?'本地插件清单':c.pkg+'/src/index.ts'+(c.line?' · 第 '+c.line+' 行':'')]
 if(c.key==='sessionPersistence')refs.push('dsh-session-persistence/src/index.ts · 第 165 行')
 if(c.primary&&c.key!=='agentLoop')refs.push('dsh-agent-loop/src/index.ts · 第 182 行')
 if(['sessionData','sessionPersistence','agentLoop'].includes(c.key))refs.push('dsh-session-data-persisted/src/index.ts · 第 48–49、68–70 行','dsh-agent-loop/src/index.ts · 第 555–558 行')
 return <details className="axProof">
   <summary><IconStack2/>判断依据与文件位置<IconChevronDown/></summary>
   <p><strong>{c.full}</strong>　{shown?'画布已显示':'画布未显示'}{starred?' · 已设为常用':''}</p>
   {path&&<p>{path}</p>}
   <p>本机 Host · {clock(feed.now)}　{records.length?records.map(r=>r.id+' · '+(r.phase||status(s,c))).join('、'):'当前清单未见登记'}</p>
   <p>已核对 v{s.version}　{refs.join('，')}</p>
   {!!consumers(c).length&&<p>使用方依据　{consumers(c).map(({c:n,optional})=>n.pkg+' · '+(optional?(n.key==='agentLoop'?555:48):n.line)+' 行').join('，')}</p>}
 </details>
}
function BrowserEvidence({s,c,scope,choose,show,feed}){
 const list=[['webSearch','web_search'],['webFetch','web_fetch']].filter(([k])=>k===c.key||['web','webTools'].includes(c.key))
 return <section className="axEvidence">
  <h4>网页工具 <small>Host 全局{status(s,byId.webTools)}</small></h4>
  <div className="axScopes">{s.presets.map(p=><button key={p.id} aria-pressed={p.id===scope} onClick={()=>choose(p.id===scope?'all':p.id)}>{p.id} <Badge v={pstate(p,byId.webTools.full)}/></button>)}</div>
  {list.map(([key,tool])=>{
   const n=byId[key]
   return <button key={key} className="axEvent" onClick={()=>show(key===c.key?'webTools':key)}>
    <b>{n.label}</b><span>{n.pkg}</span><Badge v={status(s,n)}/><small>{recent(feed,tool)}</small><IconChevronRight/>
   </button>
  })}
  <p>调用记录来自观察范围内的新事件，未归属到某个预设。登记情况无法证明当前模型能使用该工具。</p>
 </section>
}
function recent(feed,test){
 const r=latest(feed.rows,test,feed.scope)
 return r?clock(r.at)+' · '+r.state:'暂无匹配调用'
}
function Evidence({c,s,groups,feed,...props}){
 if(webKeys.includes(c.key))return <BrowserEvidence {...{c,s,feed,...props}}/>
 if(c.key==='mcpManager')return <section className="axEvidence"><h4>MCP 服务 <small>登记与调用分开记录</small></h4>
 {groups.mcp.map(r=>{
   const e=feed.rows.findLast(row=>row.type==='tool/call'&&(!feed.scope||feed.scope===row.session)&&row.tool?.startsWith('mcp__'+r.name+'__'))
   return <div className="axEvent" key={r.name}><b>{r.name}</b><span>{r.status}</span><small>{e?e.tool.slice(r.name.length+7)+' · '+recent(feed,e.tool):'暂无匹配工具调用'}</small></div>})}
 {!groups.mcp.length&&<p>暂无可核对的服务登记。</p>}</section>
 if(c.key==='llm')return <p className="axNote">已识别型号 {s.modelCount}　·　{s.kind}　·　停用某个型号只影响该选项，模型服务可由其他提供方接入。</p>
 if(c.key==='computerUse')return <p className="axNote">已识别本机浏览器 {s.browsers}　·　电脑操作　{recent(feed,t=>/^cua_|^computer_use$/.test(t))}</p>
 return null
}
function Branch({rows,show,scope,s,visible,side}){
 return <div className={'axBranch '+side}>
 {rows.length?rows.map(({c,optional})=><div className={optional?"axArm optional":"axArm"} key={c.key}>
    <button onClick={()=>show(c.key)} title={c.label+(visible.has(c.full)?'':' · 画布未显示')}>
     <b>{c.pkg}</b><span>{optional?'按需 · ':''}{c.label}{!visible.has(c.full)&&<IconEyeOff/>}<Badge v={applies(s,c,scope)}/></span>
    </button></div>):<small className="axNone">{side==='left'?'暂无已核对的使用方':'暂无已核对的依赖'}</small>}
 </div>
}
function Graph(props){
 const {c,visible,s,scope,go}=props
 const left=consumers(c),right=requires(c)
 return <>
  <div className="axExplanation"><div><h4>{c.label}</h4><p>{c.job}</p></div><button onClick={()=>go({tab:'simulate'})}>缺少它会怎样<IconArrowRight/></button></div>
  <div className={'axGraph'+(!left.length&&!right.length?' single':!left.length?' noLeft':!right.length?' noRight':'')+(right.length>4?' spread':'')}>
   <div className="axGraphTitles">
    {!!left.length&&<span>谁依赖它 <IconArrowNarrowRight/></span>}
    <span>当前模块</span>
    {!!right.length&&<span><IconArrowNarrowRight/> 它依赖谁　{right.filter(r=>!r.optional).length} 项必需{right.some(r=>r.optional)?' · '+right.filter(r=>r.optional).length+' 项按需':''}</span>}
   </div>
   <div className="axNetwork">
    {!!left.length&&<Branch {...props} rows={left} side="left"/>}
    <div className="axFocus">
     <small>{roles[c.key]||(c.primary?'循环的直接依赖':grade(c))}</small>
     <b>{c.pkg}</b><span>{c.label} · {binding(c)}</span><Badge v={applies(s,c,scope)}/>
     {!visible.has(c.full)&&<small><IconEyeOff/> 画布未显示</small>}
    </div>
    {!!right.length&&<Branch {...props} rows={right} side="right"/>}
   </div>
   {!left.length&&!right.length&&<small className="axQuiet">尚无已核对的上下游关系</small>}
  </div>
  <Evidence {...props}/>
  <Proof {...props} shown={visible.has(c.full)}/>
 </>
}

function Simulation(props){
 const {s,c,scope,mode,go,show,visible}=props
 const result=simulate(s,c,scope,mode)
 const direct=result.affected.filter(r=>r.path.length===2&&!r.optional),indirect=result.affected.filter(r=>r.path.length>2&&!r.optional),partial=result.affected.filter(r=>r.optional)
 function affected(list,title){
  if(!list.length)return null
  return <section className="axAffected"><h4>{title}<small>{list.length} 项</small></h4>
   {list.map(r=><button key={r.id} onClick={()=>show(r.id)}>
    <span>{byId[r.id].pkg}</span><small>{r.optional?(r.id==='agentLoop'?'无法恢复已有会话':'新会话可暂存于内存'):r.path.map(k=>byId[k].label).join(' → ')}</small><IconChevronRight/>
   </button>)}
  </section>
 }
 const provider=['webSearch','webFetch','webTools','inspector'].includes(c.key)
 return <>
  <div className="axMode"><div>{[['service',provider?'缺少这项功能':'缺少服务'],['package','仅缺少此包']].map(([id,label])=><button key={id} aria-pressed={id===mode} onClick={()=>go({mode:id},false)}>{label}</button>)}</div><small>仅在内存中推演，不会停用插件</small></div>
  <div className="axVerdict">
   <small>{mode==='package'?'假设移除 '+c.pkg:'假设没有可用的'+c.label+(provider?'实现':'服务')}</small>
   <h3>{result.reason?(mode==='package'?'替代情况待核实':'当前影响待确认'):c.primary?'智能体运行循环缺少必需服务':partial.length?'会话可新建，保存和恢复受限':c.key==='inspector'?'观察与导出受限':'相关功能受限'}</h3>
   <p>{result.reason||c.impact}</p>
  </div>
  {affected(direct,'直接受影响')}{affected(partial,'可继续运行，部分功能受限')}
  {!!indirect.length&&<details className="axIndirect"><summary>间接受影响 · {indirect.length} 项 <IconChevronDown/></summary>{affected(indirect,'最短依赖路径')}</details>}
  {affected(result.unknown,'登记不完整，影响待确认')}
  {!result.reason&&!result.affected.length&&<p className="axNote">已核对的范围内，未发现其他激活的直接依赖方。</p>}
  <p className="axNote">只追踪已核对的依赖和激活登记。按需使用的分支单独列出，不继续推断上层失效。</p>
  <Proof {...props} shown={visible.has(c.full)}/>
 </>
}
function Compare({s,view,update,show}){
 const {a,b,diff,search,expanded}=view
 const pick=(id,fallback,except)=>s.presets.find(p=>p.id===id&&p!==except)||s.presets.find(p=>p.id===fallback&&p!==except)||s.presets.find(p=>p!==except)
 const x=pick(a,'standard'),y=pick(b,'minimal',x)
 if(!x||!y)return <div className="axNote">暂未取得两套完整预设，无法对比。</div>
 const rows=compare(x,y),num=rows.filter(r=>r.different).length,broken=x.broken||y.broken||!x.rows||!y.rows
 const filtered=rows.filter(r=>(!diff||r.different||broken)&&(r.mod+' '+(byFull[r.mod]?.label||labels[r.mod]||'')).toLowerCase().includes(search.trim().toLowerCase()))
 const swap=()=>update({a:y.id,b:x.id})
 const select=(p,key,other)=><Choice label={key==='a'?'第一套预设':'第二套预设'} value={p.id}
   choices={s.presets.map(t=>[t.id,scopeName(t.id)])}
   onPick={id=>id===other.id?swap():update({[key]:id,expanded:''})}/>
 return <>
  <div className="axFilters">{select(x,'a',y)}<button aria-label="交换预设" onClick={swap}><IconArrowsExchange/></button>{select(y,'b',x)}
   <label className="axSearch"><IconSearch/><input type="search" aria-label="搜索模块" placeholder="搜索模块" value={search} onChange={e=>update({search:e.target.value})}/></label>
  </div>
  <div className="axSub">{broken?'清单不全，差异待核实':<span><b>{num}</b> 个模块有差异　<small>仅对比配置和加载状态，不会切换预设</small></span>}
  <label><input type="checkbox" checked={diff&&!broken} disabled={broken} onChange={e=>update({diff:e.target.checked})}/>只看差异</label></div>
  {!broken&&<p className="compareHint">{x.id} 独有 {rows.filter(r=>r.x.length&&!r.y.length).length} 个模块，{y.id} 独有 {rows.filter(r=>r.y.length&&!r.x.length).length} 个。两边都有、但登记数量或状态不同的有 {rows.filter(r=>r.different&&r.x.length&&r.y.length).length} 个。</p>}
  <div className="axTable">
   <div className="axTr axTh"><span>模块名称</span><span>{x.id} · {x.broken?'待核实':(x.rows||[]).length+' 条登记'}</span><span>{y.id} · {y.broken?'待核实':(y.rows||[]).length+' 条登记'}</span><i/></div>
   {filtered.map(r=><React.Fragment key={r.mod}>
     <button className="axTr" aria-expanded={expanded===r.mod} onClick={()=>update({expanded:expanded===r.mod?'':r.mod})}>
      <span title={r.mod}>{short(r.mod)} {(byFull[r.mod]||labels[r.mod])&&<small>{byFull[r.mod]?.label||labels[r.mod]}</small>}</span>
      <span><Badge v={r.a}/>{r.x.length>1?' × '+r.x.length:''}</span><span><Badge v={r.b}/>{r.y.length>1?' × '+r.y.length:''}</span><IconChevronDown/>
     </button>
     {expanded===r.mod&&<div className="axExpanded">
      {[x,y].map((p,i)=><p key={p.id}><b>{p.id}</b>　{p.broken?'清单待核实':(i?r.y:r.x).map(t=>t.id+' · '+(t.phase||'无激活记录')).join('，')||'该预设清单未见登记'}</p>)}
      <p>Host 全局　{status(s,{full:r.mod})}</p>
      {byFull[r.mod]&&<button onClick={()=>show(byFull[r.mod].key,r.x.length?x.id:y.id)}>查看 {r.x.length?x.id:y.id} 下的关系 <IconChevronRight/></button>}
     </div>}
   </React.Fragment>)}
   {!filtered.length&&<p className="axNote">当前条件下没有匹配的模块。</p>}
  </div>
 </>
}
export function Architecture({stats:s,feed,groups,boxes,start,initialKey,path,starred,close}){
 const dialog=useRef(null),body=useRef(null),stack=useRef([]),scroll=useRef(0)
 const key=start?.key||byId[initialKey]?.key
 const [view,set]=useState({tab:key?'graph':'overview',id:key||'agentLoop',scope:'all',mode:'service',a:'standard',b:'minimal',diff:true,search:'',expanded:''})
 const {tab,id,scope}=view
 const c=byId[id]
 const current=isAudited(s.version)&&feed.online&&s.plugins.length>0
 const visible=new Set(boxes.items.map(b=>fullName(b.n)))
 const focus=boxes.items.find(b=>b.n.h?.module===c.full)
 useLayoutEffect(()=>{const el=dialog.current;el.showModal();return()=>el.close()},[])
 useLayoutEffect(()=>{body.current.scrollTop=scroll.current},[view])
 function update(fields){scroll.current=body.current.scrollTop;set({...view,...fields})}
 function go(fields,record=true){
  if(record)stack.current.push({...view,scroll:body.current.scrollTop})
  scroll.current=0;set({...view,...fields})
 }
 function back(){const item=stack.current.pop();if(item){scroll.current=item.scroll;set(item)}}
 function show(id,scope=view.scope){go({id,scope,tab:'graph',mode:'service'})}
 const choose=scope=>update({scope})
 const props={s,c,scope,feed,groups,go,show,choose,visible,starred:c.key===start?.key&&starred,path:c.key===start?.key?path:focus?.n.h.host}
 return <dialog className="ax" aria-label="架构洞察" ref={dialog} onCancel={e=>{e.preventDefault();close()}} onClick={e=>{if(e.target===dialog.current)close()}}>
  <div className="axShell">
   <div className="axHead">
    {!!stack.current.length?<button aria-label="返回上一步" onClick={back}><IconArrowLeft/></button>:<IconHierarchy2/>}
    <h2>架构洞察</h2><Badge v={feed.online?'Host 已连接':feed.status}/>
    <button aria-label="关闭架构洞察" onClick={close}><IconX/></button>
   </div>
   <div className="axTabs">{Object.entries(tabs).map(([t,title])=><button aria-pressed={t===tab} key={t} onClick={()=>t!==tab&&go({tab:t})}>{title}</button>)}</div>
   <div className="axBody" ref={body}>
   {!current&&<p className="axNotice">{!feed.online?feed.status+'，暂停架构判断。':s.version==='—'?'未能读取 Harness 应用版本，暂停架构判断。':!isAudited(s.version)?'本机版本 '+s.version+' 尚未核对。仅显示原始预设登记。':'尚未取得 Host 加载清单，暂不推断缺失影响。'}</p>}
   {tab==='compare'?<Compare {...{s,view,update,show}}/>:current&&(
    tab==='overview'?<Overview {...{s,show,go}}/>:<>
    <div className="axFilters">
      <Choice label="选择模块" value={id} choices={nodes.map(n=>[n.key,n.label+' · '+n.pkg])}
       onPick={key=>go({id:key,mode:'service'})}/>
      <Choice title="网页工具按预设加载，其他模块显示 Host 全局状态" label="观察范围" value={scope}
       choices={[[ 'all','全部预设'],...s.presets.map(p=>[p.id,scopeName(p.id)])]} onPick={choose}/>
      <small>{tab==='graph'?'箭头表示依赖，不表示执行顺序':'加载状态'}　{tab==='simulate'&&<Badge v={applies(s,c,scope)}/>}</small>
    </div>
    {tab==='graph'?<Graph key={id} {...props}/>:<Simulation key={id} {...props} mode={view.mode}/>}
    </>
   )}
   </div>
  </div>
 </dialog>
}
