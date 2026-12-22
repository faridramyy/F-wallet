import {
  cognitoUserPoolsTokenProvider,
  confirmResetPassword,
  confirmSignIn,
  confirmSignUp,
  resendSignUpCode,
  resetPassword,
  signIn,
  signOut,
  signUp,
} from "@aws-amplify/auth/cognito";
import {
  Amplify,
  defaultStorage,
  fetchAuthSession,
  sessionStorage as tabStorage,
} from "@aws-amplify/core";

// Sign-in with AWS Cognito, using the app's own forms (pages/LoginPage.jsx).
// Passwords go straight from the browser to Cognito, never through our API.
// Signing in uses SRP, which proves the password without sending it.
//
// Settings come from frontend/.env (Vite only exposes VITE_ variables):
//   VITE_COGNITO_USER_POOL_ID  e.g. ca-central-1_AbCdEf123
//   VITE_COGNITO_CLIENT_ID     the app client ID (public client, no secret)
const userPoolId = import.meta.env.VITE_COGNITO_USER_POOL_ID;
const userPoolClientId = import.meta.env.VITE_COGNITO_CLIENT_ID;

if (!userPoolId || !userPoolClientId) {
  throw new Error(
    "Missing VITE_COGNITO_USER_POOL_ID or VITE_COGNITO_CLIENT_ID in frontend/.env. Restart the dev server after editing it.",
  );
}

const authConfig = { Cognito: { userPoolId, userPoolClientId } };

cognitoUserPoolsTokenProvider.setAuthConfig(authConfig);
Amplify.configure(
  { Auth: authConfig },
  { Auth: { tokenProvider: cognitoUserPoolsTokenProvider } },
);

// "Remember me" decides where Cognito's tokens are kept:
//   on   localStorage: signed in until sign-out, or until the refresh token
//        expires or is revoked (its lifetime is set on the app client)
//   off  sessionStorage: signed in until this tab is closed
// The marker lets a reload of an unremembered tab find its session again.
const TAB_ONLY_KEY = "f-wallet-tab-session";

const storeTokensInTab = (tabOnly) =>
  cognitoUserPoolsTokenProvider.setKeyValueStorage(
    tabOnly ? tabStorage : defaultStorage,
  );

storeTokensInTab(window.sessionStorage.getItem(TAB_ONLY_KEY) !== null);

function setRemembered(remember) {
  if (remember) window.sessionStorage.removeItem(TAB_ONLY_KEY);
  else window.sessionStorage.setItem(TAB_ONLY_KEY, "1");

  storeTokensInTab(!remember);
}

// Tokens left behind by the previous, hosted sign-in.
Object.keys(window.localStorage)
  .filter((key) => key.startsWith("oidc."))
  .forEach((key) => window.localStorage.removeItem(key));

// The signed-in user with valid tokens, or null. Expired tokens are renewed
// first; that throws (and keeps the session) when Cognito can't be reached.
export async function loadUser({ forceRefresh = false } = {}) {
  const { tokens } = await fetchAuthSession({ forceRefresh });

  if (!tokens?.accessToken || !tokens.idToken) return null;

  return {
    access_token: tokens.accessToken.toString(),
    id_token: tokens.idToken.toString(),
    profile: tokens.idToken.payload,
  };
}

// The sign-in calls return Cognito's next step: "DONE" when signed in.
export async function startSignIn({ email, password, remember }) {
  setRemembered(remember);

  const { nextStep } = await signIn({ username: email, password });
  return nextStep.signInStep;
}

export async function answerSignInCode(code) {
  const { nextStep } = await confirmSignIn({ challengeResponse: code });
  return nextStep.signInStep;
}

// True when the new account must be confirmed with an emailed code.
export async function createAccount({ email, password }) {
  const { nextStep } = await signUp({
    username: email,
    password,
    options: { userAttributes: { email } },
  });
  return nextStep.signUpStep === "CONFIRM_SIGN_UP";
}

export const confirmAccount = ({ email, code }) =>
  confirmSignUp({ username: email, confirmationCode: code });

export const resendAccountCode = (email) =>
  resendSignUpCode({ username: email });

// Never says whether the account exists.
export async function sendPasswordCode(email) {
  try {
    await resetPassword({ username: email });
  } catch (error) {
    if (error.name !== "UserNotFoundException") throw error;
  }
}

export const saveNewPassword = ({ email, code, password }) =>
  confirmResetPassword({
    username: email,
    confirmationCode: code,
    newPassword: password,
  });

// Revokes the refresh token and forgets the tokens on this device.
export async function endSession() {
  await signOut();
  setRemembered(true);
}

const ERROR_MESSAGES = {
  NotAuthorizedException: "Incorrect email or password.",
  UserNotFoundException: "Incorrect email or password.",
  UsernameExistsException:
    "This email can't be used. If you already have an account, sign in or reset your password.",
  CodeMismatchException: "That code isn't right. Check it and try again.",
  ExpiredCodeException: "That code has expired. Ask for a new one.",
  LimitExceededException: "Too many attempts. Wait a while and try again.",
  TooManyRequestsException: "Too many attempts. Wait a while and try again.",
  TooManyFailedAttemptsException:
    "Too many attempts. Wait a while and try again.",
  NetworkError: "Couldn't reach the server. Check your connection.",
};

// Text that is safe to show for a failed Cognito call.
export function authErrorMessage(error) {
  // Cognito explains which password rule was missed after the colon.
  if (error?.name === "InvalidPasswordException") {
    return error.message.split(": ").at(-1);
  }
  return (
    ERROR_MESSAGES[error?.name] ?? "Something went wrong. Please try again."
  );
}
