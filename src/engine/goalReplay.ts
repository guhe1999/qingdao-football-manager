import {goalTemplates} from '../data'
import type {GoalClip,GoalTemplate,MatchEvent,Pair,Team} from '../types'
import {mulberry32,pick} from './rng'

const shirt=[11,9,7,10,8,6,3,4,5,2,1]
export function createGoalClip(team:Team,index:number,rng:()=>number):GoalClip{
 const assistIdx=(index+1+Math.floor(rng()*5))%6
 const scorerPlayer=team.lineup[index]!
 const assistPlayer=team.lineup[assistIdx]!
 const scorerNo=scorerPlayer.shirtNo??shirt[index]!
 let assistNo=assistPlayer.shirtNo??shirt[assistIdx]!
 if(assistNo===scorerNo) assistNo=shirt[assistIdx]!==scorerNo?shirt[assistIdx]!:(scorerNo%99)+1
 return {
  template:pick(rng,goalTemplates),
  scorer:{name:scorerPlayer.name,number:scorerNo},
  assist:{name:assistPlayer.name,number:assistNo},
 }
}
export function resolveGoalClip(event:MatchEvent,team:Team):GoalClip{
 if(event.goal)return event.goal
 // Older saves contain commentary but no lineup snapshot.
 const name=event.text.slice(3).split(/发动|一脚|门前|倒地|迎球|反越位|借着|抢点|禁区|凌空/)[0]!
 const rng=mulberry32(event.virtualTimeMs ^ team.id ^ 0x5245504c)
 const index=team.lineup.findIndex(p=>p.name===name)
 const clip=createGoalClip(team,index<0?Math.floor(rng()*6):index,rng)
 if(name) clip.scorer.name=name
 return clip
}
export const templates:Record<GoalTemplate,{name:string;from:Pair;shot:Pair;end:Pair;bend:number}>={
 wing_cross:{name:'边路传中',from:[68,7],shot:[82,33],end:[97,28],bend:-2},
 through_one_on_one:{name:'直塞单刀',from:[45,38],shot:[81,29],end:[97,36],bend:1},
 arc_long_shot:{name:'弧顶远射',from:[47,20],shot:[68,32],end:[97,28],bend:-6},
 corner_header:{name:'角球头槌',from:[94,3],shot:[85,37],end:[97,29],bend:-3},
 counter_one_two:{name:'反击撞墙',from:[49,48],shot:[77,32],end:[97,36],bend:-1},
 cut_inside_curler:{name:'内切弧线',from:[55,13],shot:[76,21],end:[97,35],bend:-7}
}
export const clamp=(n:number)=>Math.max(0,Math.min(1,n))
export const replayLength=3200
export function replayFrame(clip:GoalClip,elapsed:number){
 const progress=clamp(elapsed/replayLength)
 const {from,shot,end,bend}=templates[clip.template]
 const pass=clamp(progress/.38),fire=progress>=.72?1:clamp((progress-.38)/.34)
 const lerp=(a:number,b:number,t:number)=>a+(b-a)*t
 const ball:Pair=progress<.38?
 [lerp(from[0],shot[0],pass),lerp(from[1],shot[1],pass)]:
 [lerp(shot[0],end[0],fire),lerp(shot[1],end[1],fire)+4*bend*fire*(1-fire)]
 const arc='M'+shot.join(' ')+' Q'+(shot[0]+ball[0])/2+' '+(shot[1]+(end[1]-shot[1]+4*bend)*fire/2)+' '+ball.join(' ')
 const shake=progress<.72?0:Math.sin((progress-.72)*95)*(1-progress)*4
 return {from,shot,ball,arc,shake,pass,fire,progress}
}
