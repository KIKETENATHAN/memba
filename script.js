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

const joinForm = document.querySelector('#join-form');
joinForm.addEventListener('submit', event => {
  event.preventDefault();
  if (!joinForm.reportValidity()) return;
  const values = new FormData(joinForm);
  const body = ['Name: ' + values.get('name'), 'Phone: ' + values.get('phone'), 'Ward: ' + values.get('ward'), 'How I would like to help: ' + values.get('help'), 'What should change first: ' + values.get('change'), '', 'I agree that the campaign may contact me using these details.'].join('\n');
  window.location.href = 'mailto:imemba05@gmail.com?subject=' + encodeURIComponent('Join the journey — Memba Ibrahim') + '&body=' + encodeURIComponent(body);
  document.querySelector('#form-status').textContent = 'Your email draft is ready in your email app. Review it and send it to complete your submission. You can also email imemba05@gmail.com directly.';
});
const publicUrl = 'https://kiketenathan.github.io/memba/';
const facebookMessage = 'Our county. Our voice. Our turn. Read what we stand for, then tell us what we have missed. Vihiga Moja, Sauti Moja. #KhuchendeHalala';
document.querySelector('#share-facebook').href = 'https://www.facebook.com/sharer/sharer.php?u=' + encodeURIComponent(publicUrl) + '&quote=' + encodeURIComponent(facebookMessage);
document.querySelector('#share-whatsapp').href = 'https://wa.me/?text=' + encodeURIComponent('Mulembe. See my plan for Vihiga and tell me what your ward needs: ' + publicUrl);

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
