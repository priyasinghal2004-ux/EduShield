import { useState } from 'react';
import {
  Activity,
  ArrowRight,
  BarChart3,
  ClipboardCheck,
  GraduationCap,
  Menu,
  Users,
  X,
} from 'lucide-react';
import { HeroAnalyticsIllustration } from './HeroAnalyticsIllustration.tsx';

interface LandingPageProps {
  isAuthenticated: boolean;
  onOpenLogin: () => void;
  onOpenDashboard: () => void;
}

export function LandingPage({
  isAuthenticated,
  onOpenLogin,
  onOpenDashboard,
}: LandingPageProps) {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  function scrollToSection(id: string) {
    setMobileMenuOpen(false);
    const el = document.getElementById(id);
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  }

  function handlePrimaryAction() {
    setMobileMenuOpen(false);
    if (isAuthenticated) {
      onOpenDashboard();
    } else {
      onOpenLogin();
    }
  }

  return (
    <div className="relative min-h-screen overflow-x-hidden bg-white py-10 sm:py-14 px-3 sm:px-6">
      {/* Subtle Blue Ambient Accent */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 top-0 h-[420px] bg-[radial-gradient(ellipse_at_top,_rgba(29,78,216,0.08),_transparent_65%)]"
      />

      {/* Oversized Background Typography behind the main blue container */}
      <div
        aria-hidden="true"
        className="pointer-events-none select-none w-[92%] max-w-[1320px] mx-auto relative z-0 -mb-6 sm:-mb-10 lg:-mb-14 overflow-hidden text-center"
      >
        <span className="font-display font-extrabold uppercase tracking-[0.04em] text-blue-700/12 leading-[0.82] block text-[14vw] sm:text-[13vw] lg:text-[152px] whitespace-nowrap">
          RETENTION
        </span>
      </div>

      {/* Main Royal Blue Rounded Container (~92% desktop width) */}
      <div className="relative z-10 w-[92%] max-w-[1320px] mx-auto bg-gradient-to-br from-blue-700 via-blue-800 to-blue-950 text-white rounded-[28px] shadow-2xl shadow-blue-950/25 overflow-hidden">
        {/* Top Navigation Bar inside Blue Container */}
        <header className="px-6 sm:px-10 lg:px-14 pt-6 sm:pt-8 pb-4">
          <div className="flex items-center justify-between gap-8">
            {/* Left: School / Graduation-cap icon + EduShield brand */}
            <a
              href="#home"
              onClick={(e) => {
                e.preventDefault();
                scrollToSection('home');
              }}
              className="inline-flex items-center gap-2.5 whitespace-nowrap shrink-0 focus:outline-none focus-visible:ring-2 focus-visible:ring-white rounded-lg"
            >
              <GraduationCap className="w-6 h-6 text-white shrink-0" aria-hidden="true" />
              <span className="font-display text-lg font-bold tracking-tight text-white">
                EduShield
              </span>
            </a>

            {/* Center: Navigation Links */}
            <nav
              aria-label="Primary Navigation"
              className="hidden md:flex items-center gap-8 text-sm font-medium text-blue-100"
            >
              <button
                type="button"
                onClick={() => scrollToSection('home')}
                className="hover:text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                Home
              </button>
              <button
                type="button"
                onClick={() => scrollToSection('features')}
                className="hover:text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                Features
              </button>
              <button
                type="button"
                onClick={() => scrollToSection('how-it-works')}
                className="hover:text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                How It Works
              </button>
              <button
                type="button"
                onClick={() => scrollToSection('about')}
                className="hover:text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                About
              </button>
            </nav>

            {/* Right: Login text link + Get Started white rounded button */}
            <div className="hidden md:flex items-center gap-6 shrink-0">
              <button
                type="button"
                onClick={handlePrimaryAction}
                className="text-sm font-medium text-white border-b border-white pb-0.5 hover:text-blue-200 hover:border-blue-200 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                {isAuthenticated ? 'Dashboard' : 'Login'}
              </button>
              <button
                type="button"
                onClick={handlePrimaryAction}
                className="rounded-full bg-white hover:bg-blue-50 text-blue-900 px-6 py-2.5 text-sm font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                Get Started
              </button>
            </div>

            {/* Mobile Menu Button */}
            <button
              type="button"
              onClick={() => setMobileMenuOpen((prev) => !prev)}
              aria-label={mobileMenuOpen ? 'Close navigation menu' : 'Open navigation menu'}
              aria-expanded={mobileMenuOpen}
              className="md:hidden p-2 rounded-lg text-white hover:bg-blue-700/60 cursor-pointer"
            >
              {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
            </button>
          </div>

          {mobileMenuOpen && (
            <div className="md:hidden mt-4 pt-4 border-t border-blue-600/50 flex flex-col gap-3 text-sm">
              <button
                type="button"
                onClick={() => scrollToSection('home')}
                className="text-left py-1.5 font-medium text-blue-100 hover:text-white cursor-pointer"
              >
                Home
              </button>
              <button
                type="button"
                onClick={() => scrollToSection('features')}
                className="text-left py-1.5 font-medium text-blue-100 hover:text-white cursor-pointer"
              >
                Features
              </button>
              <button
                type="button"
                onClick={() => scrollToSection('how-it-works')}
                className="text-left py-1.5 font-medium text-blue-100 hover:text-white cursor-pointer"
              >
                How It Works
              </button>
              <button
                type="button"
                onClick={() => scrollToSection('about')}
                className="text-left py-1.5 font-medium text-blue-100 hover:text-white cursor-pointer"
              >
                About
              </button>
              <div className="flex items-center gap-4 pt-2">
                <button
                  type="button"
                  onClick={handlePrimaryAction}
                  className="text-sm font-medium text-white border-b border-white pb-0.5 cursor-pointer"
                >
                  {isAuthenticated ? 'Dashboard' : 'Login'}
                </button>
                <button
                  type="button"
                  onClick={handlePrimaryAction}
                  className="rounded-full bg-white hover:bg-blue-50 text-blue-900 px-5 py-2 text-sm font-semibold cursor-pointer"
                >
                  Get Started
                </button>
              </div>
            </div>
          )}
        </header>

        {/* Hero Section */}
        <section
          id="home"
          className="px-6 sm:px-10 lg:px-14 pt-8 pb-16 sm:pt-12 sm:pb-20 lg:py-16"
        >
          <div className="grid grid-cols-1 lg:grid-cols-12 items-center gap-10 lg:gap-8">
            {/* Left Column */}
            <div className="lg:col-span-6 space-y-6">
              <h1 className="font-display text-4xl sm:text-5xl lg:text-[52px] font-bold tracking-tight text-white leading-[1.12] max-w-xl [text-wrap:balance]">
                Identify <span className="text-blue-200 underline decoration-white/40 decoration-2 underline-offset-8">At-Risk Students</span> Before It&apos;s
                Too Late
              </h1>

              <p className="text-base sm:text-lg text-blue-100 leading-relaxed max-w-lg">
                Monitor attendance and academic performance, identify students who need support, and
                help teachers take timely action.
              </p>

              <div className="flex flex-wrap items-center gap-4 pt-2">
                <button
                  type="button"
                  onClick={handlePrimaryAction}
                  className="rounded-full bg-white hover:bg-blue-50 text-blue-900 px-7 py-3 text-sm font-semibold transition-colors whitespace-nowrap cursor-pointer"
                >
                  Explore Dashboard
                </button>
                <button
                  type="button"
                  onClick={() => scrollToSection('how-it-works')}
                  className="rounded-full border border-white/70 bg-transparent hover:bg-white/10 text-white px-7 py-3 text-sm font-semibold transition-colors whitespace-nowrap cursor-pointer"
                >
                  How It Works
                </button>
              </div>
            </div>

            {/* Right Column: Educational Analytics Illustration */}
            <div className="lg:col-span-6">
              <HeroAnalyticsIllustration />
            </div>
          </div>
        </section>

        {/* Features Section */}
        <section
          id="features"
          className="border-t border-blue-600/50 bg-blue-900/55 px-6 sm:px-10 lg:px-14 py-16 sm:py-20"
        >
          <div className="max-w-2xl mb-12">
            <h2 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-white">
              Built for School Monitoring &amp; Early Support
            </h2>
            <p className="text-sm sm:text-base text-blue-100 mt-2">
              Clear academic indicators, transparent risk scoring, and structured intervention
              records for Class Teachers and School Administrators.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-12 gap-6">
            <div className="lg:col-span-7 bg-blue-800/75 border border-blue-500/45 rounded-2xl p-6 sm:p-7">
              <div className="w-10 h-10 rounded-xl bg-white text-blue-800 flex items-center justify-center mb-4">
                <Users className="w-5 h-5" aria-hidden="true" />
              </div>
              <h3 className="text-lg font-semibold text-white">
                01. Class-Wise Attendance &amp; Academic Tracking
              </h3>
              <p className="text-sm text-blue-100 mt-2 leading-relaxed max-w-xl">
                Track student attendance percentages, consecutive absences, Unit Test results, and
                Periodic Assessment standing across Classes 8–12 in one place.
              </p>
            </div>

            <div className="lg:col-span-5 bg-blue-800/75 border border-blue-500/45 rounded-2xl p-6 sm:p-7">
              <div className="w-10 h-10 rounded-xl bg-white text-blue-800 flex items-center justify-center mb-4">
                <Activity className="w-5 h-5" aria-hidden="true" />
              </div>
              <h3 className="text-lg font-semibold text-white">
                02. Early Risk Classification
              </h3>
              <p className="text-sm text-blue-100 mt-2 leading-relaxed">
                Classify students into Low, Medium, or High Risk individually or across an entire
                school cohort using standardized indicators.
              </p>
            </div>

            <div className="lg:col-span-5 bg-blue-800/75 border border-blue-500/45 rounded-2xl p-6 sm:p-7">
              <div className="w-10 h-10 rounded-xl bg-white text-blue-800 flex items-center justify-center mb-4">
                <BarChart3 className="w-5 h-5" aria-hidden="true" />
              </div>
              <h3 className="text-lg font-semibold text-white">
                03. Clear SHAP Factor Breakdowns
              </h3>
              <p className="text-sm text-blue-100 mt-2 leading-relaxed">
                See which specific attendance, subject failure, or conduct metrics raise or reduce
                each learner&apos;s risk classification.
              </p>
            </div>

            <div className="lg:col-span-7 bg-blue-800/75 border border-blue-500/45 rounded-2xl p-6 sm:p-7">
              <div className="w-10 h-10 rounded-xl bg-white text-blue-800 flex items-center justify-center mb-4">
                <ClipboardCheck className="w-5 h-5" aria-hidden="true" />
              </div>
              <h3 className="text-lg font-semibold text-white">
                04. Remedial Classes, Counselling &amp; PTM Log
              </h3>
              <p className="text-sm text-blue-100 mt-2 leading-relaxed max-w-xl">
                Assign and monitor Academic Counselling, Remedial Classes, Attendance Recovery
                Plans, and Parent-Teacher Meetings from initial notice through completion.
              </p>
            </div>
          </div>
        </section>

        {/* How It Works Section */}
        <section
          id="how-it-works"
          className="border-t border-blue-600/50 bg-blue-900/25 px-6 sm:px-10 lg:px-14 py-16 sm:py-20"
        >
          <div className="max-w-2xl mb-12">
            <h2 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-white">
              How It Works
            </h2>
            <p className="text-sm sm:text-base text-blue-100 mt-2">
              A straightforward three-step workflow designed for everyday school administration.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
            <div className="space-y-3">
              <span className="font-mono-tabular text-xs font-semibold text-blue-200">Step 01</span>
              <h3 className="text-base font-semibold text-white">
                Maintain Student Records
              </h3>
              <p className="text-sm text-blue-100 leading-relaxed">
                Record student roll numbers, class sections, attendance rates, Unit Test /
                Half-Yearly performance, and conduct indicators.
              </p>
            </div>

            <div className="space-y-3">
              <span className="font-mono-tabular text-xs font-semibold text-blue-200">Step 02</span>
              <h3 className="text-base font-semibold text-white">
                Assess Risk &amp; Key Drivers
              </h3>
              <p className="text-sm text-blue-100 leading-relaxed">
                Run single-student or class-wide risk predictions and review visual SHAP charts
                highlighting the factors that need attention.
              </p>
            </div>

            <div className="space-y-3">
              <span className="font-mono-tabular text-xs font-semibold text-blue-200">Step 03</span>
              <h3 className="text-base font-semibold text-white">
                Coordinate Timely Support
              </h3>
              <p className="text-sm text-blue-100 leading-relaxed">
                Log Remedial Classes, Academic Counselling, or Parent-Teacher Meetings and track
                student follow-ups across the academic year.
              </p>
            </div>
          </div>
        </section>

        {/* About Section & Quiet Footer */}
        <section
          id="about"
          className="border-t border-blue-600/50 bg-blue-950/75 px-6 sm:px-10 lg:px-14 py-14 sm:py-16"
        >
          <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-8">
            <div className="max-w-2xl space-y-2">
              <h2 className="font-display text-xl sm:text-2xl font-bold text-white">
                About EduShield
              </h2>
              <p className="text-sm text-blue-100 leading-relaxed">
                EduShield is the Student Retention &amp; Early Intervention System built for Indian
                schools to connect attendance monitoring, Periodic Assessment progress, explainable
                risk classification, and teacher-led student support.
              </p>
            </div>

            <div className="shrink-0">
              <button
                type="button"
                onClick={handlePrimaryAction}
                className="inline-flex items-center gap-2 rounded-full bg-white hover:bg-blue-50 text-blue-900 px-6 py-3 text-sm font-semibold transition-colors whitespace-nowrap cursor-pointer"
              >
                <span>{isAuthenticated ? 'Open School Dashboard' : 'Open School Portal'}</span>
                <ArrowRight className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>
          </div>

          <footer className="mt-10 pt-6 border-t border-blue-700/60 flex flex-wrap items-center justify-between gap-4 text-xs text-blue-200">
            <div className="flex items-center gap-2">
              <GraduationCap className="w-4 h-4 text-white" aria-hidden="true" />
              <span className="font-semibold text-white">EduShield</span>
              <span aria-hidden="true">·</span>
              <span>Student Retention &amp; Early Intervention System</span>
            </div>
            <span>Academic Year 2026–27</span>
          </footer>
        </section>
      </div>
    </div>
  );
}
