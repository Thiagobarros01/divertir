const radians=Math.PI/180
const clamp=(value,min,max)=>Math.max(min,Math.min(max,value))

function horizontal(x,y,screenAngle) {
  const angle=screenAngle*radians
  return x*Math.cos(angle)-y*Math.sin(angle)
}
export function angleFromOrientation({beta,gamma},screenAngle) {
  if(!Number.isFinite(beta)||!Number.isFinite(gamma))return null
  const x=Math.sin(gamma*radians)*Math.cos(beta*radians)
  const y=-Math.sin(beta*radians)
  return Math.asin(clamp(horizontal(x,y,screenAngle),-1,1))/radians
}
export function angleFromGravity([x,y,z],screenAngle) {
  const magnitude=Math.hypot(x,y,z)
  if(magnitude<3)return null
  return Math.asin(clamp(horizontal(x,y,screenAngle)/magnitude,-1,1))/radians
}
export class Tilt {
  constructor(){this.reset()}
  reset(){
    this.samples=[]
    this.center=null
    this.filtered=0
  }
  update(angle) {
    if(!Number.isFinite(angle))return null
    if(this.center===null){
      if(this.samples.length && Math.abs(angle-this.samples.at(-1))>3)this.samples=[]
      this.samples.push(angle)
      if(this.samples.length<5)return null
      this.center=this.samples.reduce((sum,value)=>sum+value,0)/this.samples.length
    }
    const difference=angle-this.center
    const target=Math.sign(difference)*clamp((Math.abs(difference)-3.2)/19,0,1)
    this.filtered+=(target-this.filtered)*.27
    if(!target&&Math.abs(this.filtered)<.015)this.filtered=0
    return this.filtered
  }
}
