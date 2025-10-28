// Performance monitoring utilities for Web Vitals

export function reportWebVitals() {
  if (typeof window === 'undefined') return;

  // Only report in development
  if (process.env.NODE_ENV === 'development') {
    // Dynamic import to avoid loading in production
    import('web-vitals').then(({ onCLS, onFID, onFCP, onLCP, onTTFB, onINP }) => {
      onCLS(console.log);
      onFID(console.log);
      onFCP(console.log);
      onLCP(console.log);
      onTTFB(console.log);
      onINP(console.log);
    }).catch(() => {
      // web-vitals not available, skip monitoring
    });
  }
}

// Preload critical images
export function preloadCriticalAssets() {
  if (typeof window === 'undefined') return;

  // Preload critical fonts if any
  const criticalFonts = [
    // Add your critical font URLs here
  ];

  criticalFonts.forEach(fontUrl => {
    const link = document.createElement('link');
    link.rel = 'preload';
    link.as = 'font';
    link.href = fontUrl;
    link.crossOrigin = 'anonymous';
    document.head.appendChild(link);
  });
}

// Intersection Observer for lazy loading sections
export function createSectionObserver(callback: (entry: IntersectionObserverEntry) => void) {
  if (typeof window === 'undefined' || !('IntersectionObserver' in window)) {
    return null;
  }

  return new IntersectionObserver(
    (entries) => {
      entries.forEach(callback);
    },
    {
      rootMargin: '50px 0px', // Start loading 50px before section enters viewport
      threshold: 0.01,
    }
  );
}
