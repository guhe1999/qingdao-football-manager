import {useSyncExternalStore} from 'react'
import type {Grade} from '../types'

type Track='lobby'|'live'
type Sound=Grade|'tap'|'start'|'end'|'home'|'away'|'level'|'star'|'coins'|'gems'
interface Preferences {music:boolean;effects:boolean;muted:boolean}
const key='qdfm.audio.v1'
function readPrefs():Preferences{
 const prefs={music:true,effects:true,muted:false}
 try{
 const stored=JSON.parse(localStorage.getItem(key)??'{}')
 for(const k of Object.keys(prefs) as (keyof Preferences)[])if(typeof stored[k]==='boolean')prefs[k]=stored[k]
 }catch{ /* Storage may be unavailable. */ }
 return prefs
}
const melodies={
 lobby:[72,0,76,79,0,76,74,0,69,72,76,0,74,0,67,0,65,69,72,0,76,74,72,0,67,0,71,74,79,0,74,0],
 live:[48,48,0,55,60,0,55,0,51,0,58,63,0,58,55,0,46,46,53,0,58,0,53,0,43,0,50,55,62,0,55,50]
}
const chords={N:[523],R:[523,659],SR:[523,659,784],SSR:[523,659,784,1047,1319],UR:[523,659,784,988,1047,1319,1568,2093],level:[392,523,659],star:[523,659,784,1047],coins:[1245,1661],gems:[880,1175,1760],tap:[680],home:[392,523,659,784],away:[330,277,220]}
export function createAudio(){
 let prefs=readPrefs(),ctx:AudioContext|undefined
 let buses:Record<Track|'effects',GainNode>|undefined
 let track:Track='lobby',timer:ReturnType<typeof setInterval>|undefined
 const beat={live:0,lobby:0},due={live:0,lobby:0}
 const listeners=new Set<()=>void>()
 let hidden=false,installed=false
 const sources=new Set<AudioScheduledSourceNode>()
 function mixer(){
 if(!ctx||!buses)return
 for(const k of ['lobby','live','effects'] as const){
 const enabled=!prefs.muted&&(k==='effects'?prefs.effects:prefs.music&&k===track)
 buses[k].gain.setTargetAtTime(enabled?(k==='effects'?.28:.11):0,ctx.currentTime,k==='effects'?.01:.16)
 }
 }
 function schedule(source:AudioScheduledSourceNode,bus:GainNode,start:number,length:number,volume:number){
 const gain=ctx!.createGain()
 gain.gain.setValueAtTime(.0001,start)
 gain.gain.linearRampToValueAtTime(volume,start+Math.min(.035,length*.2))
 gain.gain.exponentialRampToValueAtTime(.0001,start+length)
 source.connect(gain).connect(bus)
 sources.add(source)
 source.onended=()=>{source.disconnect();gain.disconnect();sources.delete(source)}
 source.start(start);source.stop(start+length+.01)
 }
 function note(bus:GainNode,hz:number,start:number,length:number,amp:number,type:OscillatorType='sine',end=hz){
 const osc=ctx!.createOscillator()
 osc.type=type;osc.frequency.setValueAtTime(hz,start)
 osc.frequency.exponentialRampToValueAtTime(end,start+length)
 schedule(osc,bus,start,length,amp)
 }
 function crowd(bus:GainNode,start:number){
 const buffer=ctx!.createBuffer(1,ctx!.sampleRate,ctx!.sampleRate)
 const data=buffer.getChannelData(0)
 let last=0
 for(let i=0;i<data.length;i++){
 last=last*.87+(Math.random()-.5)*.2
 data[i]=last*(.8+.2*Math.sin(i/1800))
 }
 const noise=ctx!.createBufferSource()
 noise.buffer=buffer
 schedule(noise,bus,start,1,.8)
 }
 function music(){
 if(!ctx||!buses||ctx.state!=='running'||hidden||!prefs.music||prefs.muted)return
 const now=ctx.currentTime
 for(const k of ['lobby','live'] as const){
 const dt=k==='live'?.215:.29,bus=buses[k]
 due[k]=Math.max(now,due[k])
 while(due[k]<now+.22){
 const i=beat[k]++%32,t=due[k],pitch=melodies[k][i]!
 if(pitch)note(bus,440*2**((pitch-69)/12),t,dt*2.2,.29,k==='live'?'triangle':'sine')
 if(i%4===0)note(bus,440*2**((melodies[k][i-i%8]!-81)/12),t,dt*3,.35,'triangle')
 if(k==='live'&&i%2===0)note(bus,146,t,.18,.46,'sine',43)
 if(k==='lobby'&&i%4===2)note(bus,1318,t,.08,.045)
 due[k]+=dt
 }
 }
 }
 function sound(id:Sound){
 if(!ctx||!buses||hidden||prefs.muted||!prefs.effects||ctx.state!=='running')return
 const t=ctx.currentTime,bus=buses.effects
 if(id==='start'||id==='end'){
 for(let i=0;i<(id==='end'?3:1);i++)note(bus,1750,t+i*.18,i===2||id==='start'?.38:.16,.2,'sine',2150)
 return
 }
 if(id==='home')crowd(bus,t)
 chords[id].forEach((hz,i)=>note(bus,hz,t+i*.079,id==='tap'?.052:.35,id==='tap'?.08:.18,'sine',id==='tap'?360:hz))
 }
 async function unlock(){
 if(hidden||typeof window==='undefined')return
 try{
 if(!ctx){
 const Constructor=window.AudioContext??(window as Window & {webkitAudioContext?:typeof AudioContext}).webkitAudioContext
 if(!Constructor)return
 const audio=new Constructor()
 const bus=()=>{const b=audio.createGain();b.gain.value=0;b.connect(audio.destination);return b}
 buses={live:bus(),lobby:bus(),effects:bus()}
 ctx=audio;mixer()
 }
 const current=ctx
 if(current.state!=='running')await current.resume()
 if(current!==ctx||hidden||current.state!=='running')return
 if(!timer){music();timer=setInterval(music,100)}
 }catch{ /* A later user gesture may unlock audio. */ }
 }
 function change(k:keyof Preferences){
 prefs={...prefs,[k]:!prefs[k]}
 try{localStorage.setItem(key,JSON.stringify(prefs))}catch{ /* Keep the in-memory choice. */ }
 mixer();listeners.forEach(fn=>fn())
 }
 function setTrack(value:Track){track=value;mixer()}
 function pause(){if(timer)clearInterval(timer);timer=undefined}
 function visibility(){
 hidden=document.hidden
 if(hidden){pause();void ctx?.suspend().catch(()=>{})}
 else if(ctx)void unlock()
 }
 function tap(e:Event){if((e.target as Element)?.closest?.('button'))sound('tap')}
 function install(){
 if(installed||typeof document==='undefined')return
 installed=true
 for(const e of ['pointerdown','touchend','click','keydown'])document.addEventListener(e,unlock,true)
 document.addEventListener('visibilitychange',visibility)
 document.addEventListener('click',tap,true)
 }
 function dispose(){
 if(installed){
 for(const e of ['pointerdown','touchend','click','keydown'])document.removeEventListener(e,unlock,true)
 document.removeEventListener('visibilitychange',visibility)
 document.removeEventListener('click',tap,true)
 }
 installed=false;pause()
 for(const s of sources){s.stop();s.disconnect()}
 sources.clear()
 void ctx?.close().catch(()=>{})
 ctx=undefined;buses=undefined;due.live=due.lobby=0
 }
 return {install,dispose,unlock,change,sound,setTrack,get:()=>prefs,subscribe:(fn:()=>void)=>{listeners.add(fn);return ()=>{listeners.delete(fn)}}}
}
export const audio=createAudio()
export const useAudio=()=>useSyncExternalStore(audio.subscribe,audio.get,audio.get)
