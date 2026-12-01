// Analytics, ads and error reporting are disabled in the harness.
const noop = (..._a: any[]) => {};
export const installGlobalErrorReporting = noop, reportClientError = noop, installClickTracking = noop, trackEvent = noop,
  initGoogleAnalytics = noop, trackBookingConversion = noop, setAdsConsent = noop, onConsentBannerNeeded = () => noop,
  trackPageView = noop, getAdsConsent = () => 'denied';
export default noop;
export const getConsentRecord = () => null, trackFunnel = noop, trackScreen = noop, addBreadcrumb = noop, ADS_BOOKING_SEND_TO = '';
