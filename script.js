const slides = [...document.querySelectorAll('.hero-slide')];
const hero = document.querySelector('.hero');
const labels = ['Portrait / Memba Ibrahim', 'Community / The campaign journey', 'Portrait / Memba Ibrahim'];
const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
let currentSlide = 0;
let timer;
function showSlide(index) {
  currentSlide = (index + slides.length) % slides.length;
  slides.forEach((slide, position) => slide.classList.toggle('active', position === currentSlide));
  document.querySelector('.slide-label').textContent = labels[currentSlide];
}
function schedule() {
  clearInterval(timer);
  if (!reducedMotion.matches && !document.hidden && !hero.contains(document.activeElement)) {
    timer = setInterval(() => showSlide(currentSlide + 1), 6000);
  }
}
function navigate(direction) {
  showSlide(currentSlide + direction);
  schedule();
}
document.querySelector('.slide-prev').addEventListener('click', () => navigate(-1));
document.querySelector('.slide-next').addEventListener('click', () => navigate(1));
hero.addEventListener('keydown', event => {
  if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') {
    event.preventDefault();
    navigate(event.key === 'ArrowLeft' ? -1 : 1);
  }
});
hero.addEventListener('focusin', () => clearInterval(timer));
hero.addEventListener('focusout', event => { if (!hero.contains(event.relatedTarget)) setTimeout(schedule, 0); });
hero.addEventListener('mouseenter', () => clearInterval(timer));
hero.addEventListener('mouseleave', schedule);
document.addEventListener('visibilitychange', schedule);
reducedMotion.addEventListener('change', schedule);
schedule();

const messageCard = document.querySelector('.message-card');
if (messageCard && 'IntersectionObserver' in window && !window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
  const messageObserver = new IntersectionObserver(entries => {
    if (entries.some(entry => entry.isIntersecting)) {
      messageCard.classList.add('message-entering');
      messageObserver.disconnect();
    }
  }, { threshold: 0.15 });
  messageObserver.observe(messageCard);
}

const involvementModal = document.querySelector('#involvement-modal');
const involvementTrigger = document.querySelector('#open-involvement');
involvementTrigger.addEventListener('click', () => involvementModal.showModal());
involvementModal.querySelector('.modal-close').addEventListener('click', () => involvementModal.close());
involvementModal.addEventListener('click', event => {
  const bounds = involvementModal.getBoundingClientRect();
  if (event.target === involvementModal && (event.clientX < bounds.left || event.clientX > bounds.right || event.clientY < bounds.top || event.clientY > bounds.bottom)) involvementModal.close();
});
involvementModal.addEventListener('close', () => involvementTrigger.focus());
const paymentForm = document.querySelector('#stk-form');
const paymentOptions = document.querySelector('.involvement-options');
const phoneInput = document.querySelector('#payment-phone');
const paymentStatus = document.querySelector('#payment-status');
document.querySelectorAll('[data-payment]').forEach(button => {
  button.addEventListener('click', () => {
    paymentOptions.hidden = true;
    paymentForm.hidden = false;
    document.querySelector('#payment-title').textContent = button.dataset.payment;
    paymentStatus.textContent = '';
    phoneInput.focus();
  });
});
document.querySelector('.payment-back').addEventListener('click', () => {
  paymentForm.hidden = true;
  paymentOptions.hidden = false;
  paymentOptions.querySelector('button').focus();
});
phoneInput.addEventListener('input', () => phoneInput.setCustomValidity(''));
paymentForm.addEventListener('submit', event => {
  event.preventDefault();
  let phone = phoneInput.value.replace(/[\s()+-]/g, '');
  if (/^0[17]\d{8}$/.test(phone)) phone = '254' + phone.slice(1);
  if (/^[17]\d{8}$/.test(phone)) phone = '254' + phone;
  if (!/^254[17]\d{8}$/.test(phone)) {
    phoneInput.setCustomValidity('Enter a valid Kenyan M-Pesa number, such as 0712 345 678.');
    phoneInput.reportValidity();
    return;
  }
  paymentStatus.textContent = 'Payments are not connected yet. No STK push has been sent and your number has not been stored.';
});
involvementModal.addEventListener('close', () => {
  paymentForm.reset();
  phoneInput.setCustomValidity('');
  paymentStatus.textContent = '';
  paymentForm.hidden = true;
  paymentOptions.hidden = false;
});

const electionDate = Date.parse('2027-08-10T00:00:00+03:00');
function updateElectionCountdown() {
  const remaining = Math.max(0, Math.floor((electionDate - Date.now()) / 1000));
  const values = { days: Math.floor(remaining / 86400), hours: Math.floor(remaining / 3600) % 24, minutes: Math.floor(remaining / 60) % 60, seconds: remaining % 60 };
  Object.entries(values).forEach(([key, value]) => { document.querySelector('[data-count="' + key + '"]').textContent = String(value).padStart(2, '0'); });
}
updateElectionCountdown();
setInterval(updateElectionCountdown, 1000);
const volunteerModal = document.querySelector('#volunteer-modal');
const volunteerTrigger = document.querySelector('.volunteer-trigger');
volunteerTrigger.addEventListener('click', () => volunteerModal.showModal());
document.querySelector('.volunteer-close').addEventListener('click', () => volunteerModal.close());
volunteerModal.addEventListener('close', () => volunteerTrigger.focus());

document.querySelector('#volunteer-form').addEventListener('submit', async event => {
 event.preventDefault();const form=event.currentTarget;if(!form.reportValidity())return;
 const submit=form.querySelector('[type=submit]');submit.disabled=true;
 try{const values=new FormData(form);const response=await fetch('/api/volunteers',{method:'POST',headers:{'Content-Type':'application/json','X-Admin-Request':'1'},body:JSON.stringify({...Object.fromEntries(values),consent:form.querySelector('[type=checkbox]').checked})});
 if(!response.ok)throw Error('Submission unavailable. Please try again or contact the campaign.');form.reset();document.querySelector('#volunteer-status').textContent='Thank you. Your volunteer details have been received.';
 }catch(e){document.querySelector('#volunteer-status').textContent=e.message;}finally{submit.disabled=false;}
});

const portraitRegion=document.querySelector('.portrait-slideshow');
let portraitIndex=0,portraitTimer,portraitPaused=matchMedia('(prefers-reduced-motion: reduce)').matches;
function displayPortrait(){
 const pictures=[...portraitRegion.querySelectorAll('.portrait-grid a')];
 portraitIndex=(portraitIndex+Math.max(1,pictures.length))%Math.max(1,pictures.length);
 pictures.forEach((a,i)=>a.hidden=i!==portraitIndex);
 document.querySelector('#portrait-position').textContent=pictures.length?(portraitIndex+1)+' / '+pictures.length:'No portraits available';
 portraitRegion.querySelectorAll('button').forEach(b=>b.disabled=pictures.length<2);
}
function portraitSchedule(){clearInterval(portraitTimer);if(!portraitPaused&&!document.hidden)portraitTimer=setInterval(()=>{portraitIndex++;displayPortrait();},5000);}
portraitRegion.querySelector('[data-portrait="previous"]').onclick=()=>{portraitIndex--;displayPortrait();portraitSchedule();};
portraitRegion.querySelector('[data-portrait="next"]').onclick=()=>{portraitIndex++;displayPortrait();portraitSchedule();};
const portraitPause=portraitRegion.querySelector('[data-portrait="pause"]');
portraitPause.textContent=portraitPaused?'Play':'Pause';
portraitPause.onclick=()=>{portraitPaused=!portraitPaused;portraitPause.textContent=portraitPaused?'Play':'Pause';portraitSchedule();};
portraitRegion.addEventListener('focusin',()=>clearInterval(portraitTimer));
portraitRegion.addEventListener('focusout',e=>{if(!portraitRegion.contains(e.relatedTarget))portraitSchedule();});
document.addEventListener('visibilitychange',portraitSchedule);
document.addEventListener('portraits-updated',()=>{portraitIndex=0;displayPortrait();});
displayPortrait();portraitSchedule();
