import {$,avatar,avatars,avatarNames,card,element,peerName,token} from './ui.js'
import {colors,colorNames} from './rules.js'

const room=new URLSearchParams(location.search).get('mesa')
const storage='mesa-uno:'+room
let identity={key:token(18),avatar:null,name:''}
try { identity=JSON.parse(sessionStorage.getItem(storage))??identity } catch {}
let peer, connection, retry, state, armed=false, selected=null
let lastRound, lastActive
let markedPlayer
const status=text=>{$('connection').textContent=text}
const submit=() => connection?.open&&connection.send({type:'join',...identity})
function action(type,extra={}) {
  if(!connection?.open||!state?.view||state.paused)return
  $('error').hidden=true
  connection.send({type:'action',round:state.view.round,action:{type,...extra}})
}
function connect() {
  if(!room||!/^[a-f0-9]{18}$/.test(room)){status('Leia o QR na TV para entrar.');return}
  status('Conectando…')
  const current=new Peer({secure:true})
  peer=current
  function lost(){
    if(peer!==current||retry)return
    clearTimeout(timeout)
    status('Reconectando à mesa…')
    if(state){state.paused=true;render()}
    retry=setTimeout(()=>{retry=null;current.destroy();connect()},2200)
  }
  const timeout=setTimeout(()=>{
    if(!connection?.open)lost()
  },11000)
  current.on('open',()=>{
    const link=current.connect(peerName(room),{reliable:true,serialization:'json'})
    connection=link
    link.on('open',()=>{
      clearTimeout(timeout)
      if(identity.name)submit()
      else{status('Mesa encontrada');$('join').hidden=false}
    })
    link.on('data',msg=>{
      if(msg?.type==='state'){
        state=msg
        status('Na mesa')
        $('join').hidden=true
        $('error').hidden=true
        try{sessionStorage.setItem(storage,JSON.stringify(identity))}catch{}
        render()
      }
      if(msg?.type==='error'){
        status(msg.text)
        if(state?.view){$('error').textContent=msg.text;$('error').hidden=false}
      }
    })
    link.on('close',lost)
    link.on('error',lost)
  })
  current.on('error',lost)
  current.on('disconnected',lost)
}
function choose(variant) {
  identity.avatar=variant
  for(const item of $('avatar-options').children)item.setAttribute('aria-pressed',String(item.dataset.variant===variant))
}
avatars.forEach((variant,index)=>{
  const button=element('button','avatar-option')
  button.type='button'
  button.dataset.variant=variant
  button.setAttribute('aria-label',avatarNames[index])
  button.append(avatar(avatarNames[index],variant))
  button.onclick=()=>choose(variant)
  $('avatar-options').append(button)
})
choose(identity.avatar)
$('name').value=identity.name
$('join').onsubmit=event=>{
  event.preventDefault()
  const name=$('name').value.trim()
  if(!name)return
  identity.name=name
  submit()
}
const palette=$('palette')
$('cancel').onclick=()=>{selected=null;palette.close()}
colors.forEach(color=>{
  const button=element('button','swatch',colorNames[color])
  button.dataset.color=color
  button.onclick=()=>{
    const choice=selected
    selected=null
    palette.close()
    if(choice) action('play',{card:choice,color,uno:armed})
    else action('color',{color})
  }
  $('colors').append(button)
})
function option(label,callback, className='secondary'){
  const button=element('button',className,label)
  button.onclick=callback
  $('options').append(button)
}
function render(){
  const {view,self,paused,player}=state
  $('waiting').hidden=Boolean(view)
  $('game').hidden=!view
  if(!view){$('my-avatar').replaceChildren(avatar(player.name,player.avatar));return}
  const active=view.active===self
  const options=paused?{playable:[]}:view.actions
  $('game').dataset.turn=!paused&&!view.result&&active?'active':'waiting'
  if(markedPlayer!==self){
    $('player-mark').replaceChildren(avatar(player.name,player.avatar),element('span','',player.name))
    markedPlayer=self
  }
  if(lastRound!==view.round || lastActive!==view.active || view.hand.length!==2)armed=false
  lastRound=view.round
  lastActive=view.active
  if(selected&&!options.playable.includes(selected)){selected=null;palette.close()}
  $('turn').textContent=paused?'Mesa pausada':view.result?view.result.name+' venceu!':active?'Sua vez': 'Vez de '+(view.players.find(p=>p.id===view.active)?.name??'…')
  $('event').textContent=view.event.text
  const top=card(view.top)
  const color=element('small','active-color',view.color?colorNames[view.color]:'Escolha a cor')
  color.dataset.color=view.color??'wild'
  $('top-card').replaceChildren(top,color)
  $('hand-count').textContent=view.hand.length+(view.hand.length===1?' carta':' cartas')
  $('hand-hint').textContent=options.playable.length?'Toque em uma carta destacada para jogar.':
    options.draw?'Você pode comprar uma carta.':''
  const hand=$('hand')
  hand.dataset.fan=view.hand.length<=7?'true':'false'
  hand.style.setProperty('--hand-size',String(view.hand.length))
  hand.replaceChildren()
  for(const [index,item] of view.hand.entries()){
    const button=card(item,true)
    const spread=index-(view.hand.length-1)/2
    button.style.setProperty('--tilt',spread*3+'deg')
    button.style.setProperty('--lift',Math.abs(spread)*3+'px')
    button.disabled=!options.playable.includes(item.id)
    button.onclick=()=>{
      if(!item.color){selected=item.id;palette.showModal()}
      else action('play',{card:item.id,uno:armed})
    }
    hand.append(button)
  }
  $('options').replaceChildren()
  if(options.draw)option('Comprar carta',()=>action('draw'),'')
  if(options.pass)option('Passar a vez',()=>action('pass'))
  if(options.color)option('Escolher cor',()=>{selected=null;palette.showModal()},'')
  if(options.challenge){
    option('Aceitar +4',()=>action('accept'))
    option('Desafiar +4',()=>action('challenge'),'')
  }
  if(options.uno)option('Chamar UNO!',()=>action('uno'),'uno-button')
  if(active&&view.hand.length===2&&options.playable.length){
    option(armed?'UNO preparado ✓':'Anunciar UNO na próxima carta',()=>{armed=!armed;render()},'uno-button')
  }
  if(options.catch)option('Pegar '+view.vulnerable+' sem UNO',()=>action('catch'))
  if(view.reveal){
    const proof=element('section','panel proof')
    proof.append(element('h3',null,view.reveal.guilty?'+4 irregular':'+4 válido'))
    proof.append(element('p',null,view.reveal.guilty?'O jogador tinha uma carta da cor em jogo.':'O jogador não tinha carta da cor em jogo.'))
    const cards=element('div','proof-cards')
    view.reveal.hand.forEach(item=>cards.append(card(item)))
    proof.append(cards)
    $('options').append(proof)
  }
}
connect()
