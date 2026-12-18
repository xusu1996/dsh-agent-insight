import {useEffect,useState} from 'react'
const desktop='dsh-app://app'
const fromApp=e=>window.parent!==window&&e.source===window.parent&&e.origin===desktop

export function useBinding(salt){
  const [binding,set]=useState(null)
  useEffect(()=>{
    if(!salt||window.parent===window)return
    const request=()=>window.parent.postMessage({type:'agent-insight:bind',salt},desktop)
    const receive=e=>{
      if(!fromApp(e))return
      if(e.data==='agent-insight:ping'){queueMicrotask(request);return}
      if(e.data?.type!=='agent-insight:scope'||e.data.salt!==salt)return
      set({salt,scope:/^[0-9a-f]{16}$/.test(e.data.scope)?e.data.scope:null})
    }
    window.addEventListener('message',receive)
    request()
    return ()=>window.removeEventListener('message',receive)
  },[salt])
  return salt&&binding?.salt===salt?binding.scope:undefined
}
export const openFull=()=>window.parent.postMessage('agent-insight:full',desktop)
export function useDesktop(){
  const [state,set]=useState(null)
  useEffect(()=>{
    if(window.parent===window)return
    const ready=()=>{
      window.parent.postMessage('agent-insight:ready',desktop)
      window.parent.postMessage('agent-insight:viewer',desktop)
    }
    const receive=e=>{
      if(!fromApp(e))return
      if(e.data==='agent-insight:ping')ready()
      if(e.data?.type==='agent-insight:models')set(e.data)
    }
    window.addEventListener('message',receive)
    ready()
    return ()=>window.removeEventListener('message',receive)
  },[])
  return state
}

let counter=0
export async function savePNG(blob,canSave){
  if(window.parent===window){
    const url=URL.createObjectURL(blob)
    const link=document.createElement('a')
    link.href=url
    link.download='智能体洞察-'+Date.now()+'.png'
    document.body.appendChild(link)
    link.click()
    link.remove()
    setTimeout(()=>URL.revokeObjectURL(url),30000)
    return 'download'
  }
  if(!canSave)return 'unavailable'
  const seq=++counter,png=await blob.arrayBuffer()
  return new Promise(resolve=>{
    const finish=result=>{
      window.removeEventListener('message',receive)
      clearTimeout(timer)
      resolve(result)
    }
    const receive=e=>{
      if(fromApp(e)&&e.data?.type==='agent-insight:saved'&&e.data.seq===seq)finish(e.data.status)
    }
    const timer=setTimeout(()=>finish('timeout'),305000)
    window.addEventListener('message',receive)
    window.parent.postMessage({type:'agent-insight:save',seq,png},desktop,[png])
  })
}
