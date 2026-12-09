import React, { useState, useEffect, useRef } from 'react';
import { createPortal } from 'react-dom';
import { Search, X, Dumbbell, Utensils, Lightbulb, Activity, ArrowRight } from 'lucide-react';
import { useNavigate } from 'react-router-dom';

const SEARCH_DATABASE = [
  { title: "Push / Pull / Legs (PPL) Split", category: "Workout", path: "/workout", icon: Dumbbell, desc: "Chest, Shoulders, Back, Legs complete split" },
  { title: "Upper / Lower Split", category: "Workout", path: "/workout", icon: Dumbbell, desc: "4-day power and density split" },
  { title: "15-Min Quick Upper Body Blast", category: "Workout", path: "/workout", icon: Dumbbell, desc: "Fast bodyweight routine for hostel rooms" },
  { title: "Custom Split Builder", category: "Workout", path: "/workout", icon: Dumbbell, desc: "Configure 4 custom exercise slots" },
  { title: "Mess Nutrition Calorie & Protein Tracker", category: "Mess Menu", path: "/meals", icon: Utensils, desc: "Calculate protein from paneer, dal, and eggs" },
  { title: "Hostel Kettle Egg Boiling & Oatmeal Hack", category: "Hostel Hacks", path: "/hacks", icon: Lightbulb, desc: "High protein cooking inside your room safely" },
  { title: "Budget Protein Powder & Peanut Butter Guide", category: "Hostel Hacks", path: "/hacks", icon: Lightbulb, desc: "Maximizing grams of protein per rupee" },
  { title: "Iron Shield Tier Progression", category: "Analytics", path: "/dashboard", icon: Activity, desc: "Level up from Bronze to Iron Titan" },
];

export default function SearchOverlay({ isOpen, onClose }) {
  const [query, setQuery] = useState('');
  const inputRef = useRef(null);
  const dialogRef = useRef(null);
  const previouslyFocusedElementRef = useRef(null);
  const navigate = useNavigate();

  // Focus the search input when the overlay opens and restore focus on close
  useEffect(() => {
    if (isOpen) {
      previouslyFocusedElementRef.current = document.activeElement;
      const timer = setTimeout(() => inputRef.current?.focus(), 50);
      return () => clearTimeout(timer);
    } else {
      setQuery('');
      if (previouslyFocusedElementRef.current && typeof previouslyFocusedElementRef.current.focus === 'function') {
        previouslyFocusedElementRef.current.focus();
        previouslyFocusedElementRef.current = null;
      }
    }
  }, [isOpen]);

  // Trap Tab/Shift+Tab and handle Escape to close while the overlay is open
  useEffect(() => {
    if (!isOpen) return;

    const handleKeyDown = (e) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        e.stopPropagation();
        onClose();
        return;
      }

      if (e.key === 'Tab') {
        if (!dialogRef.current) return;
        const focusableElements = dialogRef.current.querySelectorAll(
          'a[href], button:not([disabled]), textarea:not([disabled]), input:not([disabled]), select:not([disabled]), [tabindex]:not([tabindex="-1"])'
        );

        if (focusableElements.length === 0) {
          e.preventDefault();
          return;
        }

        const firstElement = focusableElements[0];
        const lastElement = focusableElements[focusableElements.length - 1];

        if (e.shiftKey) {
          if (document.activeElement === firstElement || !dialogRef.current.contains(document.activeElement)) {
            e.preventDefault();
            lastElement.focus();
          }
        } else {
          if (document.activeElement === lastElement || !dialogRef.current.contains(document.activeElement)) {
            e.preventDefault();
            firstElement.focus();
          }
        }
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen || typeof document === 'undefined') return null;

  const filteredResults = query.trim() === '' 
    ? SEARCH_DATABASE.slice(0, 5) 
    : SEARCH_DATABASE.filter(item => 
        item.title.toLowerCase().includes(query.toLowerCase()) || 
        item.category.toLowerCase().includes(query.toLowerCase()) ||
        item.desc.toLowerCase().includes(query.toLowerCase())
      );

  const handleSelect = (path) => {
    navigate(path);
    onClose();
  };

  return createPortal(
    <div 
      className="fixed inset-0 z-50 flex items-start justify-center pt-20 px-4 bg-black/70 backdrop-blur-sm animate-fade-in"
      onClick={onClose}
    >
      <div 
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="search-dialog-title"
        className="bg-surface border border-outline-variant/65 w-full max-w-2xl rounded-2xl shadow-2xl overflow-hidden animate-modal-enter"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Search Header */}
        <div className="p-4 border-b border-outline/25 flex items-center gap-3 bg-inverse-surface text-inverse-on-surface">
          <Search className="w-5 h-5 text-primary-container shrink-0" aria-hidden="true" />
          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search workouts, mess nutrition, hostel hacks, tools..."
            aria-label="Search workouts, mess nutrition, hostel hacks, tools"
            className="w-full bg-transparent text-inverse-on-surface placeholder:text-inverse-on-surface/55 font-medium text-base focus:outline-none"
          />
          {query && (
            <button 
              type="button"
              onClick={() => setQuery('')}
              className="text-inverse-on-surface/70 hover:text-inverse-on-surface p-1"
              aria-label="Clear search query"
            >
              <X className="w-4 h-4" aria-hidden="true" />
            </button>
          )}
          <button
            type="button"
            onClick={onClose}
            className="text-[10px] font-label-caps-sm font-bold px-2.5 py-1 bg-black/30 text-primary-container border border-outline/30 rounded-md hover:bg-black/45 transition-colors"
            aria-label="Close search dialog"
          >
            ESC
          </button>
        </div>

        {/* Results List */}
        <div className="max-h-96 overflow-y-auto p-3 space-y-1 bg-surface">
          <div className="px-3 py-1.5 type-label text-secondary">
            {query.trim() === '' ? 'Quick Access Shortcuts' : `Search Results (${filteredResults.length})`}
          </div>

          {filteredResults.length === 0 ? (
            <div className="p-8 text-center text-secondary">
              <p className="font-semibold text-on-surface">No combat intel found</p>
              <p className="text-xs text-outline mt-1">Try searching "PPL", "protein", "kettle", or "dashboard"</p>
            </div>
          ) : (
            filteredResults.map((item, idx) => {
              const Icon = item.icon;
              return (
                <button
                  key={idx}
                  onClick={() => handleSelect(item.path)}
                  className="w-full text-left flex items-center justify-between p-3 rounded-xl hover:bg-surface-container-low transition-colors group border border-transparent hover:border-primary/30"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="w-9 h-9 rounded-lg bg-primary/15 text-primary border border-primary/25 flex items-center justify-center shrink-0 group-hover:bg-primary group-hover:text-on-primary transition-colors">
                      <Icon className="w-4 h-4" aria-hidden="true" />
                    </div>
                    <div className="min-w-0">
                      <div className="text-sm font-semibold text-on-surface group-hover:text-primary truncate">
                        {item.title}
                      </div>
                      <div className="text-xs text-secondary truncate">
                        {item.desc}
                      </div>
                    </div>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <span className="text-[10px] uppercase font-bold tracking-wider px-2 py-0.5 rounded bg-surface-container text-secondary border border-surface-variant group-hover:bg-primary/15 group-hover:text-primary group-hover:border-primary/30">
                      {item.category}
                    </span>
                    <ArrowRight className="w-4 h-4 text-outline group-hover:text-primary group-hover:translate-x-0.5 transition-all" aria-hidden="true" />
                  </div>
                </button>
              );
            })
          )}
        </div>

        {/* Search Footer info */}
        <div className="p-3 bg-surface-container-low border-t border-surface-variant text-xs text-secondary flex items-center justify-between">
          <span>Navigate with click • Press <strong>ESC</strong> to dismiss</span>
          <h2 id="search-dialog-title" className="text-primary font-semibold text-xs m-0">IronRation Global Index</h2>
        </div>
      </div>
    </div>,
    document.body
  );
}
