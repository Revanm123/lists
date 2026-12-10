import { useEffect, useState } from 'react';
import { useLists } from './context';
import * as Icon from './icons';

export function ToastBar() {
  const { toast, dismiss, undo } = useLists();
  const [paused, setPaused] = useState(false);

  useEffect(() => {
    if (!toast || paused) return;
    const timer = setTimeout(dismiss, toast.undo ? 8000 : 4000);
    return () => clearTimeout(timer);
    // `dismiss` is stable in effect; the toast key restarts the clock.
  }, [toast?.key, paused]);

  return (
    <div className="toast-slot" role="status" aria-live="polite">
      {toast && (
        <div
          key={toast.key}
          className="toast"
          onPointerEnter={() => setPaused(true)}
          onPointerLeave={() => setPaused(false)}
          onFocus={() => setPaused(true)}
          onBlur={() => setPaused(false)}
        >
          <span>{toast.message}</span>
          {toast.view && (
            <button
              onClick={() => {
                toast.view?.();
                setPaused(false);
              }}
            >
              View
            </button>
          )}
          {toast.undo && <button onClick={() => undo(toast.undo)}>Undo</button>}
          <button className="icon-button" aria-label="Dismiss message" onClick={() => { dismiss(); setPaused(false); }}>
            <Icon.Close />
          </button>
        </div>
      )}
    </div>
  );
}
