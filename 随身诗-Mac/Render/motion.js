// The native panel owns tracking and the ring drag. All positions use view points.
const object=$('object'), pendant=$('pendant'), letter=$('lettering');
const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;
let canvas=$('liquid'),sand,renderer,d,reverse=false,turn=0,goal=0;
let drag=null,hoverX=0,hoverY=0,roll=0,pitch=0,velocity=0;
let lightX=0,lightY=0,awake=true,last=0,raf=0,impulse=-5000,kick=0;
let ratio=1;
function wake(){
  if(!raf&&d&&awake)raf=requestAnimationFrame(frame);
}
function settling(){
  // Use simulated time, so an obscured panel can finish a long vertical fall.
  // Stop even a few persistent eddies from keeping a desktop widget awake.
  return sand.rest<.65 && sand.quiet<18;
}
function paint(){
  letter.classList.toggle('reverse',reverse);
  letter.innerHTML=printSVG(d,reverse);
}
function setup(){
  try{renderer=new Glass(canvas,sand)}
  catch{
    const swap=canvas.cloneNode();canvas.replaceWith(swap);canvas=swap;
    renderer=new FlatGlass(canvas,sand);
  }
  canvas.addEventListener('webglcontextlost',event=>event.preventDefault());
  canvas.addEventListener('webglcontextrestored',()=>{renderer=new Glass(canvas,sand);wake()});
}
function sizeCanvas(){
  const pool=canvas.parentElement;
  const w=d.tall?pool.clientHeight:pool.clientWidth,h=d.tall?pool.clientWidth:pool.clientHeight;
  ratio=Math.min(devicePixelRatio||1,2.5);
  canvas.style.width=w+'px';canvas.style.height=h+'px';
  canvas.width=Math.round(w*ratio);canvas.height=Math.round(h*ratio);
}
function setCard(index,copy,back=false){
  // Typesetting a draft should not reset the liquid when a letter changes.
  if(d?.paper===index){
    d={...editions[index],...copy};
    goal=back?1:0;
    paint();wake();
    return;
  }
  d={...editions[index],...copy};
  object.classList.toggle('tall',!!d.tall);object.dataset.style=d.layout;
  object.style.setProperty('--rim',d.rim);
  sand=new Sand(d.tall);
  if(!renderer)setup();else renderer.sand=sand;
  drag=null;roll=pitch=velocity=hoverX=hoverY=lightX=lightY=0;
  reverse=back;turn=goal=back?1:0;
  impulse=-5000;kick=0;
  paint();sizeCanvas();
  if(!reduced)stir(14,-48,.09);
  wake();
}
function stir(x,y,power){
  const dy=reverse?-y:y;
  if(d.tall)sand.stir(dy,-x,power);else sand.stir(x,dy,power);
}
// Gesture distances are in Mac points. The same motion should feel the same
// on a narrow vertical card, a wider card, and a Retina display.
const gesture={slack:4,travel:22,returnTravel:10,minSpeed:210,maxSpeed:1050,interval:.19};
function shake(sign=1,power=.46){
  impulse=performance.now();kick=sign*power;
  stir(-sign*156*power,-356*power,power);
  wake();
}
function flip(){
  goal=1-goal;drag=null;sand.rest=0;wake();
}
function tilt(distance,range,max){
  const travel=Math.max(0,Math.abs(distance)-gesture.slack);
  return Math.sign(distance)*max*Math.tanh(travel/range);
}
function stroke(x,y,time){
  const dx=x-drag.x,dy=y-drag.y;
  drag.roll=tilt(dx,88,.25);
  drag.pitch=tilt(-dy,92,.115);
  if(!drag.axis){
    if(Math.hypot(dx,dy)<gesture.travel)return;
    drag.axis=Math.abs(dx)>=Math.abs(dy)?'x':'y';
    drag.peak=drag.axis==='x'?dx:dy;
    drag.direction=Math.sign(drag.peak);
    drag.peakTime=time;
    return;
  }
  // A stroke needs a real reversal. Ignore jitter near the turning point
  // and use the speed of the return stroke, not a single event's velocity.
  const position=drag.axis==='x'?dx:dy;
  const travel=(drag.peak-position)*drag.direction;
  if(travel<=0){
    drag.peak=position;drag.peakTime=time;return;
  }
  if(travel<gesture.returnTravel)return;
  const span=Math.abs(drag.peak-drag.start);
  const speed=travel/Math.max(.012,time-drag.peakTime);
  if(span>=gesture.travel && speed>gesture.minSpeed && time-drag.lastKick>=gesture.interval){
    const amount=clamp((speed-gesture.minSpeed)/(gesture.maxSpeed-gesture.minSpeed),0,1);
    const strength=(.14+.38*amount)*clamp(span/54,.55,1);
    shake(-drag.direction,strength);
    drag.lastKick=time;
  }
  drag.start=drag.peak;drag.direction*=-1;
  drag.peak=position;drag.peakTime=time;
}
function point(kind,x,y,time){
  if(!d)return;
  if(kind==='exit'){hoverX=hoverY=0;wake();return}
  if(kind==='end'){
    drag=null;hoverX=hoverY=0;wake();return;
  }
  hoverX=clamp((x-innerWidth/2)*2/object.clientWidth,-1,1);
  hoverY=clamp((y-innerHeight/2)*2/object.clientHeight,-1,1);
  if(kind==='begin'){
    drag={x,y,roll:0,pitch:0,start:0,lastKick:-Infinity};
  }else if(kind==='drag'&&drag){
    stroke(x,y,time);
    if(drag.roll||drag.pitch)sand.rest=0;
  }
  // A pass over the card affects light only, regardless of pointer speed.
  wake();
}
function frame(now){
  raf=0;
  if(!awake)return;
  const dt=last?clamp((now-last)/1000,.002,.044):.016;
  last=now;
  const age=(now-impulse)*.001;
  const impact=age>=0&&age<.7&&!reduced?Math.exp(-age*8)*kick:0;
  const twist=impact*Math.sin(age*20),sway=impact*Math.sin(age*17);
  // Critically damped spring. Solve analytically to avoid a different bounce
  // on 60 Hz and 120 Hz displays. Release more slowly than the initial grab.
  const target=drag?.roll||0,omega=drag?29:12;
  const offset=roll-target,rate=velocity+omega*offset,decay=Math.exp(-omega*dt);
  roll=target+(offset+rate*dt)*decay;
  velocity=(velocity-omega*rate*dt)*decay;
  if(Math.abs(velocity)<.002&&Math.abs(roll-target)<.0003){velocity=0;roll=target}
  const lean=drag?.pitch||0;
  pitch=mix(pitch,lean,1-Math.exp(-dt*(drag?16:11)));
  if(Math.abs(pitch-lean)<.0003)pitch=lean;
  const step=dt/(reduced?.12:.67);
  turn+=clamp(goal-turn,-step,step);
  const angle=turn*turn*(3-2*turn)*Math.PI,side=Math.cos(angle);
  if(reverse!==(side<0)){
    reverse=side<0;paint();
    for(let i=0;i<sand.n;i++)sand.free(i);
    sand.energy=.54;
    sand.fluid.vortex(83,68,61,95);sand.fluid.vortex(219,100,58,-110);
  }
  const drift=roll+.042*twist-.042;
  const tx=hoverX*.16+drift*1.44,ty=hoverY*.14+pitch*2+Math.sin(angle)*1.4;
  lightX=mix(lightX,tx,1-Math.exp(-dt*11));lightY=mix(lightY,ty,1-Math.exp(-dt*11));
  const gx=Math.sin(drift),gy=Math.cos(drift)*side*Math.cos(pitch);
  const moving=goal!==turn||roll!==target||velocity!==0||pitch!==lean||age<.7;
  if(moving)sand.rest=0;
  if(moving||settling()){
    const steps=dt>.027?2:1;
    for(let j=0;j<steps;j++)sand.step(dt/steps,d.tall?gy:gx,d.tall?-gx:gy);
  }
  const drop=((d.tall?7.2:6.1)*side+twist*1.2);
  pendant.style.transform='translate('+sway*1.65+'%,'+drop*object.clientWidth/100+'px) rotateZ('+drift+'rad) rotateY('+(-.14*roll)+'rad) rotateX('+(angle+pitch)+'rad)';
  pendant.style.setProperty('--lightx',34+lightX*21+'%');
  renderer.draw(themes[d.paper],lightX,lightY,ratio);
  if(moving||settling()||Math.abs(tx-lightX)+Math.abs(ty-lightY)>.002)wake();
  else last=0;
}
window.poem={
  setCard,point,shake,flip,
  visible(value){awake=value;last=0;if(awake)wake()},
  inspect(){
    const ring=document.querySelector('.clasp').getBoundingClientRect();
    return {ready:!!d,reverse,goal,name:d?.name,day:d?.date,ringY:ring.top+ring.height*.4,
      engine:renderer?.constructor.name,rest:sand?.rest,energy:sand?.energy,
      count:sand?.n,impulse,kick,angle:roll,frame:raf,copy:letter.textContent};
  }
};
window.addEventListener('resize',()=>{if(d){sizeCanvas();wake()}});
document.fonts.ready.then(()=>{if(d)paint()});
