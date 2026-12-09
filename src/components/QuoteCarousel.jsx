import React, { useState, useEffect } from 'react';
import { Quote, ChevronLeft, ChevronRight, Flame } from 'lucide-react';
import { MOTIVATIONAL_QUOTES } from '../data/quotes';

export default function QuoteCarousel() {
  const [currentIndex, setCurrentIndex] = useState(0);
  const [progress, setProgress] = useState(0);
  const [isPaused, setIsPaused] = useState(false);

  const duration = 8000; // 8 seconds per quote
  const intervalStep = 100;

  useEffect(() => {
    if (isPaused) return;

    const timer = setInterval(() => {
      setProgress((prev) => {
        if (prev >= 100) {
          setCurrentIndex((idx) => (idx + 1) % MOTIVATIONAL_QUOTES.length);
          return 0;
        }
        return prev + (intervalStep / duration) * 100;
      });
    }, intervalStep);

    return () => clearInterval(timer);
  }, [isPaused]);

  const handleNext = () => {
    setCurrentIndex((prev) => (prev + 1) % MOTIVATIONAL_QUOTES.length);
    setProgress(0);
  };

  const handlePrev = () => {
    setCurrentIndex((prev) => (prev - 1 + MOTIVATIONAL_QUOTES.length) % MOTIVATIONAL_QUOTES.length);
    setProgress(0);
  };

  const currentQuote = MOTIVATIONAL_QUOTES[currentIndex];

  return (
    <div 
      className="relative max-w-3xl mx-auto w-full"
      onMouseEnter={() => setIsPaused(true)}
      onMouseLeave={() => setIsPaused(false)}
    >
      <div className="surface-hero p-6 md:p-8 relative overflow-hidden group">
        {/* Subtle top progress bar */}
        <div className="absolute top-0 left-0 right-0 h-1 bg-surface-container-high">
          <div 
            className="h-full bg-gradient-to-r from-primary via-primary-container to-primary transition-all duration-100 ease-linear"
            style={{ width: `${progress}%` }}
          />
        </div>

        {/* Decorative Quote Mark */}
        <div className="absolute -top-3 right-6 text-outline-variant/25 pointer-events-none select-none">
          <Quote className="w-20 h-20 opacity-40 rotate-180" />
        </div>

        {/* Content Container */}
        <div className="relative z-10 flex flex-col items-center text-center">
          {/* Badge */}
          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full type-label text-primary bg-primary/10 border border-primary/25 mb-4">
            <Flame className="w-3.5 h-3.5 text-primary fill-primary/30" />
            {currentQuote.tag}
          </div>

          {/* Quote Text */}
          <p className="text-lg md:text-xl font-bold text-on-surface leading-relaxed font-heading min-h-[64px] flex items-center justify-center">
            "{currentQuote.quote}"
          </p>

          {/* Author */}
          <div className="mt-3 text-sm font-semibold text-secondary flex items-center gap-2">
            <span className="w-4 h-0.5 bg-primary inline-block rounded-full" />
            <span>{currentQuote.author}</span>
            <span className="w-4 h-0.5 bg-primary inline-block rounded-full" />
          </div>
        </div>

        {/* Arrow Navigation buttons */}
        <button
          onClick={handlePrev}
          aria-label="Previous quote"
          className="absolute left-3 top-1/2 -translate-y-1/2 w-8 h-8 rounded-full bg-surface-container-low/90 hover:bg-surface-container-high text-on-surface flex items-center justify-center opacity-85 sm:opacity-0 sm:group-hover:opacity-100 focus-visible:opacity-100 transition-opacity border border-outline-variant/60 shadow-sm"
        >
          <ChevronLeft className="w-4 h-4" />
        </button>
        <button
          onClick={handleNext}
          aria-label="Next quote"
          className="absolute right-3 top-1/2 -translate-y-1/2 w-8 h-8 rounded-full bg-surface-container-low/90 hover:bg-surface-container-high text-on-surface flex items-center justify-center opacity-85 sm:opacity-0 sm:group-hover:opacity-100 focus-visible:opacity-100 transition-opacity border border-outline-variant/60 shadow-sm"
        >
          <ChevronRight className="w-4 h-4" />
        </button>

        {/* Manual Indicator Dots */}
        <div className="flex items-center justify-center gap-2 mt-6">
          {MOTIVATIONAL_QUOTES.map((_, idx) => (
            <button
              key={idx}
              onClick={() => {
                setCurrentIndex(idx);
                setProgress(0);
              }}
              aria-label={`Jump to quote ${idx + 1}`}
              className={`transition-all duration-300 rounded-full ${
                currentIndex === idx
                  ? 'w-6 h-2 bg-primary'
                  : 'w-2 h-2 bg-outline-variant hover:bg-outline'
              }`}
            />
          ))}
        </div>
      </div>
    </div>
  );
}
