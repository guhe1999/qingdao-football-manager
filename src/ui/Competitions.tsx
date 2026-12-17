import {Fragment,useState} from 'react'
import {Crown,Info,ListOrdered,RefreshCw,ChevronRight,Play,Trophy} from 'lucide-react'
import {leagueNames,leagueShorts} from '../data'
import {byeOf,fixtures,leagueOf,maxRounds,roundsOf,table} from '../engine/leagueScheduler'
import {counter,team} from '../engine/rating'
import {allowance,allowances,arenaEntryAt,arenaJoinedLabel,buyTries,eligibleRanks,leaderboardEntries,rivals,shuffleRivals} from '../engine/arena'
import {commit} from '../state/gameStore'
import type {Report,SaveGame} from '../types'
import {Crest} from './Art'
import {Modal,Pager} from './Management'
import {Lines} from './Lineup'

function Preparation({g,start}:{g:SaveGame;start:()=>void}){
 const [details,open]=useState(false)
 const l=leagueOf(g),done=g.round>maxRounds(g)
 const f=fixtures(g.divisions[l]!,g.round).find(m=>!m.home||!m.away)
 const me=team(g,0),opponent=f&&team(g,f.home||f.away)
 const c=opponent?counter(me.style,opponent.style):1
 return <section className="prep panel">
 <strong className="round">{leagueNames[l]} · {done?'赛季收官':'第 '+g.round+' 轮'}</strong>
 {opponent&&f?<><button className="duel" aria-label="对手四线对比" onClick={()=>open(true)}>
 {[team(g,f.home),team(g,f.away)].map((t,i)=><div key={i}><Crest club={t}/><span><strong>{t.name}</strong><small>OVR {t.ovr} {t.id!==0&&<ChevronRight/>}</small></span></div>)}
 <b>VS</b></button>
 <p>{!f.home?'主场 +3%':'客场'} · {opponent.style} · <b className={c<1?'red':'green'}>{c===1?'战术相同':c>1?'我方克制 +12%':'被克制 −6%'}</b></p>
 {details&&<Modal close={()=>open(false)}><h2>四线战力对比</h2><p>{me.name} 对阵 {opponent.name}</p><Lines me={me} opponent={opponent}/><p>{me.style} · {opponent.style} {team(g,f.home).stadium}</p></Modal>}</>:<p>{done?'本赛季最终排名 #'+g.award?.rank:'轮空休整 · 推进可获社区免费次数'}</p>}
 <button className="primary" onClick={start}>{done?'赛季颁奖总结':!f?'轮空推进 0⚡':g.stamina<10?'精力不足 · 恢复精力':'开始比赛 -10⚡'}</button>
 </section>
}
export function League({g,start,replay}:{g:SaveGame;start:()=>void;replay:(r:Report)=>void}){
 const [l,set]=useState(leagueOf(g)),[tab,select]=useState(0),[page,to]=useState(0),[round,choose]=useState<number|null>(null)
 const ids=g.divisions[l]!,max=roundsOf(ids),r=Math.min(round??g.round,max),bye=byeOf(ids,r)
 return <div className="league">
 <div className="tiers panel">{leagueShorts.map((name,i)=><Fragment key={i}>{i>0&&<span aria-hidden="true">›</span>}<button className={(l===i?'active ':'')+(i===4?'master':'')} onClick={()=>{set(i);choose(null);if(tab===2)select(0)}}>{i===4&&<Crown/>}{name}</button></Fragment>)}</div>
 <Preparation g={g} start={start}/>
 <section className="panel competition">
 <div className="switch">{['积分榜','本轮赛程','近期战报'].map((t,i)=><button key={i} className={tab===i?'selected':''} onClick={()=>select(i)}>{t}</button>)}</div>
 {tab===0?<div className="table" style={{gridTemplateRows:'auto repeat('+ids.length+',1fr)'}}>
 <div className="tr head"><span>#</span><span>{leagueNames[l]}</span>{['赛','胜','平','负','净','积分'].map(t=><span key={t}>{t}</span>)}</div>
 {table(g,l).map(({id,wins,draws,losses,diff,pts},i)=>{
 const t=team(g,id)
 return <div className={'tr '+(id===0?'mine':'')} key={id}>
 <b className={i<2&&l<4?'green':i>=ids.length-2&&l>0?'red':!i&&l===4?'gold':''}>{i+1}</b>
 <span className="team"><Crest club={t}/><strong>{t.name}</strong></span>
 <span>{wins+draws+losses}</span><span>{wins}</span><span>{draws}</span><span>{losses}</span><span>{diff}</span><b>{pts}</b>
 </div>})}</div>:tab===1?<div className="fixtures">
 {fixtures(ids,r).map(f=>{
 const result=g.results.find(x=>x.league===l&&x.round===r&&x.home===f.home)
 return <div key={f.home} className="fixture"><span>{team(g,f.home).name}</span><b>{result?.goals.join(' : ')??'VS'}</b><span>{team(g,f.away).name}</span></div>})}
 {bye!==null&&<p>{team(g,bye).name} · 轮空</p>}
 <Pager page={r-1} count={max} to={i=>choose(i+1)} label="轮次"/>
 </div>:<div className="reports">
 {!g.reports.length&&<p>联赛完赛后可在这里重播</p>}
 {g.reports.slice(page*6,page*6+6).map(rep=><button key={rep.season+'-'+rep.round} onClick={()=>replay(rep)}>
 <small>S{rep.season} · R{rep.round}</small><span>{rep.home?'客':'主'} · {team(g,rep.home||rep.away).name}</span><b>{rep.events.at(-1)!.stats.goals.join(' : ')}</b><Play/></button>)}
 <Pager page={page} count={Math.ceil(g.reports.length/6)} to={to}/>
 </div>}
 </section>
 </div>
}

function LadderModal({g,close}:{g:SaveGame;close:()=>void}){
 const entries=leaderboardEntries(g)
 const myPage=Math.floor((g.arena.rank-1)/10)
 const [page,setPage]=useState(0)
 const slice=entries.slice(page*10,page*10+10)
 return <Modal className="ladderModal" close={close}>
 <div className="ladderHead"><h2>完整排名榜</h2><p>独立 100 席 · 当前 #{g.arena.rank} · 第 {page*10+1}~{page*10+10} 名</p></div>
 <div className="ladderNav">
 <button className={'ghost'+(page===0?' pickedChip':'')} onClick={()=>setPage(0)}>Top 10</button>
 <button className={'ghost'+(page===myPage?' pickedChip':'')} onClick={()=>setPage(myPage)}>我的位置</button>
 <button className={'ghost'+(page===9?' pickedChip':'')} onClick={()=>setPage(9)}>尾席</button>
 </div>
 <div className="ladderTable">
 <div className="ladderRow head"><span>#</span><span/><span>俱乐部 · 入榜顺序</span><span>OVR</span></div>
 {slice.map(entry=><div className={'ladderRow'+(entry.isPlayer?' mine':'')} key={entry.id} data-rank={entry.rank}>
 <b className={entry.rank<=3?'gold':entry.isPlayer?'green':''}>#{entry.rank}</b>
 <Crest club={entry}/>
 <div className="ladderClub">
 <div className="ladderName"><strong>{entry.name}</strong>{entry.isPlayer&&<span className="meTag">我</span>}</div>
 <small>{arenaJoinedLabel(entry.joinedOrder,entry.isPlayer)}</small>
 </div>
 <b className="ladderOvr">{entry.ovr}</b>
 </div>)}
 </div>
 <Pager page={page} count={10} to={setPage}/>
 </Modal>
}

export function Arena({g,start}:{g:SaveGame;start:(rank:number)=>void}){
 const [rules,open]=useState(false),[ladderOpen,setLadderOpen]=useState(false)
 const a=g.arena,daily=allowance(a.rank),eligible=eligibleRanks(a.rank),list=rivals(a)
 const canShuffle=eligible.length>4
 const rangeText=a.rank===1?'已登顶 #1 · 可向 #2~#5 切磋卫冕（不降名次）':eligible.length===1?'可挑战前 1 名 · #1':`可挑战前 ${eligible.length} 名 · #${eligible[0]} ~ #${eligible.at(-1)}`
 return <div className="arena">
 <div className="rank panel"><div className="spread rankTop"><h2><Trophy/> 岛城百强风云榜</h2><div className="rankActions"><button className="ghost" onClick={()=>setLadderOpen(true)}><ListOrdered/> 完整排名榜</button><button className="ghost" onClick={()=>open(true)}><Info/> 奖励规则</button></div></div>
 <div className="spread"><h1>#{a.rank}</h1><p>最高 #{a.bestRank}<br/>每日津贴 {daily.coins} 币 + {daily.gems} 钻</p></div>
 <div className="arenaRange">{rangeText}</div></div>
 <div className="spread"><span>挑战次数 <b className="green">{a.triesLeft}</b> · 12:00 重置</span>
 <button className="ghost" disabled={a.buysToday>=3||g.gems<20} onClick={()=>commit(buyTries)}>+3 次 · 20 钻 ({a.buysToday}/3)</button></div>
 <div className="rivals">{list.map(rank=>{
 const entry=arenaEntryAt(g,rank)
 return <article className="panel" key={rank} data-rank={rank}><b>#{entry.rank}</b><Crest club={entry}/><div className="rivalInfo"><div className="rivalHead"><strong>{entry.name}</strong><span className="joinTag">{arenaJoinedLabel(entry.joinedOrder,entry.isPlayer)}</span></div><p>OVR {entry.ovr} · {entry.style}</p></div>
 <button className="primary" disabled={!a.triesLeft} onClick={()=>start(rank)}>{a.rank===1?'切磋':'挑战'}</button></article>})}</div>
 <button className="secondary" disabled={!canShuffle} onClick={()=>commit(shuffleRivals)}><RefreshCw/> {canShuffle?'刷新对手（免费）':a.rank===1?'卫冕切磋 · #2~#5':'已展示全部可挑战对手'}</button>
 {ladderOpen&&<LadderModal g={g} close={()=>setLadderOpen(false)}/>}
 {rules&&<Modal close={()=>open(false)}><h2>排名赛奖励</h2><p>独立 100 席排位 · 仅可挑战自己前 10 名 · 击败后与对手真实互换名次。</p><p>中立场 · 平局点球决胜 · 不消耗精力。胜得 600～3,000 币和 5 钻，负得 300 币。</p><h3>历史首次突破 · 纯逐名次累计 408 钻</h3><p>每名奖励（金币 / 钻石）<br/>99～51 150 / 2 · 50～11 400 / 4 · 10～1 1,500 / 15</p><h3>每日 12:00 津贴</h3>{allowances.map(([rank,coins,gems],i)=>{const max=i?allowances[i-1]![0]-1:100;return <div className="spread" key={rank}><span>#{max===rank?rank:max+'～'+rank}</span><b>{coins} 币 + {gems} 钻</b></div>})}</Modal>}
 </div>
}
