
import { useState } from "react";
import { supabase } from "./lib/supabase";

export default function Auth({
  onClose,
  initialMode = "login",
  onPasswordUpdated,
}) {
  const [mode, setMode] = useState(initialMode);

  const [form, setForm] = useState({
    name: "",
    phone: "",
    email: "",
    password: "",
    confirmPassword: "",
  });

  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);

  function handleChange(event) {
    const { name, value } = event.target;

    setForm((previous) => ({
      ...previous,
      [name]: value,
    }));

    setMessage("");
    setError("");
  }

  function switchMode(nextMode) {
    setMode(nextMode);
    setMessage("");
    setError("");
    setShowPassword(false);
    setShowConfirmPassword(false);
  }

  async function handleSubmit(event) {
    event.preventDefault();

    setMessage("");
    setError("");
    setLoading(true);

    try {
      // CUSTOMER REGISTRATION
      if (mode === "register") {
        if (!form.name.trim()) {
          throw new Error("Enter your full name.");
        }

        if (!/^[0-9]{10}$/.test(form.phone.trim())) {
          throw new Error("Enter a valid 10-digit phone number.");
        }

        if (form.password.length < 8) {
          throw new Error("Password must contain at least 8 characters.");
        }

        if (form.password !== form.confirmPassword) {
          throw new Error("Passwords do not match.");
        }

        const { data, error: signupError } =
          await supabase.auth.signUp({
            email: form.email.trim().toLowerCase(),
            password: form.password,
            options: {
              emailRedirectTo: window.location.origin,
              data: {
                full_name: form.name.trim(),
                phone: form.phone.trim(),
              },
            },
          });

        if (signupError) throw signupError;

        if (data.session) {
          setMessage("Your account has been created successfully!");

          if (onClose) onClose();
          return;
        }

        setMode("confirmation");
        setMessage(
          "A confirmation email has been requested. Open the link in your email to confirm your account. You can then sign in."
        );

        return;
      }

      // CUSTOMER LOGIN
      if (mode === "login") {
        const { error: loginError } =
          await supabase.auth.signInWithPassword({
            email: form.email.trim().toLowerCase(),
            password: form.password,
          });

        if (loginError) throw loginError;

        setMessage("Login successful!");

        if (onClose) onClose();
        return;
      }

      // REQUEST PASSWORD RECOVERY EMAIL
      if (mode === "forgot") {
        if (!form.email.trim()) {
          throw new Error("Enter your registered email address.");
        }

        const { error: resetError } =
          await supabase.auth.resetPasswordForEmail(
            form.email.trim().toLowerCase(),
            {
              redirectTo: window.location.origin,
            }
          );

        if (resetError) throw resetError;

        setMessage(
          "If an account exists for this email, a recovery link has been sent. Check your inbox."
        );

        return;
      }

      // SAVE THE NEW PASSWORD
      if (mode === "recovery") {
        if (form.password.length < 8) {
          throw new Error("New password must contain at least 8 characters.");
        }

        if (form.password !== form.confirmPassword) {
          throw new Error("New passwords do not match.");
        }

        const { error: updateError } =
          await supabase.auth.updateUser({
            password: form.password,
          });

        if (updateError) throw updateError;

        setForm((previous) => ({
          ...previous,
          password: "",
          confirmPassword: "",
        }));

        setMessage("Your password has been changed successfully.");

        if (onPasswordUpdated) {
          onPasswordUpdated();
        }

        return;
      }
    } catch (err) {
      console.error("Authentication error:", err);
      setError(err.message || "Something went wrong. Please try again.");
    } finally {
      setLoading(false);
    }
  }

  // RESEND CONFIRMATION EMAIL
  async function resendConfirmation() {
    setMessage("");
    setError("");
    setLoading(true);

    try {
      const { error: resendError } =
        await supabase.auth.resend({
          type: "signup",
          email: form.email.trim().toLowerCase(),
          options: {
            emailRedirectTo: window.location.origin,
          },
        });

      if (resendError) throw resendError;

      setMessage("A confirmation email has been requested again.");
    } catch (err) {
      console.error("Resend confirmation error:", err);
      setError(err.message || "Unable to resend confirmation email.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="auth-overlay">
      <div className="auth-card">
        {onClose && mode !== "recovery" && (
          <button
            type="button"
            className="auth-close"
            onClick={onClose}
            aria-label="Close authentication"
          >
            ×
          </button>
        )}

        <div className="auth-brand">BH COLLECTIONS</div>

        <h2>
          {mode === "login" && "Welcome Back"}
          {mode === "register" && "Create Your Account"}
          {mode === "confirmation" && "Confirm Your Email"}
          {mode === "forgot" && "Reset Password"}
          {mode === "recovery" && "Create New Password"}
        </h2>

        <p className="auth-subtitle">
          {mode === "login" &&
            "Sign in to continue your experience."}

          {mode === "register" &&
            "Join us for a beautiful stitching experience."}

          {mode === "confirmation" &&
            "Check your inbox for your account confirmation link."}

          {mode === "forgot" &&
            "Enter your email address to request a password recovery email."}

          {mode === "recovery" &&
            "Choose a new password for your BH COLLECTIONS account."}
        </p>

        <form onSubmit={handleSubmit}>
          {mode === "register" && (
            <>
              <label htmlFor="auth-name">Full Name</label>
              <input
                id="auth-name"
                type="text"
                name="name"
                placeholder="Enter your full name"
                value={form.name}
                onChange={handleChange}
                autoComplete="name"
                required
              />

              <label htmlFor="auth-phone">Phone Number</label>
              <input
                id="auth-phone"
                type="tel"
                name="phone"
                placeholder="Enter your 10-digit phone number"
                value={form.phone}
                onChange={handleChange}
                autoComplete="tel"
                pattern="[0-9]{10}"
                maxLength={10}
                required
              />
            </>
          )}

          {(mode === "login" ||
            mode === "register" ||
            mode === "forgot" ||
            mode === "confirmation") && (
            <>
              <label htmlFor="auth-email">Email Address</label>
              <input
                id="auth-email"
                type="email"
                name="email"
                placeholder="Enter your email address"
                value={form.email}
                onChange={handleChange}
                autoComplete="email"
                required
                disabled={mode === "confirmation"}
              />
            </>
          )}

          {(mode === "login" ||
            mode === "register" ||
            mode === "recovery") && (
            <>
              <label htmlFor="auth-password">
                {mode === "recovery" ? "New Password" : "Password"}
              </label>

              <div className="auth-password-field">
                <input
                  id="auth-password"
                  type={showPassword ? "text" : "password"}
                  name="password"
                  placeholder={
                    mode === "recovery"
                      ? "Enter your new password"
                      : "Enter your password"
                  }
                  value={form.password}
                  onChange={handleChange}
                  autoComplete={
                    mode === "login"
                      ? "current-password"
                      : "new-password"
                  }
                  minLength={8}
                  required
                />

                <button
                  type="button"
                  className="auth-password-toggle"
                  onClick={() => setShowPassword((visible) => !visible)}
                  aria-label={showPassword ? "Hide password" : "Show password"}
                  aria-pressed={showPassword}
                  title={showPassword ? "Hide password" : "Show password"}
                >
                  {showPassword ? "🙈" : "👁"}
                </button>
              </div>
            </>
          )}

          {(mode === "register" || mode === "recovery") && (
            <>
              <label htmlFor="auth-confirm-password">
                {mode === "recovery"
                  ? "Confirm New Password"
                  : "Confirm Password"}
              </label>

              <div className="auth-password-field">
                <input
                  id="auth-confirm-password"
                  type={showConfirmPassword ? "text" : "password"}
                  name="confirmPassword"
                  placeholder={
                    mode === "recovery"
                      ? "Confirm your new password"
                      : "Confirm your password"
                  }
                  value={form.confirmPassword}
                  onChange={handleChange}
                  autoComplete="new-password"
                  minLength={8}
                  required
                />

                <button
                  type="button"
                  className="auth-password-toggle"
                  onClick={() =>
                    setShowConfirmPassword((visible) => !visible)
                  }
                  aria-label={
                    showConfirmPassword
                      ? "Hide confirm password"
                      : "Show confirm password"
                  }
                  aria-pressed={showConfirmPassword}
                  title={
                    showConfirmPassword
                      ? "Hide confirm password"
                      : "Show confirm password"
                  }
                >
                  {showConfirmPassword ? "🙈" : "👁"}
                </button>
              </div>
            </>
          )}

          {mode === "login" && (
            <button
              type="button"
              className="auth-forgot"
              onClick={() => switchMode("forgot")}
            >
              Forgot Password?
            </button>
          )}

          {mode === "confirmation" && (
            <button
              type="button"
              className="auth-forgot"
              onClick={resendConfirmation}
              disabled={loading}
            >
              Resend Confirmation Email
            </button>
          )}

          {mode !== "confirmation" && (
            <button
              type="submit"
              className="auth-submit"
              disabled={loading}
            >
              {loading
                ? "Please wait..."
                : mode === "login"
                  ? "Sign In"
                  : mode === "register"
                    ? "Create Account"
                    : mode === "forgot"
                      ? "Send Recovery Email"
                      : "Update Password"}
            </button>
          )}

          {error && (
            <p
              className="auth-message"
              role="alert"
              style={{ color: "#a12626" }}
            >
              {error}
            </p>
          )}

          {message && (
            <p className="auth-message" role="status">
              {message}
            </p>
          )}
        </form>

        <div className="auth-switch">
          {mode === "login" && (
            <>
              Don't have an account?{" "}
              <button
                type="button"
                onClick={() => switchMode("register")}
              >
                Register
              </button>
            </>
          )}

          {mode === "register" && (
            <>
              Already have an account?{" "}
              <button
                type="button"
                onClick={() => switchMode("login")}
              >
                Sign In
              </button>
            </>
          )}

          {(mode === "confirmation" || mode === "forgot") && (
            <button
              type="button"
              onClick={() => switchMode("login")}
            >
              Back to Sign In
            </button>
          )}

          {mode === "recovery" && (
            <p className="auth-otp-note">
              Use at least 8 characters for your new password.
            </p>
          )}
        </div>

        {mode === "register" && (
          <p className="auth-otp-note">
            Your email must be confirmed before you can sign in.
            Your phone number is collected for shop communication only.
            No phone OTP is required.
          </p>
        )}
      </div>
    </div>
  );
}
