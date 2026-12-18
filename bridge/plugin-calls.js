// Cordis rebinds listener receivers to the observer. Only the original LLM
// receiver can identify the service consumer. These internal keys are optional.
const original=Symbol.for('cordis.original'),caller=Symbol.for('cordis.caller')
const printable=s=>typeof s==='string'&&s.length>0&&s.length<=250&&!/[\u0000-\u001f\u007f]/.test(s)
const validPackage=s=>printable(s)&&/^(?:@[a-z0-9][a-z0-9._-]*\/)?[a-z0-9][a-z0-9._-]*$/i.test(s)
const limit=64,retain=2400,expiry=10*60*1000

// Match by fiber identity, never by display name, time, current tab or model.
// Anonymous ctx.inject scopes descend from the registered plugin. Stop at the
// first owning registration, even if it isn't an installed desktop extension.
export function pluginSource(receiver,ctx,installed){
  try{
    if(!installed.size)return
    let fiber=receiver?.[original]?.[caller]?.fiber
    if(!fiber)return
    const entries=new Map()
    for(const entry of ctx.loader.entries()){
      const owner=entry.fiber?.ctx?.fiber
      if(owner)entries.set(owner,entries.has(owner)?null:entry)
    }
    for(let i=0;fiber&&i<32;i++){
      if(entries.has(fiber)){
        const e=entries.get(fiber),name=e?.options?.name
        if(e&&!e.disabled&&!e.options.group&&fiber.state===2&&installed.has(name)&&validPackage(name))return name
        return
      }
      const parent=fiber.parent?.fiber
      if(!parent||parent===fiber||fiber.entry&&fiber.entry!==parent.entry)return
      fiber=parent
    }
  }catch{/* Unsupported runtime: keep the ordinary, unattributed event. */}
}

const outcomes=new Map([['stop','return'],['tool-calls','return'],['aborted','aborted'],['error','failed'],['max-tokens','limited']])
export function pluginCalls(ctx,alias,enabled,note,clock=Date.now,sessionKey=alias){
  let installed=new Set(),epoch=0,seq=0
  const calls=new Map()
  function clear(){epoch++;calls.clear()}
  function extensions(names){
    installed=new Set(Array.isArray(names)?names.filter(validPackage):[])
  }
  function finish(row,state){
    if(!row||row.ended||!calls.has(row.id))return
    row.ended=clock()
    row.state=state
    delete row.signal
  }
  function snapshot(now){
    const rows=[]
    for(const row of calls.values()){
      if(!row.ended){
        if(row.signal?.aborted)finish(row,'aborted')
        else if(now-row.since>=expiry)finish(row,'unknown')
      }
      if(row.ended&&now-row.ended>retain){calls.delete(row.id);continue}
      const {signal,...safe}=row
      rows.push(safe)
    }
    return rows
  }
  function request(receiver,options){
    try{
      if(!enabled()||!printable(options?.model)||!printable(options.provider))return
      const plugin=pluginSource(receiver,ctx,installed)
      if(!plugin)return
      const meta={plugin,provider:options.provider,model:options.model,session:sessionKey(options.sessionId)}
      const signal=options.signal,scope=epoch
      function begin(){
        if(scope!==epoch||!enabled())return
        if(calls.size>=limit){
          const old=[...calls.values()].find(r=>r.ended)
          if(!old){note(()=>({type:'llm/stream',...meta}));return}
          calls.delete(old.id)
        }
        const id=alias('plugin-call-'+(++seq)),row={id,...meta,since:clock(),state:'work',signal}
        calls.set(id,row)
        note(()=>({type:'llm/stream',...meta,request:id}))
        return row
      }
      return {begin,fail:()=>finish(begin(),'failed')}
    }catch{}
  }

  // Observe only pulls made by the consumer. Never prefetch, consume text,
  // transform chunks, or substitute promises, results, errors or cancellation.
  function watch(source,req){
    const wrapped=new WeakMap()
    function wrap(target){
      if(wrapped.has(target))return wrapped.get(target)
      let row,started=false
      const methods=new Map()
      const proxy=new Proxy(target,{get(obj,key){
        const fn=Reflect.get(obj,key,obj)
        if(typeof fn!=='function')return fn
        if(methods.has(key))return methods.get(key)
        const desc=Reflect.getOwnPropertyDescriptor(obj,key)
        if(desc&&!desc.configurable&&!desc.writable&&'value' in desc)return fn
        let call
        if(key===Symbol.asyncIterator)call=(...args)=>{
          const iterator=Reflect.apply(fn,obj,args)
          try{return wrap(iterator)}catch{return iterator}
        }
        else if(key==='next'||key==='throw'||key==='return')call=(...args)=>{
          try{
            if(!started&&key==='next'){started=true;row=req.begin()}
            if(key!=='next')finish(row,key==='return'?'aborted':'failed')
          }catch{}
          const failure=()=>{try{finish(row,row?.signal?.aborted?'aborted':'failed')}catch{}}
          let result
          try{result=Reflect.apply(fn,obj,args)}catch(e){failure();throw e}
          if(row&&!row.ended){
            const onResult=item=>{
              try{
                if(row.signal?.aborted)finish(row,'aborted')
                else if(item.done)finish(row,'unknown')
                else if(item.value?.type==='finish')finish(row,outcomes.get(item.value.reason?.kind)||'unknown')
              }catch{}
            }
            try{if(typeof result?.then==='function')result.then(onResult,failure);else onResult(result)}catch{}
          }
          return result
        }
        else call=fn.bind(obj)
        methods.set(key,call)
        return call
      }})
      wrapped.set(target,proxy)
      return proxy
    }
    try{return wrap(source)}catch{return source}
  }
  return {clear,snapshot,extensions,request,watch}
}
