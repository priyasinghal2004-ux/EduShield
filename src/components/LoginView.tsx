import { useEffect, useState, type FormEvent } from 'react';
import { ArrowLeft, Eye, EyeOff, GraduationCap, Lock, Mail } from 'lucide-react';
import { extractErrorMessage, loginUser, setAuthToken } from '../lib/api.ts';
import type { AuthUser } from '../types/index.ts';

interface LoginViewProps {
  adminExists: boolean | null;
  authStatusError?: string | null;
  initialEmail?: string;
  initialNotice?: string | null;
  onRetryStatus?: () => void;
  onAuthenticated: (user: AuthUser) => void;
  onGoToSetup?: () => void;
  onGoToResetPassword?: () => void;
  onBackToHome?: () => void;
}

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function LoginView({
  adminExists,
  authStatusError,
  initialEmail = '',
  initialNotice = null,
  onRetryStatus,
  onAuthenticated,
  onGoToSetup,
  onGoToResetPassword,
  onBackToHome,
}: LoginViewProps) {
  const [email, setEmail] = useState(initialEmail);
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (initialEmail) {
      setEmail(initialEmail);
    }
  }, [initialEmail]);

  function validateForm(): string | null {
    const trimmedEmail = email.trim();
    if (!EMAIL_PATTERN.test(trimmedEmail)) {
      return 'Please enter a valid school email address.';
    }
    if (password.length === 0) {
      return 'Please enter your password.';
    }
    return null;
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);

    const validationError = validateForm();
    if (validationError) {
      setError(validationError);
      return;
    }

    setSubmitting(true);
    try {
      const res = await loginUser({
        email: email.trim().toLowerCase(),
        password,
      });
      setAuthToken(res.token);
      onAuthenticated(res.user);
    } catch (err) {
      const message = extractErrorMessage(err, 'Invalid school email or password.');
      setError(message);
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-blue-800 via-blue-900 to-blue-950 flex flex-col items-center justify-center px-4 py-12 text-white">
      <div className="w-full max-w-md space-y-6">
        <div className="text-center space-y-2">
          <div className="inline-flex items-center justify-center w-11 h-11 rounded-xl bg-white text-blue-800 mx-auto">
            <GraduationCap className="w-6 h-6" aria-hidden="true" />
          </div>
          <div>
            <p className="font-display text-xl font-bold tracking-tight text-white">
              EduShield
            </p>
            <p className="text-xs font-medium text-blue-200 mt-0.5">
              Academic monitoring. Early support. Better outcomes.
            </p>
          </div>
        </div>

        <div className="bg-blue-800/90 border border-blue-600/70 rounded-xl p-6 sm:p-8 shadow-xl shadow-blue-950/30">
          <div className="mb-6">
            <h1 className="text-xl font-bold text-white">School Portal Sign In</h1>
            <p className="text-sm text-blue-200 mt-1">
              Student Retention &amp; Early Intervention System
            </p>
          </div>

          {authStatusError && (
            <div
              role="alert"
              className="mb-5 rounded-lg border border-white/80 bg-blue-950/70 px-3.5 py-2.5 text-xs font-medium text-white flex items-center justify-between gap-2"
            >
              <span>{authStatusError}</span>
              {onRetryStatus && (
                <button
                  type="button"
                  onClick={onRetryStatus}
                  className="shrink-0 font-semibold text-white underline cursor-pointer"
                >
                  Retry
                </button>
              )}
            </div>
          )}

          {initialNotice && !error && (
            <div
              role="status"
              className="mb-5 rounded-lg border border-blue-300 bg-blue-900/70 px-3.5 py-2.5 text-xs font-medium text-white"
            >
              {initialNotice}
            </div>
          )}

          {error && (
            <div
              role="alert"
              className="mb-5 rounded-lg border border-white bg-white px-3.5 py-2.5 text-xs font-semibold text-blue-900"
            >
              {error}
            </div>
          )}

          <form onSubmit={handleSubmit} noValidate className="space-y-4">
            <div>
              <label
                htmlFor="login-email"
                className="block text-xs font-semibold text-blue-100 mb-1.5"
              >
                School Email
              </label>
              <div className="relative">
                <Mail
                  className="w-4 h-4 text-blue-600 absolute left-3 top-1/2 -translate-y-1/2"
                  aria-hidden="true"
                />
                <input
                  id="login-email"
                  type="email"
                  required
                  autoComplete="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="teacher@school.edu.in"
                  className="w-full pl-9 pr-3 py-2.5 text-sm rounded-lg border border-blue-200 bg-white text-blue-950 placeholder:text-blue-400 focus:outline-none focus:ring-2 focus:ring-white focus:border-white"
                />
              </div>
            </div>

            <div>
              <label
                htmlFor="login-password"
                className="block text-xs font-semibold text-blue-100 mb-1.5"
              >
                Password
              </label>
              <div className="relative">
                <Lock
                  className="w-4 h-4 text-blue-600 absolute left-3 top-1/2 -translate-y-1/2"
                  aria-hidden="true"
                />
                <input
                  id="login-password"
                  type={showPassword ? 'text' : 'password'}
                  required
                  autoComplete="current-password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Enter password"
                  className="w-full pl-9 pr-10 py-2.5 text-sm rounded-lg border border-blue-200 bg-white text-blue-950 placeholder:text-blue-400 focus:outline-none focus:ring-2 focus:ring-white focus:border-white"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-blue-600 hover:text-blue-900 cursor-pointer"
                >
                  {showPassword ? (
                    <EyeOff className="w-4 h-4" aria-hidden="true" />
                  ) : (
                    <Eye className="w-4 h-4" aria-hidden="true" />
                  )}
                </button>
              </div>
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="w-full mt-2 py-2.5 px-4 rounded-lg bg-white hover:bg-blue-50 disabled:opacity-60 text-blue-900 text-sm font-semibold transition-colors cursor-pointer"
            >
              {submitting ? 'Signing in...' : 'Sign In'}
            </button>
          </form>

          <div className="mt-5 pt-4 border-t border-blue-700/70 flex flex-col gap-2 text-center text-xs font-medium">
            {adminExists === false && onGoToSetup && (
              <button
                type="button"
                onClick={onGoToSetup}
                className="w-full text-white hover:text-blue-200 transition-colors cursor-pointer"
              >
                First-time school setup? Create Administrator
              </button>
            )}
            {adminExists !== false && onGoToResetPassword && (
              <button
                type="button"
                onClick={onGoToResetPassword}
                className="w-full text-blue-100 hover:text-white transition-colors cursor-pointer"
              >
                Forgot administrator password? Reset Password
              </button>
            )}
          </div>
        </div>

        {onBackToHome && (
          <div className="text-center">
            <button
              type="button"
              onClick={onBackToHome}
              className="inline-flex items-center gap-1.5 text-xs font-medium text-blue-200 hover:text-white transition-colors cursor-pointer"
            >
              <ArrowLeft className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Back to Home</span>
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
