import type {MatchEvent,Team} from '../types'
import {replayFrame,resolveGoalClip,templates} from '../engine/goalReplay'
import {formatPitchName} from '../engine/matchFlavor'

function Marker({team,x,y,n,star=false}:{team:Team;x:number;y:number;n:number;star?:boolean}){
 return <g className="marker" transform={'translate('+x+' '+y+')'}>
 {star&&<circle r="3.6" fill="none" stroke="#ffc843" strokeWidth=".55"/>}
 <circle r="2.65" fill={team.colors[0]} stroke={team.colors[1]} strokeWidth=".4"/>
 <text textAnchor="middle" y="1.05" fill="white" fontWeight="bold" fontSize="3" stroke="#08131e" strokeWidth=".32" paintOrder="stroke">{n}</text></g>
}
function Net({shake=0}:{shake?:number}){
 return <g stroke="#ddfff3" strokeWidth=".3" fill="none">
 <path d="M95 27V37M95 27L98 25V39L95 37Z" fill="#ffffff25"/>
 <path transform={'translate('+shake+' 0)'} d="M96 26V38M97 26V38M95 28H98M95 30H98M95 32H98M95 34H98M95 36H98"/>
 </g>
}
function Ball({x,y}:{x:number;y:number}){
 return <g transform={'translate('+x+' '+y+')'}><circle r="1.45" fill="white" stroke="#1f2f3a" strokeWidth=".18"/><path fill="#162533" d="M0-.84L.81-.2L.45.66H-.45L-.81-.2Z"/></g>
}
export function Pitch2D({home,away,event,time,goal,elapsed}:{home:Team;away:Team;event:MatchEvent;time:number;goal:MatchEvent|undefined;elapsed:number}){
 const visitors:Team=home.colors[0]===away.colors[0]?{...away,colors:[home.colors[0]==='#db3c50'?'#1962b9':'#db3c50','#ffffff']}:away
 const attack=goal?.side?visitors:home,defend=goal?.side?home:visitors
 const clip=goal&&resolveGoalClip(goal,attack)
 const frame=clip&&replayFrame(clip,elapsed)
 const zone=event.kind==='corner'?39:event.kind==='save'?-34:event.kind==='attack'?24:0
 const drift=zone*(event.side===1?-1:1)
 const wave=Math.sin(time/850)
 const mirror=goal?.side===1
 return <section className={'panel field '+(clip?'replaying':'')}>
 <div className="caption">{clip&&goal?<><b>⚽ 进球回放 · {goal.minute}′</b><strong>{clip.scorer.name} #{clip.scorer.number} · {templates[clip.template].name}</strong></>:<><b>实时阵型</b><span>{event.side===null?'中圈开球':(event.side?away:home).name+' · '+({corner:'角球',save:'门前扑救',attack:'前场推进'}[event.kind as 'corner'|'save'|'attack']??'中场组织')}</span></>}</div>
 <svg className="pitch2d" role="img" aria-label="二维球场" viewBox="0 0 100 64">
 <rect x="-50" width="200" height="64" fill="#176441"/>
 {Array.from({length:10},(_,i)=><rect key={i} x={i*12-6} width="6" height="64" fill="#042d25" opacity=".2"/>)}
 <g stroke="#dbffea" strokeOpacity=".56" fill="none" strokeWidth=".36">
 <path d="M5 3H95V61H5ZM50 3V61M5 14H21V50H5M5 24H11V40H5M95 14H79V50H95M95 24H89V40H95M21 25Q29 32 21 39M79 25Q71 32 79 39"/>
 <circle cx="50" cy="32" r="8"/><circle cx="50" cy="32" r=".6" fill="white"/></g>
 <Net shake={mirror?0:frame?.shake??0}/><g transform="translate(100 0) scale(-1 1)"><Net shake={mirror?frame?.shake??0:0}/></g>
 {clip&&frame?<g transform={mirror?'translate(100 0) scale(-1 1)':''}>
 {[[61,10,2],[66,24,4],[72,41,5],[65,51,3],[91,32,1]].map(([x,y,n],i)=><g key={i} transform={'translate('+(x!+frame.pass*(i===4?0:2))+' '+(y!+(i===4?(frame.ball[1]-32)*frame.fire*.72:frame.pass*1.4))+')'}><g transform={mirror?'scale(-1 1)':''}><Marker team={defend} n={n!} x={0} y={0}/></g></g>)}
 {[[Math.min(94,frame.from[0]+frame.pass*2),Math.max(4,frame.from[1]+frame.pass*2),clip.assist.number],[frame.shot[0]-6*(1-frame.pass),frame.shot[1],clip.scorer.number],[40+frame.progress*5,25,[7,9,10].find(n=>n!==clip.assist.number&&n!==clip.scorer.number)]].map(([x,y,n],i)=><g key={i} transform={'translate('+x+' '+y+')'+(mirror?' scale(-1 1)':'')}><Marker team={attack} n={n!} x={0} y={0} star={i===1}/></g>)}
 <path d={'M'+frame.from.join(' ')+' L'+(frame.pass<1?frame.ball:frame.shot).join(' ')} stroke="#ffdb68" strokeDasharray="1.6 1" strokeWidth=".55" fill="none"/>
 {frame.fire>0&&<path d={frame.arc} stroke="#ffe08c" strokeWidth=".83" fill="none" className="shot"/>}
 <Ball x={frame.ball[0]} y={frame.ball[1]}/>
 </g>:<>
 {[home,visitors].map((t,j)=>[[9,32],[22,11],[20,24],[20,40],[22,53],[33,15],[34,32],[33,49],[44,10],[44,29],[44,54]].map(([x,y],i)=><Marker key={j+'-'+i} team={t} n={t.lineup[10-i]?.shirtNo??i+1} x={(j?100-x!:x!)+drift*(i?.24:0)+Math.sin(time/900+i)*1.5} y={y!+wave*1.5}/>))}
 <Ball x={50+drift+wave*2} y={event.kind==='corner'?5:32+wave*4}/>
 </>}
 {frame&&frame.progress>=.72&&<g><rect x="26" y="1" width="48" height="7" rx="3" fill="#061b22cf"/><text textAnchor="middle" x="50" y="6" fontSize="3.8" fontWeight="bold" fill="#ffe09a">GOAL · #{clip?.scorer.number} {clip?formatPitchName(clip.scorer.name):''}</text></g>}
 </svg></section>
}
