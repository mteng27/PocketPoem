const $=id=>document.getElementById(id);
const safe=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const serif="Poem,'Songti SC','Noto Serif CJK SC',STSong,SimSun,serif";
const sans="'Helvetica Neue',Arial,'PingFang SC','Microsoft YaHei',sans-serif";
const metric=document.createElement('canvas').getContext('2d');
function measure(s,sz,face,weight){
  metric.font=weight+' '+sz+'px '+face;
  return metric.measureText(s).width;
}
function wrap(s,cols,limit){
  let lines=s.trim().split(/\n+/).filter(x=>x.trim());
  if(lines.length>=limit)return lines.slice(0,limit);
  const total=Array.from(lines.join('')).length;
  if(lines.length===1 && total>cols){
    const chars=Array.from(s.trim());lines=[];
    while(chars.length&&lines.length<limit){
      const left=Math.min(limit-lines.length, Math.ceil(chars.length/cols));
      let n=left===1?chars.length:Math.ceil(chars.length/left);
      for(let j=Math.max(1,n-2);j<=n;j++)if(/[，、。！？,!?]/.test(chars[j])){n=j+1;break}
      lines.push(chars.splice(0,n).join(''));
    }
  }
  return lines;
}
function printSVG(d,back=false){
  let h=d.tall?1462:574;
  const type=d.layout;
  const ink=d.print, minor=type==='amber'?'#211306':type==='bloom'?'#813017':type==='ice'?'#123c67':ink;
  const mainFont=type==='ice'||d.sans?sans:serif;
  const rows=d.rows;
  let out='<svg class="print" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1000 '+h+'" preserveAspectRatio="none" aria-hidden="true">';
  function line(str,box,fill,face,weight,fit=false,align='left',opacity=1){
    if(!str)return;
    const [x,y,w,sz]=box;
    let px=sz*10;
    const natural=Math.max(1,measure(str,px,face,weight));
    const width=fit?w*10:Math.min(w*10,natural);
    const use=Math.min(1,width/natural*(face===serif?1.42:1.18));
    px*=use;
    let dx=align==='center'?(w*10-width)/2:align==='right'?w*10-width:0;
    const baseline=y*h/100+sz*5+px*(face===serif?.372:.344);
    out+='<text x="'+(x*10+dx)+'" y="'+baseline+'" fill="'+fill+'" opacity="'+opacity+'" font-family="'+face+'" font-weight="'+weight+'" font-size="'+px+'" textLength="'+width+'" lengthAdjust="spacingAndGlyphs">'+safe(str)+'</text>';
  }
  if(back){
    const note=wrap(d.note||d.text,d.tall?6:10,d.tall?5:3);
    let sz=Math.min(d.tall?11.5:8.8,90/Math.max(...note.map(a=>Array.from(a).length)));
    let pitch=sz*14/h*100;
    line('随 身 诗',[10,10,80,d.tall?4.1:2.95],ink,serif,900,false,'center');
    note.forEach((t,i)=>line(t,[5,48+(i-(note.length-1)*.5)*pitch-sz*500/h,90,sz],ink,serif,900,false,'center'));
    line(d.date.replace('-','  /  '),[10,84,80,d.tall?5:3.1],ink,sans,600,false,'center');
  }else{
    const lines=wrap(d.text,d.tall?5:8,rows.length);
    const preset=d.text===editions[d.paper].text;
    // Retain the visual rhythm of short, edited lines without stretching glyphs.
    const first=d.birthday&&lines.length===1?Math.floor(rows.length/2):lines.length===1&&type==='bloom'?3:0;
    for(let i=0;i<lines.length;i++){
      let row=rows[first+i].slice();
      let full=preset;
      if(!preset&&!d.birthday){
        const count=Array.from(lines[i]).length;
        row[0]=Math.min(row[0],Math.max(4.6,96-count*row[3]*.91));
        row[2]=96-row[0];
        if(type==='blue'&&i===0){row[0]=6;row[2]=56;if(lines.length===1){row[1]=24;row[2]=88}}
        if(type==='bloom'&&i===2)row[2]=69;
        if(type==='lime'&&i===0)row[2]=60;
        if(lines.length===1&&first===0&&type!=='blue')row[1]+=d.tall?14:11;
      }
      const fill=first+i===rows.length-1&&d.accent?d.accent:ink;
      line(lines[i],row,fill,mainFont,mainFont===sans?700:900,full,d.birthday&&!full?'center':'left');
    }
    out+='<g class="details">';
    const unchanged=preset&&d.by===editions[d.paper].by;
    const author=(type==='amber'&&d.by?'/  ':'')+d.by+(unchanged&&d.work?'  |  '+d.work:'');
    if(d.side){
      // Keep the individual characters upright along the outer edge.
      const [x,y,w,sz]=d.foot;
      const chars=Array.from(author.replace(/  \|  /g,'︱'));
      const step=Math.min(sz*1.23,w*1.462/chars.length);
      chars.forEach((ch,i)=>line(ch,[x,y+i*step/1.462,sz,Math.min(sz,step)],minor,sans,700,false,'center'));
    }else{
      line(author,d.foot,minor,sans,700,false,['回旋','留白'].includes(type)||d.center?'right':'left');
    }
    if(unchanged&&d.latin)line(d.latin,[55,15,40,3.1],minor,sans,600,false,'right');
    const en=d.en.split('\n');
    if(d.rotateEn)out+='<g transform="translate(98 245) rotate(90)">';
    en.forEach((str,i)=>{
      const [x,y,w,sz]=d.english;
      line(str,d.rotateEn?[0,0,w,sz]:[x,y+i*sz*1160/h,w,sz],minor,sans,600,false,type==='ice'||type==='落款'||d.center?'right':'left',.95);
    });
    if(d.rotateEn)out+='</g>';
    if(d.date){
      const [m,day]=d.date.split('-');
      line(Number(m)+'月'+Number(day)+'日',d.stamp,minor,d.sans||type==='ice'||type==='lime'?sans:serif,900,true);
    }
    out+='</g>';
    if(d.quote)line('”',[81,1.8,13,12],ink,serif,900);
    if(type==='night')line('”',[83,12,11,12],ink,serif,900);
    if(type==='bloom')line('”',[81,59,15,15],minor,serif,900);
    if(type==='blue'){
      line('POCKET POEM',[6,3.7,46,3.6],ink,sans,700);
      line('—',[46,45,12,7],ink,serif,900);
    }
  }
  return out+'</svg>';
}
