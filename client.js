/** The viewer runs on this Mac. Do not embed it on a non-local or shared remote client. */
window.__ModuleLoader__.load({
  id:'dsh-agent-insight',
  factory(require) {
    const React=require('react')
    const h=React.createElement
    // Sidebar glyph from the graphite-black XS icon set; it inherits the host text color.
    function Owl(){
      return h('svg',{width:18,height:18,viewBox:'20 0 160 160',fill:'currentColor','aria-hidden':true,style:{display:'block',flexShrink:0}},
        h('g',{transform:'translate(100 80) scale(1.55) translate(-100 -85)'},
          h('path',{fillRule:'evenodd',d:'M54 63L69.740609 67.872093A9.5 9.5 0 1 0 86.451838 73.044617L96 76Q93 99 71 97Q49 92 54 63Z'}),
          h('g',{transform:'translate(200 0) scale(-1 1)'},h('path',{fillRule:'evenodd',d:'M54 63L69.740609 67.872093A9.5 9.5 0 1 0 86.451838 73.044617L96 76Q93 99 71 97Q49 92 54 63Z'})),
          h('path',{fillRule:'evenodd',d:'M91 101H109L100 111Z'})))
    }
    const viewer='http://127.0.0.1:17326'
    const text=v=>typeof v==='string'?v.trim().slice(0,180):''
    const identity=r=>({id:text(r.id),name:text(r.name)})
    // Read the selector's already-loaded, global model directory. No session
    // projection, settings, credential, discovery or remote catalog request.
    function snapshot(ctx){
      try{
        const directory=ctx.get('modelDirectories')
        const state=directory?.catalogState?.getSnapshot?.()??directory?.catalog?.store?.getSnapshot()
        const c=state?.status==='ready'?state.value:null
        if(!Array.isArray(c?.groups))return null
        return {groups:c.groups.map(p=>({...identity(p),models:p.models.map(identity)})),
          failed:(c.failures||[]).map(identity),
          selected:{provider:text(c.default?.provider),model:text(c.default?.model)}}
      }catch{return null}
    }
    async function saveImage(buffer){
      if(!(buffer instanceof ArrayBuffer)||buffer.byteLength<32||buffer.byteLength>64*1024*1024)return 'error'
      const bytes=new Uint8Array(buffer,0,8)
      if(![137,80,78,71,13,10,26,10].every((b,i)=>b===bytes[i]))return 'error'
      const url=URL.createObjectURL(new Blob([buffer],{type:'image/png'}))
      try{
        const result=await window.dshDesktop.fileActions.save({url,mode:'saveAs',mediaType:'image/png',name:'智能体洞察-'+new Date().toISOString().slice(0,19).replace(/\D/g,'')+'.png'})
        return result?.status==='saved'?'saved':result?.status==='cancelled'?'cancelled':'error'
      }catch{return 'error'}finally{URL.revokeObjectURL(url)}
    }
    async function bindSession(id,salt){
      if(typeof id!=='string'||!id||!/^[0-9a-f]{48}$/.test(salt))return ''
      const bytes=new TextEncoder().encode('insight:'+salt+':'+id)
      const buf=await window.crypto.subtle.digest('SHA-256',bytes)
      return Array.from(new Uint8Array(buf,0,8),b=>b.toString(16).padStart(2,'0')).join('')
    }
    function Monitor({ctx,rail=false,sessionId}){
      const [retry,setRetry]=React.useState(0)
      const [status,setStatus]=React.useState('加载本机观察器…')
      const frame=React.useRef(null)
      React.useEffect(()=>{
        let last='',live=true,ready=false,saving=false,providers=[]
        const send=value=>{if(live)frame.current?.contentWindow?.postMessage(value,viewer)}
        function update(){
          if(!ready||!live||rail)return
          const data={type:'agent-insight:models',catalog:snapshot(ctx),providers,canSave:!!window.dshDesktop?.fileActions?.save}
          const json=JSON.stringify(data)
          if(json!==last){last=json;send(data)}
        }
        async function registered(){
          try{
            const result=await ctx.get('remote')?.llm?.listProviders()
            if(result?.ok&&Array.isArray(result.value))providers=result.value.map(identity)
          }catch{}
          update()
        }
        const onMessage=e=>{
          if(e.source!==frame.current?.contentWindow||e.origin!==viewer)return
          if(e.data==='agent-insight:ready'){
            clearTimeout(timer);setStatus('')
          }else if(e.data==='agent-insight:viewer'){
            ready=true;last=''
            if(!rail){update();registered()}
          }else if(ready&&rail&&e.data?.type==='agent-insight:bind'){
            const {salt}=e.data
            if(typeof salt!=='string'||!/^[0-9a-f]{48}$/.test(salt))return
            bindSession(sessionId,salt).catch(()=>'').then(scope=>send({type:'agent-insight:scope',salt,scope}))
          }else if(ready&&rail&&e.data==='agent-insight:full'){
            ctx.get('layout')?.selectPanel?.('agent-insight')
          }else if(ready&&!rail&&!saving&&e.data?.type==='agent-insight:save'&&Number.isSafeInteger(e.data.seq)){
            saving=true
            saveImage(e.data.png).catch(()=>'error').then(status=>{
              saving=false;send({type:'agent-insight:saved',seq:e.data.seq,status})
            })
          }
        }
        window.addEventListener('message',onMessage)
        const refresh=rail?null:setInterval(update,1800)
        const timer=setTimeout(()=>{if(retry<2)setRetry(retry+1);else setStatus('没有连接到本机观察器。请检查 Harness 后台是否已启动。')},4000)
        frame.current?.contentWindow?.postMessage('agent-insight:ping','http://127.0.0.1:17326')
        return ()=>{live=false;clearTimeout(timer);clearInterval(refresh);window.removeEventListener('message',onMessage)}
      },[retry,rail,sessionId])
      if(!(location.protocol==='dsh-app:' && location.hostname==='app'))
        return h('p',null,'智能体洞察仅在本机桌面使用。')
      return h('div',{style:{display:'flex',flexDirection:'column',height:'100%',minHeight:0,width:'100%',flex:1,overflow:'hidden'}},
        status?h('div',{style:{padding:'10px 18px',fontSize:'13px'}},status,' ',h('button',{onClick:()=>setRetry(0)},'重新连接')):null,
        h('iframe',{key:retry,ref:frame,title:'智能体洞察 · 本机运行过程',src:viewer+(rail?'/#rail':'/'),referrerPolicy:'no-referrer',sandbox:'allow-same-origin allow-scripts',style:{width:'100%',border:'0',flex:1,minHeight:0}}))
    }
    return {inject:['slots'],apply(ctx){
      // Optional service. The existing main page still works without a right bar.
      ctx.inject?.(['sidebarRightTabs'],scope=>{
        const id='dsh-agent-insight',kind='agent-insight',title=()=>'智能体洞察'
        function Tab({sessionId,useTabInfo}){
          const info=useTabInfo?.()
          if(info?.tab?.visible===false)return null
          return h(Monitor,{ctx:scope,rail:true,sessionId,key:sessionId})
        }
        scope.effect(()=>scope.sidebarRightTabs.register({
          id,kind,title,keepMounted:false,
          guide:[{id:'observe',order:60,title,description:()=>'查看本机工具、文件和模型请求',icon:Owl}]
        }))
        for(const [name,component] of [
          ['sidebar.right.pane.tab',Tab],
          ['sidebar.right.pane.tab.title',()=>h('span',{style:{display:'inline-flex',alignItems:'center',gap:6}},h(Owl),title())]
        ])scope.effect(()=>scope.slots.inject(name,()=>scope.slots.register({name,key:id},component)))
      })
      ctx.slots.inject('sidebar.panellist',()=>ctx.slots.register({name:'sidebar.panellist',id:'agent-insight',order:30,label:'智能体洞察'},Owl))
      ctx.slots.inject('main',()=>ctx.slots.register({name:'main',key:'agent-insight'},()=>h(Monitor,{ctx})))
    }}
  }
})
