import { useEffect, useRef, useState } from 'react';

interface TwoFingerSession {
  mode: 'two';
  startTime: number;
  startX: number;
  startY: number;
  startSpan: number;
  maxTravel: number;
  maxSpanDelta: number;
  lastDx: number;
  triggered: boolean;
}

interface EdgeSwipeSession {
  mode: 'edge';
  edge: 'left' | 'right';
  startTime: number;
  startX: number;
  startY: number;
  lastDx: number;
  cancelled: boolean;
  triggered: boolean;
}

type SwipeSession = TwoFingerSession | EdgeSwipeSession;

function isScrolledHorizontally(target: EventTarget | null, edge: 'left' | 'right'): boolean {
  let el = target instanceof HTMLElement ? target : null;
  while (el && el !== document.body) {
    const style = window.getComputedStyle(el);
    const overflowX = style.overflowX;
    if ((overflowX === 'auto' || overflowX === 'scroll') && el.scrollWidth > el.clientWidth + 4) {
      if (edge === 'left' && el.scrollLeft > 2) return true;
      if (edge === 'right' && el.scrollLeft < el.scrollWidth - el.clientWidth - 2) return true;
    }
    el = el.parentElement;
  }
  return false;
}

/**
 * Global Mobile, Tablet & Desktop Finger Swipe-Back Navigation Hook:
 * 1. OS / Browser edge-swipe & hardware back (`popstate` guard that auto re-arms across multi-layer flows)
 * 2. Single-finger inward swipe from left or right edge (`<= 56px` phone / `<= 72px` tablet) with pill indicator
 * 3. Two-finger horizontal swipe (`>= 50px`) or quick two-finger tap (`<= 340ms`, ignoring pinch-to-zoom)
 * 4. Desktop fallback: `Alt + ArrowLeft`
 */
export function useDoubleFingerBack(
  onBack: () => boolean | void,
  enabled = true,
  hasBackTarget?: boolean
): void {
  const onBackRef = useRef(onBack);
  onBackRef.current = onBack;

  const hasBackTargetRef = useRef(hasBackTarget);
  hasBackTargetRef.current = hasBackTarget;

  const ignorePopCountRef = useRef(0);
  const [popTick, setPopTick] = useState(0);

  // Sync a single reversible browser history guard whenever there is an in-app back layer.
  // Re-runs on `popTick` so multi-step OS swipe-back re-arms automatically while layers remain.
  useEffect(() => {
    if (!enabled || typeof window === 'undefined' || typeof hasBackTarget !== 'boolean') return;
    const isGuardTop = Boolean(
      window.history.state && (window.history.state as { __wzBackGuard?: boolean }).__wzBackGuard
    );

    if (hasBackTarget && !isGuardTop) {
      try {
        window.history.pushState({ __wzBackGuard: true }, '', window.location.href);
      } catch {
        // Ignore restricted history environments
      }
    } else if (!hasBackTarget && isGuardTop) {
      ignorePopCountRef.current += 1;
      window.history.back();
    }
  }, [enabled, hasBackTarget, popTick]);

  useEffect(() => {
    if (!enabled || typeof window === 'undefined') return;

    let session: SwipeSession | null = null;
    let lastTriggerAt = 0;
    let indicatorEl: HTMLDivElement | null = null;

    const removeIndicator = () => {
      if (indicatorEl) {
        indicatorEl.remove();
        indicatorEl = null;
      }
    };

    const updateIndicator = (edge: 'left' | 'right', progressPx: number, ready: boolean) => {
      if (typeof document === 'undefined') return;
      if (!indicatorEl) {
        indicatorEl = document.createElement('div');
        indicatorEl.setAttribute('aria-hidden', 'true');
        indicatorEl.style.position = 'fixed';
        indicatorEl.style.top = '50%';
        indicatorEl.style.zIndex = '9999';
        indicatorEl.style.pointerEvents = 'none';
        indicatorEl.style.display = 'flex';
        indicatorEl.style.alignItems = 'center';
        indicatorEl.style.gap = '4px';
        indicatorEl.style.padding = '8px 14px';
        indicatorEl.style.borderRadius = '9999px';
        indicatorEl.style.fontSize = '12px';
        indicatorEl.style.fontWeight = '800';
        indicatorEl.style.letterSpacing = '0.02em';
        indicatorEl.style.boxShadow = '0 8px 24px rgba(0,0,0,0.45)';
        indicatorEl.style.transition = 'background-color 120ms ease, color 120ms ease';
        document.body.appendChild(indicatorEl);
      }

      const clamped = Math.min(72, Math.max(0, progressPx));
      const offset = -36 + clamped * 0.72;
      if (edge === 'left') {
        indicatorEl.style.left = '0px';
        indicatorEl.style.right = 'auto';
        indicatorEl.style.transform = `translate(${offset}px, -50%)`;
        indicatorEl.textContent = '← Back';
      } else {
        indicatorEl.style.right = '0px';
        indicatorEl.style.left = 'auto';
        indicatorEl.style.transform = `translate(${-offset}px, -50%)`;
        indicatorEl.textContent = 'Back →';
      }

      if (ready) {
        indicatorEl.style.backgroundColor = '#f5cc2e';
        indicatorEl.style.color = '#14120a';
        indicatorEl.style.border = '1px solid #fff4b8';
      } else {
        indicatorEl.style.backgroundColor = 'rgba(20, 18, 10, 0.92)';
        indicatorEl.style.color = '#f5cc2e';
        indicatorEl.style.border = '1px solid rgba(245, 204, 46, 0.45)';
      }
    };

    const triggerBack = () => {
      const now = Date.now();
      if (now - lastTriggerAt < 340) return;
      lastTriggerAt = now;
      removeIndicator();
      onBackRef.current();
    };

    const handleTouchStart = (e: TouchEvent) => {
      if (e.touches.length === 2) {
        if (hasBackTargetRef.current === false) {
          session = null;
          return;
        }
        removeIndicator();
        const t1 = e.touches[0];
        const t2 = e.touches[1];
        const startSpan = Math.hypot(t2.clientX - t1.clientX, t2.clientY - t1.clientY);
        session = {
          mode: 'two',
          startTime: Date.now(),
          startX: (t1.clientX + t2.clientX) / 2,
          startY: (t1.clientY + t2.clientY) / 2,
          startSpan,
          maxTravel: 0,
          maxSpanDelta: 0,
          lastDx: 0,
          triggered: false,
        };
        return;
      }

      if (e.touches.length === 1) {
        if (hasBackTargetRef.current === false) {
          session = null;
          return;
        }
        const t = e.touches[0];
        const vw = window.innerWidth || document.documentElement.clientWidth || 390;
        const edgeZone = vw >= 768 ? 72 : 56;
        const edge: 'left' | 'right' | null =
          t.clientX <= edgeZone ? 'left' : t.clientX >= vw - edgeZone ? 'right' : null;
        if (edge && !isScrolledHorizontally(e.target, edge)) {
          session = {
            mode: 'edge',
            edge,
            startTime: Date.now(),
            startX: t.clientX,
            startY: t.clientY,
            lastDx: 0,
            cancelled: false,
            triggered: false,
          };
          return;
        }
      }

      removeIndicator();
      session = null;
    };

    const handleTouchMove = (e: TouchEvent) => {
      if (!session) return;

      if (session.mode === 'two') {
        if (session.triggered || e.touches.length !== 2) return;
        const t1 = e.touches[0];
        const t2 = e.touches[1];
        const cx = (t1.clientX + t2.clientX) / 2;
        const cy = (t1.clientY + t2.clientY) / 2;
        const dx = cx - session.startX;
        const dy = cy - session.startY;
        const travel = Math.hypot(dx, dy);
        const span = Math.hypot(t2.clientX - t1.clientX, t2.clientY - t1.clientY);
        const spanDelta = Math.abs(span - session.startSpan);
        if (travel > session.maxTravel) session.maxTravel = travel;
        if (spanDelta > session.maxSpanDelta) session.maxSpanDelta = spanDelta;
        session.lastDx = dx;

        if (spanDelta <= 36 && Math.abs(dx) >= 16 && Math.abs(dx) > Math.abs(dy) * 1.25) {
          updateIndicator(dx >= 0 ? 'left' : 'right', Math.abs(dx), Math.abs(dx) >= 50);
        }

        if (spanDelta <= 36 && Math.abs(dx) >= 50 && Math.abs(dx) > Math.abs(dy) * 1.3) {
          session.triggered = true;
          triggerBack();
        }
        return;
      }

      if (session.mode === 'edge') {
        if (session.triggered || session.cancelled || e.touches.length !== 1) return;
        const t = e.touches[0];
        const dx = t.clientX - session.startX;
        const dy = t.clientY - session.startY;
        const inward = session.edge === 'left' ? dx : -dx;
        session.lastDx = inward;

        // Vertical scroll detected -> cancel edge-back gesture
        if (Math.abs(dy) > 28 && Math.abs(dy) > Math.abs(inward) * 1.15) {
          session.cancelled = true;
          removeIndicator();
          return;
        }

        if (inward >= 12 && inward > Math.abs(dy) * 1.2) {
          updateIndicator(session.edge, inward, inward >= 46);
          if (inward >= 64) {
            session.triggered = true;
            triggerBack();
          }
        }
      }
    };

    const handleTouchEnd = (e: TouchEvent) => {
      if (!session) return;

      if (session.mode === 'two') {
        if (!session.triggered && e.touches.length === 0) {
          const elapsed = Date.now() - session.startTime;
          const isQuickTap =
            elapsed <= 340 && session.maxTravel <= 20 && session.maxSpanDelta <= 22;
          const isReleasedSwipe =
            session.maxSpanDelta <= 36 && Math.abs(session.lastDx) >= 42;
          if (isQuickTap || isReleasedSwipe) {
            triggerBack();
          }
        }
      } else if (session.mode === 'edge') {
        if (!session.triggered && !session.cancelled && e.touches.length === 0) {
          const elapsed = Date.now() - session.startTime;
          if (session.lastDx >= 46 || (session.lastDx >= 34 && elapsed <= 320)) {
            triggerBack();
          }
        }
      }

      if (e.touches.length === 0) {
        removeIndicator();
        session = null;
      }
    };

    const handlePopState = () => {
      if (ignorePopCountRef.current > 0) {
        ignorePopCountRef.current -= 1;
        return;
      }
      if (hasBackTargetRef.current === false) return;
      const handled = onBackRef.current();
      if (handled !== false) {
        setPopTick((t) => t + 1);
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
    window.addEventListener('popstate', handlePopState);
    window.addEventListener('keydown', handleKeyDown);

    return () => {
      removeIndicator();
      window.removeEventListener('touchstart', handleTouchStart);
      window.removeEventListener('touchmove', handleTouchMove);
      window.removeEventListener('touchend', handleTouchEnd);
      window.removeEventListener('touchcancel', handleTouchEnd);
      window.removeEventListener('popstate', handlePopState);
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [enabled]);
}
