import { useEffect } from 'react';

/**
 * DocumentHead - Optimizes document head for maximum performance
 * 
 * Features:
 * - DNS prefetch for external domains
 * - Preconnect to critical origins
 * - Resource hints for faster loading
 * - Meta tags for SEO and performance
 */
export function DocumentHead() {
  useEffect(() => {
    // Set viewport meta for responsive design
    if (!document.querySelector('meta[name="viewport"]')) {
      const viewport = document.createElement('meta');
      viewport.name = 'viewport';
      viewport.content = 'width=device-width, initial-scale=1, viewport-fit=cover';
      document.head.appendChild(viewport);
    }

    // Add theme color for browser UI
    if (!document.querySelector('meta[name="theme-color"]')) {
      const themeColor = document.createElement('meta');
      themeColor.name = 'theme-color';
      themeColor.content = '#0f172a'; // slate-950
      document.head.appendChild(themeColor);
    }

    // Preconnect to Unsplash for faster image loading
    const preconnectUnsplash = document.createElement('link');
    preconnectUnsplash.rel = 'preconnect';
    preconnectUnsplash.href = 'https://images.unsplash.com';
    preconnectUnsplash.crossOrigin = 'anonymous';
    
    const dnsUnsplash = document.createElement('link');
    dnsUnsplash.rel = 'dns-prefetch';
    dnsUnsplash.href = 'https://images.unsplash.com';

    // Only add if not already present
    if (!document.querySelector('link[href="https://images.unsplash.com"]')) {
      document.head.appendChild(preconnectUnsplash);
      document.head.appendChild(dnsUnsplash);
    }

    // Add description meta tag
    if (!document.querySelector('meta[name="description"]')) {
      const description = document.createElement('meta');
      description.name = 'description';
      description.content = 'React Render Insights - Visual render highlights and real hook names for React debugging. See exactly when and why components re-render with color-coded indicators.';
      document.head.appendChild(description);
    }

    // Set page title
    if (document.title === '') {
      document.title = 'React Render Insights - Debug React Re-renders Visually';
    }
  }, []);

  return null; // This component doesn't render anything
}
