import {preserveMissing} from './preferences.js'
import {keys,readPreferences} from './preferences.js'
import {channels,primary} from './startup.js'
import {observe} from './observe.js'
import {copy,addSource,toggle,sides} from './tree.js'
import safari from './art/compass.svg'
import {validName,core} from './architecture.js'
import feishu from './art/message-2.svg'
import wecom from './art/messages.svg'
import bill from './art/bill.svg'
import symbolEngine from './art/symbol-engine.svg'
import inside from './art/inside.svg'
import context from './art/file-description.svg'

export const pluginArt={'dsh-symbol-engine':['符号引擎',symbolEngine],'@deepseek-ai/dsh-feishu':['飞书',feishu],'@deepseek-ai/dsh-wecom':['企业微信',wecom],'dsh-cognitive-bill':['认知账单',bill],'dsh-agent-insight':['智能体洞察',inside],'dsh-context':['上下文洞察',context]}
const privateDir=p=>/(^|\/)\.dsh\/sessions(?:\/|$)/.test(p)
const base=p=>p.split('/').pop()||'/'
const under=(p,a)=>p===a||p.startsWith(a==='/'?'/':a+'/')
const init=()=>({next:1,nodes:{},roots:Object.fromEntries(sides.map(s=>[s,[]]))})
export const key=keys.map
export const prefs=()=>readPreferences('map')
const stable=n=>n.h?.host||n.adapter
export function save(g,muted,pin,stars=[],parked=[],unresolved){
  const nodes=Object.values(g.nodes).filter(stable)
  const state={parked:parked.filter(id=>g.nodes[id]?.h?.host),starter:Object.values(g.nodes).some(n=>n.starter),stars:stars.filter(id=>g.nodes[id]?.h?.host),partial:nodes.filter(n=>n.dir&&!n.loaded&&n.kids.length).flatMap(n=>n.kids.map(k=>g.nodes[k].h?.host).filter(Boolean)),
    skipped:nodes.filter(n=>n.skipLevel).map(n=>n.id),
    limits:Object.fromEntries(nodes.filter(n=>n.limit).map(n=>[n.id,n.limit])),open:nodes.filter(n=>n.open).map(n=>n.id),hidden:nodes.filter(n=>n.hidden).map(n=>n.id),
    order:Object.fromEntries([...nodes.map(n=>[n.id,n.kids]),...Object.entries(g.roots)].map(([id,kids])=>[id,kids.filter(k=>stable(g.nodes[k]))]).filter(([,kids])=>kids.length)),
    sources:g.roots.D.map(id=>g.nodes[id].h?.host).filter(Boolean),muted,pin:pin&&g.nodes[pin]?.h?.host?pin:''}
  if(unresolved)preserveMissing(state,unresolved,g.nodes)
  try{localStorage.setItem(key,JSON.stringify(state));return true}catch{return false}
}
export const empty=()=>{
  const g=init()
  for(const [id,[name,pkg]] of Object.entries(channels)){
    g.nodes[id]={id,name,kids:[],adapter:true,pkg,hidden:!primary.includes(id)}
    g.roots.R.push(id)
  }
  return g
}
export function system(roots){
  const mounts=roots.map(r=>r.path)
  const home=roots.find(r=>r.name==='.dsh')?.path?.slice(0,-5)
  const app=roots.find(r=>r.art==='dsh')?.path
  if(!home||!app)throw Error('尚未取得应用和用户目录')
  const archive=app+'/Contents/Resources/app.asar'
  const modules=archive+'/dsh/node_modules/@deepseek-ai'
  const data=home+'/.dsh',lib=home+'/Library',plugins=data+'/profiles/desktop/node_modules'
  mounts.push(archive)
  mounts.sort((a,b)=>b.length-a.length)
  const filters=new Map([
    [lib,['Application Support','Caches','Preferences']],
    [lib+'/Application Support',['DeepSeek Harness','@deepseek-ai']],
    [lib+'/Caches',['com.deepseek.dsh','com.deepseek.dsh.ShipIt','@deepseek-aidsh-desktop-updater']],
    [lib+'/Preferences',['com.deepseek.dsh.plist']]
  ])
  const profile=data+'/profiles',desk=profile+'/desktop'
  const compact=new Map([[modules,['dsh-agent-loop','dsh-session-store','dsh-tools']],[data,['profiles']],[profile,['desktop']],[desk,['package.json','cordis.patch.yml']]])
  const defaults=new Map([[modules,['dsh-client-ui-conversation','dsh-agent-loop']],[data,['profiles','attachments','sessions']],
    [modules+'/dsh-agent-loop',['lib','src','locale','package.json']]])
  async function query(p,skip=0,focus){
    if(privateDir(p))throw Error('会话目录仅显示入口。')
    return observe({op:'list',path:p,hidden:true,skip,focus})
  }
  async function lookup(p,name){
    if(!name||name==='..'||name==='.'||name.includes('/'))throw Error('目录层级不可用')
    const row=(await query(p,0,name)).rows.find(r=>r.name===name)
    if(!row?.dir||row.link||privateDir(row.path))throw Error('目录不存在、为链接或不可访问')
    return row.path
  }
  async function authorize(p){
    if(!p||!p.startsWith('/')||privateDir(p))throw Error('目录不可访问')
    let at=mounts.find(m=>under(p,m))
    if(!at)throw Error('目录不可访问')
    for(const name of p.slice(at.length).split('/').filter(Boolean))at=await lookup(at,name)
    if(at!==p)throw Error('目录位置未确认')
    return handle(p)
  }
  async function page(p,skip=0,focus){
    try{return await query(p,skip,focus)}catch{await authorize(p);return query(p,skip,focus)}
  }
  async function* children(p,visibleOnly=true){
    const only=visibleOnly&&filters.get(p)
    if(only){
      for(const name of only){
        const row=(await page(p,0,name)).rows.find(r=>r.name===name)
        if(row)yield row
      }
      return
    }
    for(let skip=0;;){
      const {rows,count}=await page(p,skip)
      for(const r of rows)yield r
      skip+=rows.length
      if(!rows.length||skip>=count)return
    }
  }
  function handle(p,dir=true){
    const name=base(p),parent=p.slice(0,p.lastIndexOf('/'))
    const relative=p.startsWith(plugins+'/')?p.slice(plugins.length+1):''
    const extension=validName(relative)?relative:''
    const meta=extension?pluginArt[extension]:null
    const builtin=parent===modules
    const module=builtin?'@deepseek-ai/'+name:extension
    const config=parent===desk&&['cordis.yml','package.json','cordis.patch.yml'].includes(name)
    const standard=p===data||p===profile||p===desk||p===plugins||p===plugins+'/@deepseek-ai'||p===modules
    return {host:p,name,label:meta?.[0],icon:meta?.[1],pkg:module?name:null,module,builtin,config,standard,extension,
      kind:dir&&!privateDir(p)?'directory':'file',folder:privateDir(p),
      async isSameEntry(b){return b.host===p},
      async resolve(b){return under(b.host,p)?b.host.slice(p.length).split('/').filter(Boolean):null},
      async getDirectoryHandle(name){return handle(await lookup(p,name))},
      async *values(){
        for await(const row of children(p))yield handle(row.path,row.dir&&!row.link)
      }}
  }
  const dir=async p=>{
    const h=await authorize(p)
    return {id:'host:'+p,name:h.name,h,kids:[],dir:true,loaded:false,open:false}
  }
  async function first(g,id){
    const n=g.nodes[id],names=(n.starter&&compact.get(n.h.host))||defaults.get(n.h.host)
    if(!names||n.loaded)return toggle(g,id)
    const next=copy(g),target=next.nodes[id]
    for(const name of names){
      const row=(await page(n.h.host,0,name)).rows.find(r=>r.name===name)
      if(!row)continue
      const h=handle(row.path,row.dir&&!row.link),k='host:'+row.path
      if(!next.nodes[k])next.nodes[k]={id:k,h,starter:n.starter,name:h.name,folder:h.folder,kids:[],dir:h.kind==='directory',pkg:h.pkg,open:false,loaded:false}
      if(!target.kids.includes(k))target.kids.push(k)
    }
    target.open=true;target.loaded=true;target.more=true
    return next
  }
  // Verify every segment of the profile. A symlink may be shown as a leaf only.
  async function showPlugins(g,modules,restore=false){
    const next=copy(g)
    let parent=next.nodes['host:'+data]
    const link=async(name,dir=false)=>{
      if(!parent?.dir)return null
      const row=(await page(parent.h.host,0,name)).rows.find(r=>r.name===name)
      if(!row||dir&&(!row.dir||row.link))return null
      const h=handle(row.path,row.dir&&!row.link),id='host:'+row.path
      const node=next.nodes[id]??={id,h,name:h.label||h.name,icon:h.icon,dir:h.kind==='directory',pkg:h.pkg,kids:[],open:false,loaded:h.kind!=='directory'}
      if(!parent.kids.includes(id))parent.kids.push(id)
      parent.open=true;parent.hidden=false;node.hidden=false
      if(!parent.loaded)parent.more=true
      return node
    }
    for(const segment of ['profiles','desktop','node_modules']){
      const child=await link(segment,true)
      if(!child)throw Error('未找到可访问的桌面插件目录。')
      if(segment!=='profiles'&&!g.nodes[child.id])child.skipLevel=true
      parent=child
    }
    const found=[],root=parent
    for(const name of new Set(modules.filter(validName))){
      parent=root
      const parts=name.split('/')
      if(parts.length===2){
        const scope=await link(parts[0],true)
        if(!scope)continue
        if(!g.nodes[scope.id])scope.skipLevel=true
        parent=scope
      }
      const node=await link(parts.at(-1))
      if(node){node.skipLevel=false;found.push(node.id)}
    }
    if(!found.length&&!restore)throw Error('安装目录暂不可用，已保留原布局。')
    return {next,found}
  }
  async function showCore(g,name){
    const next=copy(g),root=next.nodes['host:'+modules]
    if(!root||!core.some(c=>c.pkg===name))throw Error('无法确认应用模块')
    const h=await authorize(modules+'/'+name),id='host:'+h.host
    if(!root.kids.includes(id))root.kids.push(id)
    if(!root.loaded)root.more=true
    root.open=true;root.hidden=false
    const n=next.nodes[id]??={id,h,name,pkg:name,dir:true,kids:[],loaded:false,open:false}
    n.hidden=false;n.skipLevel=false
    return next
  }
  async function seed(s=prefs()){
    let g=empty(),errors=0
    const starter=!s.order||s.starter
    for(const [path,side,sub] of [[modules,'U','应用模块'],[data,'L','个人数据'],[lib,'L','应用支持']]){
      try{
        const n=await dir(path)
        n.sub=sub;n.starter=starter
        g.nodes[n.id]=n;g.roots[side].push(n.id)
      }catch{errors++}
    }
    if(starter)for(const path of compact.keys()){
      const key='host:'+path
      if(!g.nodes[key]?.dir)continue
      try{g=await first(g,key)}catch{errors++}
    }
    for(const path of s.sources||[]){
      try{g=(await addSource(g,await authorize(path))).g}catch{errors++}
    }
    for(const path of s.partial||[]){
      try{
        if(g.roots.D.some(k=>under(path,g.nodes[k].h.host)))g=(await addSource(g,await authorize(path))).g
      }catch{errors++}
    }
    const prefix='host:'+plugins+'/'
    const extensions=Object.values(s.order||{}).flat().filter(id=>id.startsWith(prefix)).map(id=>id.slice(prefix.length)).filter(validName)
    if(extensions.length&&(s.partial||[]).some(path=>under(path,data+'/profiles'))){
      try{
        if(!g.nodes['host:'+data]?.loaded)g=await first(g,'host:'+data)
        g=(await showPlugins(g,extensions,true)).next
      }catch{errors++}
    }
    for(const id of s.order?.['host:'+modules]||[]){
      if(core.some(c=>id==='host:'+modules+'/'+c.pkg)&&!g.nodes[id])try{g=await showCore(g,base(id))}catch{errors++}
    }
    const open=s.open||[...compact.keys()].map(path=>'host:'+path)
    const wanted=new Set(open),hidden=new Set(s.hidden||['host:'+lib]),skipped=new Set(s.skipped||open)
    for(const k of g.roots.R)if(!primary.includes(k)&&!s.order?.R?.includes(k))hidden.add(k)
    const needed=new Set([...open,...(s.parked||[]),...(s.stars||[]),...(s.hidden||[]),...Object.keys(s.order||{})])
    for(const id of [...needed].sort((a,b)=>a.length-b.length)){
      if(!id.startsWith('host:'))continue
      const path=id.slice(5)
      const root=[...g.roots.U,...g.roots.L,...g.roots.D].find(k=>under(path,g.nodes[k].h.host))
      if(!root)continue
      let k=root
      try{
        for(const segment of [...path.slice(g.nodes[k].h.host.length).split('/').filter(Boolean),null]){
          if(!g.nodes[k]?.dir)break
          if(!g.nodes[k].loaded&&!g.nodes[k].kids.length&&(segment||wanted.has(k)||s.order?.[k]?.length))g=await first(g,k)
          const limit=s.limits?.[k]||0
          const savedCount=s.order?.[k]?.length||0
          if((g.nodes[k].more||!g.nodes[k].loaded)&&limit>(g.nodes[k].limit||0)&&Number.isSafeInteger(limit)&&limit<=Math.max(3600,savedCount+35)){
            g.nodes[k].limit=limit-36
            g=await toggle(g,k,true)
          }
          if(!segment)break
          const child=k+'/'+segment
          while(!g.nodes[child]&&g.nodes[k].more&&(g.nodes[k].limit||0)<360)g=await toggle(g,k,true)
          k=child
        }
      }catch{errors++}
    }
    function restore(k,row){
      const order=s.order?.[k]||[]
      return [...new Set([...order.filter(id=>row.includes(id)),...row])]
    }
    for(const [k,row] of Object.entries(g.roots))g.roots[k]=restore(k,row)
    for(const n of Object.values(g.nodes)){
      n.open=wanted.has(n.id)&&(n.loaded||n.kids.length>0)
      n.kids=restore(n.id,n.kids);n.hidden=hidden.has(n.id)
      n.skipLevel=skipped.has(n.id)&&n.open&&n.kids.length>0
    }
    return {g,errors}
  }
  async function browsers(){
    const patterns=/^(Google Chrome( Canary| Beta| Dev)?|Chromium|Safari( Technology Preview)?|Microsoft Edge( Beta| Dev| Canary)?|Firefox( Developer Edition)?|Arc|Brave Browser|Opera|Vivaldi|Dia|Zen|Orion|DuckDuckGo)\.app$/i
    const apps=new Map()
    for(const path of ['/Applications',home+'/Applications']){
      try{
        await authorize(path)
        for await(const row of children(path,false))if(patterns.test(row.name)&&(row.dir||row.link))apps.set(row.name,row.path)
      }catch{}
    }
    let icons={}
    try{icons=await observe({op:'icons',paths:[...apps.values()]})}catch{}
    return Array.from(apps,([name,path])=>({name:name.replace(/\.app$/,'').replace(/^Google Chrome$/,'Chrome'),path,
      icon:icons[path]?'data:image/png;base64,'+icons[path]:name==='Safari.app'?safari:null,status:'已安装'}))
  }
  return {seed,showCore,showPlugins,authorize,children,first,browsers,home,app,modules,data,lib}
}

// Runtime targets are overlaid on the display only. They never enter saved layout or undo history.
export function activity(baseGraph,info,pin){
  const f=info.files[0]
  if(!f)return {g:baseGraph}
  const path=f.path,parent=path.slice(0,path.lastIndexOf('/'))||'/'
  const hostNodes=Object.values(baseGraph.nodes).filter(n=>n.h?.host&&under(path,n.h.host))
  const exact=hostNodes.find(n=>n.h.host===path)
  if(exact)return {g:baseGraph,id:exact.id}
  const nearest=hostNodes.sort((a,b)=>b.h.host.length-a.h.host.length)[0]
  if(nearest?.h.host!==parent&&nearest)return {g:baseGraph,id:nearest.id}
  if(!nearest&&pin)return {g:baseGraph}
  const g=copy(baseGraph)
  const root=nearest?.id||'event:'+parent
  if(!nearest){
    g.nodes[root]={id:root,name:base(parent),path:parent,sub:'文件位置',kids:[],open:true,event:true}
    g.roots.D.push(root)
  }
  if(!g.nodes[root].open)return {g:baseGraph,id:root}
  for(const file of info.files){
    if((file.path.slice(0,file.path.lastIndexOf('/'))||'/')!==parent||g.nodes['host:'+file.path])continue
    const k='event:'+file.path
    g.nodes[k]={id:k,path:file.path,name:base(file.path),event:true,kids:[]}
    g.nodes[root].kids.push(k)
  }
  return {g,id:'event:'+path}
}
