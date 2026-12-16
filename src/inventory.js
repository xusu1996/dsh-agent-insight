const cliModules={'@deepseek-ai/dsh-feishu':'飞书 · lark-cli','@deepseek-ai/dsh-wecom':'企业微信 · wecom-cli'}
export function summarize(feed,groups,desktop){
  const inv=feed.online?feed.inventory:null
  const plugins=inv?.plugins||[],active=plugins.filter(p=>p.phase==='active')
  const modules=[...new Set(active.map(p=>p.module).filter(Boolean))]
  const cli=modules.filter(m=>cliModules[m]).map(module=>({module,name:cliModules[module]}))
  const registered=groups.mcp.filter(r=>r.status!=='本机有记录')
  const selector=!!desktop?.catalog?.groups?.length&&feed.online
  const llm=groups.llm
  const account=llm.filter(r=>r.provider==='deepseek-account').length
  const api=llm.filter(r=>['deepseek-official','deepseek-api-key'].includes(r.provider)).length
  const unknown=llm.length-account-api
  const kind=selector?'桌面清单':'已识别'
  return {version:feed.version||'—',kernel:feed.kernel?'Cordis '+feed.kernel:'内核未取得',plugins,active,modules,
    presets:inv?.presets||[],cli,registered,llm,kind,selector,account,api,unknown,
    total:inv?.plugins?modules.length:'—',entries:inv?.plugins?active.length:'—',mcp:inv?.plugins||inv?.resources?.mcp?registered.length:'—',
    cliCount:cli.length||'—',modelCount:llm.length||'—',browsers:groups.browser.length||'—',
    split:llm.length?'账号 '+account+'    ·    已确认 API '+api+'    ·    接入方式待核 '+unknown:'尚未取得模型清单',
    stamp:new Date(feed.now||Date.now()).toLocaleString('sv-SE').slice(0,16)}
}
