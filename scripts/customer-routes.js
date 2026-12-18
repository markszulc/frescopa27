import { getLanguage } from './languages.js';

function getCustomerRoot(location, languages, storeRoot) {
  const configuredRoot = storeRoot.replace(/\/$/, '');
  const { prefix } = getLanguage(location.pathname, languages);
  const languageRoot = prefix && location.pathname.split('/')[1] === prefix ? `/${prefix}` : '';
  const matchesStore = configuredRoot && (location.pathname === configuredRoot
    || location.pathname.startsWith(`${configuredRoot}/`));
  return matchesStore && configuredRoot.length > languageRoot.length
    ? configuredRoot : languageRoot;
}

export function getCustomerRoutes(location, languages, storeRoot = '/') {
  const root = getCustomerRoot(location, languages, storeRoot);
  const customer = `${root}/customer`;
  return {
    home: `${root}/`,
    customer,
    login: `${customer}/login`,
    create: `${customer}/create`,
    confirmAccount: `${customer}/confirm-account`,
    account: `${customer}/account`,
    forgotPassword: `${customer}/forgotpassword`,
    orders: `${customer}/orders`,
    orderDetails: `${customer}/order-details`,
    returns: `${customer}/returns`,
    returnDetails: `${customer}/return-details`,
    createReturn: `${customer}/create-return`,
    address: `${customer}/address`,
  };
}

export function isCustomerPage(pathname, languages, storeRoot = '/') {
  const roots = ['', storeRoot.replace(/\/$/, ''), ...languages.map(({ prefix }) => (prefix ? `/${prefix}` : ''))];
  return roots.some((root) => pathname === `${root}/customer`
    || pathname.startsWith(`${root}/customer/`));
}

export function isCustomerAuthPage(pathname, languages, storeRoot = '/') {
  if (!isCustomerPage(pathname, languages, storeRoot)) return false;
  const page = pathname.split('/customer/')[1]?.replace(/\/$/, '');
  return ['login', 'create', 'confirm-account', 'forgotpassword'].includes(page);
}

export function getCustomerReturnPath(location, languages, storeRoot = '/') {
  const raw = new URLSearchParams(location.search).get('returnUrl');
  if (raw) {
    try {
      const url = new URL(raw, location.origin);
      if (url.origin === location.origin
        && !isCustomerAuthPage(url.pathname, languages, storeRoot)) {
        return `${url.pathname}${url.search}${url.hash}`;
      }
    } catch (error) {
      if (!(error instanceof TypeError)) throw error;
    }
    // eslint-disable-next-line no-console
    console.warn('Ignoring an invalid or authentication-page returnUrl.');
  }
  return getCustomerRoutes(location, languages, storeRoot).home;
}

export function withCustomerReturnUrl(path, location, languages, storeRoot = '/') {
  const returnPath = getCustomerReturnPath(location, languages, storeRoot);
  const { home } = getCustomerRoutes(location, languages, storeRoot);
  return returnPath === home ? path : `${path}?returnUrl=${encodeURIComponent(returnPath)}`;
}
