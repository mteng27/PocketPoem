// Space is measured in grain diameters. The same coordinates are used for
// the packed bed, the suspended flakes and a coarser liquid velocity field.
const W=304, H=172, S=4, NX=W/S, NY=H/S, M=NX*NY;
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
const mix=(a,b,k)=>a+(b-a)*k;
const rnd=Math.random, TAU=Math.PI*2;
const floats=n=>new Float32Array(n);

// Semi-Lagrangian advection and an incompressibility projection. Grains
// transfer momentum back to the carrier, giving the falling plumes a wake.
class Liquid {
  constructor(){
    this.u=floats(M); this.v=floats(M); this.p=floats(M);
    this.tu=floats(M); this.tv=floats(M); this.div=floats(M);
    this.mass=floats(M); this.free=floats(M);
    this.pixels=new Uint8Array(M*4);
  }
  sample(a,x,y){
    const i=(x|0)+(y|0)*NX, fx=x%1, fy=y%1;
    return mix(mix(a[i],a[i+1],fx),mix(a[i+NX],a[i+NX+1],fx),fy);
  }
  // Smooth counter-rotating impulses keep the far end of the chamber active.
  vortex(x,y,r,spin){
    const {u,v}=this;
    for(let j=1;j<NY-1;j++)for(let i=1;i<NX-1;i++){
      const dx=(i*S-x)/r,dy=(j*S-y)/r, k=j*NX+i;
      const f=spin*Math.exp(-(dx*dx+dy*dy));
      u[k]=clamp(u[k]-dy*f,-450,450);
      v[k]=clamp(v[k]+dx*f,-450,450);
    }
  }
  map(sand){
    const {mass,free,pixels}=this,{x,y,n,cell}=sand;
    mass.fill(0);free.fill(0);
    for(let k=0;k<n;k++){
      let xx=clamp(x[k]/S-.5,0,NX-1.001), yy=clamp(y[k]/S-.5,0,NY-1.001);
      let i=(xx|0)+(yy|0)*NX, a=xx%1,b=yy%1;
      const a0=(1-a)*(1-b),a1=a*(1-b),a2=(1-a)*b,a3=a*b;
      mass[i]+=a0; mass[i+1]+=a1; mass[i+NX]+=a2; mass[i+NX+1]+=a3;
      if(cell[k]<0){
        free[i]+=a0;free[i+1]+=a1;free[i+NX]+=a2;free[i+NX+1]+=a3;
      }
    }
    for(let i=0;i<M;i++){
      pixels[i*4]=Math.min(255,mass[i]*11);
      pixels[i*4+1]=Math.min(255,free[i]*11);
      pixels[i*4+2]=Math.min(255,Math.abs(this.v[i])*.95);
      pixels[i*4+3]=255;
    }
  }
  step(dt,gx,gy){
    const {u,v,tu,tv,p,div,mass,free}=this;
    const decay=Math.exp(-dt*1.14);
    // Backtrace the flow, dissipating it faster in the packed layer.
    for(let j=1;j<NY-1;j++)for(let i=1;i<NX-1;i++){
      const k=i+j*NX;
      const x=clamp(i-u[k]*dt/S,0,NX-1.001),y=clamp(j-v[k]*dt/S,0,NY-1.001);
      const drag=decay/(1+dt*clamp(mass[k]-free[k],0,16)*2.2);
      const force=dt*5.7*Math.min(18,free[k]);
      tu[k]=drag*(this.sample(u,x,y)+force*gx);
      tv[k]=drag*(this.sample(v,x,y)+force*gy);
    }
    for(let j=1;j<NY-1;j++)for(let i=1;i<NX-1;i++){
      const k=i+j*NX;
      div[k]=.5*(tu[k+1]-tu[k-1]+tv[k+NX]-tv[k-NX]);
    }
    for(let z=0;z<9;z++){
      for(let i=1;i<NX-1;i++){p[i]=p[i+NX];p[M-NX+i]=p[M-2*NX+i];}
      for(let j=1;j<NY-1;j++){
        const k=j*NX;
        p[k]=p[k+1];p[k+NX-1]=p[k+NX-2];
        for(let i=k+1;i<k+NX-1;i++)p[i]=.25*(p[i+1]+p[i-1]+p[i+NX]+p[i-NX]-div[i]);
      }
    }
    for(let j=1;j<NY-1;j++)for(let i=1;i<NX-1;i++){
      const k=i+j*NX;
      u[k]=clamp(tu[k]-.5*(p[k+1]-p[k-1]),-480,480);
      v[k]=clamp(tv[k]-.5*(p[k+NX]-p[k-NX]),-480,480);
    }
  }
}

class Sand {
  constructor(tall=false){
    this.tall=tall;
    this.fluid=new Liquid();
    this.n=16800;
    this.dust=1550;
    const count=this.n+this.dust;
    this.x=floats(count);this.y=floats(count);this.vx=floats(count);this.vy=floats(count);
    this.speed=floats(count);this.size=floats(count);this.phase=floats(count);
    this.spin=floats(count);this.seed=floats(count);
    this.cell=new Int32Array(count).fill(-1);
    this.occ=new Int32Array(W*H);
    this.clock=0;this.energy=0;this.rest=0;
    this.quiet=0;this.prevX=0;this.prevY=0;
    this.density=floats(M);this.buffer=floats(M);
    this.px=floats(M);this.py=floats(M);
    this.flowX=floats(M);this.flowY=floats(M);
    this.reset();
  }
  lock(i,c){
    this.occ[c]=i+1;this.cell[i]=c;
    this.x[i]=c%W+.12+.76*rnd();this.y[i]=(c/W|0)+.12+.76*rnd();
    this.vx[i]=this.vy[i]=0;
  }
  free(i){
    if(this.cell[i]>=0)this.occ[this.cell[i]]=0;
    this.cell[i]=-1;
  }
  reset(){
    // A sloping, slightly disturbed bed on first opening, with a cloud of
    // finer mica above it. From here on every grain is conserved.
    const bed=[];
    for(let j=0;j<H;j++)for(let i=0;i<W;i++){
      let t=this.tall?j/H:i/W;
      let edge=.765+.067*Math.sin(5.7*t-1.22)+.033*Math.sin(10.2*t+.4)+.012*Math.sin(22*t);
      if((this.tall?i:j)>(this.tall?W:H)*edge+rnd()*2)bed.push(j*W+i);
    }
    for(let i=bed.length-1;i>0;i--){
      let k=rnd()*(i+1)|0, t=bed[k];bed[k]=bed[i];bed[i]=t;
    }
    for(let i=0;i<this.x.length;i++){
      const s=rnd(), big=rnd();
      this.seed[i]=rnd();this.phase[i]=rnd()*TAU;
      this.size[i]=big<.013?1.3+rnd()*.72:big<.13?.73+rnd()*.55:.22+.54*rnd();
      this.speed[i]=12+56*s*s+this.size[i]*9;
      if(i<bed.length) this.lock(i,bed[i]);
      else {
        this.x[i]=rnd()*(W-2)+1;
        this.y[i]=H*(.075+.72*Math.pow(rnd(),.38))+.044*H*Math.sin(this.x[i]*.03);
        if(this.tall){const xx=this.x[i];this.x[i]=this.y[i]*W/H;this.y[i]=xx*H/W;}
        this.speed[i]*=.65;
      }
      // Sparse fine flecks suspended in the layers of clear resin.
      if(i>=this.n){
        this.x[i]=rnd()*W;this.y[i]=rnd()*H;
        this.size[i]*=.69;this.speed[i]=0;
      }
    }
    this.fluid.map(this);
    this.fluid.vortex(82,85,59,-54);
    this.fluid.vortex(204,66,60,35);
  }
  // x,y are in response to impulse, not the direction of gravity.
  stir(x,y,power=1){
    this.quiet=0;this.rest=0;this.energy=Math.max(this.energy,power);
    const f=this.fluid;
    const sign=x<0?-1:1;
    f.vortex(56,98,68,sign*power*505);
    f.vortex(150,69,76,-sign*power*488);
    f.vortex(251,102,61,sign*power*480);
    for(let i=0;i<this.n;i++){
      if(this.cell[i]>=0 && rnd()>power*1.15)continue;
      this.free(i);
      const k=.42+rnd()*.73;
      this.vx[i]+=k*x+power*(rnd()-.5)*95;
      this.vy[i]+=k*y+power*(rnd()-.5)*115;
      this.spin[i]+=(rnd()-.5)*power*12;
    }
  }
  inside(x,y){return x>=0 && x<W && y>=0 && y<H}
  // A settled grain needs support. When tilted, unsupported particles detach;
  // at a steep slope a grain can roll past its neighbour and rejoin the flow.
  loosen(gx,gy,dt){
    const {occ,cell}=this, vert=Math.abs(gy)>=Math.abs(gx);
    const ax=vert?0:Math.sign(gx),ay=vert?Math.sign(gy):0;
    const angle=(vert?gx:gy)/(Math.max(Math.abs(gx),Math.abs(gy))+.00001);
    const dir=Math.sign(angle);
    const fraction=Math.abs(angle);
    const rate=dt*(fraction<.09?2:9+fraction*38);
    for(let i=0;i<this.n;i++){
      const c=cell[i];if(c<0)continue;
      const x=c%W, y=c/W|0;
      if(this.inside(x+ax,y+ay) && !occ[c+ax+ay*W]){
        this.free(i);continue;
      }
      // Check the slope across several diameters. Testing just the next
      // cell leaves narrow sawtooth ridges after a slow change of angle.
      if(fraction<.10 && !occ[c-ax-ay*W] && rnd()<dt*24){
        const side=rnd()<.5?-1:1;
        const span=4+Math.floor(rnd()*6);
        const dx=vert?side*span:0, dy=vert?0:side*span;
        const depth=Math.ceil(span*.29);
        const dest=c+dx+dy*W;
        if(this.inside(x+dx+ax*depth,y+dy+ay*depth) && !occ[dest] && !occ[dest+depth*(ax+ay*W)]){
          this.free(i);this.x[i]+=dx*.69;this.y[i]+=dy*.69;
          this.vx[i]=dx*1.7;this.vy[i]=dy*1.7;
          continue;
        }
      }
      if(rnd()>rate)continue;
      let side=fraction<.09?(rnd()<.5?-1:1):dir;
      const dx=vert?side:0,dy=vert?0:side;
      const depth=fraction<.09?3:fraction<.36?2:1;
      if(this.inside(x+dx+ax*depth,y+dy+ay*depth) && !occ[c+dx+dy*W]
        && !occ[c+dx+dy*W+ax+ay*W] && !occ[c+dx+dy*W+(ax+ay*W)*depth]){
        this.free(i);
        this.x[i]+=dx;this.y[i]+=dy;
        this.vx[i]=dx*12;this.vy[i]=dy*12;
      }
    }
  }
  // A local surface normal from the packed bed, in the same screen-independent
  // coordinates as the liquid. Suspended grains do not belong to a whole column.
  surface(gx,gy,dt){
    const {fluid:f,density:a,buffer:b,flowX,flowY}=this;
    for(let k=0;k<M;k++)a[k]=Math.min(16,f.mass[k]-.12*f.free[k]);
    // Separable low-pass filter. Extend the value at the rim so the
    // chamber walls don't become an artificial downhill slope.
    for(let pass=0;pass<4;pass++){
      for(let y=0;y<NY;y++)for(let x=0,i=y*NX;x<NX;x++,i++){
        const left=i-x,right=left+NX-1;
        b[i]=(6*a[i]+4*(a[Math.max(left,i-1)]+a[Math.min(right,i+1)])+
          a[Math.max(left,i-2)]+a[Math.min(right,i+2)])/16;
      }
      for(let y=0;y<NY;y++)for(let x=0,i=y*NX;x<NX;x++,i++){
        const end=x+M-NX;
        a[i]=(6*b[i]+4*(b[Math.max(x,i-NX)]+b[Math.min(end,i+NX)])+
          b[Math.max(x,i-NX*2)]+b[Math.min(end,i+NX*2)])/16;
      }
    }
    // Static friction recovers after the card stops moving.
    const friction=.118+clamp((this.quiet-2)*.025,0,.15);
    for(let y=0;y<NY;y++)for(let x=0,i=y*NX;x<NX;x++,i++){
      const dx=a[x<NX-1?i+1:i]-a[x?i-1:i],dy=a[y<NY-1?i+NX:i]-a[y?i-NX:i];
      const length=Math.sqrt(dx*dx+dy*dy);
      if(length<.55){flowX[i]=flowY[i]=0;continue}
      const nx=dx/length,ny=dy/length;
      const load=gx*nx+gy*ny, shear=gx*ny-gy*nx;
      const weight=clamp((length-.55)/2.25,0,1)*clamp(load*2+.55,0,1);
      const force=(shear-clamp(shear,-friction,friction))*weight*208;
      flowX[i]=ny*force;flowY[i]=-nx*force;
    }
    for(let i=0;i<this.n;i++){
      if(this.cell[i]<0)continue;
      const tx=clamp(this.x[i]/S-.5,0,NX-1.001),ty=clamp(this.y[i]/S-.5,0,NY-1.001);
      const u=f.sample(flowX,tx,ty),v=f.sample(flowY,tx,ty);
      const speed=Math.sqrt(u*u+v*v);
      if(speed<10||rnd()>speed*dt*.077)continue;
      this.free(i);
      const j=.62+this.seed[i]*.46;
      this.vx[i]=j*u-9*gx;this.vy[i]=j*v-9*gy;
    }
  }
  step(dt,gx,gy){
    const {n,x,y,vx,vy,phase,spin,speed,size,cell,occ,fluid:f}=this;
    this.clock+=dt;this.energy*=Math.exp(-3.55*dt);
    if(Math.abs(gx-this.prevX)+Math.abs(gy-this.prevY)>.018||this.energy>.04){
      this.prevX=gx;this.prevY=gy;this.quiet=0;
    }else this.quiet+=dt;
    this.surface(gx,gy,dt);
    this.loosen(gx,gy,dt);
    f.step(dt,gx,gy);
    // Interpolate crowd pressure just like velocity. Sampling a single
    // grid cell here creates regularly spaced jets as a cloud falls.
    for(let j=0;j<NY;j++)for(let i=0,q=j*NX;i<NX;i++,q++){
      const l=i?q-1:q,r=i<NX-1?q+1:q,u=j?q-NX:q,d=j<NY-1?q+NX:q;
      const p=clamp((f.mass[q]-10)*.16,0,3);
      this.px[q]=clamp(p*(f.mass[l]-f.mass[r]),-100,100);
      this.py[q]=clamp(p*(f.mass[u]-f.mass[d]),-100,100);
    }
    const k=1-Math.exp(-dt*8.4);
    let moving=0,travel=0;
    for(let i=0;i<n;i++){
      if(cell[i]>=0)continue;
      moving++;
      const tx=clamp(x[i]/S-.5,0,NX-1.001),ty=clamp(y[i]/S-.5,0,NY-1.001);
      const ix=clamp(Math.round(tx),1,NX-2),iy=clamp(Math.round(ty),1,NY-2);
      const q=ix+iy*NX;
      const u=f.sample(f.u,tx,ty),v=f.sample(f.v,tx,ty);
      const px=f.sample(this.px,tx,ty),py=f.sample(this.py,tx,ty);
      const packing=f.sample(f.mass,tx,ty);
      const mobility=1/(1+.082*Math.max(0,packing-14));
      const settling=speed[i]/(1+.015*packing);
      const sx=f.sample(this.flowX,tx,ty),sy=f.sample(this.flowY,tx,ty);
      vx[i]=mix(vx[i],(u+gx*settling+sx)*mobility+px,k);
      vy[i]=mix(vy[i],(v+gy*settling+sy)*mobility+py,k);
      travel+=Math.abs(vx[i])+Math.abs(vy[i]);
      const curl=(f.v[q+1]-f.v[q-1]-f.u[q+NX]+f.u[q-NX])*.065;
      spin[i]=mix(spin[i],curl+(this.seed[i]-.5)*(2+size[i]*2.8),k);
      phase[i]+=dt*spin[i];
      // Sweep in sub-grain increments to avoid crossing a thin layer of sand.
      const dx=vx[i]*dt,dy=vy[i]*dt;
      const steps=1+Math.floor(Math.max(Math.abs(dx),Math.abs(dy))*1.18);
      for(let t=0;t<steps;t++){
        // Round before testing walls so Float32 storage cannot place a grain outside.
        const xx=Math.fround(x[i]+dx/steps), yy=Math.fround(y[i]+dy/steps);
        const wallX=xx<0 || xx>=W,wallY=yy<0 || yy>=H;
        const block=!wallX && !wallY && occ[(xx|0)+(yy|0)*W];
        if(wallX||wallY||block){
          const c=(x[i]|0)+(y[i]|0)*W;
          const supported=(wallX&&vx[i]*gx>0&&Math.abs(gx)>=Math.abs(gy))
            ||(wallY&&vy[i]*gy>0&&Math.abs(gy)>=Math.abs(gx))
            ||(block&&vx[i]*gx+vy[i]*gy>0);
          if(supported&&!occ[c]&&this.energy<.48){
            this.lock(i,c);
          }else{
            if(wallX)vx[i]*=-.33;
            if(wallY)vy[i]*=-.33;
            if(block){
              if(occ[c]){
                // Two particles hit the same cell: displace the second upstream.
                x[i]=clamp(x[i]-gx+(rnd()-.5)*1.5,.01,W-.01);
                y[i]=clamp(y[i]-gy+(rnd()-.5)*1.5,.01,H-.01);
              }
              vx[i]=-.12*vx[i]+(rnd()-.5)*25;
              vy[i]=-.12*vy[i]+(rnd()-.5)*25;
            }
          }
          break;
        }
        x[i]=xx;y[i]=yy;
      }
    }
    f.map(this);
    // Do not run indefinitely for a few vibrating grains at the wall.
    const quiet=moving<24 || (this.quiet>5 && travel/n<1.45) || (this.quiet>12 && travel/n<3);
    this.rest=quiet && this.energy<.02 ?this.rest+dt:0;
  }
}
