import React,{useState,useEffect,useRef,useLayoutEffect} from 'react'
import {IconDownload,IconX,IconShieldCheck} from '@tabler/icons-react'
import {savePNG} from './desktop.js'
import {paint,poster} from './painter'
export function Share({scene,close,canSave}){
 const dialog=useRef(),preview=useRef()
 const snapshot=scene
 const [large,zoom]=useState(false)
 const [saving,busy]=useState(false),[notice,note]=useState('')
 const [card,variant]=useState(true),[summary,count]=useState(true),[mask,hide]=useState(true),[credit,sign]=useState(true),[name,author]=useState(''),[ready,set]=useState(null),[error,fail]=useState('')
 useEffect(()=>{const el=dialog.current;el.showModal();return()=>el.close()},[])
 useLayoutEffect(()=>{
   const p=preview.current
   if(p){p.scrollLeft=Math.max(0,(p.scrollWidth-p.clientWidth)/2);p.scrollTop=0}
 },[large,ready])
 const sig=JSON.stringify([card,summary,mask,credit,name])
 useEffect(()=>{
  zoom(false)
  let left=false
  fail('');set(null);note('')
  const p=preview.current;p.replaceChildren()
  const result=card?poster(snapshot,summary,name.trim(),credit,mask):paint(snapshot,mask,summary,name.trim(),credit)
  result.then(canvas=>{
   if(left)return
   canvas.setAttribute('aria-label',card?'分享卡预览':'全景图预览')
   p.replaceChildren(canvas)
   canvas.toBlob(blob=>{
    if(left)return
    if(!blob){fail('图片生成失败');return}
    set({blob,w:canvas.width,h:canvas.height,sig})
   },'image/png')
  }).catch(()=>{if(!left)fail('图片生成失败')})
  return()=>{left=true}
 },[sig,snapshot])
 const ok=ready?.sig===sig
 return <dialog className="exportDialog" ref={dialog} onCancel={e=>{e.preventDefault();close()}} aria-label="导出图片">
  <div className="modalHead"><h3>导出图片</h3><small>{ok?'PNG　'+ready.w+' × '+ready.h:error||'正在生成…'}</small><button onClick={close} aria-label="关闭预览"><IconX/></button></div>
  <div className="shareBody">
   <button type="button" className={'exportPreview preview '+(card?'portrait ':'')+(large?'magnified':'')} onClick={()=>zoom(!large)} aria-label={large?'缩小预览':'放大预览'} title={large?'缩小预览':'放大预览'} ref={preview}/>
   <div className="config">
    <div className="seg"><button aria-pressed={card} onClick={()=>variant(true)}>分享卡</button><button aria-pressed={!card} onClick={()=>variant(false)}>全景图</button></div>
    <p>{card?'按画布分组，每组最多三行。统计取自本机清单。':'保留所有展开且可见的节点，包含画面外的分支。'}</p>
    <label className="opt"><input type="checkbox" checked={summary} onChange={e=>count(e.target.checked)}/>显示连接统计</label>
    <label className="opt"><input type="checkbox" checked={mask} onChange={e=>hide(e.target.checked)}/>隐藏自选名称</label>
    <details className="privacyList"><summary>{mask?'已替换':'可替换'} {scene.redacted} 项 · 查看范围</summary><p>保留内置模块、桌面标准配置、已识别插件与固定入口。其他名称按类型编号。下列对照仅本机可见。</p>
      {scene.rows.filter(b=>!b.safe).map(b=><div key={b.id}><span>{b.n.name}</span><small>→ {b.alias}</small></div>)}
    </details>
    <label className="opt"><input type="checkbox" checked={credit} onChange={e=>sign(e.target.checked)}/>署名</label>
    {credit&&<input aria-label="自定义署名" className="signature" value={name} maxLength={12} placeholder="选填，最多 12 字" onChange={e=>author(e.target.value)}/>}
    <p className={'protect '+(mask?'':'gold')}><IconShieldCheck/>{mask?'不含完整路径和会话正文。统计取自本机清单，署名按填写内容显示。':'会保留原始名称。保存前请检查文件、目录和署名。'}</p>
    <button className="zoomExport" onClick={()=>zoom(!large)}>{large?'适应窗口':'放大查看'}</button>
    {notice&&<p role="status">{notice}</p>}
    <button type="button" className="primary download" disabled={!ok||saving} onClick={async()=>{
      busy(true)
      try{
        const status=await savePNG(ready.blob,canSave)
        note(({download:'已请求下载',saved:'图片已保存',cancelled:'已取消保存',canceled:'已取消保存',unavailable:'当前宿主不支持保存',timeout:'保存超时'})[status]||'图片未保存')
      }catch{note('未能保存图片，请重试')}finally{busy(false)}
    }}><IconDownload/>保存 PNG</button>
   </div>
  </div>
 </dialog>
}
