import {colorNames, symbols, labels} from './rules.js'
export const $ = id=>document.getElementById(id)
export const avatars = ['mint','peach','lilac','blue','rose','sun']
export const avatarNames = ['Menta','Pêssego','Lilás','Azul','Rosa','Sol']
export const token = (size=9)=>Array.from(crypto.getRandomValues(new Uint8Array(size)),n=>n.toString(16).padStart(2,'0')).join('')
export const peerName = room=>'mesadeuno-'+room

export function element(tag, className, content) {
  const node=document.createElement(tag)
  if(className) node.className=className
  if(content!==undefined)node.textContent=content
  return node
}
export function avatar(name, variant) {
  const node=element('div','avatar')
  node.dataset.avatar=avatars.includes(variant)?variant:'mint'
  node.setAttribute('aria-hidden','true')
  for(const part of ['ear left','ear right','arm left','arm right','head','glint','eye left','eye right','cheek left','cheek right','mouth'])node.append(element('i',part))
  node.title=name
  return node
}
export function card(item, interactive=false) {
  const node=element(interactive?'button':'div','card')
  node.dataset.color=item.color??'wild'
  const name=(labels[item.value]??item.value)+(item.color?' '+colorNames[item.color].toLowerCase():'')
  node.setAttribute('aria-label',name)
  const symbol=symbols[item.value]??item.value
  node.append(element('small','corner first',symbol),element('b','face',symbol),element('small','corner last',symbol))
  return node
}
