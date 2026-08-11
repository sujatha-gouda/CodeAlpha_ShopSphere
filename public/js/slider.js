// Hero slider: cycles through .slide elements inside .slides,
// toggling the .active class your CSS already uses to show/hide them.

(function () {
  const slidesContainer = document.querySelector('.slides');
  if (!slidesContainer) return; // not on this page, nothing to do

  const slides = Array.from(slidesContainer.querySelectorAll('.slide'));
  const prevBtn = document.querySelector('.prev');
  const nextBtn = document.querySelector('.next');

  if (slides.length === 0) return;

  let current = slides.findIndex((s) => s.classList.contains('active'));
  if (current === -1) current = 0;

  function showSlide(index) {
    slides[current].classList.remove('active');
    current = (index + slides.length) % slides.length;
    slides[current].classList.add('active');
  }

  function nextSlide() {
    showSlide(current + 1);
  }

  function prevSlide() {
    showSlide(current - 1);
  }

  if (nextBtn) nextBtn.addEventListener('click', nextSlide);
  if (prevBtn) prevBtn.addEventListener('click', prevSlide);

  // Auto-rotate every 5 seconds, pausing while the user hovers the hero
  let autoplay = setInterval(nextSlide, 5000);

  slidesContainer.addEventListener('mouseenter', () => clearInterval(autoplay));
  slidesContainer.addEventListener('mouseleave', () => {
    autoplay = setInterval(nextSlide, 5000);
  });
})();
