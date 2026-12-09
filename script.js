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
