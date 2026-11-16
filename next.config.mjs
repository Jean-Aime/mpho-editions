/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  poweredByHeader: false,
  // Allows the performance gate to build/measure a production bundle without
  // fighting a concurrently running `next dev` over .next.
  distDir: process.env.NEXT_DIST_DIR || '.next',
  experimental: {
    // Ship only the icons actually imported, not the barrel module.
    optimizePackageImports: ['lucide-react'],
  },
  async headers() {
    return [
      {
        // Immutable caching for the JPEG frame sequences.
        source: '/:sequence(sequence-1|sequence-2|sequence-1-mobile|sequence-2-mobile)/:path*',
        headers: [
          { key: 'Cache-Control', value: 'public, max-age=31536000, immutable' },
        ],
      },
      {
        // Poster + static photography.
        source: '/images/:path*',
        headers: [
          { key: 'Cache-Control', value: 'public, max-age=604800, stale-while-revalidate=86400' },
        ],
      },
    ];
  },
};

export default nextConfig;
