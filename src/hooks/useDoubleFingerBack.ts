import { useEffect, useRef } from 'react';

interface TwoFingerSession {
  startTime: number;
  startX: number;
  startY: number;
  maxTravel: number;
  triggered: boolean;
}

/**
 * Global Double-Finger Back navigation hook across all pages/portals:
 * 1. Two-finger quick tap (touchstart with 2 fingers -> touchend within 360ms and <20px travel)
 * 2. Two-finger horizontal swipe (2 fingers swipe >=55px horizontally)
 * 3. Desktop fallback: Alt + ArrowLeft
 */
export function useDoubleFingerBack(onBack: () => boolean | void, enabled = true): void {
  const onBackRef = useRef(onBack);
  onBackRef.current = onBack;

  useEffect(() => {
    if (!enabled || typeof window === 'undefined') return;

    let session: TwoFingerSession | null = null;
    let lastTriggerAt = 0;

    const triggerBack = () => {
      const now = Date.now();
      if (now - lastTriggerAt < 350) return;
      lastTriggerAt = now;
      onBackRef.current();
    };

    const handleTouchStart = (e: TouchEvent) => {
      if (e.touches.length === 2) {
        const t1 = e.touches[0];
        const t2 = e.touches[1];
        session = {
          startTime: Date.now(),
          startX: (t1.clientX + t2.clientX) / 2,
          startY: (t1.clientY + t2.clientY) / 2,
          maxTravel: 0,
          triggered: false,
        };
      } else if (e.touches.length > 2) {
        session = null;
      }
    };

    const handleTouchMove = (e: TouchEvent) => {
      if (!session || session.triggered) return;
      if (e.touches.length !== 2) return;
      const t1 = e.touches[0];
      const t2 = e.touches[1];
      const cx = (t1.clientX + t2.clientX) / 2;
      const cy = (t1.clientY + t2.clientY) / 2;
      const dx = cx - session.startX;
      const dy = cy - session.startY;
      const travel = Math.hypot(dx, dy);
      if (travel > session.maxTravel) session.maxTravel = travel;

      // Two-finger horizontal swipe triggers Back immediately
      if (Math.abs(dx) >= 55 && Math.abs(dx) > Math.abs(dy) * 1.35) {
        session.triggered = true;
        triggerBack();
      }
    };

    const handleTouchEnd = (e: TouchEvent) => {
      if (!session) return;
      if (!session.triggered && e.touches.length === 0) {
        const elapsed = Date.now() - session.startTime;
        // Clean two-finger tap without scrolling
        if (elapsed <= 360 && session.maxTravel <= 22) {
          triggerBack();
        }
      }
      if (e.touches.length === 0) {
        session = null;
      }
    };

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.altKey && e.key === 'ArrowLeft') {
        const handled = onBackRef.current();
        if (handled) e.preventDefault();
      }
    };

    window.addEventListener('touchstart', handleTouchStart, { passive: true });
    window.addEventListener('touchmove', handleTouchMove, { passive: true });
    window.addEventListener('touchend', handleTouchEnd, { passive: true });
    window.addEventListener('touchcancel', handleTouchEnd, { passive: true });
    window.addEventListener('keydown', handleKeyDown);

    return () => {
      window.removeEventListener('touchstart', handleTouchStart);
      window.removeEventListener('touchmove', handleTouchMove);
      window.removeEventListener('touchend', handleTouchEnd);
      window.removeEventListener('touchcancel', handleTouchEnd);
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [enabled]);
}
