import {preview} from 'vite'
import {chromium} from 'playwright'
import assert from 'node:assert/strict'
import {mkdir,readFile,writeFile} from 'node:fs/promises'
import {Buffer} from 'node:buffer'

const server=await preview({preview:{host:'localhost',port:4286,strictPort:true}})
let browser
try{
 browser=await chromium.launch()
 for(const [width,height] of [[375,667],[390,844],[1280,800],[1440,900]]){
 const folder='test-results/'+width+'x'+height
 await mkdir(folder,{recursive:true})
 const page=await browser.newPage({viewport:{width,height},hasTouch:width<850})
 page.setDefaultTimeout(6000)
 const errors=[],evidence=[]
 page.on('pageerror',e=>errors.push(e.message))
 page.on('response',r=>{if(r.status()>=400)errors.push(r.status()+' '+r.url())})
 page.on('console',m=>{if(['error','warning'].includes(m.type()))errors.push(m.text())})
 await page.addInitScript(()=>{
 // Seed only the initial team. Leave the storage revision generator untouched.
 const original=window.crypto.getRandomValues.bind(window.crypto)
 window.crypto.getRandomValues=a=>a instanceof Uint32Array&&a.length===1?a.fill(0):original(a)
 const buses=[]
 window.probe={notes:0,tracks:[],animations:[]}
 const getGain=window.AudioContext.prototype.createGain
 window.AudioContext.prototype.createGain=function(){
 const node=getGain.call(this)
 if(buses.length<3)buses.push(node.gain)
 return node
 }
 const target=window.AudioParam.prototype.setTargetAtTime
 window.AudioParam.prototype.setTargetAtTime=function(...args){
 if(args[0]>0&&buses.indexOf(this)<2)window.probe.tracks.push(buses.indexOf(this))
 return target.apply(this,args)
 }
 const start=window.OscillatorNode.prototype.start
 window.OscillatorNode.prototype.start=function(...args){window.probe.notes++;return start.apply(this,args)}
 document.addEventListener('animationstart',e=>window.probe.animations.push(e.animationName))
 })
 const loc=s=>page.locator(s)
 const button=name=>page.getByRole('button',{name,exact:true})
 const click=name=>button(name).click()
 const shot=async name=>{
 const metrics=await page.evaluate(()=>{
 const {innerWidth:w,innerHeight:h}=window
 const root=document.querySelector('.overlay')??document.body
 const issues=[]
 for(const el of root.querySelectorAll('button,.panel,.workspace,.boardTools,.topbar,.pitch,.tr,.live,.card,.scout,.feed article,.roster,.market,.setup,.benchHead,.subbar,.ladderRow,.rivals article,.arenaRange')){
 const r=el.getBoundingClientRect()
 if(!r.width||!r.height||el.closest('.bench,.chips,.compScroll,.codexScroll'))continue
 if(r.top<-.5||r.bottom>h+.5||r.left<-.5||r.right>w+.5||el.scrollHeight>el.clientHeight+2||el.scrollWidth>el.clientWidth+2)issues.push([el.className,el.textContent.slice(0,15),r.top,r.bottom,el.scrollHeight-el.clientHeight,el.scrollWidth-el.clientWidth])
 if(el.tagName==='BUTTON'&&!el.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2)))issues.push(['covered',el.textContent])
 }
 const cards=Array.from(root.querySelectorAll('.pitch .card,.roster button,.market article,.tr,.scout,.ladderRow,.rivals article')).map(el=>el.getBoundingClientRect())
 cards.forEach((a,i)=>{for(const b of cards.slice(i+1))if(a.left<b.right&&b.left<a.right&&a.top<b.bottom&&b.top<a.bottom)issues.push('overlap')})
 return {width:Math.max(document.body.scrollWidth,document.documentElement.scrollWidth),height:Math.max(document.body.scrollHeight,document.documentElement.scrollHeight),issues}
 })
 await page.screenshot({path:folder+'/'+name+'.png'})
 evidence.push({name,...metrics})
 console.log(width,name,metrics)
 assert.ok(metrics.height<=height&&metrics.width<=width)
 assert.deepEqual(metrics.issues,[])
 assert.deepEqual(errors,[])
 }
 const exportSave=async()=>{
 const download=page.waitForEvent('download')
 await click('导出存档')
 return JSON.parse(await readFile(await (await download).path(),'utf8'))
 }
 const restore=async save=>{
 await loc('input[type=file]').setInputFiles({name:'save.qdfm.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(save))})
 await click('确认覆盖')
 await loc('.workspace').waitFor()
 }
 await page.goto(server.resolvedUrls.local[0])
 await loc('.setup form').waitFor()
 await shot('create')
 await loc('input[maxlength]').fill('青岛海牛')
 assert.ok(await button('创建俱乐部').isDisabled())
 assert.match(await loc('.districtCard').innerText(),/百年老天泰/)
 assert.match(await loc('.disclaimer').innerText(),/非商业球迷致敬/)
 await loc('input[maxlength]').fill('市南新军FC')
 if(width<850)await button('创建俱乐部').tap()
 else await click('创建俱乐部')
 await loc('.table').waitFor()
 // Verify default landing tab is 赛事 -> 联赛
 assert.ok(await loc('nav button.current').innerText().then(t=>t.includes('赛事')))
 assert.ok(await loc('.tabs button.active').innerText().then(t=>t.includes('联赛')))
 // Verify enlarged prep hero card and internally-scrollable league standings
 const prepBox=await loc('.prep').boundingBox()
 const compBox=await loc('.competition').boundingBox()
 if(width<850){
  assert.ok(prepBox.height>compBox.height,'prep hero card should be taller than competition panel on mobile')
  const scrollInfo=await loc('.compScroll').evaluate(el=>{
   const before={scrollHeight:el.scrollHeight,clientHeight:el.clientHeight,scrollTop:el.scrollTop}
   el.scrollTop=el.scrollHeight
   const afterTop=el.scrollTop
   const docTop=document.documentElement.scrollTop
   el.scrollTop=0
   return {...before,afterTop,docTop}
  })
  assert.ok(scrollInfo.scrollHeight>scrollInfo.clientHeight,'league standings should scroll internally on mobile')
  assert.ok(scrollInfo.afterTop>0,'league standings should scroll smoothly')
  assert.equal(scrollInfo.docTop,0,'page must not scroll when standings scrolls')
 }else{
  assert.ok(prepBox.width>=340,'prep hero card should be enlarged on desktop')
 }
 await shot('league')
 assert.equal(await loc('.tr:not(.head)').count(),9)
 assert.match(await loc('.prepVenue').innerText(),/天泰体育场/)
 assert.match(await loc('.prepIntel').innerText(),/同区德比/)
 await loc('.codexBtn').click()
 await loc('.codexModal').waitFor()
 await shot('codex-players')
 await click('岛城赛纪')
 await shot('codex-chronicles')
 await click('关闭')
 await click('巅峰');await shot('master')
 await click('青丙');await click('本轮赛程');await shot('fixtures')
 await click('积分榜');await click('对手四线对比');await shot('compare');await click('关闭')
 await click('阵容')
 await click('4-2-3-1')
 assert.equal(await loc('.pitchRow').count(),5)
 await shot('lineup')
 await loc('.pitch .card').first().click()
 await click('去养成 →')
 assert.equal(await loc('.roster button').count(),8)
 await shot('academy')
 await click('下一页');await shot('roster-2')
 await click('战术布阵');await click('4-3-3')
 await click('赛事')
 await click('开始比赛 -10⚡')
 await loc('.pitch2d').waitFor()
 if(width<850)assert.equal(Math.round((await loc('.pitch2d').boundingBox()).height),width===375?184:230)
 await shot('live')
 await click('静音');await click('取消静音')
 // Measure from the browser click to the first rendered result, excluding driver polling.
 await button('6x').evaluate(el=>{
 el.addEventListener('click',()=>{
 const began=window.performance.now()
 const observer=new window.MutationObserver(()=>{
 if(document.querySelector('.rewards')){
 window.probe.elapsed=window.performance.now()-began
 observer.disconnect()
 }
 })
 observer.observe(document.body,{childList:true,subtree:true})
 },{capture:true,once:true})
 })
 await click('6x')
 await loc('.shot').waitFor()
 assert.equal(await loc('.pitch2d .marker').count(),8)
 await shot('goal')
 await loc('.rewards').waitFor({timeout:10000})
 const elapsed=await page.evaluate(()=>window.probe.elapsed)
 console.log('6x',elapsed)
 assert.ok(elapsed<10000)
 await shot('result')
 await click('返回联赛')
 assert.match(await button('恢复精力').innerText(),/90\/100/)
 await click('恢复精力');await click('恢复 50 精力 · 20 钻')
 assert.match(await button('恢复精力').innerText(),/140\/100/)
 await click('近期战报');await shot('reports')
 await loc('.reports>button').first().click();await click('6x')
 await loc('.chips button').first().waitFor()
 await loc('.chips button').first().click()
 await click('暂停')
 await page.waitForTimeout(80)
 const frozen=await loc('.pitch2d').innerHTML()
 await page.waitForTimeout(150)
 assert.equal(await loc('.pitch2d').innerHTML(),frozen)
 await click('跳过');await click('返回联赛')
 await click('排名赛')
 assert.match(await loc('.arenaRange').innerText(),/可挑战前 10 名 · #90 ~ #99/)
 const readRivalRanks=()=>loc('.rivals article').evaluateAll(els=>els.map(e=>Number(e.getAttribute('data-rank'))))
 const beforeRivals=await readRivalRanks()
 assert.equal(beforeRivals.length,4)
 assert.ok(beforeRivals.every(r=>r>=90&&r<=99))
 await shot('arena')
 await click('刷新对手（免费）')
 const afterRivals=await readRivalRanks()
 assert.equal(afterRivals.length,4)
 assert.ok(afterRivals.every(r=>r>=90&&r<=99))
 assert.notEqual(afterRivals.join(','),beforeRivals.join(','))
 await click('完整排名榜')
 await loc('.ladderModal').waitFor()
 assert.equal(await loc('.ladderRow:not(.head)').count(),10)
 assert.match(await loc('.ladderRow[data-rank="1"]').innerText(),/青岛02黄金一代/)
 await click('下一页')
 assert.equal(await loc('.ladderRow[data-rank="11"]').count(),1)
 await click('我的位置')
 assert.match(await loc('.ladderRow.mine[data-rank="100"]').innerText(),/市南新军FC/)
 assert.match(await loc('.ladderRow.mine[data-rank="100"]').innerText(),/第100位入榜 · 最新加入/)
 await click('Top 10')
 assert.equal(await loc('.ladderRow[data-rank="1"]').count(),1)
 await click('尾席')
 assert.equal(await loc('.ladderRow[data-rank="100"]').count(),1)
 await click('关闭')
 await click('奖励规则')
 const rulesText=await loc('.modal').innerText()
 assert.match(rulesText,/408 钻/)
 assert.match(rulesText,/同一对手挑战后需冷却 30 分钟/)
 await shot('rules');await click('关闭')
 let tries=0
 while(await loc('.rivals article[data-rank="99"]').count()===0 && tries++<10){
  await click('刷新对手（免费）')
 }
 assert.equal(await loc('.rivals article[data-rank="99"]').count(),1)
 const rival99Name=await loc('.rivals article[data-rank="99"] strong').innerText()
 let wonRank=100,swappedId=99
 const triedIds=new Set()
 for(let attempt=0;attempt<5&&wonRank===100;attempt++){
  let card=loc('.rivals article[data-rank="99"]')
  if(triedIds.has(99)||await card.count()===0){
   card=loc('.rivals article:has(button:enabled)').first()
  }
  const targetRank=Number(await card.getAttribute('data-rank'))
  const targetId=Number(await card.getAttribute('data-entry-id'))
  const targetName=await card.locator('strong').innerText()
  triedIds.add(targetId)
  await card.locator('button').click()
  if(attempt===0)await shot('arena-live')
  await click('跳过')
  await loc('.modal').waitFor()
  const txt=await loc('.modal').innerText()
  if(new RegExp('挑战成功 · #'+targetRank).test(txt)){
   wonRank=targetRank
   swappedId=targetId
   assert.match(txt,new RegExp('与 '+targetName+' 互换排名：#100 → #'+targetRank))
   await shot('arena-reward')
  }
  await click('返回排名赛')
 }
 assert.ok(wonRank<100)
 await click('完整排名榜')
 await loc('.ladderModal').waitFor()
 await click('我的位置')
 assert.match(await loc(`.ladderRow.mine[data-rank="${wonRank}"]`).innerText(),/市南新军FC/)
 assert.match(await loc(`.ladderRow[data-entry-id="${swappedId}"]`).innerText(),/冷却中/)
 if(wonRank===99)assert.match(await loc('.ladderRow:not(.mine)[data-rank="100"]').innerText(),new RegExp(rival99Name))
 await shot('arena-ladder')
 await click('关闭')
 await click('球探引援');await shot('scout')
 await loc('.elite .primary').click()
 await shot('scout-active')
 await loc('.elite .speed').click()
 await loc('.elite .primary').click()
 await loc('.prize.SR').waitFor()
 await shot('captain');await click('继续招募')
 await loc('.community .primary').click()
 await page.waitForTimeout(1200)
 await shot('countdown')
 await loc('.community .speed').click()
 await loc('.community .primary').click()
 await click('继续招募')
 await click('转会');await shot('market')
 await loc('.market button:enabled').first().click()
 assert.equal(await loc('.market article').count(),5)
 await click('阵容');await click('球员养成');await loc('.detail .primary').click()
 await shot('level')
 await click('存档设置');await shot('settings')
 await page.getByRole('switch').first().click()
 await page.getByRole('switch').last().click()
 const saved=await exportSave()
 assert.equal(saved.version,4)
 assert.ok(Array.isArray(saved.unlockedRealIds))
 assert.equal(saved.stamina,140)
 assert.equal(saved.arena.rank,wonRank)
 assert.equal(saved.arena.ladder.length,100)
 assert.equal(saved.arena.ladder[wonRank-1],0)
 assert.equal(saved.arena.ladder[99],swappedId)
 assert.ok(saved.arena.cooldowns[String(swappedId)]>saved.clockFloorMs)
 assert.equal(saved.reports.length,1)
 assert.equal(saved.roster.length,19)
 const probe=await page.evaluate(()=>window.probe)
 assert.ok(probe.notes>20&&probe.tracks.join('').includes('010'))
 for(const name of ['flare','pulse','pop'])assert.ok(probe.animations.includes(name))
 await page.reload()
 await loc('.table').waitFor()
 assert.ok(await loc('nav button.current').innerText().then(t=>t.includes('赛事')))
 assert.ok(await loc('.tabs button.active').innerText().then(t=>t.includes('联赛')))
 await click('存档设置')
 assert.equal(await loc('[role=switch][aria-checked=false]').count(),2)
 await click('重置游戏');await click('确认删除全部进度')
 await click('从备份恢复');await restore(saved)
 await loc('.table').waitFor()
 assert.ok(await loc('nav button.current').innerText().then(t=>t.includes('赛事')))
 assert.ok(await loc('.tabs button.active').innerText().then(t=>t.includes('联赛')))
 await click('存档设置');assert.deepEqual({...await exportSave(),clockFloorMs:0},{...saved,clockFloorMs:0})
 // Live arena cooldown card, disabled button, full-ladder badge & reload persistence check
 const champSave={
  ...saved,
  arena:{
   ...saved.arena,
   rank:1,
   bestRank:1,
   triesLeft:5,
   buysToday:0,
   ladder:[0,...Array.from({length:99},(_,i)=>i+1)],
   cooldowns:{},
  },
 }
 await restore(champSave)
 await click('排名赛')
 const targetCard=loc('.rivals article[data-rank="2"]')
 await targetCard.locator('button').click()
 await click('跳过')
 await loc('.modal').waitFor()
 await click('返回排名赛')
 const coolBtn=loc('.rivals article[data-rank="2"] button')
 assert.ok(await coolBtn.isDisabled(),'cooled rival button must be disabled')
 const firstLabel=await coolBtn.innerText()
 assert.match(firstLabel,/^冷却 (29|30):\d{2}$/)
 await shot('arena-cooldown')
 await page.waitForTimeout(1200)
 const secondLabel=await coolBtn.innerText()
 assert.match(secondLabel,/^冷却 (29|30):\d{2}$/)
 assert.notEqual(secondLabel,firstLabel,'cooldown countdown must tick live')
 await click('完整排名榜')
 await loc('.ladderModal').waitFor()
 assert.match(await loc('.ladderRow[data-rank="2"]').innerText(),/冷却中/)
 await shot('arena-cooldown-ladder')
 await click('关闭')
 await page.reload()
 await loc('.table').waitFor()
 assert.ok(await loc('nav button.current').innerText().then(t=>t.includes('赛事')))
 await click('排名赛')
 const afterReloadBtn=loc('.rivals article[data-rank="2"] button')
 assert.ok(await afterReloadBtn.isDisabled(),'cooldown must persist after reload')
 assert.match(await afterReloadBtn.innerText(),/^冷却 (29|30):\d{2}$/)
 await click('存档设置')
 const old={...saved,version:2,divisions:saved.divisions.slice(0,3),milestones:saved.milestones.slice(0,3),results:saved.results.filter(r=>r.league<3)}
 for(const k of ['arena','scout','lastNoonKey','clockFloorMs','dailyNotice','gems','stamina','staminaBuysToday','unlockedRealIds'])delete old[k]
 for(const event of old.reports[0].events)delete event.goal
 delete old.award.gems
 delete old.award.flavorLabel
 delete old.award.flavorBonus
 await restore(old);await shot('v2-import');await click('存档设置')
 const migrated=await exportSave()
 assert.equal(migrated.version,4)
 assert.equal(migrated.gems,120)
 assert.equal(migrated.results.length,20)
 assert.deepEqual(migrated.reports,old.reports)
 // Extreme long-name 5-back formation stress test on 375px & all viewports
 const longNames=['斯特兰德贝里','安杰尔科维奇','阿布都合力力','内尔松·卢斯','梅米舍维奇']
 const longSave={
  ...migrated,
  formation:'5-3-2',
  roster:migrated.roster.map((p,i)=>i>=5&&i<10?{...p,name:longNames[i-5],role:'DEF',grade:'UR',shirtNo:10+i,clubTag:'青岛海牛'}:p),
 }
 await restore(longSave)
 await click('阵容')
 await loc('.pitch').waitFor()
 const pitchText=await loc('.pitch').innerText()
 assert.match(pitchText,/斯特兰德/)
 assert.match(pitchText,/安杰尔科/)
 assert.match(pitchText,/阿布都合/)
 assert.match(pitchText,/卢斯/)
 await shot('longname-5back')
 await click('存档设置')
 await restore(migrated)
 await click('存档设置')
 await page.getByRole('switch').first().click()
 await page.getByRole('switch').last().click()
 const legends={...migrated,badges:10,milestones:[true,false,false,false,false]}
 legends.scout.tasks.legend={durationMs:300000,completesAtMs:migrated.clockFloorMs,debut:false,players:['SR','SSR','UR','SR','SSR'].map((grade,i)=>({...saved.roster[i],grade}))}
 await restore(legends)
 await click('球探引援')
 await loc('.legend .primary').click()
 await shot('legend')
 await click('继续招募')
 await click('阵容');await click('球员养成');await loc('.detail .secondary').click()
 await shot('star')
 const animations=await page.evaluate(()=>window.probe.animations)
 for(const name of ['sweep','halo','pulse'])assert.ok(animations.includes(name))
 await page.emulateMedia({reducedMotion:'reduce'})
 await click('球探引援');await shot('reduced-motion')
 assert.equal(await loc('.resources button').first().evaluate(el=>window.getComputedStyle(el).animationName),'none')
 assert.deepEqual(errors,[])
 await writeFile(folder+'/evidence.json',JSON.stringify({width,height,elapsed,probe,animations,errors,evidence},null,2))
 await page.close()
 }
}finally{
 await browser?.close()
 await new Promise(resolve=>server.httpServer.close(resolve))
}
