import React, { useState } from 'react';
import { createPortal } from 'react-dom';
import { X, Scale, Calendar, CheckCircle2 } from 'lucide-react';
import { useAccessibleDialog } from '../hooks/useAccessibleDialog';
import { getLocalDateKey } from '../utils/chartMath';

export default function WeighInModal({ isOpen, onClose, onSaveWeight, lastWeight = null }) {
  const { dialogRef, handleBackdropClick } = useAccessibleDialog({ isOpen, onClose });
  const [weight, setWeight] = useState(lastWeight ?? '');
  const [date, setDate] = useState(() => getLocalDateKey());
  const [notes, setNotes] = useState('Morning weigh-in');
  const [bodyFat, setBodyFat] = useState('');

  // Sync weight & date whenever modal is opened
  React.useEffect(() => {
    if (isOpen) {
      setWeight(lastWeight !== null && lastWeight !== undefined && Number(lastWeight) > 0 ? lastWeight : '');
      setDate(getLocalDateKey());
    }
  }, [isOpen, lastWeight]);

  if (!isOpen || typeof document === 'undefined') return null;

  const handleSubmit = (e) => {
    e.preventDefault();
    const numWeight = Number(weight);
    if (isNaN(numWeight) || numWeight < 30 || numWeight > 300) return;

    const rawBf = bodyFat !== '' && bodyFat !== null ? Number(bodyFat) : NaN;
    const safeBf = !isNaN(rawBf) && rawBf >= 2 && rawBf <= 70 ? rawBf : null;

    onSaveWeight({
      id: `w_${Date.now()}`,
      date: date || getLocalDateKey(),
      weight: numWeight,
      bodyFat: safeBf,
      notes: notes.trim() || 'Morning weigh-in',
    });
    setBodyFat('');
    onClose();
  };

  return createPortal(
    <div 
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/65 backdrop-blur-sm animate-fade-in"
      onClick={handleBackdropClick}
    >
      <div 
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="weigh-in-modal-title"
        tabIndex={-1}
        className="modal-shell w-full max-w-md relative"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="bg-inverse-surface border-b border-outline/20 p-5 text-inverse-on-surface relative flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="p-2.5 bg-primary-container/20 rounded-lg border border-primary-container/30 text-primary-container shrink-0">
              <Scale className="w-5 h-5" />
            </div>
            <div>
              <div className="font-label-caps-sm text-[10px] uppercase tracking-widest text-primary-container">
                Body Composition // Telemetry Entry
              </div>
              <h3 id="weigh-in-modal-title" className="font-headline-md text-headline-md text-inverse-on-surface mt-0.5">
                Daily Soldier Weigh-In
              </h3>
              <p className="font-body-sm text-xs text-outline-variant">
                Calibrate your Exponential Moving Average (EMA) curve
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close weigh-in modal"
            className="text-outline-variant hover:text-inverse-on-surface p-2 rounded-lg hover:bg-surface-container-highest/15 transition-colors shrink-0"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Form */}
        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          
          <div>
            <label htmlFor="weigh-in-date" className="block font-label-caps-sm text-label-caps-sm text-secondary uppercase mb-1.5">
              LOGGING DATE
            </label>
            <div className="relative">
              <Calendar className="w-4 h-4 text-outline absolute left-3 top-3" />
              <input
                id="weigh-in-date"
                type="date"
                required
                value={date}
                onChange={(e) => setDate(e.target.value)}
                className="w-full h-10 pl-9 pr-3 bg-surface-container-low border border-surface-variant rounded-lg font-body-sm text-sm font-semibold text-on-surface focus:outline-none focus:bg-surface-container-lowest focus:border-on-surface transition-colors tabular-nums"
              />
            </div>
          </div>

          <div>
            <label htmlFor="weigh-in-weight" className="block font-label-caps-sm text-label-caps-sm text-secondary uppercase mb-1.5">
              SCALE WEIGHT (KG)
            </label>
            <div className="relative">
              <Scale className="w-4 h-4 text-outline absolute left-3 top-3" />
              <input
                id="weigh-in-weight"
                type="number"
                step="0.1"
                min="30"
                max="300"
                required
                value={weight}
                onChange={(e) => setWeight(e.target.value)}
                className="w-full h-10 pl-9 pr-3 bg-surface-container-low border border-surface-variant rounded-lg font-headline-sm text-base font-bold text-on-surface focus:outline-none focus:bg-surface-container-lowest focus:border-on-surface transition-colors tabular-nums"
              />
            </div>
            <div className="flex justify-between items-center text-[11px] text-outline mt-1.5">
              <span>Standard morning weigh-in after waking</span>
              <span className="font-semibold text-primary">±0.1kg precision</span>
            </div>
          </div>

          <div>
            <label htmlFor="weigh-in-bodyfat" className="block font-label-caps-sm text-label-caps-sm text-secondary uppercase mb-1.5">
              BODY FAT % ESTIMATE (OPTIONAL)
            </label>
            <input
              id="weigh-in-bodyfat"
              type="number"
              step="0.1"
              min="2"
              max="70"
              placeholder="e.g. 14.5"
              value={bodyFat}
              onChange={(e) => setBodyFat(e.target.value)}
              className="w-full h-10 px-3 bg-surface-container-low border border-surface-variant rounded-lg font-body-sm text-sm font-semibold text-on-surface placeholder:text-outline focus:outline-none focus:bg-surface-container-lowest focus:border-on-surface transition-colors tabular-nums"
            />
          </div>

          <div>
            <label htmlFor="weigh-in-notes" className="block font-label-caps-sm text-label-caps-sm text-secondary uppercase mb-1.5">
              SESSION / NUTRITION NOTES
            </label>
            <input
              id="weigh-in-notes"
              type="text"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="e.g. High hydration day, 32 pushups PR"
              className="w-full h-10 px-3 bg-surface-container-low border border-surface-variant rounded-lg font-body-sm text-xs font-medium text-on-surface placeholder:text-outline focus:outline-none focus:bg-surface-container-lowest focus:border-on-surface transition-colors"
            />
          </div>

          <div className="pt-2">
            <button
              type="submit"
              className="w-full btn-kinetic-accent py-3 text-xs flex items-center justify-center gap-2"
            >
              <CheckCircle2 className="w-4 h-4" />
              <span>Save Weigh-In & Re-Smooth Curve</span>
            </button>
          </div>

        </form>

      </div>
    </div>,
    document.body
  );
}
