// Single-flight session refresh shared by the user and admin auth providers.
// Refresh tokens rotate on every use; two concurrent refreshes would make the
// second look like a replay, so all callers await the same request.
export const API_BASE = import.meta.env.VITE_API_URL || '/api';

let inFlight = null;

export function refreshSession() {
  if (inFlight) return inFlight;
  inFlight = (async () => {
    try {
      const res = await fetch(API_BASE + '/auth/refresh', { method: 'POST', credentials: 'include' });
      if (!res.ok) return null;
      return await res.json();
    } catch {
      return null;
    } finally {
      // release on next tick so concurrent callers in the same tick share it
      setTimeout(() => { inFlight = null; }, 0);
    }
  })();
  return inFlight;
}
