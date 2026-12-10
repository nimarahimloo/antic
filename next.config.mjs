/** @type {import('next').NextConfig} */

// آدرس بک‌اند برای پروکسی داخلی Next.js.
// در لوکال: http://localhost:3001 — در داکر: http://backend:3001
const backendUrl = (process.env.BACKEND_INTERNAL_URL || 'http://localhost:3001').replace(/\/$/, '');

// Production deploys build to a sibling directory and switch it into .next
// only after Next.js has produced a complete, verified build.
const buildDistDir = process.env.NEXT_BUILD_DIST_DIR || '.next';
if (buildDistDir !== '.next' && !/^\.next-staging-\d{8}-\d{6}$/.test(buildDistDir)) {
  throw new Error('Invalid NEXT_BUILD_DIST_DIR: ' + buildDistDir);
}

// تصاویر از دامنه/پورت‌های زیر بارگذاری می‌شوند (لوکال + محیط استیج/پروداکشن)
const imageRemotePatterns = [
  {
    protocol: 'http',
    hostname: 'localhost',
    port: '3000',
    pathname: '/uploads/**',
  },
  {
    protocol: 'http',
    hostname: 'localhost',
    port: '3001',
    pathname: '/uploads/**',
  },
  {
    protocol: 'https',
    hostname: 'pardehantic.ir',
    pathname: '/uploads/**',
  },
  {
    protocol: 'https',
    hostname: 'media.base44.com',
  },
];

const nextConfig = {
  // Allow the local numeric-loopback origin (e.g. http://127.0.0.1:9000) to
  // reach dev resources such as HMR; 'localhost' is allowed by default.
  allowedDevOrigins: ['127.0.0.1'],
  trailingSlash: true,
  reactStrictMode: true,
  poweredByHeader: false,
  distDir: buildDistDir,
  output: process.env.NEXT_OUTPUT_STANDALONE === 'true' ? 'standalone' : undefined,
  images: {
    remotePatterns: imageRemotePatterns,
    formats: ['image/webp'],
    deviceSizes: [640, 750, 828, 1080, 1200],
    imageSizes: [16, 32, 48, 64, 96, 128, 256, 384],
    minimumCacheTTL: 60 * 60 * 24 * 7,
    qualities: [75, 80, 84, 85, 90]
  },
  experimental: {
    serverActions: {
      bodySizeLimit: '10mb',
    },
    optimizePackageImports: ['lucide-react', '@radix-ui/react-icons', 'framer-motion'],
  },
  compress: true,
  async headers() {
    return [
      {
        source: '/:path*',
        headers: [
          { key: 'X-Content-Type-Options', value: 'nosniff' },
          { key: 'X-Frame-Options', value: 'SAMEORIGIN' },
          { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
          { key: 'Permissions-Policy', value: 'camera=(), microphone=(), geolocation=()' },
          { key: 'X-DNS-Prefetch-Control', value: 'on' },
          {
            key: 'Content-Security-Policy',
            value: "default-src 'self'; script-src 'self' 'unsafe-inline' 'unsafe-eval' https://pardehantic.ir/cdn-cgi/ https://static.cloudflareinsights.com/ https://challenges.cloudflare.com/; style-src 'self' 'unsafe-inline'; img-src 'self' data: https: blob:; connect-src 'self' https: wss:; worker-src 'self' blob:; frame-src 'self' https://challenges.cloudflare.com; frame-ancestors 'none';",
          },
        ],
      },
      {
        source: '/_next/static/:path*',
        headers: [
          // Never cache dev chunks: Turbopack dev keeps the same chunk URL
          // while editing modules, so an immutable header makes browsers run
          // stale code even after a normal reload.
          {
            key: 'Cache-Control',
            value:
              process.env.NODE_ENV === 'production'
                ? 'public, max-age=31536000, immutable'
                : 'no-store',
          },
        ],
      },
      {
        source: '/_next/image/:path*',
        headers: [
          { key: 'Cache-Control', value: 'public, max-age=604800, stale-while-revalidate=2592000' },
        ],
      },
      {
        source: '/',
        headers: [
          { key: 'Link', value: '</.well-known/api-catalog>; rel="api-catalog"' },
          { key: 'Link', value: '</.well-known/oauth-protected-resource>; rel="service-desc"' },
          { key: 'Link', value: '</.well-known/oauth-authorization-server>; rel="service-doc"' },
          { key: 'Link', value: '</.well-known/openid-configuration>; rel="describedby"' },
          { key: 'Cache-Control', value: 'public, max-age=300, stale-while-revalidate=3600' },
        ],
      },
      {
        source: '/catalog/:path*',
        headers: [
          { key: 'Cache-Control', value: 'public, max-age=300, stale-while-revalidate=3600' },
        ],
      },
      {
        source: '/contact/:path*',
        headers: [
          { key: 'Cache-Control', value: 'public, max-age=300, stale-while-revalidate=3600' },
        ],
      },
      {
        source: '/about/:path*',
        headers: [
          { key: 'Cache-Control', value: 'public, max-age=300, stale-while-revalidate=3600' },
        ],
      },
      {
        source: '/shop/:path*',
        headers: [
          { key: 'Cache-Control', value: 'public, max-age=300, stale-while-revalidate=3600' },
        ],
      },
      {
        source: '/projects/:path*',
        headers: [
          { key: 'Cache-Control', value: 'public, max-age=300, stale-while-revalidate=3600' },
        ],
      },
      {
        source: '/collections/:path*',
        headers: [
          { key: 'Cache-Control', value: 'public, max-age=300, stale-while-revalidate=3600' },
        ],
      },
      {
        source: '/curtain/:path*',
        headers: [
          { key: 'Cache-Control', value: 'public, max-age=300, stale-while-revalidate=3600' },
        ],
      },
      {
        source: '/product/:path*',
        headers: [
          { key: 'Cache-Control', value: 'public, max-age=300, stale-while-revalidate=3600' },
        ],
      },
      {
        source: '/.well-known/:path*',
        headers: [
          { key: 'Cache-Control', value: 'public, max-age=3600, stale-while-revalidate=86400' },
        ],
      },
      {
        source: '/uploads/:path*',
        headers: [
          { key: 'Cache-Control', value: 'public, max-age=31536000, immutable' },
        ],
      },
      {
        source: '/images/:path*',
        headers: [
          { key: 'Cache-Control', value: 'public, max-age=604800, stale-while-revalidate=2592000' },
        ],
      },
      {
        source: '/fonts/:path*',
        headers: [
          { key: 'Cache-Control', value: 'public, max-age=604800, stale-while-revalidate=2592000' },
        ],
      },
      {
        source: '/sw.js',
        headers: [
          { key: 'Cache-Control', value: 'no-cache, no-store, must-revalidate' },
          { key: 'Service-Worker-Allowed', value: '/' },
        ],
      },
    ];
  },
  async rewrites() {
    return [
      {
        source: '/api/:path*',
        destination: backendUrl + '/api/:path*',
      },
      {
        source: '/uploads/:path*',
        destination: backendUrl + '/uploads/:path*',
      },
    ];
  },
};

export default nextConfig;
