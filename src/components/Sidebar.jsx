import React from 'react';
import { NavLink, useLocation, useNavigate } from 'react-router-dom';
import ironRationLogo from '../assets/logo.webp';

export default function Sidebar({ isOpen, onClose, onOpenAuth, onOpenWeighIn, user }) {
  const location = useLocation();
  const navigate = useNavigate();

  const navItems = [
    {
      name: 'Overview',
      path: '/',
      icon: 'dashboard',
      exact: true,
    },
    {
      name: 'Workout Suite',
      path: '/workout',
      icon: 'fitness_center',
      isMatch: (loc) => loc.pathname === '/workout' && !loc.search.includes('tab=library') && !loc.search.includes('category=library'),
    },
    {
      name: 'Exercise Library',
      path: '/workout?tab=library',
      icon: 'menu_book',
      isMatch: (loc) => loc.pathname === '/workout' && (loc.search.includes('tab=library') || loc.search.includes('category=library')),
    },
    {
      name: 'Dining Command',
      path: '/meals',
      icon: 'restaurant',
      isMatch: (loc) => loc.pathname === '/meals',
    },
    {
      name: 'Hostel Hacks',
      path: '/hacks',
      icon: 'cottage',
      isMatch: (loc) => loc.pathname === '/hacks',
    },
    {
      name: 'Body Composition',
      path: '/dashboard',
      icon: 'monitoring',
      isMatch: (loc) => loc.pathname === '/dashboard',
    },
    {
      name: 'Settings & Profile',
      path: '/dashboard',
      icon: 'tune',
      onClick: (e) => {
        if (onOpenAuth) {
          e.preventDefault();
          onOpenAuth();
          if (onClose) onClose();
        }
      },
      isMatch: () => false,
    },
  ];

  const handleNavClick = (item, e) => {
    if (item.onClick) {
      item.onClick(e);
      return;
    }
    if (onClose) onClose();
  };

  const handleLogMetricClick = () => {
    if (onOpenWeighIn) {
      onOpenWeighIn();
    } else {
      navigate('/dashboard?action=weighin');
    }
    if (onClose) onClose();
  };

  // Derive display values from authenticated user (never show Cadet Rex for registered users)
  const displayName = user?.name || (user?.isGuest ? 'Cadet Rex' : user ? (user.email?.split('@')[0] || 'Cadet') : 'Guest');
  const userInitials = displayName
    .split(/\s+/)
    .filter(Boolean)
    .map((n) => n[0])
    .join('')
    .slice(0, 2)
    .toUpperCase() || 'IR';
  const userName = displayName;
  const userTier = user?.goal === 'cut' ? 'LEAN CUT' : user?.goal === 'bulk' ? 'MASS BULK' : 'SETUP';
  const userStatus = !user
    ? 'Signed Out'
    : user?.isGuest
      ? 'Guest Cadet • Local'
      : user?.onboardingCompleted
        ? 'Campus Telemetry • Active'
        : 'Calibration Pending';

  return (
    <>
      {/* Mobile Backdrop Overlay */}
      {isOpen && (
        <div
          className="fixed inset-0 bg-black/60 backdrop-blur-sm z-40 lg:hidden transition-opacity duration-300"
          onClick={onClose}
          aria-hidden="true"
        />
      )}

      {/* Persistent Left Sidebar Rail */}
      <aside
        className={`fixed left-0 top-0 h-full w-64 bg-inverse-surface text-inverse-on-surface z-50 flex flex-col justify-between border-r border-outline/20 transition-transform duration-300 ease-in-out select-none ${
          isOpen ? 'translate-x-0' : '-translate-x-full lg:translate-x-0'
        }`}
      >
        <div className="flex flex-col flex-1 min-h-0">
          {/* Brand Header */}
          <div className="h-16 px-space-lg flex items-center justify-between border-b border-outline/20">
            <NavLink
              to="/"
              onClick={() => onClose && onClose()}
              className="flex items-center gap-space-sm group"
            >
              <div className="w-12 h-7 sm:w-14 sm:h-8 rounded-lg overflow-hidden flex items-center justify-center bg-[#141614] border border-outline/30 group-hover:border-primary-container/60 transition-colors shrink-0">
                <img
                  src={ironRationLogo}
                  alt="IronRation logo"
                  className="w-full h-full object-contain"
                />
              </div>
              <div className="flex flex-col">
                <span className="font-headline-sm text-headline-sm font-bold uppercase tracking-wider text-inverse-on-surface leading-tight">
                  IronRation
                </span>
                <span className="font-label-caps-sm text-label-caps-sm uppercase tracking-widest text-outline-variant">
                  Sports Science
                </span>
              </div>
            </NavLink>

            {/* Mobile Close Button */}
            <button
              type="button"
              onClick={onClose}
              className="lg:hidden p-1.5 text-outline-variant hover:text-inverse-on-surface rounded-lg hover:bg-surface-container-highest/10 transition-colors"
              aria-label="Close navigation sidebar"
            >
              <span className="material-symbols-outlined text-xl">close</span>
            </button>
          </div>

          {/* Section Marker */}
          <div className="px-space-md py-space-sm">
            <div className="px-space-sm py-space-xs font-label-caps-sm text-label-caps-sm uppercase tracking-widest text-outline-variant">
              Telemetry Core
            </div>
          </div>

          {/* Navigation Links */}
          <nav className="flex-1 px-space-sm space-y-1 overflow-y-auto">
            {navItems.map((item) => {
              const active = item.isMatch
                ? item.isMatch(location)
                : item.exact
                ? location.pathname === item.path && !location.search
                : location.pathname.startsWith(item.path);

              return (
                <NavLink
                  key={item.name}
                  to={item.path}
                  onClick={(e) => handleNavClick(item, e)}
                  className={`flex items-center gap-space-sm px-space-md py-space-sm rounded-lg transition-colors font-body-md text-body-md ${
                    active
                      ? 'bg-surface-container-highest/20 text-primary-container font-semibold border-l-2 border-primary-container'
                      : 'text-outline-variant hover:bg-surface-container-highest/10 hover:text-inverse-on-surface'
                  }`}
                >
                  <span className="material-symbols-outlined text-xl">{item.icon}</span>
                  <span>{item.name}</span>
                </NavLink>
              );
            })}
          </nav>
        </div>

        {/* Bottom User & Sync Telemetry Cluster */}
        <div className="p-space-md border-t border-outline/20 space-y-space-md bg-inverse-surface">
          {/* Quick Action: Log Metric */}
          <button
            type="button"
            onClick={handleLogMetricClick}
            className="w-full flex items-center justify-between px-space-md py-space-sm bg-primary-container text-on-primary-fixed rounded-lg font-label-caps-md text-label-caps-md uppercase tracking-wider hover:bg-primary-fixed-dim transition-colors shadow-sm"
          >
            <span className="flex items-center gap-space-xs font-semibold">
              <span className="material-symbols-outlined text-base">add_circle</span>
              Log Metric
            </span>
            <span className="px-space-xs py-0.5 rounded-full bg-on-primary-fixed text-primary-container font-label-caps-sm text-label-caps-sm">
              SYNC
            </span>
          </button>

          {/* Athlete Profile Badge (Clicking opens Auth/Profile Modal) */}
          <div
            onClick={() => {
              if (onOpenAuth) onOpenAuth();
              if (onClose) onClose();
            }}
            className="flex items-center gap-space-sm p-space-sm rounded-lg bg-surface-container-highest/10 border border-outline/20 hover:border-primary-container/40 hover:bg-surface-container-highest/20 transition-all cursor-pointer group"
            title="Open Cadet Profile Settings"
            role="button"
            tabIndex={0}
            onKeyDown={(e) => {
              if (e.key === 'Enter' || e.key === ' ') {
                if (onOpenAuth) onOpenAuth();
                if (onClose) onClose();
              }
            }}
          >
            <div className="w-8 h-8 rounded-full bg-surface-container-highest text-primary-container font-semibold flex items-center justify-center text-xs ring-1 ring-primary-container/40 select-none shrink-0 group-hover:ring-primary-container transition-all overflow-hidden">
              {user?.avatarUrl ? (
                <img
                  src={user.avatarUrl}
                  alt={userName}
                  className="w-full h-full object-cover"
                  referrerPolicy="no-referrer"
                />
              ) : (
                userInitials
              )}
            </div>
            <div className="flex flex-col min-w-0 flex-1">
              <div className="flex items-center justify-between gap-1">
                <span className="font-headline-sm text-body-sm font-semibold text-inverse-on-surface truncate">
                  {userName}
                </span>
                <span className="font-label-caps-sm text-[9px] uppercase px-1 py-0.2 bg-primary-container/20 text-primary-container rounded shrink-0">
                  {userTier}
                </span>
              </div>
              <span className="font-body-sm text-[11px] text-outline-variant truncate">
                {userStatus}
              </span>
            </div>
          </div>
        </div>
      </aside>
    </>
  );
}
