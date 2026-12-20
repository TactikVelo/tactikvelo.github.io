// Resumen WhatsApp: PNG vertical sin fuentes de red, mapa ni detalles ajenos al briefing.
const W=1080,H=1350,M=48, CW=W-2*M;
const C={ink:'#0B111E',bg:'#F4F6F8',white:'#FFFFFF',line:'#CBD5E1',muted:'#4B5870',volt:'#D2FF00',amber:'#FF9900',red:'#B42318'};
const family={display:'Saira, sans-serif',mono:'"JetBrains Mono", monospace',body:'Inter, sans-serif'};

export async function buildWhatsappCard(data) {
  await Promise.all(['700 48px Saira','600 40px "JetBrains Mono"','500 36px Inter'].map(font=>document.fonts?.load(font).catch(()=>{}) ));
  const canvas=document.createElement('canvas'); canvas.width=W; canvas.height=H;
  const c=canvas.getContext('2d'); c.textBaseline='top';
  const font=(size=36,face='body',weight=600)=>{c.font=`${weight} ${size}px ${family[face]}`;};
  const text=(s,x,y,options={})=>{font(options.size||36,options.face||'body',options.weight||600);c.fillStyle=options.color||C.ink;c.fillText(s,x,y,options.width||CW);};
  const label=(s,x,y)=>text(s,x,y,{size:25,face:'display',weight:700,color:C.muted});
  const rect=(x,y,w,h,fill=C.white,stroke=C.line)=>{c.fillStyle=fill;c.fillRect(x,y,w,h);c.lineWidth=1;c.strokeStyle=stroke;c.strokeRect(x+.5,y+.5,w-1,h-1);};
  const fit=(s,x,y,width,size=44,face='mono',color=C.ink)=>{font(size,face,700);while(c.measureText(s).width>width&&size>15)font(--size,face,700);c.fillStyle=color;c.fillText(s,x,y,width);};
  function wrap(s,width) {
    const lines=[];let line='';
    for(const word of String(s).split(/\s+/)){
      if(line && c.measureText(line+' '+word).width>width){lines.push(line);line='';}
      if(c.measureText(word).width>width) {
        for(const letter of word){if(line&&c.measureText(line+letter).width>width){lines.push(line);line='';}line+=letter;}
      }else line+=(line?' ':'')+word;
    }
    if(line) lines.push(line);return lines;
  }
  c.fillStyle=C.bg;c.fillRect(0,0,W,H);
  label('TACTIKVELO / RESUMEN DE RUTA',M,36);
  c.fillStyle=C.volt;c.fillRect(W-M-72,39,72,24);c.strokeStyle=C.ink;c.strokeRect(W-M-71.5,39.5,71,23);
  let titleSize=56, titleLines; do{font(titleSize,'display',700);titleLines=wrap(data.name,CW);if(titleLines.length<=2)break;titleSize-=2;}while(titleSize>=26);
  if(titleLines.length>2){let last=titleLines.slice(1).join(' ');while(c.measureText(last+'…').width>CW)last=last.slice(0,-1);titleLines=[titleLines[0],last+'…'];}
  titleLines.forEach((s,i)=>text(s,M,78+i*(titleSize+5),{size:titleSize,face:'display',weight:700}));
  text(data.date,M,210,{size:30,face:'mono',color:C.muted});
  rect(M,264,CW,124,C.white,C.ink);
  label('DISTANCIA / DESNIVEL',M+24,280);
  fit(data.distance,M+24,323,CW-48,48);
  rect(M,404,CW,150,C.white,C.ink);
  label('SALIDA',M+24,420);label('LLEGADA ESTIMADA',M+310,420);
  fit(data.departure,M+24,465,260,52);
  fit(data.arrival,M+310,465,CW-334,40);
  rect(M,570,CW,101,data.verdictLevel==='bad'?'#FCE8E6':data.verdictLevel==='go'?C.volt:'#FFF2D4',data.verdictLevel==='bad'?C.red:data.verdictLevel==='go'?C.ink:C.amber);
  fit(data.verdict,M+24,594,CW-48,48,'display',data.verdictLevel==='bad'?C.red:C.ink);
  rect(M,687,CW,158);
  label('VIENTO GENERAL',M+24,705);
  fit(data.wind,M+24,741,CW-48,35);
  fit(data.final,M+24,793,CW-48,35,'mono',data.finalLevel==='warn'?'#8A5A00':C.ink);
  rect(M,861,CW,144);
  label('ROPA CLAVE',M+24,878);
  let gearSize=34, gearLines;
  do{font(gearSize,'body',600);gearLines=wrap(data.clothes,CW-48);if(gearLines.length<=2)break;gearSize-=2;}while(gearSize>=19);
  gearLines.slice(0,3).forEach((s,i)=>text(s,M+24,913+i*(gearSize+2),{size:gearSize}));
  const y=1021;rect(M,y,CW,H-y-42);
  label('PARADAS DE AGUA FIJADAS'+(data.pageCount>1?` · ${data.page}/${data.pageCount}`:''),M+24,y+16);
  if(!data.stops.length)text('Sin paradas de agua fijadas',M+24,y+64,{size:30,color:C.muted});
  else {
    const cols=data.stops.length>10?3:data.stops.length>5?2:1, rows=Math.ceil(data.stops.length/cols), colW=(CW-48)/cols, rowH=Math.min(43,Math.floor(230/rows));
    data.stops.forEach((s,i)=>{const col=Math.floor(i/rows),r=i%rows,x=M+24+col*colW,yy=y+59+r*rowH;fit(s,x,yy,colW-12,32,'mono');});
  }
  return new Promise((resolve,reject)=>canvas.toBlob(blob=>blob?resolve(blob):reject(new Error('PNG no disponible')),'image/png'));
}
