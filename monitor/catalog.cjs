// Only the installed application resources are opened. Profile, conversation and workspace contents are not used.
const fs=require('node:fs')
// The Host, the worker and the isolated reader run inside the same bundle.
// An independent Node process outside the bundle uses the conventional path.
const app=process.execPath.match(/^(.*\/DeepSeek Harness\.app)\/Contents\//)?.[1]||'/Applications/DeepSeek Harness.app'
const archive=app+'/Contents/Resources/app.asar'
function openArchive(){
  const fd=fs.openSync(archive,'r')
  function bytes(pos,size){
    if(size>128*1024*1024) throw Error('Oversize')
    const b=Buffer.alloc(size)
    if(fs.readSync(fd,b,0,size,pos)!==size)throw Error('Incomplete archive')
    return b
  }
  try{
    const header=bytes(0,16),start=8+header.readUInt32LE(4)
    const root=JSON.parse(bytes(16,header.readUInt32LE(12)))
    const find=k=>k.split('/').filter(Boolean).reduce((p,k)=>p?.files?.[k],root)
    const read=k=>{const e=find('dsh/node_modules/@deepseek-ai/'+k);return bytes(start+Number(e.offset),e.size).toString()}
    const modules=find('dsh/node_modules/@deepseek-ai').files
    const packages=Object.keys(modules).filter(k=>k.startsWith('dsh-')).sort()
    const version=JSON.parse(read('dsh-web-app/package.json')).version
    const kernel=find('dsh/node_modules/@deepseek-ai/cordis/package.json')?JSON.parse(read('cordis/package.json')).version:undefined
    const presets=['standard','chat','ptc','minimal','cordis'].map(id=>{
      const patch=read('dsh-web-app/presets/'+id+'.patch.yml')
      // Only literal leaf declarations. Never evaluate a !!js expression.
      const rows=[],parents=[]
      let part
      for(const line of patch.split(/\r?\n/)){
        const m=line.match(/^(\s+)- id: ([\w-]+)/)
        if(m){
          while(parents.at(-1)?.indent>=m[1].length)parents.pop()
          part={id:m[2],indent:m[1].length,enabled:parents.at(-1)?.enabled??true}
          parents.push(part)
        }
        const n=line.match(/^(\s+)(name|disabled): (.+)/)
        if(!part||!n||n[1].length!==part.indent+2)continue
        if(n[2]==='disabled'){
          if(n[3]==='true')part.enabled=false
          else if(n[3]!=='false'&&part.enabled!==false)part.enabled='conditional'
        }else if(n[3].includes('@deepseek-ai/')&&part.indent>=10){
          part.module=n[3].replace(/['"]/g,'').trim()
          rows.push(part)
        }
      }
      return {id,rows:rows.map(({indent,...rest})=>rest)}
    })
    return {version,kernel,packages,presets,find}
  }finally{fs.closeSync(fd)}
}
module.exports={app,archive,openArchive}
