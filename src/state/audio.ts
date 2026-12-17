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
const midi=(n:number)=>440*2**((n-69)/12)
// 128 BPM heroic stadium brass anthem (4 bars × 16th notes in D major: D - A - Bm - G)
const lobbyLead=[
 74,0,0,74,78,0,81,0,78,0,76,74,76,0,0,0,
 76,0,0,76,81,0,79,0,78,0,76,73,74,0,76,0,
 78,0,0,78,83,0,81,0,78,0,74,76,78,0,0,0,
 79,0,78,0,76,0,74,0,76,0,78,0,81,0,76,0,
]
const lobbyBass=[
 38,0,38,0,45,0,38,0,38,0,50,0,45,0,42,0,
 33,0,33,0,40,0,33,0,33,0,45,0,40,0,37,0,
 35,0,35,0,42,0,35,0,35,0,47,0,42,0,38,0,
 31,0,31,0,38,0,31,0,33,0,40,0,45,0,33,0,
]
const lobbyChords=[[62,66,69],[57,61,64],[59,62,66],[55,59,62]] as const
// 140 BPM high-energy match-day sprint (4 bars × 16th notes in E minor: Em - C - D - Bm)
const liveLead=[
 76,0,79,0,83,0,0,83,81,0,79,0,76,0,79,0,
 79,0,83,0,84,0,0,83,79,0,76,0,79,0,0,0,
 81,0,81,0,86,0,83,0,81,0,78,0,79,0,81,0,
 83,0,0,81,79,0,78,0,79,0,81,0,83,0,79,0,
]
const liveRoots=[40,36,38,35] as const
const stepDuration:Record<Track,number>={lobby:60/128/4,live:60/140/4}
const chords={N:[523],R:[523,659],SR:[523,659,784],SSR:[523,659,784,1047,1319],UR:[523,659,784,988,1047,1319,1568,2093],level:[392,523,659],star:[523,659,784,1047],coins:[1245,1661],gems:[880,1175,1760],tap:[680],home:[392,523,659,784],away:[330,277,220]}
export function createAudio(){
 let prefs=readPrefs(),ctx:AudioContext|undefined
 let buses:Record<Track|'effects',GainNode>|undefined
 let noiseBuf:AudioBuffer|undefined
 let track:Track='lobby',timer:ReturnType<typeof setInterval>|undefined
 const beat={live:0,lobby:0},due={live:0,lobby:0}
 const listeners=new Set<()=>void>()
 let hidden=false,installed=false
 const sources=new Set<AudioScheduledSourceNode>()
 function mixer(){
 if(!ctx||!buses)return
 for(const k of ['lobby','live','effects'] as const){
 const enabled=!prefs.muted&&(k==='effects'?prefs.effects:prefs.music&&k===track)
 buses[k].gain.setTargetAtTime(enabled?(k==='effects'?.28:.12):0,ctx.currentTime,k==='effects'?.01:.16)
 }
 }
 function getNoise(){
 if(!ctx)return undefined
 if(!noiseBuf){
 const len=Math.max(1,Math.floor(ctx.sampleRate*.2))
 const buf=ctx.createBuffer(1,len,ctx.sampleRate)
 const data=buf.getChannelData(0)
 for(let i=0;i<len;i++)data[i]=Math.random()*2-1
 noiseBuf=buf
 }
 return noiseBuf
 }
 function schedule(source:AudioScheduledSourceNode,bus:GainNode,start:number,length:number,volume:number,attack=.025,filter?:BiquadFilterNode){
 const gain=ctx!.createGain()
 gain.gain.setValueAtTime(.0001,start)
 gain.gain.linearRampToValueAtTime(volume,start+Math.min(attack,length*.25))
 gain.gain.exponentialRampToValueAtTime(.0001,start+length)
 if(filter)source.connect(filter).connect(gain).connect(bus)
 else source.connect(gain).connect(bus)
 sources.add(source)
 source.onended=()=>{source.disconnect();filter?.disconnect();gain.disconnect();sources.delete(source)}
 source.start(start);source.stop(start+length+.01)
 }
 function note(bus:GainNode,hz:number,start:number,length:number,amp:number,type:OscillatorType='sine',end=hz,attack=.02){
 const osc=ctx!.createOscillator()
 osc.type=type;osc.frequency.setValueAtTime(hz,start)
 osc.frequency.exponentialRampToValueAtTime(Math.max(20,end),start+length)
 schedule(osc,bus,start,length,amp,attack)
 }
 function brass(bus:GainNode,hz:number,start:number,length:number,amp:number,bright=1){
 const osc=ctx!.createOscillator()
 osc.type='sawtooth';osc.frequency.setValueAtTime(hz,start)
 if(typeof ctx!.createBiquadFilter==='function'){
 const filter=ctx!.createBiquadFilter()
 filter.type='lowpass';filter.Q.value=1.5
 filter.frequency.setValueAtTime(Math.min(4200,hz*(2.8+bright)),start)
 filter.frequency.exponentialRampToValueAtTime(Math.max(460,hz*1.55),start+length)
 schedule(osc,bus,start,length,amp,.02,filter)
 }else{
 schedule(osc,bus,start,length,amp*.8,.02)
 }
 }
 function noiseHit(bus:GainNode,start:number,length:number,amp:number,freq:number,type:BiquadFilterType){
 const buf=getNoise()
 if(!buf)return
 const src=ctx!.createBufferSource()
 src.buffer=buf
 if(typeof ctx!.createBiquadFilter==='function'){
 const filter=ctx!.createBiquadFilter()
 filter.type=type;filter.frequency.setValueAtTime(freq,start)
 if(type==='bandpass')filter.Q.value=1.1
 schedule(src,bus,start,length,amp,.004,filter)
 }else{
 schedule(src,bus,start,length,amp*.5,.004)
 }
 }
 function kick(bus:GainNode,start:number,amp:number){
 note(bus,150,start,.13,amp,'sine',42,.005)
 }
 function snare(bus:GainNode,start:number,amp:number){
 noiseHit(bus,start,.1,amp,1600,'bandpass')
 note(bus,195,start,.075,amp*.65,'triangle',105,.004)
 }
 function hat(bus:GainNode,start:number,amp:number,open=false){
 noiseHit(bus,start,open?.075:.028,amp,7400,'highpass')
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
 schedule(noise,bus,start,1,.8,.035)
 }
 function music(){
 if(!ctx||!buses||ctx.state!=='running'||hidden||!prefs.music||prefs.muted)return
 const now=ctx.currentTime
 for(const k of ['lobby','live'] as const){
 const dt=stepDuration[k],bus=buses[k]
 due[k]=Math.max(now,due[k])
 while(due[k]<now+.22){
 const step=beat[k]++%64,t=due[k],bar=step>>4,inBar=step&15
 if(k==='lobby'){
 if(inBar%4===0||step%32===30)kick(bus,t,.52)
 if(inBar===4||inBar===12)snare(bus,t,.24)
 if(inBar%2===0)hat(bus,t,inBar%4===2?.1:.045,inBar%4===2)
 const bass=lobbyBass[step]!
 if(bass)note(bus,midi(bass),t,dt*1.75,.3,'triangle',midi(bass),.008)
 if(inBar===0||inBar===6){
 for(const n of lobbyChords[bar]!)brass(bus,midi(n),t,dt*2.4,.085,.4)
 }
 const lead=lobbyLead[step]!
 if(lead)brass(bus,midi(lead),t,dt*2.5,.24,1.1)
 }else{
 if(inBar%4===0||inBar===10||inBar===14)kick(bus,t,.58)
 if(inBar===4||inBar===12||step===60||step===62||step===63)snare(bus,t,step>=60?.22:.28)
 hat(bus,t,inBar%4===2?.11:.05,inBar%4===2)
 const root=liveRoots[bar]!
 const pulse=step%2===0?root:root+12
 note(bus,midi(pulse),t,dt*.88,step%2===0?.34:.22,'sawtooth',midi(pulse),.006)
 const lead=liveLead[step]!
 if(lead){
 brass(bus,midi(lead),t,dt*2.2,.25,1.5)
 if(inBar%4===0)note(bus,midi(lead-12),t,dt*1.8,.1,'triangle',midi(lead-12),.01)
 }
 }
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
 ctx=undefined;buses=undefined;noiseBuf=undefined;due.live=due.lobby=0
 }
 return {install,dispose,unlock,change,sound,setTrack,get:()=>prefs,subscribe:(fn:()=>void)=>{listeners.add(fn);return ()=>{listeners.delete(fn)}}}
}
export const audio=createAudio()
export const useAudio=()=>useSyncExternalStore(audio.subscribe,audio.get,audio.get)
