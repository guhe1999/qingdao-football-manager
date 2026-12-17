import {Fragment,useState} from 'react'
import {Crown,Info,RefreshCw,ChevronRight,Play,Trophy} from 'lucide-react'
import {leagueNames,leagueShorts} from '../data'
import {byeOf,fixtures,leagueOf,maxRounds,roundsOf,table} from '../engine/leagueScheduler'
import {counter,team} from '../engine/rating'
import {allowance,allowances,arenaOpponent,buyTries,rivals,shuffleRivals} from '../engine/arena'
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

export function Arena({g,start}:{g:SaveGame;start:(rank:number)=>void}){
 const [rules,open]=useState(false)
 const a=g.arena,daily=allowance(a.rank)
 return <div className="arena">
 <div className="rank panel"><div className="spread"><h2><Trophy/> 岛城百强风云榜</h2><button className="ghost" onClick={()=>open(true)}>奖励规则 <Info/></button></div>
 <div className="spread"><h1>#{a.rank}</h1><p>最高 #{a.bestRank}<br/>每日津贴 {daily.coins} 币 + {daily.gems} 钻</p></div></div>
 <div className="spread"><span>挑战次数 <b className="green">{a.triesLeft}</b> · 12:00 重置</span>
 <button className="ghost" disabled={a.buysToday>=3||g.gems<20} onClick={()=>commit(buyTries)}>+3 次 · 20 钻 ({a.buysToday}/3)</button></div>
 <div className="rivals">{rivals(a).map(rank=>{
 const t=arenaOpponent(rank,g.seed)
 return <article className="panel" key={rank}><b>#{rank}</b><Crest club={t}/><div><strong>{t.name}</strong><p>OVR {t.ovr} · {t.style}</p></div>
 <button className="primary" disabled={!a.triesLeft} onClick={()=>start(rank)}>挑战</button></article>})}</div>
 <button className="secondary" onClick={()=>commit(shuffleRivals)}><RefreshCw/> 免费换一批对手</button>
 {rules&&<Modal close={()=>open(false)}><h2>排名赛奖励</h2><p>中立场 · 平局点球决胜 · 不消耗精力。击败更高名次直接换位。胜得 600～3,000 币和 5 钻，负得 300 币。</p><h3>历史首次突破 · 登顶累计 408 钻</h3><p>每名奖励（金币 / 钻石）<br/>99～51 150 / 2  50～11 400 / 4<br/>10～1 1,500 / 15</p><h3>每日 12:00 津贴</h3>{allowances.map(([rank,coins,gems],i)=>{const max=i?allowances[i-1]![0]-1:100;return <div className="spread" key={rank}><span>#{max===rank?rank:max+'～'+rank}</span><b>{coins} 币 + {gems} 钻</b></div>})}</Modal>}
 </div>
}
