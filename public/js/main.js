'use strict';

document.querySelectorAll('[data-password-toggle]').forEach((button) => {
  button.addEventListener('click', () => {
    const input = document.getElementById(button.getAttribute('aria-controls'));
    if (!(input instanceof HTMLInputElement)) return;

    const showPassword = input.type === 'password';
    input.type = showPassword ? 'text' : 'password';
    button.textContent = showPassword ? 'Ẩn' : 'Hiện';
    button.setAttribute('aria-pressed', String(showPassword));
    button.setAttribute(
      'aria-label',
      `${showPassword ? 'Ẩn' : 'Hiện'} ${input.name === 'confirmPassword' ? 'mật khẩu xác nhận' : 'mật khẩu'}`
    );
  });
});

document.addEventListener('submit', (event) => {
  if (!(event.target instanceof HTMLFormElement)) return;
  const message = event.target.dataset.confirm;
  if (message && !window.confirm(message)) event.preventDefault();
});

function showProfileMessage(message, type = 'success') {
  let box = document.querySelector('.profile-toast');
  if (!box) {
    box = document.createElement('div');
    box.className = `profile-toast alert alert-${type} shadow`;
    box.setAttribute('role', 'status');
    document.body.appendChild(box);
  }
  box.className = `profile-toast alert alert-${type} shadow`;
  box.textContent = message;
  clearTimeout(box.timeoutId);
  box.timeoutId = setTimeout(() => box.remove(), 4000);
}

document.addEventListener('submit', async (event) => {
  const form = event.target;
  if (event.defaultPrevented || !(form instanceof HTMLFormElement) ||
      !form.hasAttribute('data-profile-ajax')) return;

  event.preventDefault();
  const buttons = Array.from(form.querySelectorAll('button'));
  buttons.forEach((button) => { button.disabled = true; });

  try {
    const isMultipart = form.enctype === 'multipart/form-data';
    const response = await fetch(form.action, {
      method: 'POST',
      headers: {
        'X-Requested-With': 'XMLHttpRequest',
        'Accept': 'application/json'
      },
      body: isMultipart ? new FormData(form) : new URLSearchParams(new FormData(form))
    });

    let payload = null;
    try {
      payload = await response.json();
    } catch {}

    if (!response.ok || !payload?.ok) {
      throw new Error(payload?.message || 'Không thể cập nhật tài khoản.');
    }

    showProfileMessage(payload.message || form.dataset.profileAjax);
    if (payload.action === 'password') form.reset();
    if (payload.action === 'avatar' && payload.avatarUrl) {
      document.querySelectorAll('.nav-avatar').forEach((image) => {
        if (image.tagName === 'IMG') image.src = payload.avatarUrl;
      });
      const profileImage = document.querySelector('.col-lg-8 img.rounded-circle');
      if (profileImage) profileImage.src = payload.avatarUrl;
    }
  } catch (error) {
    showProfileMessage(error.message || 'Không thể cập nhật tài khoản.', 'danger');
  } finally {
    buttons.forEach((button) => { button.disabled = false; });
  }
});

const adminSidebarToggle = document.querySelector('.admin-mobile-toggle');
const adminSidebar = document.querySelector('#adminSidebar');
if (adminSidebarToggle && adminSidebar) {
  adminSidebarToggle.addEventListener('click', () => {
    const isOpen = adminSidebar.classList.toggle('open');
    adminSidebarToggle.setAttribute('aria-expanded', String(isOpen));
  });

  document.addEventListener('click', (event) => {
    if (window.innerWidth >= 992 || !adminSidebar.classList.contains('open')) return;
    if (!(event.target instanceof Element)) return;
    if (!adminSidebar.contains(event.target) && !adminSidebarToggle.contains(event.target)) {
      adminSidebar.classList.remove('open');
      adminSidebarToggle.setAttribute('aria-expanded', 'false');
    }
  });
}

const homeCarousel = document.querySelector('[data-home-carousel]');
if (homeCarousel) {
  const slides = Array.from(homeCarousel.querySelectorAll('[data-hero-slide]'));
  const dots = Array.from(homeCarousel.querySelectorAll('[data-hero-dot]'));
  let currentIndex = 0;
  let carouselTimer;

  function showSlide(index) {
    if (!slides.length) return;
    currentIndex = (index + slides.length) % slides.length;
    slides.forEach((slide, slideIndex) => {
      slide.classList.toggle('active', slideIndex === currentIndex);
    });
    dots.forEach((dot, dotIndex) => {
      dot.classList.toggle('active', dotIndex === currentIndex);
    });
  }

  function startCarousel() {
    clearInterval(carouselTimer);
    if (slides.length > 1) {
      carouselTimer = setInterval(() => showSlide(currentIndex + 1), 5000);
    }
  }

  dots.forEach((dot) => {
    dot.addEventListener('click', () => {
      showSlide(Number(dot.dataset.heroDot));
      startCarousel();
    });
  });

  const previousButton = homeCarousel.querySelector('[data-carousel-prev]');
  const nextButton = homeCarousel.querySelector('[data-carousel-next]');
  previousButton?.addEventListener('click', () => {
    showSlide(currentIndex - 1);
    startCarousel();
  });
  nextButton?.addEventListener('click', () => {
    showSlide(currentIndex + 1);
    startCarousel();
  });

  homeCarousel.addEventListener('mouseenter', () => clearInterval(carouselTimer));
  homeCarousel.addEventListener('mouseleave', startCarousel);
  showSlide(0);
  startCarousel();
}
