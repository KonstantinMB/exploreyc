import { useSyncExternalStore } from 'react';

/**
 * Cookie / tracking consent for the whole site.
 *
 * One choice covers every optional tracker: Vercel Analytics today, Google
 * Analytics / Google Ads later. Nothing optional may load until the choice is
 * 'granted'. Stored in localStorage; `null` means the visitor hasn't chosen
 * yet, which is what shows the banner.
 */
export type ConsentChoice = 'granted' | 'denied';

export const CONSENT_KEY = 'eyc_consent';
const CHANGE_EVENT = 'eyc:consent';

type Gtag = (...args: unknown[]) => void;

function read(): ConsentChoice | null {
  try {
    const value = localStorage.getItem(CONSENT_KEY);
    return value === 'granted' || value === 'denied' ? value : null;
  } catch {
    return null;
  }
}

/**
 * Mirror the choice into Google Consent Mode v2. A no-op until a gtag snippet
 * is added; when it is, it must set every signal to 'denied' by default before
 * loading, and this keeps it in step afterwards. ad_user_data /
 * ad_personalization stay denied: we never use data for personalised ads.
 */
function syncGoogleConsent(choice: ConsentChoice | null): void {
  const gtag = (window as unknown as { gtag?: Gtag }).gtag;
  if (typeof gtag !== 'function') return;
  const state = choice === 'granted' ? 'granted' : 'denied';
  gtag('consent', 'update', {
    analytics_storage: state,
    ad_storage: state,
    ad_user_data: 'denied',
    ad_personalization: 'denied',
  });
}

export function setConsent(choice: ConsentChoice): void {
  try {
    localStorage.setItem(CONSENT_KEY, choice);
  } catch {
    /* storage disabled — the choice holds for this page view only */
  }
  memory = choice;
  syncGoogleConsent(choice);
  window.dispatchEvent(new Event(CHANGE_EVENT));
}

/** Forget the choice so the banner shows again (footer "Cookie settings"). */
export function resetConsent(): void {
  try {
    localStorage.removeItem(CONSENT_KEY);
  } catch {
    /* non-fatal */
  }
  memory = null;
  syncGoogleConsent(null);
  window.dispatchEvent(new Event(CHANGE_EVENT));
}

// Fallback when localStorage throws (private mode), so a click still sticks.
let memory: ConsentChoice | null = null;

function snapshot(): ConsentChoice | null {
  return read() ?? memory;
}

function subscribe(onChange: () => void): () => void {
  const onStorage = (e: StorageEvent) => {
    if (e.key === CONSENT_KEY) onChange();
  };
  window.addEventListener(CHANGE_EVENT, onChange);
  window.addEventListener('storage', onStorage);
  return () => {
    window.removeEventListener(CHANGE_EVENT, onChange);
    window.removeEventListener('storage', onStorage);
  };
}

export function useConsent(): ConsentChoice | null {
  return useSyncExternalStore(subscribe, snapshot, () => null);
}
