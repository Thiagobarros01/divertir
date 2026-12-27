import qrcode from './vendor/qrcode.mjs'
import {Uno,colorNames} from './rules.js'
import {$,avatar,card,element,token,peerName,avatars} from './ui.js'

let peer, game, timer
const players = new Map()
const seats = new Map()
const positions = [[50,12],[82,28],[82,72],[50,84],[18,72],[18,28]]
const layout = {1:[0],2:[0,3],3:[0,2,4],4:[1,2,4,5],5:[0,1,2,4,5],6:[0,1,2,3,4,5]}
let lastEvent=0, lastTop=''
const online = () => [...players.values()].every(p=>p.connection?.open)
const send = (link, msg) => { if(link?.open)link.send(msg) }
function publish() {
  const view=game?.view()
  display(view)
  for(const player of players.values()) {
    send(player.connection,{type:'state',self:player.id,
      player:{name:player.name,avatar:player.avatar},paused:!online(),view:game?.view(player.id)})
  }
}
function display(view) {
  const everyone=[...players.values()]
  const list=$('players')
  list.replaceChildren()
  everyone.forEach((player,index)=>{
    const publicPlayer=view?.players[index]
    let seat=seats.get(player.id)
    if(!seat){
      seat=element('div','seat')
      seat.append(avatar(player.name,player.avatar),element('b','seat-name'),element('span','seat-count'))
      $('seats').append(seat)
      seats.set(player.id,seat)
    }
    const [x,y]=positions[layout[everyone.length][index]]
    seat.style.setProperty('--x',x+'%')
    seat.style.setProperty('--y',y+'%')
    seat.children[1].textContent=player.name
    seat.children[2].textContent=publicPlayer?publicPlayer.count+' '+(publicPlayer.count===1?'carta':'cartas'):'Pronto'
    seat.classList.toggle('active',view?.active===player.id&&view.phase!=='result')
    seat.classList.toggle('offline',!player.connection?.open)
    if(view?.event.actor===player.id&&view.event.serial!==lastEvent){
      seat.classList.remove('react')
      void seat.offsetWidth
      seat.classList.add('react')
    }
    const row=element('li')
    row.append(element('span',view?.active===player.id?'current':'',player.name),
      element('small','',player.connection?.open?(publicPlayer?publicPlayer.score+' pts':'Conectado'):'Desconectado'))
    list.append(row)
  })
  const ids=new Set(everyone.map(player=>player.id))
  for(const [id,seat] of seats)if(!ids.has(id)){seat.remove();seats.delete(id)}
  $('count').textContent=everyone.length+' / 6'
  if(!everyone.length) list.append(element('li','empty','Aguardando celulares…'))
  $('start').disabled=everyone.length<2||!online()
  if(!view)return
  $('pairing').hidden=true
  $('welcome').hidden=true
  $('table').hidden=false
  $('table-title').textContent='Placar · Rodada '+view.round
  $('start').hidden=view.phase!=='result'
  if(view.phase==='result')$('start').textContent=view.result.champion?'Nova partida':'Próxima rodada'
  const topKey=view.round+':'+view.top.id
  if(lastTop!==topKey){
    $('discard').replaceChildren(card(view.top))
    lastTop=topKey
  }
  $('direction').textContent=view.direction===1?'↻ Horário':'↺ Anti-horário'
  $('color').textContent=view.color?colorNames[view.color]:'Escolher cor'
  $('color').dataset.color=view.color??'wild'
  const current=view.players.find(player=>player.id===view.active)
  $('current-turn').textContent=!online()?'Mesa pausada':view.result?view.result.name+' venceu':'Vez de '+(current?.name??'…')
  $('announcement').hidden=false
  $('announcement').textContent=!online()?'Aguardando a reconexão de um jogador.':
    view.phase==='result'?view.event.text+' +'+view.result.total+' pontos':
    view.phase==='challenge'?view.event.text+' O próximo jogador pode desafiar.':view.event.text
  $('announcement').dataset.kind=view.event.kind
  lastEvent=view.event.serial
}
function attach(link) {
  let player
  link.on('error',()=>link.close())
  link.on('data',msg=>{
    if(!msg||typeof msg!=='object')return
    if (!player && msg.type==='join') {
      const key=typeof msg.key==='string'&&/^[a-f0-9]{36}$/.test(msg.key)?msg.key:null
      if(!key){send(link,{type:'error',text:'Não foi possível identificar o aparelho.'});return}
      const saved=players.get(key)
      if(!saved&&(game||players.size>=6)){
        send(link,{type:'error',text:game?'A partida já começou.':'A mesa está cheia.'});return
      }
      const name=typeof msg.name==='string'?msg.name.trim().slice(0,18):''
      if(!saved&&!name){send(link,{type:'error',text:'Digite seu nome.'});return}
      const occupied=new Set([...players.values()].map(p=>p.avatar))
      const variant=avatars.includes(msg.avatar)?msg.avatar:avatars.find(a=>!occupied.has(a))??avatars[0]
      player=saved??{id:token(6),name,avatar:variant}
      const previous=player.connection
      player.connection=link
      players.set(key,player)
      if(previous&&previous!==link)previous.close()
      publish()
      return
    }
    if(player?.connection!==link||!game||msg.type!=='action'||msg.round!==game.round||!online())return
    if(game.act(player.id,msg.action))publish()
    else send(link,{type:'error',text:'Essa jogada não está disponível.'})
  })
  link.on('close',()=>{
    if(!player||player.connection!==link)return
    player.connection=null
    if(!game)for(const [key,value] of players)if(value===player)players.delete(key)
    publish()
  })
}
async function createRoom() {
  clearTimeout(timer)
  peer?.destroy()
  $('retry').hidden=true
  $('connection').textContent='Preparando a sala…'
  const room=token()
  const url=new URL('./controle.html',location.href)
  if(['localhost','127.0.0.1','[::1]'].includes(url.hostname)){
    let address
    try{address=(await fetch('./runtime.json').then(r=>r.json())).address}catch{}
    if(!address){$('connection').textContent='Abra pelo endereço de rede ou hospede a página para usar o QR.';return}
    url.hostname=address
  }
  url.searchParams.set('mesa',room)
  const current=new Peer(peerName(room),{secure:true})
  peer=current
  const failed=()=>{
    if(current!==peer)return
    $('connection').textContent='A sala não conectou. Confira a internet e tente novamente.'
    $('retry').hidden=false
  }
  timer=setTimeout(failed,12000)
  current.on('open',()=>{
    clearTimeout(timer)
    const qr=qrcode(0,'M')
    qr.addData(url.href)
    qr.make()
    $('qr').src=qr.createDataURL(5,20)
    $('qr-link').href=url.href
    $('qr-link').hidden=false
    $('retry').hidden=true
    $('connection').textContent='Sala aberta'
  })
  current.on('connection',attach)
  current.on('error',failed)
  current.on('disconnected',()=>{ try{current.reconnect()}catch{failed()} })
}
$('retry').onclick=createRoom
$('start').onclick=()=>{
  if(players.size<2||!online())return
  if(!game||game.result?.champion){game=new Uno([...players.values()]);lastEvent=0;lastTop=''}
  else if(game.phase==='result')game.startRound()
  publish()
}
$('fullscreen').onclick=()=>Promise.resolve(document.fullscreenElement?document.exitFullscreen():document.documentElement.requestFullscreen?.()).catch(()=>{})
display()
createRoom()
