import { SignIn } from '@dropins/storefront-auth/containers/SignIn.js';
import { render as authRenderer } from '@dropins/storefront-auth/render.js';
import { getRootPath } from '@dropins/tools/lib/aem/configs.js';
import { checkIsAuthenticated } from '../../scripts/commerce.js';
import { loadLanguages } from '../../scripts/languages.js';
import { isMemberGatewayEnabled, memberSignInHandler } from '../../scripts/member-session.js';
import { getCustomerRoutes } from '../../scripts/customer-routes.js';
import {
  buildAuthCard, getReturnPath, stabilizePasswordInput, syncAriaInvalid, withReturnUrl,
} from '../commerce-login/commerce-login.js';

// Initialize
import '../../scripts/initializers/auth.js';

/**
 * Target of the account confirmation email: /{language}/customer/confirm-account?email=…&key=…
 * The SignIn container reads `email` and `key`, confirms the account, then
 * shows the sign-in form.
 */
export default async function decorate(block) {
  const languages = await loadLanguages();
  const routes = getCustomerRoutes(window.location, languages, getRootPath());
  const memberGateway = isMemberGatewayEnabled();
  const complete = memberSignInHandler(block, getReturnPath(languages));
  if (checkIsAuthenticated()) {
    if (memberGateway) await complete();
    else window.location.href = getReturnPath(languages);
  } else {
    const formContainer = buildAuthCard(block);
    syncAriaInvalid(block);
    stabilizePasswordInput(block);
    await authRenderer.render(SignIn, {
      enableEmailConfirmation: true,
      renderSignUpLink: false,
      routeRedirectOnEmailConfirmationClose: () => withReturnUrl(routes.login, languages),
      ...(memberGateway
        ? { onSuccessCallback: complete }
        : { routeRedirectOnSignIn: () => getReturnPath(languages) }),
    })(formContainer);
  }
}
