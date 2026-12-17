import {audio} from '../state/audio'
import {useState,type ReactNode} from 'react'
import {BookOpen,RefreshCw,Info,Compass,ShieldCheck,Crown,ChevronLeft,ChevronRight,X,Gem} from 'lucide-react'
import type {SaveGame,Pool,Player} from '../types'
import {attributes,captains,colors,grades,pools,positions,realPlayers,roles} from '../data'
import {attributesOf,ovr} from '../engine/rating'
import {cost,starCost,refund,train} from '../engine/progression'
import {asking,drawCost,refresh,refreshCost,sign,softChance,accelerateScout,claimScout,dispatchScout,remaining,speedPrice,buyQuota,quotaPrices,scoutDuration} from '../engine/scoutEngine'
import {commit} from '../state/gameStore'
import {nowMs} from '../state/clock'
import {Portrait,tint} from './Art'
export function Modal({
  children,
  close,
  className = '',
}: {
  children: ReactNode
  close?: () => void
  className?: string
}) {
  return (
    <div className="overlay">
      <div
        role="dialog"
        aria-modal="true"
        className={'panel modal' + (className ? ' ' + className : '')}
      >
        {close && (
          <button className="icon close" aria-label="关闭" onClick={close}>
            <X />
          </button>
        )}
        {children}
      </div>
    </div>
  )
}

export function Pager({page,count,to,label='页'}:{page:number;count:number;to:(i:number)=>void;label?:string}){
 return <div className="pager"><button disabled={!page} aria-label={'上一'+label} onClick={()=>to(page-1)}><ChevronLeft/></button>
 {label==='轮次'?'第 '+(page+1)+' 轮':(page+1)+' / '+Math.max(1,count)}
 <button disabled={page+1>=count} aria-label={'下一'+label} onClick={()=>to(page+1)}><ChevronRight/></button></div>
}
function countdown(ms:number){
 const seconds=Math.ceil(ms/1000)
 return [Math.floor(seconds/60),seconds%60].map(x=>String(x).padStart(2,'0')).join(':')
}
const poolNames={community:'市长杯·社区青训',elite:'青超·十区争霸',legend:'职业殿堂·岛城名宿'}
export function Scout({g,go,now,openCodex}:{g:SaveGame;go:(n:number)=>void;now:number;openCodex:()=>void}){
 const [info,open]=useState<Pool|null>(null),[prize,set]=useState<NonNullable<ReturnType<typeof claimScout>>['rewards']|null>(null)
 return <div className="scouts">
 <div className="spread"><h2>球探引援</h2><button className="ghost codexBtn" onClick={openCodex}><BookOpen size={14}/> 图鉴 {g.unlockedRealIds.length}/{realPlayers.length}</button></div>
 {(['community','elite','legend'] as const).map((key,i)=>{
 const Icon=[Compass,ShieldCheck,Crown][i]!
 const task=g.scout.tasks[key],left=remaining(g,key,now),fee=speedPrice(g,key,now)
 const quota=g.scout.quotaLeft[key],locked=key==='legend'&&!g.milestones[0]
 const debut=!g.captain&&key==='elite'
 function send(n:1|5){
 const price=drawCost(g,key,n)
 return <button key={n} className={n===1?'primary':'secondary'} disabled={quota<n||price>g.coins||locked} onClick={()=>commit(c=>dispatchScout(c,key,n,nowMs()))}>
 {n===1?'派出寻访':'五连'} · {price?price.toLocaleString()+' 币':'免费'}
 </button>}
 return <article className={'panel scout '+key+(task?' busy':'')} key={key}>
 <div className="spread"><div className="scoutTitle"><div className="medal"><Icon/></div><div><h2>{poolNames[key]} <button aria-label={poolNames[key]+'概率'} onClick={()=>open(key)}><Info/></button></h2>
 <p>{i===0?'免费券 × '+g.free:i===1?debut?g.club.district+'专属 SR 队长':'SR+ '+g.pity.elite+'/10 · SSR '+g.pity.orange+'/30':'UR '+g.pity.legend+'/35 · 下抽 '+(g.pity.legend===34?100:softChance(g.pity.legend))+'%'}</p></div></div>
 <span className="quota">余 {quota} 抽</span></div>
 {task?<><div className="timer"><strong>{countdown(left)}</strong><div><progress value={task.durationMs-left} max={task.durationMs}/><p>{left?'正在外出寻访':'球探已归来'} · {task.players.length} 人</p></div></div>
 {left?<button className="speed" disabled={fee>g.gems} onClick={()=>commit(c=>accelerateScout(c,key,nowMs()))}>立即加速 · <Gem/> {fee}{task.debut?' 免费':''}</button>:
 <button className="primary" onClick={()=>commit(c=>{const result=claimScout(c,key,nowMs());if(!result)return c;audio.sound(grades[Math.max(...result.rewards.map(x=>grades.indexOf(x.player.grade)))]!);set(result.rewards);return result.game})}>揭晓球员</button>}</>:<>
 <p>{pools[key].rule} · {scoutDuration(key,1,debut)/1000}秒{key!=='community'&&' / '+scoutDuration(key,5,debut)/1000+'秒'}</p>
 {locked?<div className="locked">首次升入乙级解锁</div>:quota?<div className="actions">{send(1)}{key!=='community'&&send(5)}</div>:<button className="secondary" disabled={g.gems<quotaPrices[key]} onClick={()=>commit(c=>buyQuota(c,key))}>恢复 5 抽 · {quotaPrices[key]} 钻</button>}</>}
 </article>
 })}
 {info&&<Modal close={()=>open(null)}><h2>{poolNames[info]} · 基础概率</h2><p>{pools[info].rule}</p>{grades.map((grade,i)=><div className="spread" key={grade}><b style={{color:colors[grade]}}>{grade}</b>{pools[info].odds[i]}%</div>)}
 <p>传奇第 20 抽起每抽增加 4 个百分点。首次精英必得区市专属 SR 队长。重复球员按品质转为 1 / 2 / 6 / 18 / 50 枚突破徽章。</p><p>额度用完可花 {quotaPrices[info]} 钻补 5 抽。</p></Modal>}
 {prize&&<Modal close={()=>set(null)}><h2>招募结果</h2>{prize.map(({player:p,duplicate},i)=><div className={"spread prize "+p.grade} style={tint(colors[p.grade])} key={i}><Portrait p={p}/><div className="prizeInfo"><strong style={{color:colors[p.grade]}}>{p.grade} {p.name}{p.shirtNo?' #'+p.shirtNo:''}</strong><small>{positions[p.role]}{p.clubTag?' · '+p.clubTag:''}{p.skill?' · '+p.skill:''}</small>{p.bio&&<small className="prizeBio">{p.bio}</small>}</div><span className="prizeState">{duplicate?'徽章 +'+duplicate:captains.includes(p.name)?'专属队长':'加入替补'}</span></div>)}<button className="primary" onClick={()=>go(0)}>前往阵容上阵</button><button className="secondary" onClick={()=>set(null)}>继续招募</button></Modal>}
 </div>
}
function Features({ p }: { p: Player }) {
  return (
    <div className="features">
      {attributesOf(p).map((v, i) => (
        <div key={i}>
          {attributes[i]}
          <b>{v}</b>
        </div>
      ))}
    </div>
  )
}

export function Market({g}:{g:SaveGame}){
 return <div className="marketPage"><div className="spread"><h2>转会市场</h2><button className="ghost" disabled={g.coins<refreshCost(g)} onClick={()=>commit(refresh)}><RefreshCw/> 刷新 · {refreshCost(g)} 币</button></div>
 <div className="market">{g.market.map(p=><article key={p.name} className="panel" style={tint(colors[p.grade])}>
 <div className="playerHero"><Portrait p={p}/><div><strong>{p.grade} {p.name}{p.shirtNo?' #'+p.shirtNo:''}</strong><p>{positions[p.role]} · OVR {ovr(p)}{p.clubTag?' · '+p.clubTag:''}</p></div></div>
 <Features p={p}/><button className="primary" disabled={g.coins<asking(p)||g.roster.some(x=>x.name===p.name)} onClick={()=>commit(c=>sign(c,p))}>签约 · {asking(p).toLocaleString()} 币</button></article>)}</div>
 <p>每轮免费更新 6 人 · 手动刷新每次涨价 300 币，上限 1,500 币</p></div>
}
export function Academy({g,initial}:{g:SaveGame;initial:number}){
 const [choice,choose]=useState(initial),[filter,select]=useState(''),[confirm,set]=useState(false),[page,to]=useState(Math.floor(initial/8))
 const [flash,pulse]=useState(0)
 const list=g.roster.map((p,i)=>({p,i})).filter(({p})=>!filter||p.role===filter)
 const p=g.roster[choice]!, fee=starCost(p)
 return <div className="academy"><div className="switch">{['',...roles].map(r=><button key={r} className={filter===r?'selected':''} onClick={()=>{select(r);to(0);choose(Math.max(0,g.roster.findIndex(q=>!r||q.role===r)))}}>{r?positions[r as Player['role']]:'全部'}</button>)}</div>
 <div className="roster">{list.slice(page*8,page*8+8).map(({p:q,i})=><button className={'panel '+(choice===i?'chosen':'')+(i===choice&&flash?' flash':'')} style={tint(colors[q.grade])} key={i+'-'+q.level+'-'+q.stars} onClick={()=>{pulse(0);choose(i)}}>
 <Portrait p={q}/><div><strong>{q.grade} {q.name}</strong><p>{i<11?'首发':'替补'} · {positions[q.role]} · {ovr(q)}</p></div></button>)}</div>
 <Pager page={page} count={Math.ceil(list.length/8)} to={i=>{to(i);choose(list[i*8]!.i)}}/>
 <div className="panel detail" style={tint(colors[p.grade])}>
 <div className="spread"><strong>{p.name}{p.shirtNo?' #'+p.shirtNo:''} · Lv.{p.level} <span className="gold">{'★'.repeat(p.stars)}</span></strong>
 <button className="red" disabled={choice<11} onClick={()=>set(true)}>{choice<11?'首发保护':'解雇 +'+refund(p)+' 币'}</button></div>
 <p className="detailMeta">{p.grade} · {positions[p.role]} · OVR {ovr(p)} · {p.clubTag||'岛城青训'} · {p.skill||'基础训练'}{p.bio?' · '+p.bio:''}</p>
 <Features p={p}/>
 <div className="actions"><button className="primary" disabled={p.level===30||g.coins<cost(p)} onClick={()=>{audio.sound('level');pulse(flash+1);void commit(c=>train(c,choice,'level'))}}>{p.level===30?'满级':'升级 · '+cost(p)+' 币'}</button>
 <button className="secondary" disabled={p.stars===5||g.coins<fee.coins||g.badges<fee.badges} onClick={()=>{audio.sound('star');pulse(flash+1);void commit(c=>train(c,choice,'star'))}}>{p.stars===5?'满星':'升星 · '+fee.badges+' 徽章 + '+fee.coins+' 币'}</button></div></div>
 {confirm&&<Modal close={()=>set(false)}><h2>解雇 {p.name}？</h2><p>返还身价和 80% 升级经费共 {refund(p)} 币，升星费用不退。</p><button className="secondary red" onClick={()=>{void commit(c=>train(c,choice,'release'));set(false);choose(0);to(0);select('')}}>确认解雇</button></Modal>}
 </div>
}
