import React from 'react';
import { Link } from 'react-router-dom';
import {
  Dumbbell,
  Utensils,
  Lightbulb,
  BarChart3,
  ArrowRight,
  CheckCircle2,
  ChevronRight,
  Flame,
  Activity,
  Zap,
  Sparkles
} from 'lucide-react';
import ironRationLogo from '../assets/logo.webp';
import QuoteCarousel from '../components/QuoteCarousel';

export default function Home({ user, macroTargets, todayTotals, activeSplitLabel = '7-Day PPL' }) {

  const isCalibrated = Boolean(macroTargets?.isCalibrated && macroTargets?.protein != null);
  const targetProtein = isCalibrated ? macroTargets.protein : null;
  const hasLoggedTodayMeals = todayTotals?.itemCount === undefined ? true : todayTotals.itemCount > 0;
  const currentProtein = Number(todayTotals?.protein || 0);
  const proteinGap = targetProtein !== null ? Math.max(0, targetProtein - currentProtein) : null;
  const proteinPercent = targetProtein ? Math.min(100, Math.round((currentProtein / targetProtein) * 100)) : 0;

  const tacticalFeatures = [
    {
      title: "7-Day Split Workout Hub",
      subtitle: "PPL, Upper-Lower & Sunday Dynamic",
      desc: "Structured split with compound anchors, customizable accessory slots, and dynamic muscle group weak-point targeting.",
      icon: Dumbbell,
      path: "/workout",
      badge: "UPDATED",
      cta: "Launch Workout Split"
    },
    {
      title: "Weekly 7x4 Mess Menu & OCR",
      subtitle: "In-Browser Optical Character Recognition",
      desc: "7 Days x 4 Meals master matrix with live Protein, Carbs, Fats, and Calories. Free client-side dining notice chart scanner.",
      icon: Utensils,
      path: "/meals",
      badge: "OCR READY",
      cta: "Check Mess Nutrition"
    },
    {
      title: "Hostel Room Hacks Engine",
      subtitle: "No-Cook Recipes & Dorm Inventory Matcher",
      desc: "Select available room staples (oats, peanut butter, chana, whey) to instantly generate 2-5 min high-protein recipes.",
      icon: Lightbulb,
      path: "/hacks",
      badge: "INVENTORY HOOK",
      cta: "Explore Dorm Recipes"
    },
    {
      title: "BMI & EMA Weight Analytics",
      subtitle: "Dual-Curve Trajectory Forecasting",
      desc: "Exponential Moving Average (EMA) smoothing filters water spikes, paired with linear regression forecasts toward target mass.",
      icon: BarChart3,
      path: "/dashboard",
      badge: "EMA SMOOTHING",
      cta: "View Telemetry Dashboard"
    }
  ];

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-space-xl py-space-lg space-y-space-xl animate-fade-in w-full">

      {/* ================= 1. ATHLETE DOSSIER HERO ================= */}
      <section className="relative surface-hero p-6 sm:p-space-xl overflow-hidden">
        {/* Subtle architectural watermark backdrop */}
        <div className="absolute -right-8 -top-8 opacity-5 pointer-events-none select-none text-on-surface">
          <span className="material-symbols-outlined text-[200px]">monitoring</span>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-center relative z-10">

          {/* Left Column: Mission, Identity & Primary Actions */}
          <div className="lg:col-span-7 flex flex-col items-start space-y-space-md text-left">

            {/* Status Micro-Pill */}
            <div className="inline-flex items-center gap-space-xs px-space-sm py-1 rounded-full bg-secondary-container text-on-secondary-container font-label-caps-sm text-label-caps-sm tracking-wider uppercase select-none">
              <span className="w-1.5 h-1.5 rounded-full bg-primary animate-pulse" />
              <span>Tactical Hostel Fitness & Nutrition OS • V2.0</span>
            </div>

            {/* Platform Title & Value Statement */}
            <div className="space-y-2">
              <h1 className="type-page-title">
                IronRation <span className="text-primary font-semibold text-2xl sm:text-3xl">Kinetic Atelier</span>
              </h1>
              <p className="font-hanken text-lg sm:text-xl font-medium text-secondary tracking-tight">
                Fuel. Strength. Sovereign Conditioning.
              </p>
              <p className="type-body max-w-xl pt-0.5">
                Transform chaotic campus dining menus, tight student budgets, and dorm room constraints into an unbreakable physique and athletic sovereignty.
              </p>
            </div>

            {/* Primary Action Buttons */}
            <div className="flex flex-wrap items-center gap-space-sm pt-2 w-full sm:w-auto">
              <Link
                to="/workout"
                className="btn-kinetic-accent flex items-center justify-center gap-space-xs text-center"
              >
                <Dumbbell className="w-4 h-4" />
                <span>Start Today's Workout</span>
                <ArrowRight className="w-4 h-4" />
              </Link>

              <Link
                to="/meals"
                className="btn-kinetic-secondary flex items-center justify-center gap-space-xs text-center"
              >
                <Utensils className="w-4 h-4 text-primary" />
                <span>Check Mess Nutrition</span>
              </Link>
            </div>

            {/* Live Telemetry Progress Strip */}
            <div className="w-full max-w-xl pt-2">
              <div className="p-space-md rounded-lg bg-surface-container border border-surface-variant">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="flex items-center gap-space-sm">
                    <div className="w-9 h-9 rounded-lg bg-primary-container/30 text-primary flex items-center justify-center shrink-0">
                      <Flame className="w-5 h-5 text-primary" />
                    </div>
                    <div>
                      <div className="type-label text-secondary">
                        Daily Protein Telemetry
                      </div>
                      <div className="font-hanken text-base sm:text-lg font-bold text-on-surface flex items-center gap-2 mt-0.5 tabular-nums">
                        <span>Target: {targetProtein !== null ? `${targetProtein}g` : '--'}</span>
                        <span className="text-outline-variant">•</span>
                        <span className="text-primary">
                          {hasLoggedTodayMeals ? `Logged: ${currentProtein}g` : 'No meals logged'}
                        </span>
                      </div>
                    </div>
                  </div>

                  {!isCalibrated ? (
                    <div className="flex flex-col sm:items-end">
                      <span className="font-label-caps-sm text-label-caps-sm font-bold text-secondary uppercase tracking-wider">
                        Calibration Needed
                      </span>
                      <Link
                        to="/dashboard"
                        className="mt-0.5 inline-flex items-center gap-1 font-body-sm text-body-sm text-primary hover:underline transition-all"
                      >
                        <span>Complete Profile Metrics</span>
                        <ChevronRight className="w-3.5 h-3.5" />
                      </Link>
                    </div>
                  ) : proteinGap > 0 ? (
                    <div className="flex flex-col sm:items-end">
                      <span className="font-label-caps-sm text-label-caps-sm font-bold text-primary uppercase tracking-wider">
                        {proteinGap}g Gap Remaining
                      </span>
                      <Link
                        to={`/hacks?gap=${proteinGap}`}
                        className="mt-0.5 inline-flex items-center gap-1 font-body-sm text-body-sm text-primary hover:underline transition-all"
                      >
                        <span>Fill with Dorm Recipes</span>
                        <ChevronRight className="w-3.5 h-3.5" />
                      </Link>
                    </div>
                  ) : (
                    <div className="inline-flex items-center gap-1.5 px-space-sm py-1 rounded-full bg-primary-container text-on-primary-fixed font-label-caps-sm text-label-caps-sm uppercase font-bold">
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      <span>Target Attained</span>
                    </div>
                  )}
                </div>

                {/* Precision Telemetry Progress Bar */}
                <div className="mt-3 pt-2.5 border-t border-surface-variant/70">
                  <div className="h-2 w-full bg-surface-container-high rounded-full overflow-hidden">
                    <div
                      className="h-full bg-primary rounded-full transition-all duration-500 ease-out"
                      style={{ width: `${proteinPercent}%` }}
                    />
                  </div>
                </div>
              </div>
            </div>

          </div>

          {/* Right Column: 3D Emblem Telemetry Showcase */}
          <div className="lg:col-span-5 flex justify-center lg:justify-end w-full">
            <div className="w-full max-w-sm sm:max-w-md bg-surface-container-low rounded-xl border border-surface-variant p-space-md sm:p-space-lg shadow-sm">

              {/* Header Telemetry Status Bar */}
              <div className="flex items-center justify-between pb-space-sm border-b border-surface-variant">
                <div className="flex items-center gap-1.5">
                  <span className="w-2 h-2 rounded-full bg-primary animate-pulse" />
                  <span className="font-label-caps-sm text-label-caps-sm uppercase tracking-widest text-secondary font-semibold">
                    Telemetry Online
                  </span>
                </div>
                <span className="font-label-caps-sm text-label-caps-sm uppercase tracking-wider text-outline px-2 py-0.5 bg-surface-container rounded">
                  {user?.tier || (user?.isGuest ? 'Iron Shield: Bronze' : user?.onboardingCompleted ? 'Active Cadet' : 'Setup Pending')}
                </span>
              </div>

              {/* Official IronRation Brand Emblem Viewport */}
              <div className="py-4 flex items-center justify-center relative">
                <div className="w-full aspect-[11/6] rounded-lg overflow-hidden bg-[#141614] border border-surface-variant shadow-sm flex items-center justify-center">
                  <img
                    src={ironRationLogo}
                    alt="IronRation Official Logo"
                    className="w-full h-full object-contain"
                  />
                </div>
              </div>

              {/* Readout Split Grid */}
              <div className="grid grid-cols-3 gap-2 pt-space-sm border-t border-surface-variant text-center">
                <div className="p-2 rounded-lg bg-surface-container border border-surface-variant">
                  <div className="font-label-caps-sm text-[9px] uppercase tracking-wider text-outline font-bold">Split</div>
                  <div className="font-headline-sm text-body-sm font-semibold text-on-surface mt-0.5 truncate" title={activeSplitLabel}>{activeSplitLabel}</div>
                </div>
                <div className="p-2 rounded-lg bg-surface-container border border-surface-variant">
                  <div className="font-label-caps-sm text-[9px] uppercase tracking-wider text-outline font-bold">Scanner</div>
                  <div className="font-headline-sm text-body-sm font-semibold text-primary mt-0.5">OCR Ready</div>
                </div>
                <div className="p-2 rounded-lg bg-surface-container border border-surface-variant">
                  <div className="font-label-caps-sm text-[9px] uppercase tracking-wider text-outline font-bold">Curve</div>
                  <div className="font-headline-sm text-body-sm font-semibold text-secondary mt-0.5">EMA Dual</div>
                </div>
              </div>

            </div>
          </div>

        </div>
      </section>

      {/* ================= 2. MOTIVATIONAL COMMAND QUOTE CAROUSEL ================= */}
      <section className="max-w-4xl mx-auto">
        <QuoteCarousel />
      </section>

      {/* ================= 3. CORE PILLARS & TELEMETRY MODULES ================= */}
      <section className="space-y-space-md">

        {/* Section Header */}
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2 pb-3 border-b border-surface-variant">
          <div>
            <div className="type-label">
              Operational Protocols
            </div>
            <h2 className="type-section-title mt-1">
              Core Performance Pillars
            </h2>
          </div>
          <span className="type-secondary">
            Engineered for student athletes and hostel warriors
          </span>
        </div>

        {/* 4 Clean Telemetry Feature Cards */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-space-lg">
          {tacticalFeatures.map((feat, idx) => {
            const Icon = feat.icon;
            return (
              <div
                key={idx}
                className="surface-card-interactive p-space-lg flex flex-col justify-between group"
              >
                <div>
                  {/* Card Header: Module Tag & Index */}
                  <div className="flex items-center justify-between mb-4">
                    <div className="w-11 h-11 rounded-lg bg-surface-container text-on-surface flex items-center justify-center group-hover:bg-primary-container group-hover:text-on-primary-fixed transition-colors border border-surface-variant">
                      <Icon className="w-5 h-5" />
                    </div>
                    <div className="flex items-center gap-2">
                      <span className="font-label-caps-sm text-[10px] uppercase tracking-wider text-primary bg-primary-container/25 px-2.5 py-0.5 rounded-md font-bold">
                        {feat.badge}
                      </span>
                      <span className="type-label tabular-nums">
                        0{idx + 1}
                      </span>
                    </div>
                  </div>

                  {/* Title & Subtitle */}
                  <h3 className="type-card-title group-hover:text-primary transition-colors">
                    {feat.title}
                  </h3>
                  <div className="type-label text-secondary mt-1">
                    {feat.subtitle}
                  </div>

                  {/* Description */}
                  <p className="type-body mt-3">
                    {feat.desc}
                  </p>
                </div>

                {/* Footer Action Link */}
                <div className="mt-6 pt-4 border-t border-surface-variant flex items-center justify-between">
                  <Link
                    to={feat.path}
                    className="inline-flex items-center gap-1.5 font-label-caps-md text-label-caps-md uppercase tracking-wider text-on-surface group-hover:text-primary transition-colors"
                  >
                    <span>{feat.cta}</span>
                    <ChevronRight className="w-4 h-4 group-hover:translate-x-1 transition-transform" />
                  </Link>
                  <span className="font-label-caps-sm text-[10px] uppercase tracking-widest text-outline">
                    DIRECT ACCESS
                  </span>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* ================= 4. CAMPUS SURVIVAL CODE DIRECTIVE BANNER ================= */}
      <section className="bg-inverse-surface text-inverse-on-surface rounded-xl p-6 sm:p-space-xl border border-outline/20 shadow-sm relative overflow-hidden">
        <div className="relative z-10 grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">

          <div className="lg:col-span-8 space-y-space-md">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-primary-container text-on-primary-fixed font-label-caps-sm text-label-caps-sm uppercase tracking-wider font-bold">
              <Flame className="w-3.5 h-3.5" />
              <span>Dedicated Hostel Survival Directive</span>
            </div>

            <h3 className="font-headline-xl text-2xl sm:text-headline-xl text-inverse-on-surface tracking-tight leading-tight">
              Master Campus Mess. Build Unbreakable Discipline.
            </h3>

            <p className="font-body-md text-body-md text-outline-variant max-w-2xl leading-relaxed">
              Scan your dining hall notice chart with in-browser OCR, customize your 7-day training split, and smooth out your daily mass fluctuations with Exponential Moving Average analytics.
            </p>

            <div className="flex flex-wrap gap-2.5 pt-2">
              <div className="flex items-center gap-2 font-label-caps-sm text-label-caps-sm uppercase tracking-wider text-inverse-on-surface/90 bg-white/10 px-3 py-1.5 rounded-lg border border-outline/25">
                <CheckCircle2 className="w-3.5 h-3.5 text-primary-container" />
                <span>Client-Side Tesseract OCR</span>
              </div>
              <div className="flex items-center gap-2 font-label-caps-sm text-label-caps-sm uppercase tracking-wider text-inverse-on-surface/90 bg-white/10 px-3 py-1.5 rounded-lg border border-outline/25">
                <CheckCircle2 className="w-3.5 h-3.5 text-primary-container" />
                <span>Sunday 4-Slot Custom Split</span>
              </div>
              <div className="flex items-center gap-2 font-label-caps-sm text-label-caps-sm uppercase tracking-wider text-inverse-on-surface/90 bg-white/10 px-3 py-1.5 rounded-lg border border-outline/25">
                <CheckCircle2 className="w-3.5 h-3.5 text-primary-container" />
                <span>Dynamic No-Cook Recipe Matcher</span>
              </div>
            </div>
          </div>

          <div className="lg:col-span-4 flex flex-col items-center justify-center p-6 bg-surface-container-highest/10 rounded-lg border border-outline/20 text-center space-y-4">
            <div className="w-36 aspect-[11/6] rounded-lg overflow-hidden border border-outline/30 bg-[#141614] flex items-center justify-center">
              <img
                src={ironRationLogo}
                alt="IronRation Official Logo"
                className="w-full h-full object-contain"
              />
            </div>
            <div>
              <div className="font-headline-sm text-body-md font-semibold text-inverse-on-surface">Daily Session Telemetry Ready</div>
              <div className="font-body-sm text-[11px] text-outline-variant">Physical sovereignty through execution.</div>
            </div>
            <Link
              to="/workout"
              className="w-full btn-kinetic-accent py-2.5 text-xs text-center shadow-sm"
            >
              Open 7-Day Workout Hub
            </Link>
          </div>

        </div>
      </section>

    </div>
  );
}
