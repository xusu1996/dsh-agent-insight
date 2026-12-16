import React,{useState} from 'react'
import {IconStarFilled,IconStar,IconMapPin} from '@tabler/icons-react'
import {recommended,ownership} from './protection.js'
import {actualPath,clock} from './observations.js'
import {Modal} from './Inspector.jsx'
import {names} from './services.js'

import {Recent,Registry} from './Logbook.jsx'
import {IconInfoCircle} from '@tabler/icons-react'
const tabs={activity:'最近活动',plugins:'模块清单',connections:'外部连接',usage:'我的常用'}
function Row({name,value,good=false}){
 return <div className="listRow"><span>{name}</span><small className={good?'yes':''}>{value}</small></div>
}
function Connections({stats:s,groups}){
 return <div className="detailGrid"><div><h3>模型接入</h3>
  <p>按提供方与型号组合计数。已加载的适配器不计入型号。</p>
  {s.llm.length?<><Row name="账号型号" value={s.account}/><Row name="已确认 API 型号" value={s.api}/><Row name="接入方式待核" value={s.unknown}/></>:<p>暂未取得型号</p>}
  {!s.selector&&<p>暂未取得桌面选择器。这里只列出已确认的默认型号与本机调用记录。</p>}
  <h4>命令行插件</h4>
  {s.cli.map(r=><Row key={r.module} name={r.name} value="已加载"/>)}
  <p>只计已核对过命令行注册逻辑的在用插件。登录状态和通过 CLI 调用的具体型号尚未取得。</p>
 </div><div>
  <h3>大模型 · {s.kind}</h3>{s.llm.map(m=><Row key={m.key} name={m.display||m.name} value={[m.source,m.status,m.observed?'有调用记录':''].filter(Boolean).join(' · ')}/>)}
  <h4>MCP 服务</h4>{groups.mcp.map(r=><Row name={r.name} value={r.status} key={r.name}/>)}{!groups.mcp.length&&<p>暂无服务记录</p>}
  {['web','shell','remote'].filter(k=>groups[k]?.length).map(k=><React.Fragment key={k}><h4>{names[k]}</h4>{groups[k].map(r=><Row key={r.name} name={r.name} value={r.status}/>)}</React.Fragment>)}
  <h4>Mac 浏览器</h4>{groups.browser.map(r=><Row name={r.name} value={r.status} key={r.name}/>)}
 </div></div>
}
export function Favorites({g,stars,toggleStar,locate,usage,clear,sys,reasons,parked,editable}){
 const stats=Object.entries(usage.byId||{}).filter(([id])=>g.nodes[id])
 const available=id=>g.nodes[id]&&!stars.includes(id)&&!parked.includes(id)
 const defaults=Object.keys(reasons).filter(available)
 const suggestions=stats.filter(([id,r])=>available(id)&&!reasons[id]&&recommended(r)).map(([id])=>id)
 function item(id){
   const n=g.nodes[id],on=stars.includes(id)
   if(!editable)return <div className="recommendation" key={id}>
     <strong>{n.name}</strong><small>{on?'已保护':reasons[id]||'经常使用'}</small>
   </div>
   return <div className="favRow" key={id}><button title={reasons[id]||'定位 '+n.name} onClick={()=>locate(id)}><IconMapPin/><span>{n.name}</span></button>
     <button title={on?'取消常用':'设为常用'} onClick={()=>toggleStar(id)}>{on?<IconStarFilled/>:<IconStar/>}{on?'取消':'设为常用'}</button></div>
 }
 return <div className="favorites">
   <p>点击插件图标即可设为常用。星标会保护该项和上级分支，批量隐藏时仍会保留。</p>
   {(editable||!!stars.length)&&<h3>我的常用 · {stars.length} 项</h3>}
   {stars.filter(id=>g.nodes[id]).map(item)}
   {!!parked.length&&<><h3>已收起的常用</h3>{parked.map(id=><div key={id} className="favRow"><span>{g.nodes[id]?.name}</span>{editable&&<button onClick={()=>toggleStar(id)}>重新显示</button>}</div>)}</>}
   {!!defaults.length&&<><h3>系统推荐 · {defaults.length} 项</h3>{defaults.map(item)}</>}
   {!!suggestions.length&&<><h3>近期常用建议</h3>{suggestions.map(item)}</>}
   <h3>近 7 天 · {stats.length} 项有记录</h3>
   <p>至少 3 天、合计 5 轮的成功读写或可归属调用会进入建议。每轮每项只计一次，确认后才保护。这里只统计画布已收录的本机项目。</p>
   {stats.map(([id,r])=><Row name={<span title={ownership(g.nodes[id],sys)}>{g.nodes[id].name}</span>} key={id} value={Object.keys(r.days).length+' 天 · '+Object.values(r.days).reduce((a,b)=>a+b,0)+' 轮'}/>)}
   {editable&&<button className="minor" disabled={!Object.keys(usage.byId||{}).length} onClick={clear}>清空使用统计</button>}
 </div>
}
export function Scope(){
 return <div className="detailGrid"><div><h3>DeepSeek Harness</h3><p>应用包里的程序、内置插件属于应用本体。用户目录下的 .dsh、应用专属的支持文件与缓存属于应用数据。另行安装的插件标记为用户扩展。</p>
 <h4>我的 Mac</h4><p>Library 本身、用户文档、工作区与浏览器属于 Mac。导入文件夹保留磁盘层级。实线表示包含，虚线表示关联，省略号代表跳过了中间目录。</p></div>
 <div><h3>如何看活动</h3><Row name="绿色圆点" value="Host 已加载"/><Row name="蓝色呼吸边框" value="智能体运行循环及其直接依赖"/><Row name="金色星标" value="已设为常用"/><Row name="绿色脉冲与流动线" value="观察到活动"/>
 <p>动画是对已到达事件的短时提示。实测使用临时文件，不计入常用。仅使用 Host 提供的事件元数据，不读取私人会话正文。</p></div></div>
}
export function Metrics({stats:s,open}){
 return <div className="metrics">{[['插件框架',s.kernel,'scope'],['已加载模块',s.total,'plugins'],['MCP 登记',s.mcp,'mcp'],['CLI 插件',s.cliCount,'cli'],['模型 · '+s.kind,s.modelCount,'llm'],['本机浏览器',s.browsers,'browser']].map(([label,value,id])=><button key={id} onClick={()=>open(id)}><span>{label}</span><b>{value}</b></button>)}
</div>
}
export function SummaryPanel({id,stats:s,close}){
 return <Modal title={{plugins:'已加载模块',scope:'运行基座',cli:'命令行插件'}[id]} close={close}>
  {id==='plugins'?<><Row name="已加载模块" value={s.total}/><Row name="已加载登记" value={s.entries}/><Row name="全部登记" value={s.plugins.length||'—'}/><p>按模块名去重。页面下方的「模块清单」可以搜索每一条登记和预设。</p></>:id==='cli'?<><p>只统计已核对的命令行插件。账号登录状态未取得。</p>{s.cli.map(r=><Row key={r.module} name={r.name} value="已加载"/>)}</>:<><p>DeepSeek Harness {s.version}</p><Row name="桌面窗口" value="Electron"/><Row name="本机 Host" value="Node.js"/><Row name="插件内核" value={s.kernel}/></>}
 </Modal>
}
export function Details({stats,groups,feed,fav,openModule}){
 const [tab,set]=useState('activity'),[scope,show]=useState(false)
 return <section id="composition" className="details">
   <div className="sectionHead"><h2>活动与清单</h2><button onClick={()=>show(true)}><IconInfoCircle/>观察范围</button></div>
   <div className="tabs">{Object.entries(tabs).map(([id,label])=><button key={id} aria-pressed={tab===id} onClick={()=>set(id)}>{label}</button>)}</div>
   {tab==='plugins'?<Registry stats={stats} openModule={openModule}/>:tab==='connections'?<Connections stats={stats} groups={groups}/>:tab==='usage'?<div className="usageGrid"><Favorites {...fav}/></div>:<Recent feed={feed} openModule={openModule} stats={stats}/>}
   {scope&&<Modal title="观察范围" close={()=>show(false)}><Scope/></Modal>}
 </section>
}
