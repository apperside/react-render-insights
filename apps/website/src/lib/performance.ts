// Performance monitoring utilities for Web Vitals

export function reportWebVitals() {
  if (typeof window === 'undefined') return;

  // Only report in development
  if (import.meta.env.DEV) {
    // Dynamic import to avoid loading in production
    import('web-vitals')
      .then(({ onCLS, onFCP, onLCP, onTTFB, onINP }) => {
        onCLS(console.log);
        onFCP(console.log);
        onLCP(console.log);
        onTTFB(console.log);
        onINP(console.log);
      })
      .catch(() => {
        // web-vitals not available, skip monitoring
      });
  }
}
