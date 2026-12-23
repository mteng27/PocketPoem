const rgb=hex=>[1,3,5].map(i=>parseInt(hex.slice(i,i+2),16)/255);
const quadVert=`
  attribute vec2 a;
  varying vec2 uv;
  void main(){uv=a*vec2(.5,-.5)+.5; gl_Position=vec4(a,0.,1.);}
`;
const fluidFrag=`
  precision highp float;
  uniform sampler2D density;
  uniform vec3 ink,shade,body,light,spark;
  uniform vec2 tilt, res;
  varying vec2 uv;
  // A slightly frosted rear wall, denser where the flakes overlap.
  float hash(vec2 p){
    vec3 q=fract(vec3(p.xyx)*vec3(.1031,.1030,.0973));
    q+=dot(q,q.yzx+33.33);
    return fract((q.x+q.y)*q.z);
  }
  float noise(vec2 p){
    vec2 i=floor(p),f=fract(p);
    f=f*f*(3.-2.*f);
    return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+1.),f.x),f.y);
  }
  void main(){
    vec2 p=uv;
    vec2 xy=p*vec2(1.77,1.);
    vec2 edge=min(p,1.-p)*vec2(1.77,1.);
    float d=min(edge.x,edge.y);
    float n=hash(floor(xy*1550.));
    float clouds=noise(xy*7.)*.56+noise(xy*17.)*.29+noise(xy*42.)*.15;
    vec2 s=vec2(.026,.0465);
    vec2 offset=.009*vec2(n-.5,noise(xy*82.)-.5);
    vec3 m=texture2D(density,p+offset).rgb;
    float haze=.25*(texture2D(density,p+s).r+texture2D(density,p-s).r
          +texture2D(density,p+vec2(s.x,-s.y)).r+texture2D(density,p+vec2(-s.x,s.y)).r);
    float mass=m.r*.7+haze*.3;
    float shine=.48+.32*cos(7.*p.x-3.*p.y+tilt.x*.8)+.18*sin(p.y*6.+tilt.y);
    float pale=smoothstep(.38,.69,ink.g);
    float bloom=exp(-3.1*length((p-vec2(.74,.93)+tilt*.04)*vec2(1.1,1.)));
    vec3 c=mix(ink*.52,shade,.045+.18*clouds+.41*bloom+.10*shine);
    c+=body*(.035+.29*bloom+.15*clouds)*p.y*p.y;
    vec3 porcelain=mix(ink,shade,.23+.28*clouds);
    porcelain+=vec3(.09,.1,.1)*(.16+.28*shine+.2*n)-.037;
    c=mix(c,porcelain,pale);
    float pigment=smoothstep(.01,.63,mass);
    vec3 pigmentColor=mix(shade*.87,body,.22+.47*clouds+.31*shine);
    pigmentColor=mix(pigmentColor,light,clamp(.23*shine+.25*clouds-.10+.25*(n-.5),0.,1.));
    c=mix(c,pigmentColor,pigment);
    c+=body*(.19*haze+.045*sqrt(m.g)+.12*m.b)*(1.-pale*.82);
    c+=light*(n-.50)*(.041+.26*pigment);
    c+=spark*pow(n,14.)*(.016+.42*pigment);
    // Perimeter refraction, bright lower meniscus and interior occlusion.
    c*=mix(.55+.45*smoothstep(0.,.050,d),.87+.13*smoothstep(0.,.035,d),pale);
    c+=light*.36*exp(-abs(d-.007)*260.)*(.25+shine);
    c+=spark*.12*exp(-abs(d-.003)*490.);
    c+=body*.2*exp(-(1.-uv.y)*35.);
    gl_FragColor=vec4(c,1.);
  }
`;
const glintVert=`
  precision highp float;
  attribute vec4 grain;
  attribute float diameter;
  uniform vec2 tilt;
  uniform vec3 shade,body,light,spark,shift;
  uniform float scale, pix;
  varying vec3 color;
  varying vec4 shape;
  varying vec3 flare;
  void main(){
    float r=grain.w, z=fract(r*135.67), size=diameter;
    float phase=grain.z+tilt.x*(1.5+z)+tilt.y*(2.3-r);
    vec2 p=grain.xy+tilt*(z-.5)*1.88;
    gl_Position=vec4((p/vec2(304.,172.)-.5)*vec2(2.,-2.),0.,1.);
    float f=abs(cos(phase));
    float align=pow(f,28.);
    float hue=fract(r*47.21);
    float intensity=clamp(.2+z*.91+.2*f,0.,1.);
    vec3 c=mix(shade*.20,body*.95,smoothstep(.13,.76,hue));
    c=mix(c,light,.14*intensity+.49*f*intensity);
    c=mix(c,spark,align*(.26+.74*hue));
    if(hue>.916)c=mix(c,shift,.15+align*.85);
    float gleam=align*smoothstep(.41,1.,intensity)*smoothstep(.30,.95,hue);
    c=c*(.43+.70*intensity)+.34*gleam;
    float phi=r*37.+grain.z*.54;
    float radius=max(.57*pix,size*scale*.62);
    float rays=step(.90,gleam)*smoothstep(.95,1.44,size);
    gl_PointSize=ceil(max(2.*radius+2.,(2.5+gleam*1.9+rays*9.)*radius));
    shape=vec4(cos(phi),sin(phi),gl_PointSize/radius,.29+f*.71);
    color=c;
    flare=vec3(gleam,rays,radius);
  }
`;
const glintFrag=`
  precision mediump float;
  varying vec3 color;
  varying vec4 shape;
  varying vec3 flare;
  void main(){
    vec2 a=(gl_PointCoord-.5)*shape.z;
    vec2 b=vec2(dot(a,shape.xy),dot(a,vec2(-shape.y,shape.x))/shape.w);
    vec2 ab=abs(b);
    float d=max(ab.y,dot(ab,vec2(.866,.5)));
    float coverage=1.-smoothstep(.85,1.+.58/flare.z,d);
    float glow=flare.x*.33*exp(-1.6*dot(a,a));
    float rays=flare.y*.87*exp(-min(abs(a.x),abs(a.y))*8.-length(a)*.57);
    float alpha=clamp(coverage*.95+glow+rays,0.,1.);
    gl_FragColor=vec4(color*(1.+.16*b.x*coverage)+glow+rays,alpha);
  }
`;

// Use one draw for the liquid and one for all flakes. No per-frame allocations
// proportional to the number of grains.
class Glass {
  constructor(canvas,sand){
    this.canvas=canvas;this.sand=sand;
    const gl=canvas.getContext('webgl',{alpha:false,antialias:false,depth:false,powerPreference:'low-power'});
    if(!gl)throw new Error('WebGL unavailable');
    this.gl=gl;
    const program=(vs,fs)=>{
      const p=gl.createProgram();
      for(let [type,str] of [[gl.VERTEX_SHADER,vs],[gl.FRAGMENT_SHADER,fs]]){
        const s=gl.createShader(type);gl.shaderSource(s,str);gl.compileShader(s);
        if(!gl.getShaderParameter(s,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(s));
        gl.attachShader(p,s);gl.deleteShader(s);
      }
      gl.linkProgram(p);
      if(!gl.getProgramParameter(p,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(p));
      const uniforms={};
      for(const k of ['ink','shade','body','light','spark','shift','tilt','scale','pix'])uniforms[k]=gl.getUniformLocation(p,k);
      return {p,uniforms};
    };
    this.bg=program(quadVert,fluidFrag);this.fg=program(glintVert,glintFrag);
    this.quad=gl.createBuffer();this.flakes=gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER,this.quad);
    gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([-1,-1,1,-1,-1,1,1,1]),gl.STATIC_DRAW);
    this.verts=floats(sand.x.length*5);
    this.texture=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,this.texture);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);
    gl.blendFunc(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA);
    this.a=gl.getAttribLocation(this.bg.p,'a');
    this.g=gl.getAttribLocation(this.fg.p,'grain');
    this.d=gl.getAttribLocation(this.fg.p,'diameter');
  }
  draw(theme,tx,ty,pix){
    const {gl,bg,fg,sand:s,verts:v,canvas:c}=this;
    gl.viewport(0,0,c.width,c.height);
    const use=({p,uniforms:u})=>{
      gl.useProgram(p);
      for(const k of ['ink','shade','body','light','spark','shift'])if(u[k])gl.uniform3fv(u[k],rgb(theme[k]));
      gl.uniform2f(u.tilt,tx,ty);
    };
    use(bg);
    gl.disable(gl.BLEND);
    gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,NX,NY,0,gl.RGBA,gl.UNSIGNED_BYTE,s.fluid.pixels);
    gl.bindBuffer(gl.ARRAY_BUFFER,this.quad);
    gl.enableVertexAttribArray(this.a);gl.vertexAttribPointer(this.a,2,gl.FLOAT,false,0,0);
    gl.drawArrays(gl.TRIANGLE_STRIP,0,4);
    gl.disableVertexAttribArray(this.a);
    use(fg);
    gl.enable(gl.BLEND);
    gl.uniform1f(fg.uniforms.scale,c.width/W);gl.uniform1f(fg.uniforms.pix,pix);
    for(let i=0,j=0;i<s.x.length;i++){
      v[j++]=s.x[i];v[j++]=s.y[i];v[j++]=s.phase[i];v[j++]=s.seed[i];v[j++]=s.size[i];
    }
    gl.bindBuffer(gl.ARRAY_BUFFER,this.flakes);
    gl.bufferData(gl.ARRAY_BUFFER,v,gl.DYNAMIC_DRAW);
    gl.enableVertexAttribArray(this.g);gl.vertexAttribPointer(this.g,4,gl.FLOAT,false,20,0);
    gl.enableVertexAttribArray(this.d);gl.vertexAttribPointer(this.d,1,gl.FLOAT,false,20,16);
    gl.drawArrays(gl.POINTS,0,s.x.length);
    gl.disableVertexAttribArray(this.d);gl.disableVertexAttribArray(this.g);
  }
}

// A software path preserves the same simulation on browsers without WebGL.
class FlatGlass {
  constructor(canvas,sand){
    this.canvas=canvas;this.sand=sand;this.ctx=canvas.getContext('2d',{alpha:false});
    this.fog=document.createElement('canvas');this.fog.width=NX;this.fog.height=NY;
    this.fctx=this.fog.getContext('2d');this.data=this.fctx.createImageData(NX,NY);
  }
  draw(t,tx,ty){
    const {canvas:c,ctx:g,sand:s}=this;
    const a=rgb(t.ink),b=rgb(t.shade),l=rgb(t.body),data=this.data.data;
    for(let i=0;i<M;i++){
      const f=Math.min(1,s.fluid.mass[i]/15);
      for(let k=0;k<3;k++)data[i*4+k]=255*mix(mix(a[k],b[k],.06+.6*(i/M)**2),l[k],f);
      data[i*4+3]=255;
    }
    this.fctx.putImageData(this.data,0,0);g.drawImage(this.fog,0,0,c.width,c.height);
    const scale=c.width/W;
    const colors=[t.ink,t.shade,t.body,t.light,t.spark,t.shift,'#fffce9'];
    g.globalAlpha=.86;
    for(let i=0;i<s.x.length;i++){
      const f=Math.abs(Math.cos(s.phase[i]+tx*1.8+ty*2.1));
      let n=Math.floor(s.seed[i]*2.8+f*2.25);
      if(f>.975)n=s.seed[i]>.87?5:4;
      if(f>.996&&s.seed[i]>.5)n=6;
      g.fillStyle=colors[n];
      const z=Math.max(.85,scale*s.size[i]*1.23);
      g.fillRect(s.x[i]*scale,s.y[i]*scale,z,z*(.42+.67*f));
    }
    g.globalAlpha=1;
  }
}
