'use strict';

let adminRefreshInProgress = false;
let adminRefreshQueued = false;

function showAdminMessage(message, type = 'success') {
  let box = document.querySelector('.admin-toast');
  if (!box) {
    box = document.createElement('div');
    box.className = `admin-toast alert alert-${type} shadow`;
    box.setAttribute('role', 'status');
    document.body.appendChild(box);
  }
  box.className = `admin-toast alert alert-${type} shadow`;
  box.textContent = message;
  clearTimeout(box.timeoutId);
  box.timeoutId = setTimeout(() => box.remove(), 3500);
}

async function refreshAdminContent() {
  if (adminRefreshInProgress) {
    adminRefreshQueued = true;
    return;
  }
  adminRefreshInProgress = true;
  try {
    const response = await fetch(location.href, { cache: 'no-store' });
    if (!response.ok) throw new Error(`Admin refresh failed: ${response.status}`);
    const nextPage = new DOMParser().parseFromString(await response.text(), 'text/html');
    const currentContent = document.querySelector('.admin-content');
    const nextContent = nextPage.querySelector('.admin-content');
    if (currentContent && nextContent) currentContent.replaceWith(nextContent);
  } finally {
    adminRefreshInProgress = false;
    if (adminRefreshQueued) {
      adminRefreshQueued = false;
      refreshAdminContent();
    }
  }
}

document.addEventListener('submit', async (event) => {
  const form = event.target;
  if (event.defaultPrevented || !(form instanceof HTMLFormElement)) return;
  if (String(form.method).toLowerCase() !== 'post') return;
  if (!form.closest('.admin-content')) return;
  event.preventDefault();

  const buttons = Array.from(form.querySelectorAll('button, select'));
  buttons.forEach((control) => { control.disabled = true; });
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
    if (response.status === 302 || response.status === 301) {
      await refreshAdminContent();
      showAdminMessage('Đã thực hiện thao tác.');
      return;
    }
    if (!response.ok) {
      let message = `Admin action failed: ${response.status}`;
      try {
        const payload = await response.json();
        if (payload?.message) message = payload.message;
      } catch {}
      if ((response.status === 404 || response.status === 409) && form.action.includes('/admin/password-resets/')) {
        try { await refreshAdminContent(); } catch {}
      }
      throw new Error(message);
    }
    let payload = null;
    try {
      payload = await response.clone().json();
    } catch {}

    if (payload?.action === 'status') {
      showAdminMessage(payload.status === 'active' ? 'Đã mở khóa tài khoản.' : 'Đã khóa tài khoản.');
    } else if (payload?.action === 'role') {
      showAdminMessage('Đã cập nhật vai trò tài khoản.');
    } else if (payload?.action === 'update') {
      showAdminMessage(payload.passwordChanged ? 'Đã cập nhật tài khoản và mật khẩu.' : 'Đã cập nhật tài khoản.');
    } else if (payload?.action === 'delete') {
      showAdminMessage('Đã xóa tài khoản vĩnh viễn.');
    } else if (payload?.action === 'reset-stale') {
      showAdminMessage(payload.message, 'warning');
    }
    await refreshAdminContent();
  } catch (error) {
    showAdminMessage(error.message || 'Không thể thực hiện thao tác.', 'danger');
  } finally {
    buttons.forEach((control) => { control.disabled = false; });
  }
});
