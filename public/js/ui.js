// Small shared UI helpers: toast notifications + wishlist heart toggle.
// Exposes window.showToast(message) so other pages/scripts can use it.

function showToast(message) {
  const toast = document.getElementById('toast');
  if (!toast) return;

  toast.textContent = message;
  toast.classList.add('show');

  clearTimeout(showToast._timer);
  showToast._timer = setTimeout(() => {
    toast.classList.remove('show');
  }, 2500);
}
window.showToast = showToast;

// Wishlist heart buttons are rendered dynamically inside product cards
// (see main.js), so we listen on the container instead of individual
// buttons that may not exist yet when this script first runs.
document.addEventListener('click', (e) => {
  const heart = e.target.closest('.wishlist');
  if (!heart) return;

  e.preventDefault(); // don't follow the parent product-card link
  heart.classList.toggle('active');

  showToast(
    heart.classList.contains('active') ? 'Added to wishlist' : 'Removed from wishlist'
  );
});
