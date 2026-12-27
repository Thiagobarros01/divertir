import {baseline} from './match.js'

export function court(canvas){
  const context=canvas.getContext('2d')
  const scenery=document.createElement('canvas')
  scenery.width=canvas.width
  scenery.height=canvas.height
  let ctx=scenery.getContext('2d')
  const palette=[['#8ad7ff','#2661af','#1d2544'],['#ff9bb6','#c94175','#442146']]
  const project=(x,z,h=0)=>[550+x*(215+z*196),155+z*386-h*(87+z*61)]
  function poly(points,fill){
    ctx.beginPath()
    points.forEach(([x,y],i)=>i?ctx.lineTo(x,y):ctx.moveTo(x,y))
    ctx.closePath()
    ctx.fillStyle=fill
    ctx.fill()
  }
  function ellipse(x,y,a,b,color){
    ctx.beginPath();ctx.ellipse(x,y,a,b,0,0,Math.PI*2);ctx.fillStyle=color;ctx.fill()
  }
  function line(x0,y0,x1,y1,color,width=2){
    ctx.beginPath();ctx.moveTo(x0,y0);ctx.lineTo(x1,y1);ctx.strokeStyle=color;ctx.lineWidth=width;ctx.stroke()
  }
  function stripe(x0,z0,x1,z1){
    const [a,b]=project(x0,z0),[c,d]=project(x1,z1)
    line(a,b,c,d,'#fff0bd',3)
  }
  const sky=ctx.createLinearGradient(0,0,0,630)
  sky.addColorStop(0,'#a16d92');sky.addColorStop(.24,'#ffc190');sky.addColorStop(.56,'#704464');sky.addColorStop(1,'#3d284e')
  ctx.fillStyle=sky;ctx.fillRect(0,0,1100,630)
  ellipse(795,70,79,79,'#ffd8a0')
  for(let i=0;i<9;i++){
    const x=60+i*135
    poly([[x-142,162],[x-110,91+(i%3)*10],[x-60,62+(i%4)*11],[x-6,97],[x+60,79+(i%3)*7],[x+142,166]],i%2?'#925680':'#ae6689')
  }
  ctx.fillStyle='#633c62';ctx.fillRect(0,105,1100,51)
  for(let i=0;i<58;i++){
    const x=i*20+5,y=123+(i%3)*8
    const shirt=['#cf779b','#ddad94','#96a5ca','#bc83ad'][i%4]
    ellipse(x,y+9,9,11,shirt)
    ellipse(x,y-1,5,6,['#ffd3a5','#ad705f','#f7ac82'][i%3])
  }
  line(0,149,1100,149,'#e5a790',8)
  poly([project(-1.37,-.06),project(1.37,-.06),project(1.37,1.12),project(-1.37,1.12)],'#633c55')
  poly([project(-1.31,-.04),project(1.31,-.04),project(1.31,1.075),project(-1.31,1.075)],'#a26266')
  for(let i=0;i<10;i++){
    const z=i/10
    poly([project(-1.11,z),project(1.11,z),project(1.11,z+.1),project(-1.11,z+.1)],i%2?'#dd8968':'#e5936e')
  }
  for(let i=0;i<1400;i++){
    const [x,y]=project((((i*137)%1669)/1669-.5)*2.19,((i*311)%2003)/2003)
    ctx.fillStyle=i%2?'#75485220':'#fff2d332';ctx.fillRect(x,y,1.5,1)
  }
  for(const x of [-1,-.77,.77,1])stripe(x,.04,x,.96)
  for(const z of [.04,.96])stripe(-1,z,1,z)
  for(const z of [.29,.71])stripe(-.77,z,.77,z)
  stripe(0,.29,0,.71)
  ctx.font='900 38px system-ui';ctx.fillStyle='#f6cfaa';ctx.textAlign='center';ctx.fillText('CLUBE DO TÊNIS',550,606)
  ctx=context
  function net(){
    const [left,floor]=project(-1.16,.5)
    const [right]=project(1.16,.5)
    const top=floor-43
    ctx.fillStyle='#38284683';ctx.fillRect(left,top,right-left,43)
    for(let x=left;x<right;x+=11)line(x,top,x,floor,'#f9dfcf80',.7)
    for(let y=top;y<floor;y+=8)line(left,y,right,y,'#f9dfcf80',.7)
    line(left,top,right,top,'#fff3d1',4)
    for(const x of [left,right]){
      line(x,top-5,x,floor+4,'#63324d',8)
      ellipse(x,top-6,5,5,'#ffd78d')
    }
  }
  function person(player,side,time){
    const [x,y]=project(player.x,baseline[side])
    const size=side===0?1.17:.91
    const [shirt,trim,hair]=palette[side]
    const foot=Math.sin(time*16)*Math.min(Math.abs(player.target-player.x)*11,5)
    const stroke=Math.sin(Math.PI*(player.stroke/.32))
    ellipse(x,y+3,26*size,8*size,'#613d5877')
    ctx.save();ctx.translate(x,y);ctx.scale(size,size)
    ellipse(-10,-5+foot,10,6,'#fff1d5');ellipse(10,-5-foot,10,6,'#fff1d5')
    ellipse(-8,-15+foot,6,11,hair);ellipse(8,-15-foot,6,11,hair)
    ellipse(0,-30,19,17,trim);ellipse(0,-35,19,13,shirt)
    ellipse(-16,-30,7,9,'#d48e6c')
    ellipse(0,-58,22,22,hair);ellipse(0,-55,19,17,'#fac084')
    ellipse(0,-65,21,12,trim);ellipse(7,-60,20,4,shirt)
    ellipse(-6,-53,2.4,3.8,hair);ellipse(6,-53,2.4,3.8,hair)
    ellipse(0,-45,5,2.5,'#ad5f5f')
    ctx.save()
    ctx.translate(16,-37);ctx.rotate(side===0?-.65+stroke*2.3:.52-stroke*2.2)
    line(0,0,0,-20,hair,5);ellipse(0,-31,12,16,hair);ellipse(0,-31,9,13,'#fae8c4')
    for(const d of [-5,0,5]){line(d,-41,d,-21,trim,.8);line(-8,-31+d,8,-31+d,trim,.8)}
    ctx.restore();ctx.restore()
  }
  let lastTrail=0
  const trail=[]
  return (match,time)=>{
    ctx.drawImage(scenery,0,0)
    const ball=match?.ball??{x:.13,z:.51,h:.20+Math.sin(time*2)*.13}
    const players=match?.players??[{x:-.37,target:-.37,stroke:0},{x:.36,target:.36,stroke:0}]
    if(ball&&match?.state==='rally'&&time-lastTrail>.035){
      trail.push({...ball,time})
      lastTrail=time
      if(trail.length>7)trail.shift()
    }
    if(match?.state!=='rally')trail.length=0
    person(players[1],1,time)
    function drawBall(){
      trail.forEach(p=>{
        const [x,y]=project(p.x,p.z,p.h)
        const alpha=Math.max(0,(1-(time-p.time)*4)*.39)
        ellipse(x,y,4,4,'rgba(255,245,142,'+alpha+')')
      })
      const [x,y]=project(ball.x,ball.z,ball.h)
      const [,shadow]=project(ball.x,ball.z)
      const radius=5+ball.z*4
      ellipse(x,shadow+1,radius*1.1,radius*.37,'#563b5769')
      ellipse(x,y,radius+1,radius+1,'#624357')
      ellipse(x,y,radius,radius,'#eafa75')
      ellipse(x-radius*.24,y-radius*.24,radius*.38,radius*.33,'#ffffc4')
    }
    if(ball&&ball.z<.5)drawBall()
    net()
    person(players[0],0,time)
    if(ball&&ball.z>=.5)drawBall()
  }
}
