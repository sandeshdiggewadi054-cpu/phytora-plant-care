import React, { useState } from 'react';
import { BookOpen, Calendar, Droplets, Lock, ShieldCheck, Sprout } from 'lucide-react';
import { PhytoraLogo } from './BrandLogo';

interface AuthGateProps {
  onSignInGoogle: () => Promise<void>;
  errorMessage?: string;
}

export function AuthGate({ onSignInGoogle, errorMessage }: AuthGateProps) {
  const [signingIn, setSigningIn] = useState(false);
  const [localError, setLocalError] = useState('');

  const handleSignIn = async () => {
    setSigningIn(true);
    setLocalError('');
    try {
      await onSignInGoogle();
    } catch (err) {
      setLocalError(
        err instanceof Error
          ? err.message
          : 'Sign-in could not be completed. Please try again.'
      );
    } finally {
      setSigningIn(false);
    }
  };

  const activeError = localError || errorMessage;

  return (
    <div className="min-h-screen text-[#e0e7e1] flex flex-col justify-center items-center px-4 py-10">
      <div className="w-full max-w-4xl grid grid-cols-1 lg:grid-cols-12 fg-glass-modal overflow-hidden fg-panel-enter">
        {/* Left Brand Overview */}
        <div className="lg:col-span-7 p-6 sm:p-8 bg-white/[0.02] flex flex-col justify-between gap-6 border-b lg:border-b-0 lg:border-r border-[var(--glass-border)]">
          <div className="fg-banner p-7 space-y-5">
            <div className="flex items-center gap-3">
              <PhytoraLogo className="w-11 h-11 shrink-0" />
              <div>
                <span className="block text-xl font-extrabold tracking-[-0.03em] text-[#e0e7e1]">
                  PHYTORA
                </span>
                <span className="block text-xs font-mono text-[#52b788]">
                  Smart Plant Care Assistant
                </span>
              </div>
            </div>

            <div className="space-y-2.5">
              <h1 className="text-3xl sm:text-4xl font-extrabold tracking-[-0.04em] leading-none text-[#e0e7e1]">
                WELCOME TO PHYTORA
              </h1>
              <p className="text-sm text-[#52b788] leading-relaxed">
                Keep your indoor and outdoor plants thriving with personal watering reminders, dynamic botanical care guides, care calendars, and cloud-synced growth timelines.
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 text-xs">
            <div className="fg-card p-4 space-y-2">
              <div className="flex items-center gap-2 font-semibold text-[#e0e7e1]">
                <span className="w-7 h-7 rounded-xl bg-[#60a5fa]/15 text-[#93c5fd] flex items-center justify-center shrink-0">
                  <Droplets className="w-4 h-4" />
                </span>
                <span>Smart Watering</span>
              </div>
              <p className="text-[#e0e7e1]/60 leading-relaxed">
                Track due today, overdue, and upcoming schedules that recalculate automatically.
              </p>
            </div>
            <div className="fg-card p-4 space-y-2">
              <div className="flex items-center gap-2 font-semibold text-[#e0e7e1]">
                <span className="w-7 h-7 rounded-xl bg-[#fbbf24]/15 text-[#fcd34d] flex items-center justify-center shrink-0">
                  <BookOpen className="w-4 h-4" />
                </span>
                <span>Dynamic Care Guides</span>
              </div>
              <p className="text-[#e0e7e1]/60 leading-relaxed">
                Search any plant species to look up light, soil, watering, temperature, and tips.
              </p>
            </div>
            <div className="fg-card p-4 space-y-2">
              <div className="flex items-center gap-2 font-semibold text-[#e0e7e1]">
                <span className="w-7 h-7 rounded-xl bg-[#a78bfa]/15 text-[#c4b5fd] flex items-center justify-center shrink-0">
                  <Calendar className="w-4 h-4" />
                </span>
                <span>Care Calendar &amp; Growth</span>
              </div>
              <p className="text-[#e0e7e1]/60 leading-relaxed">
                Monthly, weekly, and daily care planner paired with photo growth comparisons.
              </p>
            </div>
            <div className="fg-card p-4 space-y-2">
              <div className="flex items-center gap-2 font-semibold text-[#e0e7e1]">
                <span className="w-7 h-7 rounded-xl bg-[#52b788]/15 text-[#74e0ab] flex items-center justify-center shrink-0">
                  <Lock className="w-4 h-4" />
                </span>
                <span>Private Personal Garden</span>
              </div>
              <p className="text-[#e0e7e1]/60 leading-relaxed">
                Your plants, photos, and care logs stay permanently saved to your own account.
              </p>
            </div>
          </div>
        </div>

        {/* Right Sign-In Card */}
        <div className="lg:col-span-5 p-8 sm:p-10 flex flex-col justify-center space-y-6 bg-white/[0.015]">
          <div className="space-y-2.5">
            <div className="w-10 h-10 rounded-xl bg-[#52b788]/15 border border-[#52b788]/30 flex items-center justify-center text-[#52b788]">
              <Sprout className="w-5 h-5" />
            </div>
            <h2 className="text-xl font-extrabold tracking-tight text-[#e0e7e1]">
              Sign in to your garden
            </h2>
            <p className="text-xs text-[#e0e7e1]/60 leading-relaxed">
              Create your personal PHYTORA account or sign back in to access your saved plants across devices.
            </p>
          </div>

          {activeError && (
            <div className="rounded-xl border border-[#ef4444]/30 bg-[#ef4444]/15 px-4 py-3 text-xs text-[#fca5a5] leading-relaxed">
              {activeError}
            </div>
          )}

          <button
            type="button"
            disabled={signingIn}
            onClick={handleSignIn}
            className="w-full inline-flex items-center justify-center gap-3 fg-btn-primary px-5 py-3 text-sm disabled:opacity-60 cursor-pointer"
          >
            <svg className="w-4 h-4 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
              <path
                fill="#0d120f"
                d="M21.35 11.1H12v3.2h5.35c-.25 1.45-1.08 2.68-2.3 3.5v2.9h3.72c2.18-2 3.43-4.96 3.43-8.46 0-.7-.06-1.38-.18-2.04z"
              />
              <path
                fill="#081c15"
                d="M12 22c3.1 0 5.7-1.03 7.6-2.8l-3.72-2.9c-1.03.7-2.35 1.1-3.88 1.1-2.98 0-5.5-2.01-6.4-4.72H1.76v2.98C3.65 19.42 7.52 22 12 22z"
              />
              <path
                fill="#1b4332"
                d="M5.6 12.68A6.15 6.15 0 0 1 5.27 10.7c0-.69.12-1.36.33-1.98V5.74H1.76A10.12 10.12 0 0 0 .7 10.7c0 1.63.39 3.17 1.06 4.56l3.84-2.58z"
              />
              <path
                fill="#0d120f"
                d="M12 4.3c1.69 0 3.2.58 4.4 1.72l3.3-3.3C17.7.87 15.1 0 12 0 7.52 0 3.65 2.58 1.76 6.34l3.84 2.98C6.5 6.61 9.02 4.3 12 4.3z"
              />
            </svg>
            <span>{signingIn ? 'Connecting account...' : 'Continue with Google'}</span>
          </button>

          <div className="pt-4 border-t border-[var(--glass-border)] flex items-start gap-2.5 text-[11px] text-[#e0e7e1]/60 leading-relaxed">
            <ShieldCheck className="w-4 h-4 text-[#52b788] shrink-0 mt-0.5" />
            <span>
              Each PHYTORA user has an isolated private collection. Your plants, schedules, and photos are never shared with other users.
            </span>
          </div>
        </div>
      </div>
    </div>
  );
}
