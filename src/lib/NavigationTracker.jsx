import { useEffect } from 'react';
import { useLocation } from 'react-router-dom';

/**
 * NavigationTracker — keeps scroll/navigation hooks clean without legacy telemetry.
 */
export default function NavigationTracker() {
  const location = useLocation();

  useEffect(() => {
    // Reserved for lightweight client-side navigation hooks if needed.
  }, [location.pathname]);

  return null;
}
