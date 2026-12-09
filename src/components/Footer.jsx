import React from 'react';
import { Link } from 'react-router-dom';
import { Shield, LifeBuoy, Heart, Flame, Sparkles } from 'lucide-react';
import ironRationLogo from '../assets/logo.webp';

// Custom SVG Brand Icons
function GithubIcon({ className = "w-4 h-4" }) {
  return (
    <svg className={className} fill="currentColor" viewBox="0 0 24 24" aria-hidden="true">
      <path fillRule="evenodd" clipRule="evenodd" d="M12 2C6.477 2 2 6.484 2 12.017c0 4.425 2.865 8.18 6.839 9.504.5.092.682-.217.682-.483 0-.237-.008-.868-.013-1.703-2.782.605-3.369-1.343-3.369-1.343-.454-1.158-1.11-1.466-1.11-1.466-.908-.62.069-.608.069-.608 1.003.07 1.53 1.032 1.53 1.032.892 1.53 2.341 1.088 2.91.832.092-.647.35-1.088.636-1.338-2.22-.253-4.555-1.113-4.555-4.951 0-1.093.39-1.988 1.029-2.688-.103-.253-.446-1.272.098-2.65 0 0 .84-.27 2.75 1.026A9.564 9.564 0 0112 6.844c.85.004 1.705.115 2.504.337 1.909-1.296 2.747-1.027 2.747-1.027.546 1.379.202 2.398.1 2.651.64.7 1.028 1.595 1.028 2.688 0 3.848-2.339 4.695-4.566 4.943.359.309.678.92.678 1.855 0 1.338-.012 2.419-.012 2.747 0 .268.18.58.688.482A10.019 10.019 0 0022 12.017C22 6.484 17.522 2 12 2z"/>
    </svg>
  );
}

function InstagramIcon({ className = "w-4 h-4" }) {
  return (
    <svg className={className} fill="currentColor" viewBox="0 0 24 24" aria-hidden="true">
      <path d="M12 2.163c3.204 0 3.584.012 4.85.07 3.252.148 4.771 1.691 4.919 4.919.058 1.265.069 1.645.069 4.849 0 3.205-.012 3.584-.069 4.849-.149 3.225-1.664 4.771-4.919 4.919-1.266.058-1.644.07-4.85.07-3.204 0-3.584-.012-4.849-.07-3.26-.149-4.771-1.699-4.919-4.92-.058-1.265-.07-1.644-.07-4.849 0-3.204.013-3.583.07-4.849.149-3.227 1.664-4.771 4.919-4.919 1.266-.057 1.645-.069 4.849-.069zm0-2.163c-3.259 0-3.667.014-4.947.072-4.358.2-6.78 2.618-6.98 6.98-.059 1.281-.073 1.689-.073 4.948 0 3.259.014 3.668.072 4.948.2 4.358 2.618 6.78 6.98 6.98 1.281.058 1.689.072 4.948.072 3.259 0 3.668-.014 4.948-.072 4.354-.2 6.782-2.618 6.979-6.98.059-1.28.073-1.689.073-4.948 0-3.259-.014-3.667-.072-4.947-.196-4.354-2.617-6.78-6.979-6.98-1.281-.059-1.69-.073-4.949-.073zm0 5.838c-3.403 0-6.162 2.759-6.162 6.162s2.759 6.163 6.162 6.163 6.162-2.759 6.162-6.163c0-3.403-2.759-6.162-6.162-6.162zm0 10.162c-2.209 0-4-1.79-4-4 0-2.209 1.791-4 4-4s4 1.791 4 4c0 2.21-1.791 4-4 4zm6.406-11.845c-.796 0-1.441.645-1.441 1.44s.645 1.44 1.441 1.44c.795 0 1.439-.645 1.439-1.44s-.644-1.44-1.439-1.44z"/>
    </svg>
  );
}

function LinkedinIcon({ className = "w-4 h-4" }) {
  return (
    <svg className={className} fill="currentColor" viewBox="0 0 24 24" aria-hidden="true">
      <path d="M19 0h-14c-2.761 0-5 2.239-5 5v14c0 2.761 2.239 5 5 5h14c2.762 0 5-2.239 5-5v-14c0-2.761-2.238-5-5-5zm-11 19h-3v-11h3v11zm-1.5-12.268c-.966 0-1.75-.79-1.75-1.764s.784-1.764 1.75-1.764 1.75.79 1.75 1.764-.783 1.764-1.75 1.764zm13.5 12.268h-3v-5.604c0-3.368-4-3.113-4 0v5.604h-3v-11h3v1.765c1.396-2.586 7-2.777 7 2.476v6.759z"/>
    </svg>
  );
}

export default function Footer() {
  return (
    <footer className="bg-surface-container-low border-t border-surface-variant text-on-surface mt-12 transition-colors overflow-hidden">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-space-xl py-10 md:py-12">
        <div className="grid grid-cols-1 md:grid-cols-12 gap-8 lg:gap-12 items-start">
          
          {/* Bottom-Left: Brand Mark & Identity */}
          <div className="md:col-span-4 space-y-4">
            <Link to="/" className="inline-flex items-center gap-3 group">
              <div 
                className="w-16 h-9 rounded-lg overflow-hidden border border-surface-variant shadow-sm bg-[#141614] flex items-center justify-center group-hover:border-primary transition-colors shrink-0"
              >
                <img
                  src={ironRationLogo}
                  alt="IronRation logo"
                  className="w-full h-full object-contain"
                />
              </div>
              <div className="flex flex-col">
                <span className="text-xl font-bold font-headline-sm text-on-surface tracking-tight uppercase">
                  IRON<span className="text-primary font-bold">RATION</span>
                </span>
                <span className="font-label-caps-sm text-label-caps-sm uppercase tracking-widest text-outline">
                  Sports Science Telemetry
                </span>
              </div>
            </Link>
            <p className="font-body-md text-body-md text-secondary leading-relaxed max-w-sm">
              The high-craft sports science and nutrition blueprint for student-athletes and cadets navigating hostel constraints and physical development.
            </p>
            <div className="flex items-center gap-2 font-label-caps-sm text-label-caps-sm uppercase tracking-wider text-secondary bg-surface-container px-3 py-1.5 rounded-lg border border-surface-variant w-fit">
              <span className="w-1.5 h-1.5 rounded-full bg-primary" />
              <span>Version 2.0 • Kinetic Atelier Core</span>
            </div>
          </div>

          {/* Bottom-Center: Mission Statement & Internal Links */}
          <div className="md:col-span-5 space-y-3">
            <h4 className="font-label-caps-md text-label-caps-md uppercase tracking-wider text-on-surface flex items-center gap-2">
              <span className="material-symbols-outlined text-primary text-base">verified</span>
              <span>Mission Statement & Protocol</span>
            </h4>
            <p className="font-body-sm text-body-sm text-secondary leading-relaxed">
              We engineer disciplined performance. IronRation bridges the gap between campus dining halls, training schedules, and athletic conditioning. We transform constraints into fuel for physical sovereignty.
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-2 font-body-sm text-body-sm text-secondary">
              <Link to="/meals" className="flex items-center gap-2 hover:text-on-surface transition-colors group">
                <span className="w-1.5 h-1.5 rounded-full bg-primary group-hover:scale-125 transition-transform" />
                <span>Mess 7x4 OCR Tracker</span>
              </Link>
              <Link to="/workout" className="flex items-center gap-2 hover:text-on-surface transition-colors group">
                <span className="w-1.5 h-1.5 rounded-full bg-secondary group-hover:scale-125 transition-transform" />
                <span>7-Day Gym & Calisthenics</span>
              </Link>
              <Link to="/hacks" className="flex items-center gap-2 hover:text-on-surface transition-colors group">
                <span className="w-1.5 h-1.5 rounded-full bg-primary group-hover:scale-125 transition-transform" />
                <span>Room No-Cook Recipes</span>
              </Link>
              <Link to="/dashboard" className="flex items-center gap-2 hover:text-on-surface transition-colors group">
                <span className="w-1.5 h-1.5 rounded-full bg-secondary group-hover:scale-125 transition-transform" />
                <span>EMA Weight Curve Analytics</span>
              </Link>
            </div>
          </div>

          {/* Bottom-Right: Social Links & Support */}
          <div className="md:col-span-3 space-y-3">
            <h4 className="font-label-caps-md text-label-caps-md uppercase tracking-wider text-on-surface">
              Cadet Network & Support
            </h4>
            <p className="font-body-sm text-body-sm text-secondary">
              Connect with fellow athletes and telemetry units:
            </p>
            <div className="flex flex-wrap gap-2.5 pt-1">
              <a
                href="https://instagram.com"
                target="_blank"
                rel="noreferrer"
                className="p-2 bg-surface-container hover:bg-surface-container-high border border-surface-variant text-secondary hover:text-on-surface rounded-lg transition-colors"
                aria-label="Instagram"
              >
                <InstagramIcon className="w-4 h-4" />
              </a>
              <a
                href="https://github.com"
                target="_blank"
                rel="noreferrer"
                className="p-2 bg-surface-container hover:bg-surface-container-high border border-surface-variant text-secondary hover:text-on-surface rounded-lg transition-colors"
                aria-label="GitHub"
              >
                <GithubIcon className="w-4 h-4" />
              </a>
              <a
                href="https://linkedin.com"
                target="_blank"
                rel="noreferrer"
                className="p-2 bg-surface-container hover:bg-surface-container-high border border-surface-variant text-secondary hover:text-on-surface rounded-lg transition-colors"
                aria-label="LinkedIn"
              >
                <LinkedinIcon className="w-4 h-4" />
              </a>
              <a
                href="mailto:support@ironration.app"
                className="p-2 bg-surface-container hover:bg-surface-container-high border border-surface-variant text-secondary hover:text-on-surface rounded-lg transition-colors"
                aria-label="Support Desk"
              >
                <LifeBuoy className="w-4 h-4" />
              </a>
            </div>

            <div className="pt-2 font-body-sm text-body-sm text-outline">
              Direct Contact: <a href="mailto:hq@ironration.app" className="font-semibold text-primary hover:underline transition-colors">hq@ironration.app</a>
            </div>
          </div>

        </div>

        {/* Bottom copyright line */}
        <div className="mt-12 pt-6 border-t border-surface-variant flex flex-col sm:flex-row items-center justify-between font-body-sm text-body-sm text-outline gap-4">
          <p>© {new Date().getFullYear()} IronRation Sports Science. All rights reserved.</p>
          <div className="flex items-center gap-1.5 text-secondary font-medium">
            <span>Engineered for collegiate athletes & hostel warriors</span>
          </div>
        </div>
      </div>
    </footer>
  );
}

