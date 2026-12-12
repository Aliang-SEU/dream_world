// A piano string loses its high partials much faster than the fundamental.
// Split the spectrum into small bands with different stiffness, hammer
// response and decay. PeriodicWave tables are shared by all 37 keys.
const clamp=x=>Math.max(0,Math.min(1,x))
const pitch=m=>440*2**((m-69)/12)
const cents=c=>2**(c/1200)
const bands=[
  // first harmonic, harmonic amplitudes, phase, attack (s), decay (s)
  [1,[.66,.31],0,.005,8.9],
  [1,[.34,.25],.64,.007,10.2],
  [2,[.11,.228],-.55,.004,5.4],
  [3,[.167,.21,.149],.87,.003,3.1],
  [6,[.122,.029,.015,.082,.105,.068],-.2,.002,.98],
  [12,[.05,.051,.02,.009,.027,.034,.021,.015,.011],.35,.001,.26]
]
function tables(ctx){
  return bands.map(([first,amps,phase])=>{
    const re=new Float32Array(first+amps.length),im=new Float32Array(re.length)
    for(let j=0;j<amps.length;j++){
      const k=first+j,a=phase*k+.12*k*k
      re[k]=Math.sin(a)*amps[j];im[k]=Math.cos(a)*amps[j]
    }
    return ctx.createPeriodicWave(re,im,{disableNormalization:true})
  })
}

// Short felt impact and a stereo early-reflection impulse. Both are made
// once from a fixed seed; no network, samples or audio worklet required.
function textures(ctx){
  const sr=ctx.sampleRate
  let seed=23487
  const rand=()=>{seed=Math.imul(seed,1664525)+1013904223|0;return seed/2147483648}
  const felt=ctx.createBuffer(1,Math.ceil(sr*.08),sr),data=felt.getChannelData(0)
  let noise=0
  for(let i=0;i<data.length;i++){
    const t=i/sr
    noise+=.32*(rand()-noise)
    data[i]=(noise+.32*Math.sin(2*Math.PI*196*t))*Math.min(1,t*1300)*Math.exp(-t*116)
  }
  const room=ctx.createBuffer(2,Math.ceil(sr*.79),sr)
  for(let channel=0;channel<2;channel++){
    const a=room.getChannelData(channel)
    let x=0
    for(let i=Math.floor(sr*.015);i<a.length;i++){
      x+=.34*(rand()-x)
      a[i]=x*Math.exp(-i/(sr*.12))*.042
    }
    for(const t of [.017,.033,.051,.073])a[Math.floor(sr*(t+channel*.0021))]+=.232
  }
  return {felt,room}
}

export function createPianoAudio(){
  let ctx,waves,noise,bus,master,verb,disposed=false,pedal=false,level=.8
  const keys=new Map(),voices=new Set()
  function unlock(){
    if(disposed)return false
    if(!ctx){
      const Context=globalThis.AudioContext||globalThis.webkitAudioContext
      if(!Context)return false
      ctx=new Context({latencyHint:'interactive'})
      bus=ctx.createGain()
      master=ctx.createGain()
      master.gain.value=level
      // Leave headroom for a chord. The last nonlinear stage also bounds
      // transients during a full-keyboard glissando under the pedal.
      const limit=ctx.createWaveShaper()
      limit.curve=Float32Array.from({length:2049},(_,i)=>.94*Math.tanh(2.6*(i/1024-1)))
      bus.gain.value=.4
      bus.connect(limit).connect(master).connect(ctx.destination)
      waves=tables(ctx)
      noise=textures(ctx)
    }
    if(ctx.state!=='running')ctx.resume().catch(()=>{})
    return true
  }
  function space(){
    verb=ctx.createConvolver()
    verb.normalize=false
    verb.buffer=noise.room
    const wet=ctx.createGain()
    wet.gain.value=.187
    verb.connect(wet).connect(bus)
  }
  function release(v,tau){
    if(v.tau<=tau)return
    v.tau=tau
    const t=ctx.currentTime
    v.gate.gain.setTargetAtTime(0,t,tau)
    for(const src of v.sources)src.stop(t+tau*7+.002)
    if(keys.get(v.midi)===v)keys.delete(v.midi)
  }
  function down(midi,velocity=.8){
    if(disposed||!Number.isInteger(midi)||midi<48||midi>84||!Number.isFinite(velocity))return
    if(velocity<=0)return up(midi)
    if(!ctx&&!unlock())return
    if(!verb)space()
    const old=keys.get(midi)
    if(old)release(old,.024)
    // Prefer stealing a damped or lifted key before a finger-held note.
    if(voices.size>=20){
      let victim
      for(const v of voices){
        if(!victim||v.tau<victim.tau||(v.tau===victim.tau&&!v.held&&victim.held))victim=v
      }
      release(victim,.004)
      voices.delete(victim)
    }
    const t=ctx.currentTime,f=pitch(midi),vel=clamp(velocity),upper=(midi-48)/36
    const scale=2**((60-midi)/28),power=.201*(.1+.9*vel**1.4)*(1-.14*upper)
    const gate=ctx.createGain()
    const v={midi,gate,sources:[],held:true,tau:Infinity}
    voices.add(v);keys.set(midi,v)
    const pan=ctx.createStereoPanner?.()
    if(pan){
      pan.pan.value=(upper-.5)*.57
      gate.connect(pan);pan.connect(bus);pan.connect(verb)
    }else{gate.connect(bus);gate.connect(verb)}
    function play(source,output,until){
      v.sources.push(source)
      source.connect(output).connect(gate)
      source.start(t);source.stop(until)
    }
    const strike=ctx.createBufferSource(),tap=ctx.createGain()
    strike.buffer=noise.felt
    strike.playbackRate.value=.8+.54*upper+.23*vel
    tap.gain.value=power*(.083+.24*vel*vel)
    play(strike,tap,t+.11)
    const detune=[-.41,1.29,.27,-.43,.38,.1]
    const brightness=[1,1,.59+.54*vel,.31+.84*vel,.09+vel*vel,.019+.83*vel**3]
    for(let i=0;i<bands.length;i++){
      const [first,amps,,attack,duration]=bands[i]
      if(f*first>ctx.sampleRate*.453)continue
      const partial=first+(amps.length-1)*.46
      const stiff=.00013+.00058*upper**3
      const hz=f*cents(detune[i])*Math.sqrt((1+stiff*partial**2)/(1+stiff))
      const osc=ctx.createOscillator(),env=ctx.createGain()
      osc.setPeriodicWave(waves[i])
      osc.frequency.value=hz
      osc.detune.setValueAtTime(vel*(1.25+i*.34),t)
      osc.detune.setTargetAtTime(0,t,.021)
      const a=attack*(1.21-.41*vel),end=duration*scale,peak=power*brightness[i]
      env.gain.setValueAtTime(0,t)
      env.gain.linearRampToValueAtTime(peak,t+a)
      env.gain.exponentialRampToValueAtTime(peak*(i===1?.72:.52),t+end*.045)
      env.gain.exponentialRampToValueAtTime(peak*.00025,t+end)
      env.gain.linearRampToValueAtTime(0,t+end+.01)
      play(osc,env,t+end+.012)
      if(i===1)osc.onended=()=>{
        gate.disconnect();pan?.disconnect()
        voices.delete(v)
        if(keys.get(midi)===v)keys.delete(midi)
      }
    }
  }
  function damp(v){release(v,.029+.038*(84-v.midi)/36)}
  function up(midi){
    const v=keys.get(midi)
    if(!v)return
    v.held=false
    if(!pedal)damp(v)
  }
  function sustain(on){
    pedal=!!on
    if(!pedal)for(const v of keys.values())if(!v.held)damp(v)
  }
  function volume(value){
    if(!Number.isFinite(value))return
    level=clamp(value)
    if(master)master.gain.setTargetAtTime(level,ctx.currentTime,.012)
  }
  function stop(){
    pedal=false
    for(const v of voices)release(v,.005)
    keys.clear();voices.clear()
    verb?.disconnect();verb=null
  }
  function dispose(){
    if(disposed)return
    stop();disposed=true
    if(!ctx)return
    master.disconnect();bus.disconnect()
    if(ctx.state!=='closed')ctx.close().catch(()=>{})
    ctx=master=bus=waves=noise=null
  }
  return {unlock,down,up,sustain,volume,stop,dispose}
}
