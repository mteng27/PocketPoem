// Sand is bundled as a classic script in the app. Give it a repeatable
// random stream without changing the renderer or the process-wide Math.
import {readFileSync} from 'node:fs';
import assert from 'node:assert/strict';
const code=readFileSync(new URL('./Render/sand.js', import.meta.url),'utf8');
let seed=2468;
const math=Object.create(Math);
math.random=()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296);
const {Sand,W,H}=new Function('Math',code+'\nreturn {Sand,W,H}')(math);

// Count continuous thin ridges. Each 8x3 patch must contain four grains
// and be more than twice as dense as the two flanking patches combined.
function longest(grid,w,h){
  let longest=0;
  for(let y=6;y<h-6;y++){
    let length=0;
    for(let x=0;x+8<=w;x+=8){
      let count=0,adjacent=0;
      for(let dy=-1;dy<=1;dy++)for(let dx=0;dx<8;dx++){
        const i=x+dx+(y+dy)*w;
        count+=grid[i];adjacent+=grid[i-5*w]+grid[i+5*w];
      }
      length=count>=4 && count>2*adjacent+1?length+8:0;
      longest=Math.max(longest,length);
    }
  }
  return longest;
}
let horizontal=0,vertical=0;
function check(s){
  const a=new Uint16Array(W*H),b=new Uint16Array(W*H);
  for(let i=0;i<s.n;i++){
    const x=s.x[i],y=s.y[i];
    assert.ok(x>=0&&x<W&&y>=0&&y<H);
    if(s.cell[i]>=0)assert.equal(s.occ[s.cell[i]],i+1);
    a[(x|0)+(y|0)*W]++;b[(y|0)+(x|0)*H]++;
  }
  horizontal=Math.max(horizontal,longest(a,W,H));
  vertical=Math.max(vertical,longest(b,H,W));
}
for(const tall of [false,true]){
  const s=new Sand(tall);
  for(const [angle,frames] of [[-2,180],[27,150],[62,160],[1,240],[-42,160],[-80,130],[177,180],[0,280],[-5,240]]){
    if(angle===-5)s.stir(200,-455,1.05);
    const a=(angle+(tall?90:0))*Math.PI/180;
    for(let i=1;i<=frames;i++){
      s.step(1/60,Math.sin(a),Math.cos(a));
      if(i%20===0||i===frames)check(s);
    }
  }
}
console.log({horizontal,vertical});
assert.ok(horizontal<64 && vertical<64,'long isolated line of sand');
console.log('PASS');
