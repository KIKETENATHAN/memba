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

document.querySelector('#save').addEventListener('click',async e=>{e.target.disabled=true;try{await api('/api/admin/content',{page:page.value,entries:[...fields.querySelectorAll('textarea')].map(t=>({key:t.dataset.key,value:t.value}))});unsavedText=false;status.textContent='Saved. Open the public page to see your changes.';}catch(err){status.textContent=err.message;}finally{e.target.disabled=false;}});

document.querySelector('#logout').addEventListener('click',async()=>{try{await api('/api/admin/logout',{});location.reload();}catch(e){status.textContent=e.message;}});

api('/api/admin/session').then(()=>{login.hidden=true;panel.hidden=false;return load();}).catch(()=>{status.textContent='Sign in with the password configured on this server.';});



async function refreshDashboard(){

 const data=await api('/api/admin/dashboard');window.latestDashboard=data;renderMessages(data.messages||[]);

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

 filterPaymentRecords();
 const list=document.querySelector('#media-list');list.replaceChildren();

 for(const item of data.media){const card=document.createElement('div');card.className='media-card';const title=document.createElement('h3');title.textContent=item.title;card.append(title);if(item.kind==='photo'){const image=document.createElement('img');image.src=item.url;image.alt=item.title;image.loading='lazy';card.prepend(image);}const a=document.createElement('a');a.href=item.url;a.target='_blank';a.rel='noopener noreferrer';a.textContent=item.kind==='photo'?'View photo':'Open video';card.append(a);const remove=document.createElement('button');remove.textContent='Remove';remove.onclick=async()=>{if(!confirm('Remove this media item from the website?'))return;try{await api('/api/admin/media/delete',{id:item.id});await refreshDashboard();}catch(e){status.textContent=e.message;}};card.append(remove);list.append(card);}

}

document.querySelectorAll('[data-tab]').forEach(button=>button.onclick=()=>{document.querySelectorAll('[id^="tab-"]').forEach(el=>el.hidden=el.id!=='tab-'+button.dataset.tab);document.querySelectorAll('[data-tab]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.tab===button.dataset.tab)));refreshDashboard().catch(e=>status.textContent=e.message);});

document.querySelector('#media-form').onsubmit=async event=>{

 event.preventDefault();const form=event.currentTarget,values=new FormData(form),file=values.get('image');

 try{const payload={title:values.get('title'),kind:values.get('kind'),url:values.get('url')};

 if(file.size){if(file.size>5000000||payload.kind!=='photo')throw Error('Upload a photo up to 5 MB, or use a video URL.');payload.image=await new Promise((resolve,reject)=>{const reader=new FileReader();reader.onload=()=>resolve(reader.result);reader.onerror=reject;reader.readAsDataURL(file);});}

 await api('/api/admin/media',payload);form.reset();await refreshDashboard();status.textContent='Media published on this server.';}catch(e){status.textContent=e.message;}

};



function renderOverview(data){
 renderFollowUps(data);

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

const workspaceLabels={
 messages:['Messages','Review incoming campaign messages and track replies.'],
 overview:['Campaign analytics','A clear view of your community, content and next steps.'],
 text:['Content','Keep your story and campaign information up to date.'],
 media:['Media','Publish new moments and manage your media library.'],
 volunteers:['Volunteers','Follow up with the people who want to take part.'],
 payments:['Payments','Monitor transaction records when payment processing is connected.']
};
document.querySelectorAll('[data-tab]').forEach(button=>button.addEventListener('click',()=>{
 const [title,description]=workspaceLabels[button.dataset.tab];
 document.querySelector('#workspace-title').textContent=title;
 document.querySelector('#workspace-description').textContent=description;
 document.querySelector('#dashboard-search').value='';
}));
let unsavedText=false;
document.querySelector('#fields').addEventListener('input',()=>{unsavedText=true;status.textContent='You have unsaved text changes.';});

window.addEventListener('beforeunload',event=>{if(unsavedText){event.preventDefault();event.returnValue='';}});

let paymentCategory='all';
function renderMessages(messages){
 const wrap=document.querySelector('#message-list');wrap.replaceChildren();
 if(!messages.length){wrap.textContent='No messages received yet.';return;}
 for(const message of messages){
  const card=document.createElement('article');card.className='media-card';
  const heading=document.createElement('h3');heading.textContent=message.subject||'Campaign message';
  const sender=document.createElement('p');sender.textContent=message.name+' / '+(message.email||message.phone||'No contact details')+' / '+message.created_at;
  const text=document.createElement('p');text.textContent=message.message;
  const select=document.createElement('select');select.setAttribute('aria-label','Message status for '+message.name);
  for(const value of ['Unread','Read','Replied']){const option=new Option(value,value);option.selected=message.status===value;select.add(option);}
  select.onchange=()=>api('/api/admin/messages/status',{id:message.id,status:select.value}).catch(e=>status.textContent=e.message);
  card.append(heading,sender,text,select);wrap.append(card);
 }
}
function filterPaymentRecords(){
 const rows=document.querySelectorAll('#payment-list table tr:not(:first-child)');
 rows.forEach(row=>{
  const purpose=(row.cells[0]?.textContent||'').toLowerCase();
  row.hidden=paymentCategory!=='all'&&!purpose.includes(paymentCategory);
 });
 document.querySelectorAll('[data-payment-category]').forEach(button=>button.setAttribute('aria-pressed',String(button.dataset.paymentCategory===paymentCategory)));
}
document.querySelectorAll('[data-payment-category]').forEach(button=>button.addEventListener('click',async()=>{
 paymentCategory=button.dataset.paymentCategory;
 document.querySelectorAll('[id^="tab-"]').forEach(el=>el.hidden=el.id!=='tab-payments');document.querySelectorAll('[data-tab]').forEach(el=>el.setAttribute('aria-pressed','false'));document.querySelector('#workspace-title').textContent='Payments';document.querySelector('#workspace-description').textContent='Review donations, ticket payments and book pre-orders.';
 try{await refreshDashboard();filterPaymentRecords();}catch(e){status.textContent=e.message;}
}));

const paymentsParent=document.querySelector('.payments-parent');
const paymentSubnav=document.querySelector('#payment-subnav');
paymentsParent.addEventListener('click',()=>{
 const open=paymentsParent.getAttribute('aria-expanded')!=='true';
 paymentsParent.setAttribute('aria-expanded',String(open));
 paymentSubnav.hidden=!open;
});

document.querySelector('#dashboard-date').textContent=new Intl.DateTimeFormat('en-GB',{dateStyle:'long',timeZone:'Africa/Nairobi'}).format(new Date());
document.querySelectorAll('[data-action]').forEach(button=>button.addEventListener('click',()=>document.querySelector('[data-tab="'+button.dataset.action+'"]').click()));
function renderFollowUps(data){
 renderReferenceMetrics(data);
 const wrap=document.querySelector('#follow-up-summary');if(!wrap)return;wrap.replaceChildren();
 const rows=[['New volunteers',data.volunteers.filter(v=>v.status==='New').length,'volunteers','Review submissions'],['Unread messages',(data.messages||[]).filter(m=>m.status==='Unread').length,'messages','Open messages'],['Payment setup','Not connected','payments','Review payment status']];
 for(const [title,value,tab,label] of rows){const card=document.createElement('div');card.className='follow-up-item';const heading=document.createElement('strong');heading.textContent=title;const count=document.createElement('span');count.className='follow-up-count';count.textContent=value;const button=document.createElement('button');button.textContent=label;button.onclick=()=>{const target=document.querySelector('[data-tab="'+tab+'"]');if(target)target.click();else{document.querySelectorAll('[id^="tab-"]').forEach(el=>el.hidden=el.id!=='tab-payments');paymentsParent.setAttribute('aria-expanded','true');paymentSubnav.hidden=false;document.querySelector('#workspace-title').textContent='Payments';}};card.append(heading,count,button);wrap.append(card);}
}

function renderReferenceMetrics(data){
 const wrap=document.querySelector('#reference-metrics');wrap.replaceChildren();
 const total=data.volunteers.length,confirmed=data.volunteers.filter(v=>v.status==='Confirmed').length,contacted=data.volunteers.filter(v=>v.status!=='New').length;
 const rows=[['Total volunteers',total,'Consented submissions',total?100:0,'Records stored'],['Published media',data.media.length,'Photos and video links',data.media.length?100:0,'Available on website'],['Follow-up progress',contacted,'Volunteers contacted',total?Math.round(contacted/total*100):0,'Of recorded volunteers'],['Confirmed volunteers',confirmed,'Ready to take part',total?Math.round(confirmed/total*100):0,'Of recorded volunteers']];
 rows.forEach(([label,value,detail,progress,foot],i)=>{const card=document.createElement('article');card.className='reference-metric metric-'+i;
 const icon=document.createElement('span');icon.className='reference-icon';icon.textContent=['V','M','F','C'][i];
 const n=document.createElement('strong');n.textContent=value;const title=document.createElement('span');title.textContent=label;const sub=document.createElement('small');sub.textContent=detail;
 const track=document.createElement('div');track.className='reference-track';const bar=document.createElement('div');bar.style.width=progress+'%';track.append(bar);track.setAttribute('role','progressbar');track.setAttribute('aria-label',label);track.setAttribute('aria-valuenow',progress);track.setAttribute('aria-valuemin','0');track.setAttribute('aria-valuemax','100');
 const caption=document.createElement('small');caption.textContent=foot+' / '+progress+'%';card.append(icon,n,title,sub,track,caption);wrap.append(card);});
}
