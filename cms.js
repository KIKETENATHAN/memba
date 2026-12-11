(async()=>{
  const page=location.pathname.endsWith('manifesto.html')?'manifesto':'index';
  try{
    const response=await fetch('/api/content?page='+page);
    if(!response.ok || !(response.headers.get('content-type')||'').includes('application/json'))return;
    for(const entry of await response.json()){
      const element=[...document.querySelectorAll('[data-cms]')].find(e=>e.dataset.cms===entry.key);
      if(element)element.textContent=entry.value;
    }
  }catch{}
})();

(async()=>{try{const r=await fetch('/api/media');if(!r.ok)return;const items=await r.json();if(!items.length)return;
const section=document.createElement('section');section.className='section';const heading=document.createElement('h2');heading.textContent='Latest photos & videos';section.append(heading);const grid=document.createElement('div');grid.className='journal-grid';
for(const item of items.filter(item=>!item.url.startsWith('assets/memba-studio-'))){const article=document.createElement('article'),a=document.createElement('a');a.href=item.url;a.target='_blank';a.rel='noopener noreferrer';if(item.kind==='photo'){const img=document.createElement('img');img.src=item.url;img.alt=item.title;img.loading='lazy';a.append(img);}else a.textContent='Watch video';const h=document.createElement('h3');h.textContent=item.title;article.append(a,h);grid.append(article);}section.append(grid);document.querySelector('main').append(section);
}catch{}})();

(async()=>{try{const response=await fetch('/api/media/removed');if(!response.ok)return;const removed=await response.json();for(const item of removed){document.querySelectorAll('.portrait-grid a').forEach(a=>{if(a.getAttribute('href')===item.url)a.remove();});}document.dispatchEvent(new Event('portraits-updated'));}catch{}})();
