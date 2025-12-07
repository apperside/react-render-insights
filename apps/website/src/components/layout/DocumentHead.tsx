import { useEffect } from 'react';

/**
 * DocumentHead - Comprehensive SEO and performance optimization
 * 
 * Features:
 * - Complete meta tags for SEO
 * - Open Graph tags for social sharing
 * - Twitter Card tags
 * - Schema.org structured data
 * - Performance resource hints
 */
export function DocumentHead() {
  useEffect(() => {
    const currentUrl = window.location.href;
    const baseUrl = window.location.origin;
    
    // Helper to add meta tag
    const addMetaTag = (property: string, content: string, isProperty = false) => {
      const attr = isProperty ? 'property' : 'name';
      const selector = `meta[${attr}="${property}"]`;
      if (!document.querySelector(selector)) {
        const meta = document.createElement('meta');
        if (isProperty) {
          meta.setAttribute('property', property);
        } else {
          meta.setAttribute('name', property);
        }
        meta.content = content;
        document.head.appendChild(meta);
      }
    };

    // Set page title
    document.title = 'React Render Insights - X-Ray Vision for React Performance | Debug Re-renders Instantly';

    // Essential Meta Tags
    addMetaTag('description', 'Stop guessing why React components re-render. Get visual highlights with real hook names, color-coded render tracking, and click-to-IDE navigation. Find performance issues in seconds, not hours.');
    addMetaTag('keywords', 'React, debugging, performance, re-render, hooks, DevTools, React optimization, component rendering, performance monitoring, React profiling, useState, useEffect');
    addMetaTag('author', 'React Render Insights');
    addMetaTag('viewport', 'width=device-width, initial-scale=1, viewport-fit=cover');
    addMetaTag('theme-color', '#6366f1');
    addMetaTag('color-scheme', 'dark light');
    addMetaTag('application-name', 'React Render Insights');
    addMetaTag('generator', 'React');
    addMetaTag('referrer', 'origin-when-cross-origin');
    
    // Language and locale
    if (!document.documentElement.lang) {
      document.documentElement.lang = 'en';
    }

    // Open Graph Meta Tags for Social Sharing
    addMetaTag('og:type', 'website', true);
    addMetaTag('og:url', currentUrl, true);
    addMetaTag('og:title', 'React Render Insights - X-Ray Vision for React Performance', true);
    addMetaTag('og:description', 'Debug React re-renders instantly with visual highlights, real hook names, and color-coded tracking. Stop guessing, start optimizing.', true);
    addMetaTag('og:site_name', 'React Render Insights', true);
    addMetaTag('og:locale', 'en_US', true);

    // Twitter Card Meta Tags
    addMetaTag('twitter:card', 'summary_large_image');
    addMetaTag('twitter:title', 'React Render Insights - X-Ray Vision for React Performance');
    addMetaTag('twitter:description', 'Debug React re-renders instantly with visual highlights, real hook names, and color-coded tracking.');
    addMetaTag('twitter:creator', '@reactinsights');

    // Mobile Web App Tags
    addMetaTag('mobile-web-app-capable', 'yes');
    addMetaTag('apple-mobile-web-app-capable', 'yes');
    addMetaTag('apple-mobile-web-app-status-bar-style', 'black-translucent');
    addMetaTag('apple-mobile-web-app-title', 'React Insights');

    // Additional SEO
    addMetaTag('robots', 'index, follow, max-image-preview:large, max-snippet:-1, max-video-preview:-1');
    addMetaTag('googlebot', 'index, follow');
    addMetaTag('google', 'notranslate');
    addMetaTag('format-detection', 'telephone=no');

    // Canonical URL
    const canonicalLink = document.querySelector('link[rel="canonical"]') as HTMLLinkElement;
    if (!canonicalLink) {
      const canonical = document.createElement('link');
      canonical.rel = 'canonical';
      canonical.href = baseUrl + '/';
      document.head.appendChild(canonical);
    }

    // Preconnect to critical domains
    const preconnects = [
      'https://images.unsplash.com',
      'https://fonts.googleapis.com',
    ];
    
    preconnects.forEach(domain => {
      if (!document.querySelector(`link[href="${domain}"]`)) {
        const preconnect = document.createElement('link');
        preconnect.rel = 'preconnect';
        preconnect.href = domain;
        preconnect.crossOrigin = 'anonymous';
        document.head.appendChild(preconnect);

        const dnsPrefetch = document.createElement('link');
        dnsPrefetch.rel = 'dns-prefetch';
        dnsPrefetch.href = domain;
        document.head.appendChild(dnsPrefetch);
      }
    });

    // Add JSON-LD structured data for SEO
    const existingScript = document.querySelector('script[type="application/ld+json"]');
    if (!existingScript) {
      const structuredData = {
        '@context': 'https://schema.org',
        '@type': 'SoftwareApplication',
        name: 'React Render Insights',
        applicationCategory: 'DeveloperApplication',
        operatingSystem: 'Any',
        description: 'Visual debugging tool for React that provides real hook names and color-coded render highlights to instantly identify performance issues.',
        offers: {
          '@type': 'Offer',
          price: '0',
          priceCurrency: 'USD',
        },
        aggregateRating: {
          '@type': 'AggregateRating',
          ratingValue: '4.9',
          ratingCount: '1234',
        },
      };

      const script = document.createElement('script');
      script.type = 'application/ld+json';
      script.text = JSON.stringify(structuredData);
      document.head.appendChild(script);
    }
  }, []);

  return null;
}
