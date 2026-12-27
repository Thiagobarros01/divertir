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
  function star(x,y,radius,color,rotation=0){
    const points=Array.from({length:8},(_,i)=>{
      const angle=i*Math.PI/4+rotation
      const size=i%2?radius*.28:radius
      return [x+Math.cos(angle)*size,y+Math.sin(angle)*size]
    })
    poly(points,color)
  }
  function softOval(x,y,a,b,light,dark){
    const shade=ctx.createRadialGradient(x-a*.29,y-b*.42,0,x,y,Math.max(a,b))
    shade.addColorStop(0,light);shade.addColorStop(1,dark)
    ellipse(x,y,a,b,shade)
  }
  function line(x0,y0,x1,y1,color,width=2){
    ctx.beginPath();ctx.moveTo(x0,y0);ctx.lineTo(x1,y1);ctx.strokeStyle=color;ctx.lineWidth=width;ctx.stroke()
  }
  function stripe(x0,z0,x1,z1){
    const [a,b]=project(x0,z0),[c,d]=project(x1,z1)
    line(a,b,c,d,'#fff0bd',3)
  }
  const sky=ctx.createLinearGradient(0,0,0,630)
  sky.addColorStop(0,'#694571');sky.addColorStop(.26,'#f4a98d');sky.addColorStop(.57,'#78465f');sky.addColorStop(1,'#322447')
  ctx.fillStyle=sky;ctx.fillRect(0,0,1100,630)
  const halo=ctx.createRadialGradient(794,62,23,794,62,156)
  halo.addColorStop(0,'#fff3bcbd');halo.addColorStop(1,'#ffd6a000')
  ctx.fillStyle=halo;ctx.fillRect(629,0,340,196)
  ellipse(794,62,65,65,'#ffe5a6')
  for(let i=0;i<11;i++){
    const x=35+i*105, y=15+(i*29)%76
    const a=11+(i%4)*5
    ellipse(x,y,a,2.2,'#f9b6ad89')
    ellipse(x+17,y+5,a*.66,1.5,'#ffdfb87f')
  }
  for(let i=0;i<9;i++){
    const x=60+i*135
    poly([[x-142,162],[x-110,91+(i%3)*10],[x-60,62+(i%4)*11],[x-6,97],[x+60,79+(i%3)*7],[x+142,166]],i%2?'#925680':'#ae6689')
  }
  for(const [x,side] of [[103,-1],[997,1]]){
    poly([[x-5,135],[x+5,135],[x+side*16,21],[x+side*10,21]],'#564160')
    ctx.save();ctx.translate(x+side*13,22);ctx.rotate(side*-.18)
    ctx.fillStyle='#4a3557';ctx.fillRect(-25,-8,50,18)
    for(let i=-18;i<24;i+=12)softOval(i,0,5,5,'#fff4be','#f6ba80')
    ctx.restore()
  }
  for(let row=0;row<3;row++){
    const top=96+row*17
    ctx.fillStyle=['#664c70','#624468','#53375d'][row]
    ctx.fillRect(0,top,1100,19)
    line(0,top+17,1100,top+17,'#af789680',2)
    for(let i=0;i<57;i++){
      const x=i*20+(row%2)*8,y=top+8+(i*7%3)
      const shirt=['#da779d','#efb08a','#90b6de','#9f92d0','#bac984'][((i*7)+row)%5]
      ellipse(x,y+6,7.9,7.2,shirt)
      ellipse(x,y-1,4.3,4.8,['#ffd3a5','#ad705f','#f7ac82','#eeb597'][i%4])
      if(i%5===1)ellipse(x,y-3,5.4,1.7,'#514062')
    }
  }
  line(0,149,1100,149,'#5b395f',9)
  line(0,145,1100,145,'#efb391',3)
  for(const x of [95,275,825,1005]){
    const banner=ctx.createLinearGradient(x,131,x,169)
    banner.addColorStop(0,'#66416d');banner.addColorStop(1,'#40294f')
    poly([[x-53,133],[x+53,133],[x+50,157],[x-50,157]],banner)
    star(x,145,7,'#ffd29c',.1)
  }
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
  const clay=ctx.createLinearGradient(0,155,0,548)
  clay.addColorStop(0,'#fac8a76b');clay.addColorStop(.28,'#ffb48712');clay.addColorStop(1,'#87456132')
  poly([project(-1.11,0),project(1.11,0),project(1.11,1),project(-1.11,1)],clay)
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
    poly([[left,floor],[right,floor],[right+25,floor+17],[left+25,floor+17]],'#5b30574e')
    for(let x=left;x<right;x+=11)line(x,top,x,floor,'#f9dfcf80',.7)
    for(let y=top;y<floor;y+=8)line(left,y,right,y,'#f9dfcf80',.7)
    line(left,top,right,top,'#fff3d1',4)
    for(const x of [left,right]){
      line(x,top-5,x,floor+4,'#63324d',8)
      line(x-2,top-2,x-2,floor,'#976979',2)
      ellipse(x,top-6,5,5,'#ffd78d')
    }
  }
  function person(player,side,time){
    const [x,y]=project(player.x,baseline[side])
    const size=side===0?1.17:.91
    const [shirt,trim,hair]=palette[side]
    const foot=Math.sin(time*16)*Math.min(Math.abs(player.target-player.x)*11,5)
    const stroke=Math.sin(Math.PI*(player.stroke/.32))
    ellipse(x+9*size,y+4,30*size,9*size,'#613d5855')
    ellipse(x,y+3,22*size,5*size,'#64365677')
    ctx.save();ctx.translate(x,y);ctx.scale(size,size)
    ellipse(-10,-5+foot,11,6.5,hair);ellipse(10,-5-foot,11,6.5,hair)
    softOval(-10,-6+foot,10,5.5,'#fff9eb','#e4c5be');softOval(10,-6-foot,10,5.5,'#fff9eb','#e4c5be')
    ellipse(-8,-15+foot,6,11,hair);ellipse(8,-15-foot,6,11,hair)
    ellipse(0,-30,20,18,hair);softOval(0,-30,19,17,shirt,trim)
    ellipse(0,-38,8,3,'#fff9dfba')
    softOval(-16,-30,7,9,'#ffce9d','#d48e6c')
    ellipse(-11,-75,8,6,hair);ellipse(9,-74,10,7,hair)
    ellipse(0,-58,22,22,hair);softOval(0,-55,19,17,'#ffdeaa','#e69870')
    ellipse(0,-65,21,12,trim);ellipse(7,-60,20,4,shirt)
    ellipse(-6,-53,2.4,3.8,hair);ellipse(6,-53,2.4,3.8,hair)
    ellipse(-6.6,-54.5,.9,1.3,'#fff3d2');ellipse(5.4,-54.5,.9,1.3,'#fff3d2')
    ellipse(-12,-49,3.5,1.8,'#ec8a87');ellipse(12,-49,3.5,1.8,'#ec8a87')
    ellipse(0,-45,5,2.5,'#ad5f5f')
    ctx.save()
    ctx.translate(16,-37);ctx.rotate(side===0?-.65+stroke*2.3:.52-stroke*2.2)
    ellipse(0,0,6,6,'#fac084')
    line(0,0,0,-20,hair,5);ellipse(0,-31,12,16,hair);ellipse(0,-31,10.5,14.5,shirt);ellipse(0,-31,8.6,12.6,'#fae8c4')
    for(const d of [-5,0,5]){line(d,-41,d,-21,trim,.8);line(-8,-31+d,8,-31+d,trim,.8)}
    ctx.restore();ctx.restore()
  }
  let lastTrail=0
  const trail=[]
  const reduceMotion=matchMedia('(prefers-reduced-motion: reduce)').matches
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
      softOval(x,y,radius,radius,'#ffffb0','#c6d750')
      ctx.beginPath();ctx.arc(x+radius*.13,y-radius*.06,radius*.65,-1.02,1.45);ctx.strokeStyle='#fff8cfbd';ctx.lineWidth=1.15;ctx.stroke()
    }
    if(ball&&ball.z<.5)drawBall()
    net()
    person(players[0],0,time)
    if(ball&&ball.z>=.5)drawBall()
    if(!reduceMotion&&match?.state==='rally'){
      const shot=match.shot
      if(shot.time<.18){
        const [x,y]=project(shot.start.x,shot.start.z,shot.start.h)
        const fade=1-shot.time/.18
        ctx.globalAlpha=fade
        star(x,y,15+shot.time*55,'#fff0a4',shot.time*4)
        star(x-14,y+8,5,'#ffb5cf',.23)
        ctx.globalAlpha=1
      }
      const bounce=shot.time/shot.duration-.73
      if(bounce>=0&&bounce<.12){
        const px=shot.start.x+(shot.x-shot.start.x)*.73
        const pz=shot.start.z+(baseline[1-shot.from]-shot.start.z)*.73
        const [x,y]=project(px,pz)
        ctx.beginPath();ctx.ellipse(x,y,7+bounce*95,2+bounce*28,0,0,Math.PI*2)
        ctx.globalAlpha=1-bounce/.12;ctx.strokeStyle='#fff2bc';ctx.lineWidth=2;ctx.stroke();ctx.globalAlpha=1
      }
    }
  }
}
