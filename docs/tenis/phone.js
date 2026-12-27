import {Tilt,angleFromGravity,angleFromOrientation} from './tilt.js'

const $=id=>document.getElementById(id)
const room=new URLSearchParams(location.search).get('quadra')
let key=Array.from(crypto.getRandomValues(new Uint32Array(3)),n=>n.toString(36)).join('-')
try{
  const saved=sessionStorage.getItem('tenis:'+room)
  if(saved)key=saved
  else sessionStorage.setItem('tenis:'+room,key)
}catch{}
let link,peer,retry,working=false,usingMotion=false,lastSwing=0,moveAt=0
function connect(){
  if(!room||!/^[a-z0-9-]{5,42}$/.test(room)){$('status').textContent='Escaneie o QR exibido na TV.';return}
  $('status').textContent='Conectando à quadra…'
  const instance=new Peer({secure:true})
  peer=instance
  function lost(){
    if(retry||peer!==instance)return
    clearTimeout(timeout)
    link=null
    working=false
    $('swing').disabled=true
    $('status').textContent='Tentando reconectar…'
    retry=setTimeout(()=>{retry=null;peer=null;instance.destroy();connect()},2000)
  }
  const timeout=setTimeout(lost,12000)
  instance.on('open',()=>{
    link=instance.connect('divertir-tenis-'+room,{reliable:true,serialization:'json'})
    link.on('open',()=>link.send({type:'join',key}))
    link.on('data',message=>{
      if(message?.type==='seat'){
        clearTimeout(timeout)
        $('status').textContent='Raquete conectada'
        $('side').textContent=message.side===0?'Lado azul':'Lado rosa'
      }
      if(message?.type==='full'){
        clearTimeout(timeout)
        $('status').textContent='A quadra já tem dois celulares.'
      }
      if(message?.type==='state'){
        working=Boolean(message.running)
        if($('cue').textContent!==message.cue)$('cue').textContent=message.cue
        $('swing').disabled=!working
        $('swing').dataset.ready=String(message.ready)
      }
    })
    link.on('close',lost)
    link.on('error',lost)
  })
  instance.on('error',lost)
}
function swing(){
  const now=performance.now()
  if(!working||!link?.open||now-lastSwing<310)return
  lastSwing=now
  link.send({type:'swing'})
  navigator.vibrate?.(22)
}
$('swing').onclick=swing
function move(force=false){
  const now=performance.now()
  if(!link?.open||(!force&&now-moveAt<28))return
  moveAt=now
  link.send({type:'move',value:Number($('position').value)/100})
}
$('position').oninput=()=>move()
$('position').onchange=()=>move(true)
let neutral=true, gravity=null, received=false, motionCheck
let screenAngle=null, lastOrientation=-Infinity, swingUntil=0, lastSteer=null
const tilt=new Tilt()
const screenRotation=()=>window.screen.orientation?.angle??window.orientation??0
const vector=reading=>reading&&[reading.x,reading.y,reading.z].every(Number.isFinite)?[reading.x,reading.y,reading.z]:null
function resetTilt(){
  tilt.reset()
  lastSteer=null
  screenAngle=screenRotation()
  $('control').dataset.tilt='calibrating'
  $('sensor').textContent='Segure o celular parado na posição de jogar.'
  $('position').value='0'
  move(true)
}
function steer(angle,now){
  if(now<swingUntil)return
  const position=tilt.update(angle)
  if(position===null)return
  if($('control').dataset.tilt!=='ready'){
    $('control').dataset.tilt='ready'
    $('sensor').textContent='Incline para os lados e faça um balanço curto para rebater.'
  }
  const next=Math.round(100*position)
  $('position').value=next
  if(next!==lastSteer&&now-moveAt>=28){
    lastSteer=next
    move(true)
  }
}
function orientation(event){
  if(!usingMotion)return
  if(screenRotation()!==screenAngle)resetTilt()
  const angle=angleFromOrientation(event,screenAngle)
  if(angle===null)return
  lastOrientation=performance.now()
  steer(angle,lastOrientation)
}
function motion(event){
  if(!usingMotion)return
  const now=performance.now()
  const raw=vector(event.accelerationIncludingGravity)
  let values=vector(event.acceleration)
  if(raw){
    gravity??=raw
    const difference=raw.map((value,i)=>value-gravity[i])
    values??=difference
    const smoothing=Math.hypot(...values)>5?.035:.13
    gravity=gravity.map((value,i)=>value+difference[i]*smoothing)
  }
  if(!values)return
  received=true
  const force=Math.hypot(...values)
  if(force<3.1)neutral=true
  if(force>7)swingUntil=now+175
  if(neutral&&force>8.8){neutral=false;swing()}
  if(gravity&&now-lastOrientation>360&&force<4){
    if(screenRotation()!==screenAngle)resetTilt()
    steer(angleFromGravity(gravity,screenAngle),now)
  }
}
addEventListener('devicemotion',motion)
addEventListener('deviceorientation',orientation)
$('center').onclick=resetTilt
$('motion').onclick=async()=>{
  if(usingMotion){
    usingMotion=false
    clearTimeout(motionCheck)
    $('motion').textContent='Ativar movimento'
    $('sensor').textContent='Controle por toque'
    $('center').hidden=true
    $('control').dataset.tilt='off'
    return
  }
  if(!isSecureContext||!window.DeviceMotionEvent){$('sensor').textContent='Movimento precisa de HTTPS e de um celular com sensor.';return}
  try{
    const request=type=>typeof type?.requestPermission==='function'?type.requestPermission():Promise.resolve('granted')
    const [motionPermission]=await Promise.all([request(window.DeviceMotionEvent),request(window.DeviceOrientationEvent).catch(()=> 'denied')])
    if(motionPermission!=='granted')throw Error('permission')
    received=false;neutral=true;gravity=null;usingMotion=true;lastOrientation=-Infinity;swingUntil=0
    resetTilt()
    $('center').hidden=false
    $('motion').textContent='Desativar movimento'
    motionCheck=setTimeout(()=>{
      if(usingMotion&&!received)$('sensor').textContent='O navegador ainda não enviou dados dos sensores. O toque está disponível.'
      else if(usingMotion&&tilt.center===null)$('sensor').textContent='Mantenha o aparelho parado para centralizar. Você também pode usar o toque.'
    },4000)
  }catch{$('sensor').textContent='O acesso aos sensores ficou desativado. Use o toque.'}
}
connect()
