import {describe,actualPath,successfulRead,cut} from './observations.js'
export function endpoint(event){
 if(!event)return null
 if(event.type==='llm/stream'){
   const name=event.model||event.provider
   if(name)return {id:'llm',name,adapter:'llm'}
 }
 if(event.type!=='tool/call')return null
 const tool=event.tool||''
 if(tool==='web_fetch'||tool==='web_search')return {id:'web',name:tool==='web_fetch'?event.domain||'网页抓取':'网页搜索',adapter:'web'}
 if(['bash','pwsh','terminal','bash_persistent','pwsh_persistent'].includes(tool))return {id:'shell',name:tool,adapter:'shell'}
 if(/^mcp__.+__/.test(tool))return {id:'mcp',name:tool.slice(5).split('__')[0],adapter:'mcp'}
 if(/^cua_/.test(tool)||tool==='computer_use')return {adapter:'cu'}
 return null
}
export function transmission(rows,event,proof=false){
 const info=describe(rows,event,proof)
 if(!event)return {info}
 const reverse=event.type==='tool/result'
 const request=reverse&&event.call&&event.session?info.turn.findLast(r=>r.type==='tool/call'&&r.call===event.call&&r.key<event.key):event
 const target=endpoint(request)
 let flow,lit=['host']
 if(event.type==='user/message'||event.type==='assistant/message'){
   flow=event.type==='user/message'?'ui':'back';lit=['ui','host']
 }else if(event.type==='llm/stream'||target?.adapter){
   const id=target?.adapter||'llm'
   flow=id;lit=['host',id]
   if(id==='web')info.text=request.tool+' · '+(reverse?'工具'+(event.failed?'报错':'返回'):'请求')+' '+target.name
 }else if(event.type==='fs/observed'&&event.otherHost&&event.exists&&['read','read_image','write','edit'].includes(event.tool)){
   info.text='已观察到其他执行主机的文件操作，未确认主机名称。'
   return {info,target:{id:'remote',name:'其他执行主机'},flow:'remote',reverse:['read','read_image'].includes(event.tool)}
 }else if(event.type==='fs/observed'&&actualPath(event,proof)&&event.exists){
   if(successfulRead(event))flow='read'
   if(['write','edit'].includes(event.tool))flow='write'
   if(flow)lit=['fs','host']
 }else if((event.type==='tool/call'||reverse)&&['read','read_image','write','edit'].includes(request?.tool)){
   flow=reverse?'ret':'toTool';lit=['fs','host']
 }else if(event.type==='turn/end')lit=[]
 return {info,target,reverse,flow,lit,label:cut(info.label,21)}
}
