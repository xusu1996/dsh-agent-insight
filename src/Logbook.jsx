import {Choice} from './Choice.jsx'
import React,{useState} from 'react'
import {IconChevronRight,IconChevronDown,IconArrowRight} from '@tabler/icons-react'
import {clock,actualPath,base,turnFor,describe} from './observations.js'
import {byFull,byId,scopeName,statusOf,short} from './relations.js'
import {isAudited} from './architecture.js'
import labels from './labels.json'
const titles={'dsh-symbol-engine':'符号引擎','dsh-cognitive-bill':'认知账单','dsh-context':'上下文洞察','dsh-agent-insight':'智能体洞察'}
const job=(name,s)=>(isAudited(s.version)&&labels[name])||titles[name]||''
const viewName=phase=>phase==='已激活'?'已加载':phase
const phaseOf=r=>r.phase==='unloading'?'正在卸载':viewName(statusOf([r]))
function activityRow(rows,e){
 const note=describe(rows,e)
 const result=e.session&&e.call&&note.turn.findLast(r=>r.type==='tool/call'&&r.call===e.call&&r.key<e.key)
 switch(e.type){
  case 'user/message':return ['收到用户消息','消息已记入会话，正文不在观察范围内。','sessions']
  case 'assistant/message':return ['记下模型回复','会话中新增了一条助手消息。','sessions']
  case 'assistant/attempt':return ['记录模型调用尝试','这条事件无法证明模型已返回完整回复。','llm']
  case 'llm/stream':
   if(e.plugin)return [note.label,note.text+'。只观察模型调用，插件内的后续处理未跟踪。','llm',e.plugin]
   return ['请求模型',note.sourceFiles.length?'本机请求引用了 '+note.sourceFiles.length+' 份读取结果。仅能确认请求在本机组装。':'观察到本机模型请求，无法确认远端接收情况。','llm',e.model]
  case 'tool/call':{
   const end=e.session&&e.call&&rows.find(t=>t.type==='tool/result'&&t.key>e.key&&t.call===e.call&&t.session===e.session)
   const tip=end?.failed===false?'后续记录确认工具返回成功。':end?.failed===true?'后续记录显示工具返回错误。':'还没有可确认的结果。'
   return ['提出工具调用','本轮提出了 '+(e.tool||'工具')+' 调用。'+tip,'tools',e.tool]
  }
  case 'tool/result':return [e.failed===true?'工具返回错误':e.failed===false?'工具返回成功':'收到工具结果',result?'通过同一会话内的调用标识匹配到先前的 '+result.tool+' 请求。':'当前记录中没有找到匹配的工具请求。','tools',result?.tool]
  case 'fs/observed':{
    const name=actualPath(e,false)?base(e.path):''
    if(e.exists&&name&&['read','read_image','write','edit'].includes(e.tool)){
      const verb=['read','read_image'].includes(e.tool)?'读取':'写入'
      return [verb+'文件','观察到本机文件操作。这里只显示文件名，不显示内容。','tools',name]
    }
    return ['文件事件',note.text,'tools']
  }
  case 'turn/end':return [e.end==='completed'?'本轮完成':'本轮结束','本机记录到这一轮已结束。','agentLoop']
  default:return null
 }
}
export function Recent({feed,openModule,stats:s}){
 const [selection,select]=useState(null)
 const rows=feed.online?feed.rows.filter(r=>!feed.scope||feed.scope===r.session):[]
 const latest=rows.at(-1)
 const turn=turnFor(rows,latest)
 const info=describe(rows,latest)
 const events=turn.map(e=>({e,row:activityRow(turn,e)})).filter(t=>t.row)
 const chosen=events.find(t=>t.e.key===selection)||events.at(-1)
 const registry=chosen&&isAudited(s.version)?byId[chosen.row[2]]:null
 const fileRows=rows.filter(r=>r.type==='fs/observed'&&actualPath(r,false)&&r.exists).slice(-12).reverse()
 const req=turn.filter(e=>e.type==='llm/stream').length,calls=turn.filter(e=>e.type==='tool/call').length,files=info.all.filter(f=>f.exists).length
 const toolsWithResult=new Set(turn.filter(e=>e.type==='tool/result'&&e.call&&e.session&&turn.some(t=>t.type==='tool/call'&&t.call===e.call&&t.key<e.key)).map(e=>e.call))
 const hasStart=turn.some(e=>e.type==='turn/start')
 return <div className="recentView">
  <div className="turnIntro">
    <div><h3>{!latest?'等待会话活动':!hasStart?'最近可见的活动':latest.type==='turn/end'?'最近一轮':'当前一轮'}</h3>
    <p>{!feed.online?'等待 Host 连接。':!latest?'开始会话后，这里会显示模型请求、工具和文件事件。':(feed.gap||!hasStart?'记录不完整，仅统计可见事件。':'')+'观察到 '+req+' 次模型请求、'+calls+' 次工具调用请求。'+(calls?'其中 '+toolsWithResult.size+' 次有返回记录。':'')+(files?'涉及 '+files+' 个本机文件目标。':'未观察到可确认的本机文件目标。')}</p>
    </div><small>{latest?'更新于 '+clock(latest.time):'仅记录事件信息'}</small>
  </div>
  {!!chosen&&<div className="turnGrid">
    <div className="turnSteps">
      {events.map(({e,row},i)=><button className={'turnEvent'+(e.failed?' isBad':'')} key={e.key} aria-pressed={e===chosen.e} onClick={()=>select(e.key)}>
       <small>{clock(e.time)}</small><i/><b>{row[0]}</b><span>{row[3]}</span><IconChevronRight/>
      </button>)}
    </div>
    <div className="turnInfo">
      <small>{clock(chosen.e.time)}　·　{chosen.e.type}</small>
      <h3>{chosen.row[0]}</h3>
      {chosen.row[3]&&<strong>{chosen.row[3]}</strong>}
      <p>{chosen.row[1]}</p>
      {registry&&<div className="jobLink"><small>相关模块的职责</small><button onClick={()=>openModule(registry.key)}>{registry.label} <IconArrowRight/></button>
        <p>{registry.job}</p>
        <small>这里只解释职责，未追踪模块内部调用。</small>
      </div>}
    </div>
  </div>}
  <details className="fileRecent"><summary>最近的本机文件活动 <small>当前观察范围 · 最多 12 条</small><IconChevronDown/></summary>
   {fileRows.map(e=><div className="listRow" key={e.key}><span>{base(e.path)}</span><small>{clock(e.time)} · {e.tool}</small></div>)}
   {!fileRows.length&&<p>当前记录里没有可确认的本机文件目标。命令行等工具可能不提供文件路径。</p>}
  </details>
 </div>
}
function groupRows(list){
 const groups=new Map()
 for(const r of list){const key=r.module||'未取得名称';if(!groups.has(key))groups.set(key,[]);groups.get(key).push(r)}
 return [...groups].map(([name,rows])=>({name,rows}))
}
export function Registry({stats:s,openModule}){
 const [scope,setScope]=useState('live'),[q,search]=useState(''),[filter,pick]=useState('on'),[limit,more]=useState(16)
 const [mode,change]=useState('modules'),[chosen,select]=useState(null)
 const live=scope==='live',preset=s.presets.find(p=>p.id===scope),data=live?s.plugins:preset?.rows||[]
 const groups=groupRows(data),active=data.filter(r=>r.phase==='active'),count=new Set(active.map(r=>r.module).filter(Boolean)).size
 const enabled=data.filter(r=>r.enabled===true).length
 const incomplete=live?s.total==='—':!preset||preset.broken||!Array.isArray(preset.rows)
 const list=mode==='modules'?groups:data.map(r=>({name:r.module||'未取得名称',rows:[r]}))
 const on=r=>live?r.phase==='active':r.enabled===true
 const rows=list.filter(({name,rows:values})=>[name,job(name,s),byFull[name]?.label,...values.map(v=>v.id)].join(' ').toLowerCase().includes(q.trim().toLowerCase())&&(filter==='all'||(filter==='on'?values.some(on):filter==='off'?!values.some(on):values.some(x=>x.phase===filter))))
 const reset=()=>{select(null);more(16)}
 const pickScope=id=>{setScope(id);pick(id==='live'?'on':'all');search('');reset()}
 const label=mode==='modules'?'个模块':'条登记'
 const summary=incomplete?'当前清单不完整，数量待核实。':live?'已加载 '+count+' 个模块':scopeName(scope)+' 预设启用了 '+enabled+' 条登记'
 return <div className="registry">
    <div className="turnIntro">
     <div><h3>{summary}</h3>
      {live&&!incomplete?<details className="whyCount"><summary>这个数字怎么算？ <IconChevronDown/></summary><p>共 {data.length} 条登记，其中 {active.length} 条已加载。同一模块可以登记多次，按模块名合并后共有 {count} 个已加载模块。</p></details>:<p>{incomplete?'这里只显示可取得的记录。':'共 '+data.length+' 条登记，其中 '+active.length+' 条已加载。预设启用和实际加载分别显示。'}</p>}
     </div>
     <div className="listMode"><button aria-pressed={mode==='modules'} onClick={()=>{change('modules');reset()}}>按模块</button><button aria-pressed={mode==='entries'} onClick={()=>{change('entries');reset()}}>逐条登记</button></div>
    </div>
    <div className="filters filters047">
     <Choice label="清单范围" value={scope} onPick={pickScope}
      choices={[['live','本机 Host'],...s.presets.map(p=>[p.id,scopeName(p.id)+' 预设'])]}/>
     <Choice label="状态" value={filter} onPick={id=>{pick(id);reset()}}
      choices={[['all','全部状态'],['on',live?'已加载':'已启用'],['off',live?'未加载':'未启用'],['pending','等待依赖'],['failed','加载失败']]}/>
     <input type="search" placeholder="搜索中文名称、包名或登记编号" aria-label="搜索插件" value={q} onChange={e=>{search(e.target.value);reset()}}/>
     <small>{rows.length} {label}</small>
    </div>
    <div className="moduleHead"><span>模块名称</span><span>原包名</span><span>{live?'加载状态':'启用与加载'}</span><i/></div>
    <div className="results groupList" key={scope+filter+q+mode}>
     {rows.slice(0,limit).map(({name,rows:values},i)=>{
        const key=name+i,desc=job(name,s),match=isAudited(s.version)&&byFull[name],state=values.length===1?phaseOf(values[0]):viewName(statusOf(values))
        const partial=values.some(x=>x.phase==='active')&&!values.every(x=>x.phase==='active')
        return <React.Fragment key={key}>
         <button className="moduleRow" aria-expanded={chosen===key} onClick={()=>select(chosen===key?null:key)}>
          <b>{desc||short(name)}{values.length>1&&<small> × {values.length}</small>}</b>
          <span>{name}{mode==='entries'&&<small>　{values[0].id}</small>}</span>
          <span className={state==='已加载'&&!partial?'yes':state==='加载失败'?'failedStatus':''}>
          {!live&&(values.some(on)?'已启用':'未启用')+' · '}{partial?'部分已加载':state}</span><IconChevronDown/>
         </button>
         {chosen===key&&<div className="entryInfo">
           {values.map((r,n)=><p key={n}>{r.id}　·　{r.enabled===true?'已启用':r.enabled===false?'未启用':'启用状态未知'}　·　{phaseOf(r)}</p>)}
           {match?<button onClick={()=>openModule(match.key)}>查看职责与依赖 <IconArrowRight/></button>:<small>尚未核对该模块的依赖关系。</small>}
         </div>}
        </React.Fragment>
     })}
     {rows.length===0&&<p>{incomplete?'清单待核实。':'当前条件下没有匹配的记录。'}</p>}
     {rows.length>limit&&<button className="minor" onClick={()=>more(limit+32)}>继续显示 · 剩余 {rows.length-limit} {label}</button>}
    </div>
 </div>
}
