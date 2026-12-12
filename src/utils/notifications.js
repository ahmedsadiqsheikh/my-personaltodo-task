/**
 * Shows a persistent Service Worker notification when available (required on mobile browsers),
 * with a safe fallback only when Service Workers are unsupported.
 */
export async function showAppNotification(title, options = {}) {
  if (
    typeof window === 'undefined' ||
    !('Notification' in window) ||
    Notification.permission !== 'granted'
  ) {
    return false;
  }

  const swOptions = {
    icon: '/icon.svg',
    badge: '/icon.svg',
    ...options,
  };

  if ('serviceWorker' in navigator) {
    try {
      const reg = await navigator.serviceWorker.getRegistration();
      if (reg) {
        await reg.showNotification(title, swOptions);
        return true;
      }
      const readyReg = await Promise.race([
        navigator.serviceWorker.ready,
        new Promise((resolve) => setTimeout(() => resolve(null), 1500)),
      ]);
      if (readyReg) {
        await readyReg.showNotification(title, swOptions);
        return true;
      }
    } catch {
      // Fall through only if SW registration/showNotification failed
    }
  }

  // Fallback for desktop contexts without an active service worker
  try {
    const { actions: _actions, ...basicOptions } = swOptions;
    new Notification(title, basicOptions);
    return true;
  } catch {
    return false;
  }
}
