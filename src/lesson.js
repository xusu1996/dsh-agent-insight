// Explanation only. Never route live events through the application directories.
export const steps=[
  ['agentLoop','开始本轮','收到任务','智能体运行循环开始处理这轮任务。'],
  ['sessions','整理历史','准备上下文','会话记录提供历史消息，供这次请求使用。'],
  ['llm','请求模型','请求模型','模型在这个例子中提出读取文件的请求。'],
  ['tools','调度工具','按需调用工具','工具服务调度 read。无需工具的对话可以跳过这一步。'],
  ['sessions','记录结果','工具返回','工具返回的结果记入会话，下一次请求可以引用。'],
  ['agentLoop','继续判断','继续处理','智能体运行循环发起下一步，模型结合工具结果作答。'],
  ['agentLoop','结束本轮','本轮完成','本例已得到答复。这些蓝色标注说明模块职责，不代表读写了上方目录。']
]
export function lesson(){
 return {kind:'cycle',rows:steps.map(([part,hint,phase,text],i)=>({
  part,hint,phase,text,key:i+1,session:'lesson',
  ...([2,5].includes(i)?{type:'llm/stream',provider:'demo',model:'DeepSeek-V4.1-Pro'}:{type:'explain'})
 }))}
}
