'use strict';

let refreshInProgress = false;
let refreshQueued = false;

function showForumMessage(message) {
  let box = document.querySelector('.forum-toast');
  if (!box) {
    box = document.createElement('div');
    box.className = 'forum-toast alert alert-info shadow';
    box.setAttribute('role', 'status');
    document.body.appendChild(box);
  }
  box.textContent = message;
  clearTimeout(box.timeoutId);
  box.timeoutId = setTimeout(() => box.remove(), 4000);
}

async function refreshForumContent() {
  if (refreshInProgress) {
    refreshQueued = true;
    return;
  }

  refreshInProgress = true;
  try {
    const response = await fetch(location.href, { cache: 'no-store' });
    if (response.redirected && new URL(response.url).pathname === '/auth/login') {
      location.href = response.url;
      return;
    }

    if (response.status === 404 && document.querySelector('[data-post]')) {
      document.querySelector('main').textContent = 'Bài viết này không còn hiển thị.';
    } else if (response.ok) {
      const nextPage = new DOMParser().parseFromString(await response.text(), 'text/html');
      document.querySelectorAll('[data-live]').forEach((element) => {
        const freshElement = nextPage.querySelector(`[data-live="${element.dataset.live}"]`);
        if (freshElement && freshElement.innerHTML !== element.innerHTML) {
          element.replaceWith(freshElement);
        }
      });
    } else {
      throw new Error(`Forum refresh failed with status ${response.status}`);
    }
  } catch (error) {
    console.error('[FORUM REALTIME]', error);
    showForumMessage('Không thể cập nhật diễn đàn lúc này.');
  } finally {
    refreshInProgress = false;
    if (refreshQueued) {
      refreshQueued = false;
      refreshForumContent();
    }
  }
}

document.addEventListener('click', async (event) => {
  if (!(event.target instanceof Element)) return;
  const button = event.target.closest('[data-share]');
  if (!button) return;

  const url = button.dataset.share;
  try {
    if (navigator.share) {
      await navigator.share({ title: button.dataset.title, url });
    } else {
      await navigator.clipboard.writeText(url);
      button.textContent = 'Đã sao chép liên kết';
    }
  } catch (error) {
    if (error.name !== 'AbortError') window.prompt('Sao chép liên kết:', url);
  }
});

document.addEventListener('submit', async (event) => {
  const form = event.target;
  if (event.defaultPrevented || !(form instanceof HTMLFormElement) ||
      !form.hasAttribute('data-ajax')) return;

  event.preventDefault();
  const buttons = Array.from(form.querySelectorAll('button'));
  buttons.forEach((button) => { button.disabled = true; });

  try {
    const response = await fetch(form.action, {
      method: 'POST',
      headers: {
        'X-Requested-With': 'XMLHttpRequest',
        'Accept': 'application/json'
      },
      body: new URLSearchParams(new FormData(form))
    });
    if (response.redirected && new URL(response.url).pathname === '/auth/login') {
      location.href = response.url;
      return;
    }
    if (!response.ok) {
      let message = `Forum action failed with status ${response.status}`;
      try {
        const payload = await response.json();
        if (payload?.message) message = payload.message;
      } catch {}
      throw new Error(message);
    }

    let payload = null;
    try {
      payload = await response.clone().json();
    } catch {}

    if (payload?.action === 'like') {
      const button = form.querySelector('button');
      const icon = button?.querySelector('span');
      if (button) {
        button.classList.toggle('active', Boolean(payload.liked));
        button.title = payload.liked ? 'Bỏ thích' : 'Thích';
      }
      if (icon) icon.textContent = payload.liked ? '♥' : '♡';
      if (button) {
        const count = button.querySelectorAll('span')[1];
        if (count) count.textContent = String(payload.likeCount || 0);
      }
    } else if (payload?.action === 'save') {
      const button = form.querySelector('button');
      const icon = button?.querySelector('span');
      if (button) {
        button.classList.toggle('active', Boolean(payload.saved));
        button.title = payload.saved ? 'Bỏ lưu' : 'Lưu yêu thích';
      }
      if (icon) icon.textContent = payload.saved ? '★' : '☆';
    } else if (payload?.action === 'report') {
      showForumMessage('Đã gửi báo cáo cho quản trị viên.');
      form.reset();
    } else if (payload?.action === 'comment') {
      showForumMessage('Đã đăng bình luận.');
      form.reset();
    } else if (form.dataset.ajax) {
      showForumMessage(form.dataset.ajax);
      form.reset();
    }

    await refreshForumContent();
  } catch (error) {
    console.error('[FORUM ACTION]', error);
    showForumMessage('Không thực hiện được. Vui lòng thử lại.');
  } finally {
    buttons.forEach((button) => { button.disabled = false; });
  }
});

const postElement = document.querySelector('[data-post]');
const listElement = document.querySelector('[data-list]');
const watchTarget = postElement ? postElement.dataset.post : listElement ? 'list' : null;

if (watchTarget && typeof window.io === 'function') {
  const socket = window.io();
  let refreshTimer;
  const scheduleRefresh = () => {
    clearTimeout(refreshTimer);
    refreshTimer = setTimeout(refreshForumContent, 300);
  };

  socket.on('connect', () => {
    socket.emit('watch', watchTarget);
    scheduleRefresh();
  });
  socket.on('forum:changed', scheduleRefresh);
}
