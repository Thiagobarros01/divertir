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
function motion(event){
  if(!usingMotion)return
  const vector=reading=>reading&&[reading.x,reading.y,reading.z].every(Number.isFinite)?[reading.x,reading.y,reading.z]:null
  let values=vector(event.acceleration)
  if(!values){
    const raw=vector(event.accelerationIncludingGravity)
    if(!raw)return
    gravity??=raw
    values=raw.map((value,i)=>value-gravity[i])
    gravity=gravity.map((value,i)=>value+values[i]*.09)
  }
  received=true
  const force=Math.hypot(...values)
  if(force<3.1)neutral=true
  if(neutral&&force>8.8){neutral=false;swing()}
}
addEventListener('devicemotion',motion)
$('motion').onclick=async()=>{
  if(usingMotion){
    usingMotion=false
    clearTimeout(motionCheck)
    $('motion').textContent='Ativar movimento'
    $('sensor').textContent='Controle por toque'
    return
  }
  if(!isSecureContext||!window.DeviceMotionEvent){$('sensor').textContent='Movimento precisa de HTTPS e de um celular com sensor.';return}
  try{
    if(typeof DeviceMotionEvent.requestPermission==='function'&&await DeviceMotionEvent.requestPermission()!=='granted')throw Error('permission')
    received=false;neutral=true;gravity=null;usingMotion=true
    $('motion').textContent='Desativar movimento'
    $('sensor').textContent='Segure firme. Faça um gesto curto para rebater.'
    motionCheck=setTimeout(()=>{
      if(usingMotion&&!received)$('sensor').textContent='O navegador ainda não enviou dados dos sensores. O toque está disponível.'
    },4000)
  }catch{$('sensor').textContent='O acesso aos sensores ficou desativado. Use o toque.'}
}
connect()
