import React, { useState } from 'react';
import { NavLink, Link, useLocation } from 'react-router-dom';
import { 
  Dumbbell, 
  Utensils, 
  Lightbulb, 
  BarChart3, 
  Search, 
  User, 
  Shield, 
  Menu, 
  X,
  Flame
} from 'lucide-react';
import ironRationLogo from '../assets/logo.webp';

export default function Navbar({ onOpenSearch, onOpenAuth, user }) {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const location = useLocation();

  const navLinks = [
    { name: 'Workouts', path: '/workout', icon: Dumbbell },
    { name: 'Mess Menu', path: '/meals', icon: Utensils },
    { name: 'Hostel Hacks', path: '/hacks', icon: Lightbulb },
    { name: 'Analytics Dashboard', path: '/dashboard', icon: BarChart3 },
  ];

  return (
    <header className="sticky top-0 z-40 bg-[#0b0e14]/95 backdrop-blur-md border-b border-slate-800 shadow-[0_4px_20px_rgba(0,0,0,0.5)] transition-all">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex items-center justify-between h-16 md:h-20 gap-2">
          
          {/* Brand Logo & Title with Official Flaming IR Emblem */}
          <Link 
            to="/" 
            className="flex items-center gap-2.5 sm:gap-3 group shrink-0"
            onClick={() => setMobileMenuOpen(false)}
          >
            <div 
              className="relative w-16 h-9 md:w-20 md:h-11 rounded-xl overflow-hidden border border-slate-700/80 shadow-md group-hover:border-purple-500/60 transition-all duration-300 bg-[#141614] flex items-center justify-center shrink-0"
            >
              <img
                src={ironRationLogo}
                alt="IronRation logo"
                className="w-full h-full object-contain"
              />
            </div>
            <div className="flex flex-col">
              <span className="text-lg sm:text-xl md:text-2xl font-black tracking-tight font-heading text-white flex items-center gap-1.5">
                IRON<span className="text-purple-400">RATION</span>
                <span className="w-2 h-2 rounded-full bg-orange-500 shadow-[0_0_8px_rgba(234,88,12,0.8)]" aria-hidden="true" />
              </span>
              <span className="text-[10px] font-mono font-bold tracking-widest text-slate-400 uppercase hidden sm:block">
                Fuel • Strength • Survival
              </span>
            </div>
          </Link>

          {/* Center: Tactile Command Deck Navigation Links */}
          <nav className="hidden lg:flex items-center gap-2" aria-label="Main Navigation">
            {navLinks.map((link) => {
              const Icon = link.icon;
              const isActive = location.pathname === link.path;
              return (
                <NavLink
                  key={link.path}
                  to={link.path}
                  className={`btn-3d-nav text-xs font-semibold flex items-center gap-2 ${isActive ? 'active' : ''}`}
                >
                  <Icon className={`w-3.5 h-3.5 ${isActive ? 'text-orange-400' : 'text-purple-400'}`} />
                  <span>{link.name}</span>
                  {isActive && (
                    <span className="w-1.5 h-1.5 rounded-full bg-orange-500 shadow-[0_0_6px_rgba(234,88,12,0.8)]" aria-hidden="true" />
                  )}
                </NavLink>
              );
            })}
          </nav>

          {/* Right: Search, Auth & Profile Badge */}
          <div className="flex items-center gap-2 sm:gap-2.5 shrink-0">
            {/* Global Search Button */}
            <button
              onClick={onOpenSearch}
              className="flex items-center gap-2 px-3 py-2 bg-slate-900/90 hover:bg-slate-800 text-slate-300 hover:text-white border border-slate-700/80 hover:border-purple-500/50 rounded-xl transition-all text-xs font-medium"
              title="Quick Search (Ctrl + K or /)"
              aria-label="Search workouts, mess nutrition, hostel hacks"
            >
              <Search className="w-3.5 h-3.5 text-purple-400" />
              <span className="hidden md:inline">Search</span>
              <kbd className="hidden md:inline-block px-1.5 py-0.5 text-[10px] font-mono bg-slate-800 rounded border border-slate-700 text-slate-400">
                /
              </kbd>
            </button>

            {/* User Profile / Auth Button */}
            {user ? (
              <button
                onClick={onOpenAuth}
                className="flex items-center gap-2 p-1.5 sm:px-3 sm:py-2 bg-slate-900/90 hover:bg-slate-800 border border-slate-700 hover:border-purple-500/50 rounded-xl transition-colors shadow-sm"
                aria-label={`User profile: ${user.name}`}
              >
                <div className="w-7 h-7 rounded-lg bg-gradient-to-tr from-purple-600 to-orange-500 text-white flex items-center justify-center font-bold text-xs shadow-sm">
                  {user.name.charAt(0).toUpperCase()}
                </div>
                <div className="hidden sm:flex flex-col text-left">
                  <span className="text-xs font-bold text-slate-200 leading-tight">
                    {user.name}
                  </span>
                  <span className="text-[10px] font-semibold text-orange-400 flex items-center gap-0.5">
                    <Shield className="w-2.5 h-2.5 text-orange-500" />
                    {user.goal === 'cut' ? 'Lean Cut' : 'Mass Bulk'}
                  </span>
                </div>
              </button>
            ) : (
              <div className="flex items-center gap-2">
                <button
                  onClick={onOpenAuth}
                  className="btn-command-primary text-xs uppercase tracking-wider py-2 px-3.5 flex items-center gap-1.5 shadow-sm"
                  aria-label="Sign In"
                >
                  <User className="w-3.5 h-3.5" />
                  <span>Sign In</span>
                </button>
              </div>
            )}

            {/* Mobile Menu Hamburger */}
            <button
              onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
              className="lg:hidden p-2 text-slate-300 hover:text-white rounded-xl hover:bg-slate-800 border border-slate-800 hover:border-slate-700 transition-colors"
              aria-label={mobileMenuOpen ? "Close navigation menu" : "Open navigation menu"}
              aria-expanded={mobileMenuOpen}
              aria-controls="mobile-navigation-drawer"
            >
              {mobileMenuOpen ? <X className="w-5 h-5 text-slate-200" /> : <Menu className="w-5 h-5 text-slate-200" />}
            </button>
          </div>
        </div>
      </div>

      {/* Mobile Drawer */}
      {mobileMenuOpen && (
        <div 
          id="mobile-navigation-drawer"
          className="lg:hidden border-t border-slate-800 bg-[#0d1117]/98 backdrop-blur-md px-4 pt-3 pb-5 space-y-2 animate-fade-in shadow-2xl"
        >
          <div className="text-[11px] font-mono font-bold uppercase tracking-wider text-slate-400 px-2 py-1">
            Tactical Operations
          </div>
          <nav className="flex flex-col gap-1.5" aria-label="Mobile Navigation">
            {navLinks.map((link) => {
              const Icon = link.icon;
              const isActive = location.pathname === link.path;
              return (
                <NavLink
                  key={link.path}
                  to={link.path}
                  onClick={() => setMobileMenuOpen(false)}
                  className={`flex items-center gap-3 px-3.5 py-2.5 rounded-xl font-bold text-sm transition-all ${
                    isActive
                      ? 'bg-slate-800 text-white border border-slate-700 shadow-md'
                      : 'text-slate-300 hover:bg-slate-800/60 hover:text-white border border-transparent'
                  }`}
                >
                  <Icon className={`w-4 h-4 ${isActive ? 'text-orange-400' : 'text-purple-400'}`} />
                  <span>{link.name}</span>
                  {isActive && (
                    <span className="ml-auto w-1.5 h-1.5 rounded-full bg-orange-500 shadow-[0_0_6px_rgba(234,88,12,0.8)]" aria-hidden="true" />
                  )}
                </NavLink>
              );
            })}
          </nav>

          <div className="pt-3 border-t border-slate-800 flex flex-col gap-2">
            <div className="flex items-center justify-between px-2 py-1 text-xs text-slate-400 font-mono">
              <span>Current Status:</span>
              <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-bold text-amber-300 bg-slate-900 border border-slate-700 shadow-sm">
                <Shield className="w-3 h-3 text-amber-400" />
                <span>{user?.tier || (user?.isGuest ? 'Iron Shield: Bronze' : user?.onboardingCompleted ? 'Active Cadet' : 'Setup Pending')}</span>
              </span>
            </div>
          </div>
        </div>
      )}
    </header>
  );
}

