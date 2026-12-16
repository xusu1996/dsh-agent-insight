import {modelKey} from './models.js'
export const scenarios={
  cycle:['一轮对话','原理示意','在原画布上看智能体怎样组织一次工具调用。'],
  file:['读取文件','隔离实测','读取临时文件，核对两次本机请求的差别。'],
  model:['调用模型','模拟示例','查看模型请求和回复的方向。'],
  mcp:['调用 MCP','模拟示例','通过 MCP 查询剪映项目，等候工具返回。'],
  desktop:['操作电脑','模拟示例','用 Computer Use 打开 Chrome，读取页面标题。'],
  team:['智能体协作','模拟示例','查看分派、并行工作和分别返回的路径。'],
  background:['后台运行','模拟示例','观察持续运行、信号中断与任务结束。'],
}
const sample=(name,status='示例')=>({name,status})
export function demoGroups(kind,apps=[]){
  const local=kind==='file'
  const provider=local?'isolated':'demo',model=local?'本机截获点':'DeepSeek-V4.1-Pro'
  return {mcp:[sample('剪映')],llm:[{...sample(model,local?'未联网':'模拟模型'),provider,key:modelKey(provider,model)}],
    browser:['Chrome','Safari'].map(name=>({...sample(name),icon:apps.find(a=>a.name===name)?.icon}))}
}
export function simulation(kind){
  const question={type:'user/message',phase:'收到提问',text:'收到一条示例任务。'}
  const answer={type:'assistant/message',phase:'返回会话',text:'将示例结果交回会话。'}
  const request={type:'llm/stream',provider:'demo',model:'DeepSeek-V4.1-Pro',phase:'请求模型',text:'模型适配将请求交给示例模型。'}
  const reply={...request,inbound:true,phase:'模型回复',text:'示例模型返回一条回复。'}
  const call=(tool,phase,text,call='a')=>({type:'tool/call',tool,call,phase,text})
  const result=(phase,text,call='a')=>({type:'tool/result',failed:false,call,phase,text})
  const tracks={
    model:[question,request,reply,answer],
    mcp:[question,request,{...reply,text:'模型提出查询剪映项目的工具调用。'},
      call('mcp__剪映__list_projects','调用 MCP','MCP 客户端向剪映服务查询项目。'),
      result('收到工具结果','剪映服务返回示例项目列表。'),{...request,text:'把工具结果交给模型整理。'},reply,answer],
    desktop:[question,call('cua_run_code','打开 Chrome','向 Chrome 发出打开示例页面的指令。'),
      result('窗口已打开','Chrome 返回示例窗口。'),call('cua_run_code','读取标题','请求获取当前页面标题。','b'),
      result('收到页面标题','Chrome 返回示例页面标题。','b'),answer]
  }
  return {kind,rows:tracks[kind].map((x,i)=>({...x,key:i+1,session:'simulation'}))}
}
