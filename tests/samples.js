import {sides,addSource,toggle} from '../src/tree.js'
// The demo and real drops use the same merge algorithm, but distinct identity domains.
export const sources=[
 ['项目库/作品集/设计稿','设计稿'],['项目库/作品集','作品集'],['项目库','项目库'],
 ['素材库','素材库'],['素材库/设计稿','设计稿'],['项目库/归档','归档']
]
const dirs={
 '项目库':['作品集','归档','说明.md'],
 '项目库/作品集':['设计稿','文案'],
 '项目库/作品集/设计稿':['封面','插图','草图.md'],
 '项目库/作品集/设计稿/封面':['初版.png','定稿.png'],
 '项目库/作品集/设计稿/插图':['图例.png','目录.png'],
 '项目库/作品集/文案':['前言.md','后记.md'],
 '项目库/归档':['上一版.md'],
 '素材库':['摄影','设计稿'],
 '素材库/摄影':['山谷.jpg','雪景.jpg'],
 '素材库/设计稿':['留白.png']
}
export function example(path){
  return {example:path,name:path.split('/').at(-1),kind:dirs[path]?'directory':'file',
    async isSameEntry(other){return other.example===path},
    async resolve(other){return other.example.startsWith(path+'/')?other.example.slice(path.length+1).split('/'):null},
    async getDirectoryHandle(name){
      if(!dirs[path]?.includes(name)||!dirs[path+'/'+name])throw Error('示例目录不存在')
      return example(path+'/'+name)
    },
    async *values(){for(const name of dirs[path])yield example(path+'/'+name)}
  }
}
export async function seed(){
  const g={next:1,roots:Object.fromEntries(sides.map(s=>[s,[]])),nodes:{}}
  const put=(id,name,p,kids=[],attrs={})=>{
    g.nodes[id]={id,name,kids:kids.map(k=>typeof k==='string'?id+'/'+k:k[0]),dir:!!kids.length,loaded:true,open:false,...attrs}
    if(sides.includes(p))g.roots[p].push(id)
    for(const k of kids)if(typeof k==='string')put(id+'/'+k,k,id)
    else put(k[0],k[1],id,k[2],k[3])
  }
  put('modules','@deepseek-ai','U',[
    ['client','dsh-client-ui-conversation',[['client-src','src',['index.ts','index.vue']],'package.json'],{loadedMark:true}],
    ['loop','dsh-agent-loop',[
      ['lib','lib',['index.js']],['src','src',['agent.ts','assistant-stream.ts','constants.ts','inbox.ts','index.ts','runtime-context.ts']],
      ['locale','locale',['zh.json','en.json']],'package.json'],{loadedMark:true}]
  ],{open:true,sub:'应用模块',path:'DeepSeek Harness.app / Contents / Resources / app.asar / dsh / node_modules'})
  put('personal','.dsh','L',[
    ['profiles','profiles',[['desktop','desktop',[['packages','node_modules',['dsh-neijing-guancha'],{}],'cordis.yml']]]],
    ['attachments','attachments',[],{folder:true}],['sessions','sessions',[],{folder:true,protected:true}]
  ],{sub:'个人数据',open:true,path:'~'})
  put('library','Library','L',[
    ['support','Application Support',[['support-dsh','DeepSeek Harness',[],{folder:true}]]],
    ['caches','Caches',[['caches-dsh','com.deepseek.dsh',[],{folder:true}]]],
    ['prefs','Preferences',['com.deepseek.dsh.plist']]
  ],{sub:'应用支持',path:'~'})
  put('mcp','MCP 客户端','R',[],{adapter:true,loadedMark:true})
  put('llm','模型适配','R',[],{adapter:true,loadedMark:true})
  put('browser','浏览器控制','R',[],{adapter:true})
  const first=await addSource(g,example(sources[0][0]))
  return toggle(first.g,first.id)
}
