import qrcode from '../uno/vendor/qrcode.mjs'
import {court} from './court.js'
import {Tennis,clamp} from './match.js'

const $=id=>document.getElementById(id)
const view=court($('court'))
const clients=[null,null]
const keys=new Set()
let match, audio, last=performance.now(), syncAt=0
const randomKey=()=>Array.from(crypto.getRandomValues(new Uint32Array(3)),n=>n.toString(36)).join('-')
const offline=()=>match?.mode==='duo'&&match.state!=='over'&&clients.some(player=>!player?.link?.open)
function signal(kind){
  if(audio?.state!=='running')return
  const now=audio.currentTime, gain=audio.createGain(), osc=audio.createOscillator()
  osc.type='triangle'
  osc.frequency.setValueAtTime(kind==='point'?355:236,now)
  osc.frequency.exponentialRampToValueAtTime(kind==='point'?580:75,now+.085)
  gain.gain.setValueAtTime(.09,now)
  gain.gain.exponentialRampToValueAtTime(.001,now+.13)
  osc.connect(gain).connect(audio.destination)
  osc.start(now);osc.stop(now+.14)
}
function swing(side){
  if(!offline()&&match?.swing(side))signal('hit')
}
function cue(side){
  if(!match)return 'Aguardando partida'
  if(offline())return 'Aguardando reconexão'
  if(match.mode==='cpu'&&side===1)return 'Aguardando um duelo'
  if(match.state==='over')return 'Fim da partida'
  if(match.state==='serve')return match.server===side?'Saque!':'Aguarde o saque'
  if(match.state!=='rally'||match.receiver!==side)return 'Aguarde a bola'
  const difference=match.shot.x-match.players[side].x
  if(match.canSwing(side))return 'Rebata agora!'
  return Math.abs(difference)<.29?'Bola chegando…':difference>0?'Vá para a direita →':'← Vá para a esquerda'
}
function refreshDevices(){
  const online=clients.filter(client=>client?.link?.open).length
  $('duo').disabled=online<2
  $('devices').replaceChildren(...clients.flatMap((client,i)=>{
    if(!client?.link?.open)return []
    const item=document.createElement('li')
    item.textContent=(i===0?'Azul':'Rosa')+' · conectado'
    return [item]
  }))
}
function start(mode){
  if(mode==='duo'&&clients.some(player=>!player?.link?.open))return
  match=new Tennis(mode)
  keys.clear()
  if(window.AudioContext){
    try{audio??=new AudioContext();audio.resume().catch(()=>{})}catch{}
  }
}
$('cpu').onclick=()=>start('cpu')
$('duo').onclick=()=>start('duo')
$('rematch').onclick=()=>start(match.mode)
$('full').onclick=async()=>{try{if(document.fullscreenElement)await document.exitFullscreen();else await document.documentElement.requestFullscreen()}catch{}}
const movement={ArrowLeft:-1,KeyA:-1,ArrowRight:1,KeyD:1}
addEventListener('keydown',event=>{
  if(!match)return
  if(event.code==='Space'){
    event.preventDefault()
    if(!event.repeat)swing(0)
  }else if(Object.hasOwn(movement,event.code)){
    event.preventDefault()
    keys.add(event.code)
  }
})
addEventListener('keyup',event=>keys.delete(event.code))
addEventListener('blur',()=>keys.clear())
async function room(){
  const id=randomKey()
  const url=new URL('./controle.html',location.href)
  if(['localhost','127.0.0.1','[::1]'].includes(url.hostname)){
    try{url.hostname=(await fetch('/config').then(r=>r.json())).localIP||url.hostname}catch{}
  }
  url.searchParams.set('quadra',id)
  const host=new Peer('divertir-tenis-'+id,{secure:true})
  const timeout=setTimeout(()=>{$('net').textContent='A sala demorou. Recarregue para tentar de novo.'},12000)
  host.on('open',()=>{
    clearTimeout(timeout)
    const qr=qrcode(0,'M')
    qr.addData(url.href);qr.make()
    $('qr').src=qr.createDataURL(5,20)
    $('qr-link').href=url.href
    $('qr-link').hidden=false
    $('net').textContent='Escaneie com a câmera do celular.'
  })
  host.on('error',()=>{$('net').textContent='QR indisponível. O teclado continua disponível.'})
  host.on('disconnected',()=>{try{host.reconnect()}catch{}})
  host.on('connection',link=>{
    let side=-1
    link.on('close',()=>{
      if(side>=0&&clients[side]?.link===link){
        if(match?.mode==='duo'&&match.state!=='over')clients[side].link=null
        else clients[side]=null
        refreshDevices()
      }
    })
    link.on('error',()=>link.close())
    link.on('data',message=>{
      if(!message||typeof message!=='object')return
      if(side===-1&&message.type==='join'&&typeof message.key==='string'&&/^[a-z0-9-]{5,42}$/.test(message.key)){
        side=clients.findIndex(item=>item?.key===message.key)
        if(side<0)side=clients.indexOf(null)
        if(side<0){link.send({type:'full'});return}
        const previous=clients[side]?.link
        clients[side]={key:message.key,link}
        if(previous&&previous!==link)previous.close()
        link.send({type:'seat',side})
        refreshDevices()
        return
      }
      if(side<0||clients[side]?.link!==link||!match||offline()||(match.mode==='cpu'&&side===1))return
      if(message.type==='move')match.setTarget(side,message.value)
      if(message.type==='swing')swing(side)
    })
  })
}
room()
function frame(now){
  const dt=Math.min(.045,(now-last)/1000)
  last=now
  if(match){
    if(!offline()){
      if(keys.size){
        const direction=[...keys].reduce((sum,key)=>sum+movement[key],0)
        const player=match.players[0]
        player.target=clamp(player.x+direction*.18,-1.16,1.16)
      }
      const state=match.state
      match.tick(dt)
      if(state==='rally'&&['point','over'].includes(match.state))signal('point')
    }
    $('set0').textContent=match.score[0]
    $('set1').textContent=match.score[1]
    $('name1').textContent=match.mode==='cpu'?'CPU Rosa':'Rosa'
    const text=offline()?'Aguardando reconexão':match.event
    if($('event').textContent!==text)$('event').textContent=text
    $('sub').textContent=match.state==='over'?'Escolha um modo para a revanche':match.mode==='cpu'?cue(0):'Azul e Rosa · duelo'
    $('rally').hidden=match.state!=='rally'||match.rally<2
    $('rally').textContent=match.rally+' trocas'
    $('result').hidden=match.state!=='over'
    if(match.state==='over'){
      $('winner').textContent=match.event
      $('rematch').disabled=match.mode==='duo'&&clients.some(player=>!player?.link?.open)
    }
  }
  if(now-syncAt>95){
    syncAt=now
    clients.forEach((player,side)=>{
      if(player?.link?.open)player.link.send({type:'state',cue:cue(side),ready:!offline()&&Boolean(match?.canSwing(side)),running:!offline()&&(match?.mode==='duo'||(match?.mode==='cpu'&&side===0))&&Boolean(['serve','rally'].includes(match?.state))})
    })
  }
  view(match,now/1000)
  requestAnimationFrame(frame)
}
requestAnimationFrame(frame)
