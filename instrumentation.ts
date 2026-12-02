/**
 * Next.js Instrumentation
 * Initialize Sentry for server-side error tracking
 */

export async function register() {
  if (process.env.NEXT_RUNTIME === 'nodejs') {
    const { initSentry } = await import('./src/lib/monitoring/sentry');
    initSentry();
  }

  // Server only: there is no client-side Sentry.
}

