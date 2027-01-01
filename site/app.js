'use strict';
const $=id=>document.getElementById(id);
const fmt=(n,d=1)=>n==null?'–':(n>0?'+':'')+n.toLocaleString('fi-FI',{minimumFractionDigits:d,maximumFractionDigits:d})+' °C';
const parse=s=>new Date(s+'T00:00:00Z');
const iso=d=>d.toISOString().slice(0,10);
const add=(s,n)=>{let d=parse(s);d.setUTCDate(d.getUTCDate()+n);return iso(d)};
const pretty=s=>parse(s).toLocaleDateString('fi-FI',{timeZone:'UTC'});
const start='2026-01-01';
let baseline,records,latest,day,range='30',points=[],layout=null,hover=null;
const defs=[['high','#ac4c29','Lämpimin'],['mean','#68716f','Hist. keskiarvo'],['low','#316baa','Kylmin'],['actual','#14795e','Mitattu']];
function point(date){const b=baseline[date.slice(5)];return {...b,date,actual:records[date]?.mean??null}}
function show(){
  day=$('day').value; if(!day||day<start||day>latest){day=latest;$('day').value=day}
  const p=point(day),r=records[day]||{};
  $('actual').textContent=fmt(p.actual);$('high').textContent=fmt(p.high);$('low').textContent=fmt(p.low);$('mean').textContent=fmt(p.mean,2);
  $('highYears').textContent=p.highYears.join(', ');$('lowYears').textContent=p.lowYears.join(', ');
  $('sample').textContent=p.n+' havaintoa vuosilta 1963–2025';
  $('actualNote').textContent=p.actual==null?'Mittaus puuttuu':fmt(p.actual-p.mean,2)+' suhteessa historiaan';
  $('detail').textContent='Päivän alin '+fmt(r.min)+' · ylin '+fmt(r.max)+(r.rain==null?' · sade ei saatavilla':' · sade '+(r.rain<0?'ei sadetta':r.rain.toLocaleString('fi-FI')+' mm'));
  $('prev').disabled=day<=start;$('next').disabled=day>=latest;
  setPoints();
}
function setPoints(){
  let lo,hi=day;
  if(range==='all'){lo=start;hi=latest;}
  else if(range==='year'){lo=day.slice(0,4)+'-01-01';hi=Math.min(Date.parse(latest),Date.parse(day.slice(0,4)+'-12-31'))===Date.parse(latest)?latest:day.slice(0,4)+'-12-31';}
  else if(range==='month'){lo=day.slice(0,7)+'-01';const end=parse(lo);end.setUTCMonth(end.getUTCMonth()+1);end.setUTCDate(0);hi=iso(end)<latest?iso(end):latest;}
  else{lo=add(day,1-Number(range));if(lo<start)lo=start}
  points=[];for(let s=lo;s<=hi;s=add(s,1))points.push(point(s));
  $('rangeLabel').textContent=pretty(lo)+' – '+pretty(hi)+' · '+points.length+' päivää';
  const tbody=$('table');tbody.replaceChildren();
  for(const p of points){const tr=document.createElement('tr');if(p.date===day)tr.className='selected';for(const val of [pretty(p.date),fmt(p.actual),fmt(p.high)+' ('+p.highYears.join(', ')+')',fmt(p.mean,2),fmt(p.low)+' ('+p.lowYears.join(', ')+')']){const td=document.createElement('td');td.textContent=val;tr.append(td)}tbody.append(tr)}
  hover=null;$('tooltip').hidden=true;draw();
}
function draw(){
 const canvas=$('chart'),rect=canvas.getBoundingClientRect();if(!rect.width||!points.length)return;
 const w=rect.width,h=rect.height,dpr=devicePixelRatio||1;canvas.width=Math.round(w*dpr);canvas.height=Math.round(h*dpr);const c=canvas.getContext('2d');c.scale(dpr,dpr);
 const left=45,right=w-15,top=22,bottom=h-38;
 const low=Math.floor(Math.min(...points.flatMap(p=>[p.low,p.actual??p.low]))/10)*10-5,high=Math.ceil(Math.max(...points.flatMap(p=>[p.high,p.actual??p.high]))/10)*10+5;
 const x=i=>points.length===1?(left+right)/2:left+i*(right-left)/(points.length-1),y=t=>top+(high-t)*(bottom-top)/(high-low);
 layout={left,right,top,bottom,x,y};
 c.font='11px system-ui';c.fillStyle='#60706e';c.textAlign='right';c.textBaseline='middle';
 for(let t=Math.ceil(low/10)*10;t<=high;t+=10){c.strokeStyle=t===0?'#99aaa4':'#e2e8e1';c.lineWidth=1;c.beginPath();c.moveTo(left,y(t));c.lineTo(right,y(t));c.stroke();c.fillText(t+'°',left-8,y(t))}
 // Shade the calendar-day historic interval.
 c.beginPath();points.forEach((p,i)=>i?c.lineTo(x(i),y(p.high)):c.moveTo(x(i),y(p.high)));for(let i=points.length-1;i>=0;i--)c.lineTo(x(i),y(points[i].low));c.closePath();c.fillStyle='#eaf0ec';c.fill();
 for(const [key,color] of defs){c.strokeStyle=color;c.lineWidth=key==='actual'?2.8:1.5;c.setLineDash(key==='mean'?[5,4]:[]);c.beginPath();let begun=false;points.forEach((p,i)=>{if(p[key]==null){begun=false;return}if(begun)c.lineTo(x(i),y(p[key]));else{c.moveTo(x(i),y(p[key]));begun=true}});c.stroke();c.setLineDash([]);if(points.length<=45)points.forEach((p,i)=>{if(p[key]!=null){c.fillStyle=color;c.beginPath();c.arc(x(i),y(p[key]),key==='actual'?3:2,0,Math.PI*2);c.fill()}})}
 // Labels only at a readable density; all years remain available in the tooltip.
 if($('years').checked){const stride=Math.max(1,Math.ceil(points.length/Math.max(1,Math.floor((right-left)/73))));c.font='10px system-ui';c.textAlign='center';points.forEach((p,i)=>{if(i%stride!==0&&p.date!==day)return;const xx=x(i);c.fillStyle='#ac4c29';c.fillText(p.highYears.join('/'),xx,y(p.high)-9);c.fillStyle='#316baa';c.fillText(p.lowYears.join('/'),xx,y(p.low)+12)})}
 c.textAlign='center';c.textBaseline='top';c.font='11px system-ui';c.fillStyle='#60706e';const ticks=Math.max(1,Math.ceil((points.length-1)/Math.max(1,Math.floor((right-left)/65))));points.forEach((p,i)=>{if(i%ticks===0||i===points.length-1&&points.length%ticks>1){c.fillText(p.date.slice(8)+'.'+p.date.slice(5,7)+'.',Math.max(25,Math.min(w-25,x(i))),bottom+12)}});
 const selected=hover??points.findIndex(p=>p.date===day);if(selected>=0){c.strokeStyle='#6b8a80';c.lineWidth=1;c.setLineDash([3,3]);c.beginPath();c.moveTo(x(selected),top);c.lineTo(x(selected),bottom);c.stroke();c.setLineDash([])}
}
function chooseHover(event,commit=false){if(!layout||!points.length)return;const rect=$('chart').getBoundingClientRect();const index=Math.max(0,Math.min(points.length-1,Math.round((event.clientX-rect.left-layout.left)/(layout.right-layout.left)*(points.length-1))));if(commit){$('day').value=points[index].date;show();return}hover=index;const p=points[index],tip=$('tooltip');tip.replaceChildren();const b=document.createElement('b');b.textContent=pretty(p.date);tip.append(b);for(const line of ['Mitattu '+fmt(p.actual),'Lämpimin '+fmt(p.high)+' · '+p.highYears.join(', '),'Keskiarvo '+fmt(p.mean,2),'Kylmin '+fmt(p.low)+' · '+p.lowYears.join(', ')]){const s=document.createElement('span');s.textContent=line;tip.append(s)}tip.hidden=false;tip.style.left=Math.max(0,Math.min(rect.width-tip.offsetWidth,layout.x(index)+10))+'px';tip.style.top='12px';draw()}
let refreshBusy=false,recordSignature='',lastChecked='';
async function getJSON(url){
 const r=await fetch(url,{cache:'no-store'});if(!r.ok)throw Error('HTTP '+r.status);return r.json();
}
async function refresh(){
 if(refreshBusy)return;refreshBusy=true;
 try{
  if(!baseline)baseline=await getJSON('data/baseline.json');
  const d=await getJSON('data/observations.json');
  const next=Object.keys(d.observations).filter(k=>d.observations[k].mean!=null).sort().at(-1);
  if(!next)throw Error('Ei mittauksia');
  const signature=JSON.stringify(d.observations);
  const selected=$('day').value;
  const followLatest=!latest||selected===latest||!selected;
  const changed=signature!==recordSignature||next!==latest;
  records=d.observations;latest=next;recordSignature=signature;lastChecked=d.last_checked;
  $('day').max=latest;
  if(followLatest||selected>latest)$('day').value=latest;
  $('status').textContent='Viimeisin havainto '+pretty(latest)+' · tarkistettu '+pretty(lastChecked);
  if(changed)show();
 }catch(e){
  $('status').textContent=latest?'Viimeisin havainto '+pretty(latest)+' · viimeisin tarkistus '+pretty(lastChecked)+' · uusi tarkistus epäonnistui':'Aineistoa ei saatu ladattua. Yritetään uudelleen.';
  console.error(e);
 }finally{refreshBusy=false}
}
document.addEventListener('visibilitychange',()=>{if(!document.hidden)refresh()});
window.addEventListener('focus',refresh);
setInterval(()=>{if(!document.hidden)refresh()},5*60*1000);
$('day').addEventListener('change',()=>baseline&&show());$('prev').onclick=()=>{$('day').value=add(day,-1);show()};$('next').onclick=()=>{$('day').value=add(day,1);show()};$('latest').onclick=()=>{$('day').value=latest;show()};$('years').onchange=draw;
for(const btn of document.querySelectorAll('[data-range]'))btn.onclick=()=>{range=btn.dataset.range;document.querySelectorAll('[data-range]').forEach(x=>x.classList.toggle('active',x===btn));if(baseline)setPoints()};
$('chart').addEventListener('pointermove',e=>chooseHover(e));$('chart').addEventListener('pointerleave',()=>{hover=null;$('tooltip').hidden=true;draw()});$('chart').addEventListener('click',e=>chooseHover(e,true));new ResizeObserver(draw).observe($('chart'));refresh();
