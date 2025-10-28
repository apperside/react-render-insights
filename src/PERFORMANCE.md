# Performance Optimizations

This application is optimized for maximum page speed using TanStack Router and modern React best practices.

## Implemented Optimizations

### 1. **Hash Routing for Figma Iframe**
- Uses `createHashHistory()` for compatibility with Figma's iframe preview environment
- Prevents 404 errors in iframe contexts

### 2. **Code Splitting Strategy**
- **Above-the-fold** sections loaded immediately:
  - Hero
  - ProblemSolution
  - Features
- **Below-the-fold** sections lazy loaded:
  - Demo, UseCases, HowItWorks, Installation, SocialProof, Comparison, Pricing, FinalCTA
- Each lazy section wrapped in `Suspense` with loading indicators

### 3. **Route-Based Splitting**
- Uses TanStack Router's `createLazyFileRoute` for automatic code splitting
- Routes are split into separate chunks loaded on demand

### 4. **Intelligent Preloading**
- `defaultPreload: 'intent'` - Preloads routes on hover/focus for instant navigation
- `defaultPreloadDelay: 50` - Minimal 50ms delay before preloading
- Automatic prefetching of below-fold sections after 2s idle time

### 5. **Optimized Loading States**
- `defaultPendingMs: 1000` - Only shows loading UI after 1s (prevents flash for fast loads)
- `defaultPendingMinMs: 500` - Minimum 500ms loading UI to prevent jarring flashes
- Lightweight spinner components

### 6. **Scroll Restoration**
- `defaultScrollRestoration: 'smooth'` - Smooth scroll restoration on navigation

### 7. **Performance Monitoring**
- Web Vitals tracking in development mode
- Monitors: CLS, FID, FCP, LCP, TTFB, INP

### 8. **Asset Optimization**
- Critical assets preloaded
- Intersection Observer for viewport-based lazy loading
- Images use `ImageWithFallback` component for resilient loading

### 9. **Bundle Optimization**
- Separate chunks for each lazy-loaded section
- Shared vendor chunks for common dependencies
- Tree-shaking enabled for minimal bundle size

## Performance Metrics Targets

- **First Contentful Paint (FCP)**: < 1.5s
- **Largest Contentful Paint (LCP)**: < 2.5s
- **Time to Interactive (TTI)**: < 3.5s
- **Total Blocking Time (TBT)**: < 200ms
- **Cumulative Layout Shift (CLS)**: < 0.1

## File Structure

```
/routes
  __root.tsx          - Root layout with prefetching logic
  index.lazy.tsx      - Lazy-loaded home page with code splitting

/lib
  performance.ts      - Performance utilities and Web Vitals monitoring
```

## Best Practices Applied

1. ✅ Code splitting at route level
2. ✅ Lazy loading below-the-fold content
3. ✅ Suspense boundaries for graceful loading
4. ✅ Intent-based preloading
5. ✅ Hash routing for iframe compatibility
6. ✅ Minimal loading flashes
7. ✅ Smooth scroll restoration
8. ✅ Performance monitoring
9. ✅ Critical path optimization
10. ✅ Asset preloading strategy

## Development vs Production

- **Development**: Full Web Vitals monitoring enabled
- **Production**: Monitoring disabled, optimized bundles only

## Future Optimizations

- [ ] Service Worker for offline support
- [ ] Image optimization with next-gen formats (WebP/AVIF)
- [ ] Font optimization with subset loading
- [ ] Critical CSS extraction
- [ ] HTTP/2 Server Push (if server-side rendering added)
