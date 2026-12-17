import {afterEach,expect,it,vi} from 'vitest'
import {createAudio} from '../src/state/audio'
afterEach(()=>vi.unstubAllGlobals())
it('无浏览器、无音频或拒绝存储时静默降级',async()=>{
 const a=createAudio()
 await a.unlock()
 vi.stubGlobal('window',{})
 vi.stubGlobal('localStorage',{getItem(){throw Error()},setItem(){throw Error()}})
 await a.unlock()
 a.setTrack('live')
 a.change('music')
 a.sound('home')
 a.dispose()
 expect(a.get().music).toBe(false)
})
it('拒绝自动播放时可安全重试并释放上下文',async()=>{
 const resume=vi.fn().mockRejectedValue(Error('denied')),close=vi.fn().mockResolvedValue(undefined)
 vi.stubGlobal('window',{AudioContext:class{
 state='suspended'
 resume=resume
 close=close
 createGain(){return {gain:{value:0,setTargetAtTime:vi.fn()},connect:vi.fn()}}
 }})
 const a=createAudio()
 await a.unlock();await a.unlock()
 a.sound('start');a.dispose();a.dispose()
 expect(resume).toHaveBeenCalledTimes(2)
 expect(close).toHaveBeenCalledOnce()
})
it('音乐、音效、全局静音独立持久化并通知订阅者',()=>{
 const store=new Map<string,string>()
 vi.stubGlobal('localStorage',{getItem:(k:string)=>store.get(k),setItem:(k:string,v:string)=>store.set(k,v)})
 const a=createAudio(),listener=vi.fn(),off=a.subscribe(listener)
 a.change('music');a.change('muted');off();a.change('effects')
 expect(listener).toHaveBeenCalledTimes(2)
 expect(createAudio().get()).toEqual({music:false,effects:false,muted:true})
 expect(Array.from(store.keys())).toEqual(['qdfm.audio.v1'])
})
