export const clamp=(value,min,max)=>Math.min(max,Math.max(min,value))
export const baseline=[.93,.07]
const ease=(a,b,t)=>a+(b-a)*t

export class Tennis {
  constructor(mode, random=Math.random){
    this.mode=mode
    this.random=random
    this.players=[0,1].map(()=>({x:0,target:0,stroke:0}))
    this.score=[0,0]
    this.server=0
    this.state='serve'
    this.event='Azul saca'
    this.rally=0
    this.clock=0
  }
  setTarget(side,target){
    if(Number.isFinite(target))this.players[side].target=clamp(target,-1,1)*1.16
  }
  serveBall(){
    return {x:this.players[this.server].x+.20,z:baseline[this.server],h:.32}
  }
  get ball(){
    if(this.state==='serve')return this.serveBall()
    const shot=this.shot
    if(!shot)return null
    const phase=clamp(shot.time/shot.duration,0,1.25)
    const h=phase<.73
      ? shot.height*Math.sin(Math.PI*(.12+.88*phase/.73))
      : .31*Math.sin(Math.PI*clamp((phase-.73)/.61,0,1))
    return {x:ease(shot.start.x,shot.x,phase),z:ease(shot.start.z,baseline[1-shot.from],phase),h}
  }
  get receiver(){return this.shot?1-this.shot.from:null}
  canSwing(side){
    if(this.state==='serve')return side===this.server
    if(this.state!=='rally'||side!==this.receiver)return false
    const progress=this.shot.time/this.shot.duration
    const ball=this.ball
    return progress>=.82&&progress<=1.12&&Math.abs(ball.x-this.players[side].x)<.43
  }
  swing(side){
    if(!this.players[side]||!['serve','rally'].includes(this.state))return false
    this.players[side].stroke=.32
    if(!this.canSwing(side))return false
    const start=this.ball
    const serving=this.state==='serve'
    const difference=start.x-this.players[side].x
    const quality=serving?.62:1-Math.min(1,Math.abs(this.shot.time/this.shot.duration-.96)*5)
    this.rally++
    const cpuAim=side===1&&this.mode==='cpu'?(this.random()>.5?1:-1)*(.15+this.random()*.58):null
    const x=cpuAim??clamp(this.players[side].x*-.58+difference*1.82,-1.06,1.06)
    const duration=clamp(1.98-quality*.27-this.rally*.021,1.25,1.89)
    this.shot={from:side,start,x,duration,height:.56+Math.abs(difference)*.2,time:0,cpuAt:.92+this.random()*.13}
    this.state='rally'
    this.event=serving?'Bola em jogo!':quality>.77?'Bela devolução!':'Boa devolução!'
    this.contact=side
    return true
  }
  point(winner){
    this.score[winner]++
    this.scorer=winner
    this.event=(winner===0?'Azul':'Rosa')+' marcou!'
    this.clock=0
    if(this.score[winner]>=7&&this.score[winner]-this.score[1-winner]>=2){
      this.state='over'
      this.event=(winner===0?'Azul':'Rosa')+' venceu a partida!'
      return
    }
    this.state='point'
  }
  tick(dt){
    this.clock+=dt
    const cpu=this.mode==='cpu'
    if(cpu){
      const bot=this.players[1]
      bot.target=this.state==='rally'&&this.receiver===1
        ?clamp(this.shot.x+(this.rally%4===0?.36:.04),-1.16,1.16):.18
    }
    for(const [side,player] of this.players.entries()){
      const speed=cpu&&side===1?1.24:2.48
      player.x+=clamp(player.target-player.x,-speed*dt,speed*dt)
      player.stroke=Math.max(0,player.stroke-dt)
    }
    if(this.state==='point'&&this.clock>1.25){
      const total=this.score[0]+this.score[1]
      this.server=Math.floor((total+1)/2)%2
      this.clock=0
      this.rally=0
      this.contact=null
      this.state='serve'
      this.event=(this.server===0?'Azul':'Rosa')+' saca'
    }
    if(this.state==='serve'&&cpu&&this.server===1&&this.clock>1.0)this.swing(1)
    if(this.state!=='rally')return
    const shot=this.shot
    shot.time+=dt
    const phase=shot.time/shot.duration
    if(cpu&&this.receiver===1&&phase>=shot.cpuAt&&this.canSwing(1)&&this.rally%10!==0)this.swing(1)
    else if(phase>1.18)this.point(shot.from)
  }
}
