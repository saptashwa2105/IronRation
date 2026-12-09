import { useEffect, useRef } from 'react';

/**
 * Custom hook to provide comprehensive accessibility behaviors for modal dialogs:
 * - Focus initial element or first focusable element on open
 * - Trap Tab / Shift+Tab inside the dialog
 * - Close on Escape key press while open
 * - Restore focus to previously focused element when dialog closes
 * - Lock document.body background scroll while open and restore on close
 * - Safe backdrop click handler (closes on backdrop click, prevents close when clicking dialog)
 */
export function useAccessibleDialog({ isOpen, onClose, initialFocusRef }) {
  const dialogRef = useRef(null);
  const previouslyFocusedElementRef = useRef(null);
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;

  // 1. Manage initial focus and restore focus on close
  useEffect(() => {
    if (isOpen) {
      previouslyFocusedElementRef.current = document.activeElement;

      const timer = setTimeout(() => {
        if (initialFocusRef?.current && typeof initialFocusRef.current.focus === 'function') {
          initialFocusRef.current.focus();
        } else if (dialogRef.current) {
          const focusableElements = Array.from(
            dialogRef.current.querySelectorAll(
              'a[href], button:not([disabled]), textarea:not([disabled]), input:not([disabled]):not([type="hidden"]), select:not([disabled]), [tabindex]:not([tabindex="-1"])'
            )
          ).filter((el) => el.offsetWidth > 0 || el.offsetHeight > 0 || el.getClientRects().length > 0);

          if (focusableElements.length > 0) {
            focusableElements[0].focus();
          } else {
            dialogRef.current.focus();
          }
        }
      }, 50);

      return () => {
        clearTimeout(timer);
        if (previouslyFocusedElementRef.current && typeof previouslyFocusedElementRef.current.focus === 'function') {
          previouslyFocusedElementRef.current.focus();
          previouslyFocusedElementRef.current = null;
        }
      };
    }
  }, [isOpen, initialFocusRef]);

  // 2. Prevent background-page scrolling while open, restore on close
  useEffect(() => {
    if (!isOpen) return;

    const originalOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    return () => {
      document.body.style.overflow = originalOverflow || '';
    };
  }, [isOpen]);

  // 3. Trap Tab and Shift+Tab, and handle Escape to close
  useEffect(() => {
    if (!isOpen) return;

    const handleKeyDown = (e) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        e.stopPropagation();
        onCloseRef.current?.();
        return;
      }

      if (e.key === 'Tab') {
        if (!dialogRef.current) return;
        const focusableElements = Array.from(
          dialogRef.current.querySelectorAll(
            'a[href], button:not([disabled]), textarea:not([disabled]), input:not([disabled]):not([type="hidden"]), select:not([disabled]), [tabindex]:not([tabindex="-1"])'
          )
        ).filter((el) => el.offsetWidth > 0 || el.offsetHeight > 0 || el.getClientRects().length > 0);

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
  }, [isOpen]);

  // 4. Backdrop click handler helper
  const handleBackdropClick = (e) => {
    if (e.target === e.currentTarget) {
      onCloseRef.current?.();
    }
  };

  return {
    dialogRef,
    handleBackdropClick
  };
}
