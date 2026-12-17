import {describeCall,outcome} from './pluginActivity.js'
// Consume only the observer's filtered event stream. Never fetch session history.
const usable = new Set(['user/message','assistant/message','assistant/attempt','tool/call','tool/result','fs/observed','llm/stream','turn/start','turn/end'])
export const clock = t => t ? new Date(t).toLocaleTimeString('zh-CN',{hour12:false}) : '—'
export const base = (path='') => path.split('/').at(-1) || '/'
export const cut = (s,n=20) => Array.from(s||'').length>n ? Array.from(s).slice(0,n-6).join('')+'…'+Array.from(s).slice(-5).join('') : s
const byKey = (a,b) => a.key-b.key
export function clean(rows) {
  return rows.filter(r=>r.kind==='event' && usable.has(r.type) && Number.isSafeInteger(r.key)).sort(byKey)
}
export const successfulRead = e=>e?.type==='fs/observed'&&e.exists&&['read','read_image'].includes(e.tool)
export const actualPath = (e,proof) => !e.otherHost && typeof e.path==='string' && (proof? e.path==='临时目录/读我.md':e.path.startsWith('/')&&!/(^|\/)\.dsh\/sessions(?:\/|$)/.test(e.path))
export function turnFor(rows,target){
 if(!target)return []
 if(!target.session)return [target]
 const log=rows.filter(r=>r.session===target.session&&r.key<=target.key)
 const start=log.findLastIndex(r=>r.type==='turn/start')
 return log.slice(Math.max(0,start))
}
export function requestFiles(rows,request,proof=false){
 if(!request?.session||request.type!=='llm/stream')return []
 const hit=[]
 for(const id of new Set(request.results||[])){
   if(!id)continue
   const events=rows.filter(r=>r.session===request.session&&r.call===id&&r.key<request.key).sort(byKey)
   const result=events.findLast(r=>r.type==='tool/result')
   if(!result||result.failed!==false)continue
   const file=events.findLast(r=>r.key<result.key&&successfulRead(r)&&actualPath(r,proof))
   if(!file)continue
   const call=events.findLast(r=>r.type==='tool/call')
   if(call&&(call.key>=file.key||call.tool!==file.tool))continue
   hit.push(file)
 }
 return hit.sort(byKey)
}
const roleCount=r=>Object.values(r.roles||{}).reduce((a,b)=>a+b,0)
export function describe(rows,target,proof=false){
 const turn=turnFor(rows,target),last=fn=>turn.findLast(fn)
 const request=last(e=>e.type==='llm/stream')
 const tool=last(e=>e.type==='tool/call')
 const mcp=last(e=>e.type==='tool/call'&&/^mcp__.+__/.test(e.tool))
 const seen=turn.filter(e=>e.type==='fs/observed'&&actualPath(e,proof))
 const sourceFiles=requestFiles(turn,request,proof)
 const byPath=new Map()
 for(const e of [...sourceFiles,...seen].sort(byKey)){
   byPath.delete(e.path)
   byPath.set(e.path,e)
 }
 const files=[...byPath.values()]
 // Keep the two most recently touched targets. Always name their true parent.
 const recent=files.slice(-2).reverse()
 const record=target||{}
 const matched=record.call&&record.session?last(e=>e.call===record.call&&e.type==='tool/call'):null
 const parent=recent[0]?.path.split('/').slice(0,-1).join('/')||'/'
 const file=recent[0],type=record.type
 const linked=recent.filter(f=>sourceFiles.some(s=>f.key===s.key))
 const info={target,turn,request,tool,mcp,files:recent,all:files,parent,linked,sourceFiles,lit:[],paths:[],label:'等待会话活动',text:'在 Harness 发出消息后，这里会跟随本机事件。',tag:null}
 const set=(label,text,lit=['host'],paths=[],tag=null)=>Object.assign(info,{label,text,lit,paths,tag})
 if(type==='turn/start')set('本轮开始','Host 已开始新一轮。')
 if(type==='user/message')set(proof?'测试提问':'用户消息',proof?'测试脚本提问「读我.md 里说，明早先做什么？」':'本机会话已记入用户消息。',['ui','host'],['ui'])
 if(type==='assistant/message')set(proof?'预设答复':'助手消息',proof?'会话记下脚本预设的答复「明早先验收文件回放。」':'本机会话已记入助手消息。',['host','ui'],['-ui'])
 if(type==='assistant/attempt')set('模型尝试','本机记入了一次模型调用尝试。')
 if(type==='tool/call'){
  const isMcp=mcp?.key===record.key
  set('请求调用 '+cut(record.tool,14),'已提出 '+record.tool+' 调用。'+(isMcp?'工具名可见，服务位置未确认。':'等待工具结果。'),isMcp?['host','mcp']:['host'],isMcp?['hostGit']:[])
 }
 if(proof&&type==='tool/call'&&record.tool==='read'&&record.call&&rows.some(f=>f.type==='fs/observed'&&f.session===record.session&&f.call===record.call&&f.key>record.key&&actualPath(f,true))){
  set('调用 read','脚本发出 read 调用，目标是临时目录里的读我.md。',['host','notes'],['-notes'],[385,516,'读取指令'])
 }
 if(type==='tool/result'){
  const what=matched?.tool||'工具'
  const onMcp=/^mcp__.+__/.test(what)
  set(record.failed?'工具返回错误':'工具结果已记录',what+(record.failed?' 返回错误，原因未确认。':' 的结果已记入会话。'),onMcp?['mcp','host']:['host'],onMcp?['-hostGit']:[])
 }
 if(proof&&type==='tool/result'&&!record.failed)set('结果记入会话','读取结果已写入临时会话。',['host','ui'],['-ui'])
 if(type==='fs/observed'){
  const write=['write','edit'].includes(record.tool)&&record.exists
  const read=successfulRead(record)
  const ok=actualPath(record,proof)&&(read||write)&&file?.key===record.key
  const name=ok?base(record.path):'目标'
  const word=!record.exists?'目标不存在':!ok?'目标待确认':read?'已读':write?'已写':'已观察'
  set(word+' · '+cut(name,13),proof&&ok?'安装包内的 read 工具已实际读取读我.md。':ok?record.tool+' · '+word+' '+name:record.tool+' · '+(record.exists?'目标位置或读写方向未确认。':'目标不存在。'),ok?['notes','host']:['host'],ok?[write?'-notes':'notes']:[],ok?[385,516,word]:null)
 }
 if(type==='llm/stream'){
  const count=sourceFiles.length
  const body=count?'引用了 '+count+' 份文件的读取结果':'包含 '+roleCount(record)+' 条消息'
  set(count?'请求引用读取结果':'本机组装请求',proof?(count?'第二次请求已引用读取结果，在本机截获。':'第一次请求只有提问，在本机截获。'):body+'。仅能确认本机请求。',['host','llm',...linked.map(x=>recent.indexOf(x)===0?'notes':'todo')],['hostModel'],[707,475,proof?(count?'第二次请求':'第一次请求'):'本机请求'])
 }
 if(type==='llm/stream'&&record.plugin)set(outcome(record.outcome),describeCall(record),['host','llm'])
 if(type==='turn/end'){
  const completed=record.end==='completed'
  set(completed?'本轮完成':'本轮结束',(!completed&&record.end?record.end+' · ':'')+summary(info,proof),[])
 }
 return info
}
export function summary(info,proof=false){
 const calls=info.turn.filter(e=>e.type==='tool/call').length
 const reqs=info.turn.filter(e=>e.type==='llm/stream').length
 const linked=info.sourceFiles.length?' · 请求引用 '+info.sourceFiles.length+' 份读取结果':''
 return reqs+' 次模型请求 · '+calls+' 次工具调用请求 · '+(info.all.length?info.all.length+' 个文件目标':'未观察到文件目标')+linked+(proof?' · 未联网':'')
}
export function proofEvents(records){
 const rows=clean(records||[])
 const two=rows.filter(e=>e.type==='llm/stream')
 if(two.length!==2||two.some(e=>e.provider!=='isolated')||requestFiles(rows,two[1],true).length!==1)throw Error('隔离测试没有得到可核对的读取结果')
 const events=rows.filter(e=>['user/message','tool/call','fs/observed','tool/result','llm/stream'].includes(e.type)||(e.type==='assistant/message'&&e.key>two[1].key))
 if(events.map(e=>e.type).join()!=='user/message,llm/stream,tool/call,fs/observed,tool/result,llm/stream,assistant/message'||events.some(e=>!e.session||e.session!==two[1].session))throw Error('实测顺序与已知版本不匹配')
 return events
}
