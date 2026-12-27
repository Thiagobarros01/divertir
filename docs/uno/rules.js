export const colors = ['red', 'yellow', 'green', 'blue']
export const colorNames = { red:'Vermelho', yellow:'Amarelo', green:'Verde', blue:'Azul' }
export const symbols = { skip:'⊘', reverse:'↺', two:'+2', wild:'✦', four:'+4' }
export const labels = { skip:'Bloqueio', reverse:'Inverter', two:'Comprar duas', wild:'Coringa', four:'Coringa +4' }

export function shuffled(cards, random = Math.random) {
  const copy = [...cards]
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1))
    ;[copy[i], copy[j]] = [copy[j], copy[i]]
  }
  return copy
}
export function deck() {
  const cards = []
  const add = (color, value) => cards.push({ id:String(cards.length), color, value })
  for (const color of colors) {
    add(color, 0)
    for (const value of [1,2,3,4,5,6,7,8,9,'skip','reverse','two']) {
      add(color,value)
      add(color,value)
    }
  }
  for (let i=0;i<4;i++) {
    add(null,'wild')
    add(null,'four')
  }
  return cards
}
export const points = card => typeof card.value === 'number' ? card.value : card.color ? 20 : 50

export class Uno {
  constructor(players, random = Math.random) {
    if (players.length < 2 || players.length > 6) throw Error('A mesa precisa de 2 a 6 jogadores.')
    this.random = random
    this.players = players.map(({id,name,avatar})=>({id,name,avatar,hand:[],score:0}))
    let tied = this.players.map((_,index)=>index)
    let dealerCards = shuffled(deck(), random)
    while (tied.length > 1) {
      if(dealerCards.length<tied.length)dealerCards=shuffled(deck(), random)
      const values = tied.map(()=> {
        const {value} = dealerCards.pop()
        return typeof value === 'number' ? value : 0
      })
      tied = tied.filter((_,index)=>values[index]===Math.max(...values))
    }
    this.dealer = tied[0]
    this.round = 0
    this.startRound()
  }
  get top() { return this.discard.at(-1) }
  at(index, step=1) {
    const n=this.players.length
    return (index + this.direction*step + n*2)%n
  }
  note(text, kind='notice', actor=null) {
    this.event = { text, kind, actor, serial:(this.event?.serial ?? 0)+1 }
  }
  take() {
    if (!this.stock.length && this.discard.length>1) {
      this.stock=shuffled(this.discard.splice(0,this.discard.length-1),this.random)
    }
    return this.stock.pop()
  }
  give(index,count) {
    const hand=this.players[index].hand
    for(let i=0;i<count;i++){
      const card=this.take()
      if(!card)break
      hand.push(card)
    }
  }
  startRound() {
    if(this.round) this.dealer=(this.dealer+1)%this.players.length
    this.round++
    this.stock=shuffled(deck(),this.random)
    this.discard=[]
    this.players.forEach(p=>{p.hand=[]})
    for(let i=0;i<7;i++)this.players.forEach((_,index)=>this.give(index,1))
    const returned=[]
    let opening=this.stock.pop()
    while(opening.value==='four'){returned.push(opening);opening=this.stock.pop()}
    this.stock=shuffled([...this.stock,...returned],this.random)
    this.discard.push(opening)
    this.direction=1
    this.active=this.at(this.dealer)
    this.color=opening.color
    this.pending=null
    this.drawn=null
    this.uno=null
    this.reveal=null
    this.result=null
    this.phase='turn'
    if(opening.value==='wild')this.phase='color'
    if(opening.value==='reverse'){this.direction=-1;this.active=this.dealer}
    if(opening.value==='skip')this.active=this.at(this.active)
    if(opening.value==='two'){this.give(this.active,2);this.active=this.at(this.active)}
    const effect = ({wild:' · Escolha a primeira cor.', reverse:' · Inversão inicial.', skip:' · Primeira vez pulada.', two:' · Compra inicial de duas cartas.'})[opening.value]||''
    this.note('Rodada '+this.round+effect,'round')
  }
  matches(card) {
    return card && (!card.color || card.color===this.color || card.value===this.top.value)
  }
  finish(index) {
    const total=this.players.reduce((sum,p,i)=>sum+(i===index?0:p.hand.reduce((value,c)=>value+points(c),0)),0)
    const player=this.players[index]
    player.score+=total
    this.result={name:player.name,total,champion:player.score>=500}
    this.phase='result'
    this.uno=null
    this.note(player.name+(this.result.champion?' ganhou a partida!':' venceu a rodada!'),'win',player.id)
  }
  available(index) {
    const active=index===this.active
    const hand=this.players[index].hand
    return {
      playable:active&&this.phase==='turn'?hand.filter(c=>this.matches(c)&&(this.drawn===null||this.drawn===c.id)).map(c=>c.id):[],
      draw:active&&this.phase==='turn'&&this.drawn===null,
      pass:active&&this.phase==='turn'&&this.drawn!==null,
      color:active&&this.phase==='color',
      challenge:active&&this.phase==='challenge',
      uno:this.uno===index,
      catch:this.uno!==null&&this.uno!==index
    }
  }
  act(id, action) {
    const index=this.players.findIndex(p=>p.id===id)
    if(index<0||!action)return false
    const player=this.players[index]
    const options=this.available(index)
    if(action.type==='uno'&&options.uno){
      this.uno=null
      this.note(player.name+' chamou UNO!','uno',id)
      return true
    }
    if(action.type==='catch'&&options.catch){
      const caught=this.players[this.uno]
      this.give(this.uno,2)
      this.uno=null
      this.note(caught.name+' esqueceu o UNO e comprou 2.','draw',caught.id)
      return true
    }
    if(action.type==='color'&&options.color&&colors.includes(action.color)){
      this.color=action.color
      this.phase='turn'
      this.note(player.name+' escolheu '+colorNames[this.color]+'.','play',id)
      return true
    }
    if(options.challenge&&['accept','challenge'].includes(action.type)){this.resolveFour(action.type==='challenge');return true}
    if(action.type==='draw'&&options.draw){
      this.uno=null
      this.reveal=null
      const card=this.take()
      if(card)player.hand.push(card)
      if(this.matches(card))this.drawn=card.id
      else this.active=this.at(index)
      this.note(player.name+(card?' comprou uma carta.':' passou. O monte está vazio.'),'draw',id)
      return true
    }
    if(action.type==='pass'&&options.pass){
      this.drawn=null
      this.active=this.at(index)
      this.note(player.name+' passou.')
      return true
    }
    if(action.type!=='play'||!options.playable.includes(action.card))return false
    const card=player.hand.find(c=>c.id===action.card)
    if(!card.color&&!colors.includes(action.color))return false
    const previousColor=this.color
    this.reveal=null
    this.drawn=null
    player.hand=player.hand.filter(c=>c!==card)
    this.discard.push(card)
    this.color=card.color??action.color
    this.uno=player.hand.length===1&&!action.uno?index:null
    if(card.value==='reverse')this.direction*=-1
    const skipped=card.value==='skip'||card.value==='two'||(card.value==='reverse'&&this.players.length===2)
    this.active=this.at(index,skipped?2:1)
    const called = player.hand.length===1 && action.uno
    this.note(player.name+(called?' jogou e chamou UNO!':' jogou '+(labels[card.value]??card.value)+'.'),called?'uno':'play',id)
    if(card.value==='two')this.give(this.at(index),2)
    if(card.value==='four'){
      this.pending={ offender:index, target:this.active, previousColor, hand:[...player.hand] }
      this.phase='challenge'
    }else if(!player.hand.length)this.finish(index)
    return true
  }
  resolveFour(challenged) {
    const {offender,target,previousColor,hand}=this.pending
    const guilty=challenged&&hand.some(c=>c.color===previousColor)
    this.uno=null
    this.pending=null
    this.phase='turn'
    if(challenged)this.reveal={target,hand,guilty}
    const charged=guilty?offender:target
    const count=challenged&&!guilty?6:4
    this.give(charged,count)
    this.active=guilty?target:this.at(target)
    this.note(this.players[charged].name+' comprou '+count+' cartas'+(challenged?' após o desafio.':'.'),'draw',this.players[charged].id)
    if(!this.players[offender].hand.length)this.finish(offender)
  }
  view(id) {
    const index=this.players.findIndex(p=>p.id===id)
    return {
      players:this.players.map(({id,name,avatar,hand,score})=>({id,name,avatar,count:hand.length,score})),
      top:this.top, color:this.color, active:this.players[this.active]?.id,
      direction:this.direction, phase:this.phase, round:this.round, event:this.event,
      result:this.result, vulnerable:this.uno===null?null:this.players[this.uno].name,
      ...(index>=0?{hand:this.players[index].hand, actions:this.available(index),
        reveal:this.reveal?.target===index?this.reveal:null}:{})
    }
  }
}
