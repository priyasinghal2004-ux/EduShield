import { useState, type FormEvent } from 'react';
import { ArrowLeft, Eye, EyeOff, GraduationCap, Lock, Mail, User as UserIcon } from 'lucide-react';
import { bootstrapAdmin, extractErrorMessage, setAuthToken } from '../lib/api.ts';
import type { AuthUser } from '../types/index.ts';

interface AdminSetupViewProps {
  onAuthenticated: (user: AuthUser) => void;
  onGoToLogin?: () => void;
  onBackToHome?: () => void;
}

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function AdminSetupView({
  onAuthenticated,
  onGoToLogin,
  onBackToHome,
}: AdminSetupViewProps) {
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [seedDemo, setSeedDemo] = useState(true);

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  function validateForm(): string | null {
    if (name.trim().length < 2) {
      return 'Administrator name must be at least 2 characters.';
    }
    if (!EMAIL_PATTERN.test(email.trim())) {
      return 'Please enter a valid school email address.';
    }
    if (password.length < 8) {
      return 'Password must be at least 8 characters long.';
    }
    if (password !== confirmPassword) {
      return 'Passwords do not match. Please confirm your password.';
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
      const res = await bootstrapAdmin({
        name: name.trim(),
        email: email.trim().toLowerCase(),
        password,
        seedDemo,
      });
      setAuthToken(res.token);
      onAuthenticated(res.user);
    } catch (err) {
      const message = extractErrorMessage(err, 'Unable to create administrator account.');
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
            <h1 className="text-xl font-bold text-white">First-Time Administrator Setup</h1>
            <p className="text-sm text-blue-200 mt-1">
              Create the initial school administrator account to get started.
            </p>
          </div>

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
                htmlFor="setup-name"
                className="block text-xs font-semibold text-blue-100 mb-1.5"
              >
                Administrator Name
              </label>
              <div className="relative">
                <UserIcon
                  className="w-4 h-4 text-blue-600 absolute left-3 top-1/2 -translate-y-1/2"
                  aria-hidden="true"
                />
                <input
                  id="setup-name"
                  type="text"
                  required
                  minLength={2}
                  autoComplete="name"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Enter full name"
                  className="w-full pl-9 pr-3 py-2.5 text-sm rounded-lg border border-blue-200 bg-white text-blue-950 placeholder:text-blue-400 focus:outline-none focus:ring-2 focus:ring-white focus:border-white"
                />
              </div>
            </div>

            <div>
              <label
                htmlFor="setup-email"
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
                  id="setup-email"
                  type="email"
                  required
                  autoComplete="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="admin@school.edu.in"
                  className="w-full pl-9 pr-3 py-2.5 text-sm rounded-lg border border-blue-200 bg-white text-blue-950 placeholder:text-blue-400 focus:outline-none focus:ring-2 focus:ring-white focus:border-white"
                />
              </div>
            </div>

            <div>
              <label
                htmlFor="setup-password"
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
                  id="setup-password"
                  type={showPassword ? 'text' : 'password'}
                  required
                  minLength={8}
                  autoComplete="new-password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Create secure password (min. 8 chars)"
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

            <div>
              <label
                htmlFor="setup-confirm-password"
                className="block text-xs font-semibold text-blue-100 mb-1.5"
              >
                Confirm Password
              </label>
              <div className="relative">
                <Lock
                  className="w-4 h-4 text-blue-600 absolute left-3 top-1/2 -translate-y-1/2"
                  aria-hidden="true"
                />
                <input
                  id="setup-confirm-password"
                  type={showPassword ? 'text' : 'password'}
                  required
                  minLength={8}
                  autoComplete="new-password"
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  placeholder="Re-enter password"
                  className="w-full pl-9 pr-3 py-2.5 text-sm rounded-lg border border-blue-200 bg-white text-blue-950 placeholder:text-blue-400 focus:outline-none focus:ring-2 focus:ring-white focus:border-white"
                />
              </div>
            </div>

            <label className="flex items-start gap-2.5 pt-1 cursor-pointer">
              <input
                type="checkbox"
                checked={seedDemo}
                onChange={(e) => setSeedDemo(e.target.checked)}
                className="mt-0.5 h-4 w-4 rounded border-white text-blue-700 accent-white focus:ring-white"
              />
              <span className="text-xs text-blue-100 leading-relaxed">
                Load sample records for 50 school students (Classes 8–12)
              </span>
            </label>

            <button
              type="submit"
              disabled={submitting}
              className="w-full mt-2 py-2.5 px-4 rounded-lg bg-white hover:bg-blue-50 disabled:opacity-60 text-blue-900 text-sm font-semibold transition-colors cursor-pointer"
            >
              {submitting ? 'Creating Administrator...' : 'Create Administrator'}
            </button>
          </form>

          {onGoToLogin && (
            <div className="mt-5 pt-4 border-t border-blue-700/70 text-center">
              <button
                type="button"
                onClick={onGoToLogin}
                className="text-xs font-medium text-blue-100 hover:text-white transition-colors cursor-pointer"
              >
                Already have an account? Sign In
              </button>
            </div>
          )}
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
