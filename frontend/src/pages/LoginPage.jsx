import { useState } from "react";

import { BrandMark } from "../components/Logo";
import { useAuth } from "../components/providers/useAuth";
import { Button } from "../components/ui/button";
import { Field } from "../components/ui/field";
import { Input } from "../components/ui/input";
import {
  answerSignInCode,
  authErrorMessage,
  confirmAccount,
  createAccount,
  resendAccountCode,
  saveNewPassword,
  sendPasswordCode,
  startSignIn,
} from "../lib/auth";

// What each step of the form says and asks for.
const VIEWS = {
  signIn: {
    title: "Welcome back",
    description: "Sign in to access your personal finance dashboard.",
    submit: "Sign in",
    fields: ["email", "password", "remember"],
  },
  signUp: {
    title: "Create your account",
    description: "Start tracking your money with F-Wallet.",
    submit: "Create account",
    fields: ["email", "newPassword", "remember"],
  },
  confirmSignUp: {
    title: "Check your email",
    description: "Enter the code we sent you to confirm your account.",
    submit: "Confirm account",
    fields: ["code"],
  },
  signInCode: {
    title: "One more step",
    description: "Enter your verification code to finish signing in.",
    submit: "Continue",
    fields: ["code"],
  },
  forgot: {
    title: "Reset your password",
    description: "We'll email you a code to choose a new password.",
    submit: "Send code",
    fields: ["email"],
  },
  reset: {
    title: "Choose a new password",
    description:
      "If that email has an account, we've sent it a code. Enter it with your new password.",
    submit: "Save password",
    fields: ["code", "newPassword"],
  },
};

const SIGN_IN_CODE_STEPS = [
  "CONFIRM_SIGN_IN_WITH_SMS_CODE",
  "CONFIRM_SIGN_IN_WITH_TOTP_CODE",
  "CONFIRM_SIGN_IN_WITH_EMAIL_CODE",
];

function LinkButton(props) {
  return (
    <button
      type="button"
      className="font-medium text-foreground underline-offset-4 hover:underline disabled:opacity-50"
      {...props}
    />
  );
}

export default function LoginPage() {
  const { refreshUser } = useAuth();

  const [view, setView] = useState("signIn");
  const [form, setForm] = useState({
    email: "",
    password: "",
    confirmPassword: "",
    code: "",
    remember: false,
  });
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [busy, setBusy] = useState(false);

  const { title, description, submit, fields } = VIEWS[view];
  const email = form.email.trim();

  const bind = (name) => ({
    id: name,
    name,
    value: form[name],
    required: true,
    onChange: (event) =>
      setForm((current) => ({ ...current, [name]: event.target.value })),
  });

  // Passwords and codes never carry over, except to finish a sign-up.
  function goTo(nextView, { keepPassword = false, message = "" } = {}) {
    setView(nextView);
    setError("");
    setNotice(message);
    setForm((current) => ({
      ...current,
      code: "",
      ...(!keepPassword && { password: "", confirmPassword: "" }),
    }));
  }

  async function continueSignIn(step) {
    if (step === "DONE") return refreshUser();

    if (SIGN_IN_CODE_STEPS.includes(step)) return goTo("signInCode");

    if (step === "CONFIRM_SIGN_UP") {
      await resendAccountCode(email);
      return goTo("confirmSignUp", { keepPassword: true });
    }
    if (step === "RESET_PASSWORD") {
      await sendPasswordCode(email);
      return goTo("reset");
    }

    setError("This account needs a sign-in step this app doesn't support.");
  }

  const signInWithForm = async () =>
    continueSignIn(
      await startSignIn({
        email,
        password: form.password,
        remember: form.remember,
      }),
    );

  const actions = {
    signIn: signInWithForm,

    signUp: async () => {
      const needsCode = await createAccount({ email, password: form.password });

      if (needsCode) return goTo("confirmSignUp", { keepPassword: true });
      return signInWithForm();
    },

    confirmSignUp: async () => {
      await confirmAccount({ email, code: form.code.trim() });
      return signInWithForm();
    },

    signInCode: async () =>
      continueSignIn(await answerSignInCode(form.code.trim())),

    forgot: async () => {
      await sendPasswordCode(email);
      goTo("reset");
    },

    reset: async () => {
      await saveNewPassword({
        email,
        code: form.code.trim(),
        password: form.password,
      });
      goTo("signIn", { message: "Password saved. Sign in with it now." });
    },
  };

  async function run(action) {
    setBusy(true);
    setError("");
    setNotice("");

    try {
      await action();
    } catch (actionError) {
      setError(authErrorMessage(actionError));
    } finally {
      setBusy(false);
    }
  }

  function handleSubmit(event) {
    event.preventDefault();

    if (
      fields.includes("newPassword") &&
      form.password !== form.confirmPassword
    ) {
      return setError("The passwords don't match.");
    }

    run(actions[view]);
  }

  function handleResend() {
    run(async () => {
      await (view === "reset"
        ? sendPasswordCode(email)
        : resendAccountCode(email));
      setNotice("We've sent a new code.");
    });
  }

  return (
    <main className="flex min-h-screen items-center justify-center bg-background px-6 py-12 text-foreground">
      <div className="w-full max-w-md">
        {/* Brand */}
        <div className="mb-10 text-center">
          <BrandMark className="mx-auto mb-5 size-16 rounded-2xl dark:p-1" />

          <h1 className="text-3xl font-bold tracking-tight">F-Wallet</h1>

          <p className="mt-2 text-sm text-muted-foreground">
            Your finances, under control.
          </p>
        </div>

        <div className="rounded-2xl border border-border bg-card p-6 text-card-foreground shadow-xl sm:p-8">
          <h2 className="text-2xl font-semibold tracking-tight">{title}</h2>
          <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
            {description}
          </p>

          {/* Keyed, so password managers see a separate form per step. */}
          <form key={view} onSubmit={handleSubmit} className="mt-6 space-y-4">
            {fields.includes("email") && (
              <Field label="Email" htmlFor="email">
                <Input
                  {...bind("email")}
                  type="email"
                  autoComplete="username"
                  autoCapitalize="none"
                  autoFocus
                />
              </Field>
            )}

            {fields.includes("code") && (
              <Field label="Code" htmlFor="code">
                <Input
                  {...bind("code")}
                  inputMode="numeric"
                  autoComplete="one-time-code"
                  autoFocus
                />
              </Field>
            )}

            {fields.includes("password") && (
              <Field label="Password" htmlFor="password">
                <Input
                  {...bind("password")}
                  type="password"
                  autoComplete="current-password"
                />
              </Field>
            )}

            {fields.includes("newPassword") && (
              <>
                <Field
                  label="New password"
                  htmlFor="password"
                  hint="At least 8 characters, with upper and lower case letters, a number and a symbol."
                >
                  <Input
                    {...bind("password")}
                    type="password"
                    minLength={8}
                    autoComplete="new-password"
                  />
                </Field>
                <Field label="Repeat password" htmlFor="confirmPassword">
                  <Input
                    {...bind("confirmPassword")}
                    type="password"
                    autoComplete="new-password"
                  />
                </Field>
              </>
            )}

            {fields.includes("remember") && (
              <label className="flex cursor-pointer items-start gap-3">
                <input
                  type="checkbox"
                  checked={form.remember}
                  onChange={(event) =>
                    setForm((current) => ({
                      ...current,
                      remember: event.target.checked,
                    }))
                  }
                  className="mt-0.5 size-4 accent-primary"
                />
                <span>
                  <span className="block text-sm font-medium">Remember me</span>
                  <span className="mt-1 block text-xs text-muted-foreground">
                    Stay signed in on this device. Leave it off on a shared one.
                  </span>
                </span>
              </label>
            )}

            {error && (
              <p role="alert" className="text-sm text-destructive">
                {error}
              </p>
            )}
            {notice && (
              <p role="status" className="text-sm text-muted-foreground">
                {notice}
              </p>
            )}

            <Button
              type="submit"
              size="lg"
              className="h-12 w-full font-semibold"
              disabled={busy}
            >
              {busy ? "Please wait..." : submit}
            </Button>
          </form>

          <div className="mt-6 flex flex-wrap justify-between gap-3 text-sm text-muted-foreground">
            {view === "signIn" && (
              <>
                <span>
                  New here?{" "}
                  <LinkButton disabled={busy} onClick={() => goTo("signUp")}>
                    Create an account
                  </LinkButton>
                </span>
                <LinkButton disabled={busy} onClick={() => goTo("forgot")}>
                  Forgot password?
                </LinkButton>
              </>
            )}
            {view !== "signIn" && (
              <LinkButton disabled={busy} onClick={() => goTo("signIn")}>
                Back to sign in
              </LinkButton>
            )}
            {(view === "confirmSignUp" || view === "reset") && (
              <LinkButton disabled={busy} onClick={handleResend}>
                Send a new code
              </LinkButton>
            )}
          </div>
        </div>

        {/* Footer */}
        <p className="mt-8 text-center text-xs text-muted-foreground">
          © {new Date().getFullYear()} F-Wallet. All rights reserved.
        </p>
      </div>
    </main>
  );
}
