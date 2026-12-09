import React, { useState, useEffect } from 'react';
import { Wifi, WifiOff, ShieldAlert, CheckCircle2 } from 'lucide-react';

export default function NetworkStatusPill() {
  const [isOnline, setIsOnline] = useState(
    typeof navigator !== 'undefined' ? navigator.onLine : true
  );
  const [showReconnectedToast, setShowReconnectedToast] = useState(false);

  useEffect(() => {
    const handleOnline = () => {
      setIsOnline(true);
      setShowReconnectedToast(true);
      const timer = setTimeout(() => {
        setShowReconnectedToast(false);
      }, 4000);
      return () => clearTimeout(timer);
    };

    const handleOffline = () => {
      setIsOnline(false);
      setShowReconnectedToast(false);
    };

    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);

    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, []);

  if (isOnline && !showReconnectedToast) {
    return null;
  }

  if (showReconnectedToast) {
    return (
      <div className="fixed top-20 right-4 z-50 animate-fade-in">
        <div className="flex items-center gap-2 bg-inverse-surface text-primary-container border border-primary-container/40 px-3.5 py-1.5 rounded-full shadow-lg backdrop-blur-md text-xs font-mono font-bold">
          <CheckCircle2 className="w-3.5 h-3.5 text-primary-container" />
          <span>Cloud Telemetry Online</span>
        </div>
      </div>
    );
  }

  return (
    <div className="fixed top-20 right-4 z-50 max-w-[calc(100vw-2rem)] animate-fade-in">
      <div className="flex items-center gap-2 bg-inverse-surface text-amber-300 border border-amber-400/45 px-4 py-2 rounded-full shadow-2xl backdrop-blur-md text-xs font-mono font-bold ring-2 ring-amber-400/20">
        <WifiOff className="w-3.5 h-3.5 text-amber-300 animate-pulse" />
        <span>● Offline Tactical Mode (Local Cache Active)</span>
      </div>
    </div>
  );
}
