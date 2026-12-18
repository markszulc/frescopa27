import { getCookie } from '@dropins/tools/lib.js';
import { getMetadata } from './aem.js';

export const isMemberGatewayEnabled = () => getMetadata('member-gateway').toLowerCase() === 'on';

async function sessionRequest(method, token) {
  const response = await fetch('/api/member/session', {
    method,
    credentials: 'same-origin',
    cache: 'no-store',
    headers: token ? { Authorization: `Bearer ${token}` } : {},
    signal: AbortSignal.timeout(15000),
  });
  if (!response.ok) {
    throw new Error(`Member session ${method} failed (HTTP ${response.status}).`);
  }
}

export async function establishMemberSession() {
  const token = getCookie('auth_dropin_user_token');
  if (!token) throw new Error('Sign in before establishing a member session.');
  await sessionRequest('POST', token);
}

export async function endMemberSession() {
  await sessionRequest('DELETE');
}

export function showMemberError(container, error, retry) {
  // eslint-disable-next-line no-console
  console.error('Member access failed', error);
  let notice = container.querySelector('.member-access-error');
  if (!notice) {
    notice = document.createElement('div');
    notice.className = 'member-access-error';
    notice.setAttribute('role', 'alert');
    container.prepend(notice);
  }
  notice.textContent = getMetadata('member-error-message') || 'Unable to access the member area. Please retry or contact support.';
  if (retry) {
    const button = document.createElement('button');
    button.type = 'button';
    button.textContent = getMetadata('member-retry-label') || 'Retry';
    button.addEventListener('click', retry);
    notice.append(button);
  }
}

export function memberSignInHandler(container, returnPath) {
  const complete = async () => {
    try {
      await establishMemberSession();
      window.location.assign(returnPath);
    } catch (error) {
      showMemberError(container, error, complete);
    }
  };
  return complete;
}

export function replaceMemberName(root, firstName) {
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
  let node = walker.nextNode();
  while (node) {
    if (!node.parentElement.closest('script, style, textarea, code, pre, [contenteditable]')) {
      node.textContent = node.textContent.replaceAll('{name}', () => firstName);
    }
    node = walker.nextNode();
  }
}

export async function personalizeMemberContent(root) {
  if (!isMemberGatewayEnabled() || !root.textContent.includes('{name}')) return;
  const response = await fetch('/api/member/profile', {
    credentials: 'same-origin',
    cache: 'no-store',
    signal: AbortSignal.timeout(15000),
  });
  if (response.status === 401) {
    replaceMemberName(root, getMetadata('member-guest-name'));
    return;
  }
  if (!response.ok) throw new Error(`Member profile failed (HTTP ${response.status}).`);
  const profile = await response.json();
  if (typeof profile.firstName !== 'string') throw new Error('Invalid member profile response.');
  replaceMemberName(root, profile.firstName);
}
