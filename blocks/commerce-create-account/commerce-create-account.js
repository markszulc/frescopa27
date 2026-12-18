import { SignUp } from '@dropins/storefront-auth/containers/SignUp.js';
import { render as authRenderer } from '@dropins/storefront-auth/render.js';
import { getRootPath } from '@dropins/tools/lib/aem/configs.js';
import {
  checkIsAuthenticated,
  authPrivacyPolicyConsentSlot,
} from '../../scripts/commerce.js';
import { loadLanguages } from '../../scripts/languages.js';
import { getCustomerRoutes } from '../../scripts/customer-routes.js';
import {
  buildAuthCard, getReturnPath, syncAriaInvalid, withReturnUrl,
} from '../commerce-login/commerce-login.js';

// Initialize
import '../../scripts/initializers/auth.js';

export default async function decorate(block) {
  const languages = await loadLanguages();
  const routes = getCustomerRoutes(window.location, languages, getRootPath());
  if (checkIsAuthenticated()) {
    window.location.href = getReturnPath(languages);
  } else {
    const formContainer = buildAuthCard(block);
    syncAriaInvalid(block);
    await authRenderer.render(SignUp, {
      requireRetypePassword: true,
      hideCloseBtnOnEmailConfirmation: true,
      routeSignIn: () => withReturnUrl(routes.login, languages),
      routeRedirectOnEmailConfirmationClose: () => withReturnUrl(routes.login, languages),
      routeRedirectOnSignIn: () => getReturnPath(languages),
      slots: {
        ...authPrivacyPolicyConsentSlot,
      },
    })(formContainer);
  }
}
