const status = document.querySelector('#status');
const login = document.querySelector('#login');
const panel = document.querySelector('#console');
const page = document.querySelector('#page');
const fields = document.querySelector('#fields');
async function api(url,data) {
  const response=await fetch(url,{method:data?'POST':'GET',headers:data?{'Content-Type':'application/json','X-Admin-Request':'1'}:{},body:data?JSON.stringify(data):undefined});
  const result=await response.json();if(!response.ok)throw Error(result.error||'Request failed');return result;
}
async function load(){
  fields.replaceChildren();status.textContent='Loadingâ€¦';
  const html=await (await fetch(page.value==='index'?'index.html':'manifesto.html')).text();
  const doc=new DOMParser().parseFromString(html,'text/html');
  const saved=await api('/api/content?page='+page.value);
  const values=new Map(saved.map(e=>[e.key,e.value]));
  doc.querySelectorAll('[data-cms]').forEach(element=>{
    const wrap=document.createElement('div');wrap.className='field';
    const label=document.createElement('label');label.textContent=element.tagName+' / '+element.textContent.slice(0,90);
    const input=document.createElement('textarea');input.dataset.key=element.dataset.cms;input.maxLength=10000;input.value=values.get(element.dataset.cms)??element.textContent;
    label.append(input);wrap.append(label);fields.append(wrap);
  });status.textContent='Ready'; await refreshDashboard();
}
login.addEventListener('submit',async e=>{e.preventDefault();try{await api('/api/admin/login',{password:new FormData(login).get('password')});login.reset();login.hidden=true;panel.hidden=false;await load();}catch(err){status.textContent=err.message;}});
page.addEventListener('change',()=>load().catch(e=>status.textContent=e.message));
document.querySelector('#save').addEventListener('click',async e=>{e.target.disabled=true;try{await api('/api/admin/content',{page:page.value,entries:[...fields.querySelectorAll('textarea')].map(t=>({key:t.dataset.key,value:t.value}))});status.textContent='Saved. Open the public page to see your changes.';}catch(err){status.textContent=err.message;}finally{e.target.disabled=false;}});
document.querySelector('#logout').addEventListener('click',async()=>{try{await api('/api/admin/logout',{});location.reload();}catch(e){status.textContent=e.message;}});
api('/api/admin/session').then(()=>{login.hidden=true;panel.hidden=false;return load();}).catch(()=>{status.textContent='Sign in with the password configured on this server.';});

async function refreshDashboard(){
 const data=await api('/api/admin/dashboard');
 renderOverview(data); const stats=document.querySelector('#stats');stats.replaceChildren();
 for(const [name,value] of [['Volunteers',data.volunteers.length],['Photos',data.media.filter(m=>m.kind==='photo').length],['Videos',data.media.filter(m=>m.kind==='video').length],['Confirmed payments',data.payments.filter(p=>p.status==='paid').length]]){
  const card=document.createElement('div');const n=document.createElement('strong');n.textContent=value;const label=document.createElement('span');label.textContent=name;const badge=document.createElement('span');badge.className='metric-icon';badge.textContent=name==='Volunteers'?'V':name==='Photos'?'P':name==='Videos'?'V':'$';card.append(badge,label,n);const foot=document.createElement('small');foot.textContent=name==='Confirmed payments'?'Provider not connected':'Stored on this server';card.append(foot);stats.append(card);
 }
 for(const [target,rows,columns] of [['volunteer-list',data.volunteers,['name','phone','ward','help','consent_at','status']],['payment-list',data.payments,['purpose','amount','status','reference','created_at']]]){
  const container=document.getElementById(target);container.replaceChildren();
  if(!rows.length){container.textContent='No records yet.';continue;}
  const table=document.createElement('table');const head=table.createTHead().insertRow();columns.forEach(c=>{const th=document.createElement('th');th.textContent=c.replaceAll('_',' ');head.append(th);});
  for(const row of rows){const tr=table.insertRow();for(const key of columns){const td=tr.insertCell();if(target==='volunteer-list'&&key==='status'){const select=document.createElement('select');for(const value of ['New','Contacted','Confirmed']){const option=new Option(value,value);option.selected=row.status===value;select.add(option);}select.onchange=()=>api('/api/admin/volunteers/status',{id:row.id,status:select.value}).catch(e=>status.textContent=e.message);td.append(select);}else td.textContent=row[key]??'—';}}
  container.append(table);
 }
 const list=document.querySelector('#media-list');list.replaceChildren();
 for(const item of data.media){const card=document.createElement('div');card.className='media-card';const title=document.createElement('h3');title.textContent=item.title;card.append(title);const a=document.createElement('a');a.href=item.url;a.target='_blank';a.rel='noopener noreferrer';a.textContent=item.kind==='photo'?'View photo':'Open video';card.append(a);const remove=document.createElement('button');remove.textContent='Remove';remove.onclick=async()=>{try{await api('/api/admin/media/delete',{id:item.id});await refreshDashboard();}catch(e){status.textContent=e.message;}};card.append(remove);list.append(card);}
}
document.querySelectorAll('[data-tab]').forEach(button=>button.onclick=()=>{document.querySelectorAll('[id^="tab-"]').forEach(el=>el.hidden=el.id!=='tab-'+button.dataset.tab);document.querySelectorAll('[data-tab]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.tab===button.dataset.tab)));refreshDashboard().catch(e=>status.textContent=e.message);});
document.querySelector('#media-form').onsubmit=async event=>{
 event.preventDefault();const form=event.currentTarget,values=new FormData(form),file=values.get('image');
 try{const payload={title:values.get('title'),kind:values.get('kind'),url:values.get('url')};
 if(file.size){if(file.size>5000000||payload.kind!=='photo')throw Error('Upload a photo up to 5 MB, or use a video URL.');payload.image=await new Promise((resolve,reject)=>{const reader=new FileReader();reader.onload=()=>resolve(reader.result);reader.onerror=reject;reader.readAsDataURL(file);});}
 await api('/api/admin/media',payload);form.reset();await refreshDashboard();status.textContent='Media published on this server.';}catch(e){status.textContent=e.message;}
};

function renderOverview(data){
 const now=new Date(),days=Array.from({length:14},(_,i)=>{const d=new Date(now);d.setUTCDate(d.getUTCDate()-13+i);return d.toISOString().slice(0,10);});
 const counts=days.map(day=>data.volunteers.filter(v=>v.consent_at.startsWith(day)).length),max=Math.max(1,...counts);
 document.querySelector('#activity-total').textContent=counts.reduce((a,b)=>a+b,0)+' submissions in the last 14 days';
 const chart=document.querySelector('#activity-chart');chart.replaceChildren();
 const ns='http://www.w3.org/2000/svg',svg=document.createElementNS(ns,'svg');svg.setAttribute('viewBox','0 0 640 190');svg.setAttribute('role','img');svg.setAttribute('aria-label',counts.map((n,i)=>days[i]+': '+n+' volunteers').join('; '));
 for(let i=0;i<4;i++){const line=document.createElementNS(ns,'line');line.setAttribute('x1','30');line.setAttribute('x2','620');line.setAttribute('y1',20+i*45);line.setAttribute('y2',20+i*45);line.setAttribute('stroke','#e7edf3');svg.append(line);}
 const points=counts.map((n,i)=>(30+i*590/13)+','+(155-n/max*125)).join(' ');
 const area=document.createElementNS(ns,'polygon');area.setAttribute('points','30,155 '+points+' 620,155');area.setAttribute('fill','#e7f5ee');svg.append(area);
 const line=document.createElementNS(ns,'polyline');line.setAttribute('points',points);line.setAttribute('fill','none');line.setAttribute('stroke','#168663');line.setAttribute('stroke-width','2');svg.append(line);chart.append(svg);
 const dates=document.createElement('div');dates.className='chart-dates';dates.textContent=days[0]+' — '+days[13];chart.append(dates);
 function bars(target,rows){const wrap=document.querySelector(target);wrap.replaceChildren();for(const [label,count,color] of rows){const row=document.createElement('div');row.className='breakdown-row';const title=document.createElement('div');title.textContent=label+' — '+count;const track=document.createElement('div');track.className='bar-track';const bar=document.createElement('div');bar.style.width=(count/Math.max(1,...rows.map(r=>r[1]))*100)+'%';bar.style.backgroundColor=color;track.append(bar);row.append(title,track);wrap.append(row);}}
 bars('#status-breakdown',['New','Contacted','Confirmed'].map((label,i)=>[label,data.volunteers.filter(v=>v.status===label).length,['#5579ed','#dba343','#168663'][i]]));
 bars('#media-breakdown',[['Photos',data.media.filter(m=>m.kind==='photo').length,'#5579ed'],['Videos',data.media.filter(m=>m.kind==='video').length,'#168663']]);
 const recent=document.querySelector('#recent-volunteers');recent.replaceChildren();if(!data.volunteers.length){recent.textContent='No submissions yet.';}for(const v of data.volunteers.slice(0,5)){const row=document.createElement('div');row.className='recent-row';const name=document.createElement('strong');name.textContent=v.name;const detail=document.createElement('span');detail.textContent=v.ward+' / '+v.status;row.append(name,detail);recent.append(row);}
}
document.querySelector('#refresh-dashboard').onclick=()=>refreshDashboard().catch(e=>status.textContent=e.message);

document.querySelector('#dashboard-search').addEventListener('input',event=>{
 const query=event.target.value.toLowerCase().trim();
 document.querySelectorAll('#volunteer-list table tr:not(:first-child),#media-list .media-card').forEach(row=>row.hidden=!!query&&!row.textContent.toLowerCase().includes(query));
 if(query)document.querySelectorAll('[id^="tab-"]').forEach(el=>el.hidden=!['tab-volunteers','tab-media'].includes(el.id));
 else document.querySelector('[data-tab="overview"]').click();
});
