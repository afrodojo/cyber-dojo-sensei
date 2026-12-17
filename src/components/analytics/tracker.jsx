/**
 * Analytics tracker — lightweight client-side GTM / dataLayer no-op helper.
 * Fails cleanly when GTM or backend endpoints are unavailable.
 */

const pushDataLayer = (eventName, payload = {}) => {
  if (typeof window !== 'undefined' && Array.isArray(window.dataLayer)) {
    try {
      window.dataLayer.push({ event: eventName, ...payload });
    } catch {
      // Never break app flow on analytics failure
    }
  }
};

export const track = (eventName, properties = {}) => {
  pushDataLayer(eventName, {
    page: typeof window !== 'undefined' ? window.location.pathname + window.location.search : '/',
    ...properties,
  });
};

export const trackPageView = (pageName) => track('page_view', { page_name: pageName });
export const trackClick = (label, extra = {}) => track('click', { label, ...extra });
export const trackConversion = (type, value = null) => track('conversion', { type, value });
export const trackFormSubmit = (formName, success = true) => track('form_submit', { form_name: formName, success });
