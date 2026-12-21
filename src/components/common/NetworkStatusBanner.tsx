import React, { useEffect, useState } from 'react';
import { WifiOff, Wifi } from 'lucide-react';

/** Shows a banner while the device is offline and briefly confirms when it reconnects. */
export const NetworkStatusBanner: React.FC<{ onReconnect?: () => void }> = ({ onReconnect }) => {
  const [online, setOnline] = useState(() => (typeof navigator === 'undefined' ? true : navigator.onLine));
  const [justReconnected, setJustReconnected] = useState(false);

  useEffect(() => {
    let timer: number | undefined;
    const goOffline = () => setOnline(false);
    const goOnline = () => {
      setOnline(true);
      setJustReconnected(true);
      onReconnect?.();
      timer = window.setTimeout(() => setJustReconnected(false), 3000);
    };
    window.addEventListener('offline', goOffline);
    window.addEventListener('online', goOnline);
    return () => {
      window.removeEventListener('offline', goOffline);
      window.removeEventListener('online', goOnline);
      window.clearTimeout(timer);
    };
  }, [onReconnect]);

  if (online && !justReconnected) return null;

  return (
    <div
      role="status"
      aria-live="polite"
      className={`fixed top-0 inset-x-0 z-[70] px-4 py-2 text-center text-sm font-medium text-white ${
        online ? 'bg-[#218C65]' : 'bg-slate-800'
      }`}
      style={{ paddingTop: 'max(0.5rem, env(safe-area-inset-top))' }}
    >
      <span className="inline-flex items-center gap-2">
        {online ? <Wifi className="w-4 h-4" aria-hidden="true" /> : <WifiOff className="w-4 h-4" aria-hidden="true" />}
        {online ? 'Back online — refreshing…' : 'You’re offline. Changes can’t be saved until you reconnect.'}
      </span>
    </div>
  );
};
