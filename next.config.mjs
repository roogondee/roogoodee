/** @type {import('next').NextConfig} */
const nextConfig = {
  eslint: {
    ignoreDuringBuilds: true,
  },
  // Bundle the Sarabun TTFs used by the lab PDF report into serverless fns.
  experimental: {
    outputFileTracingIncludes: {
      '/api/admin/lab/**': ['./src/lib/lab/fonts/**'],
      '/api/admin/certs/**': ['./src/lib/lab/fonts/**'],
    },
  },
  async rewrites() {
    return [
      { source: '/booking', destination: '/booking/index.html' },
    ];
  },
  async redirects() {
    return [
      // Superseded by /foreign/workpermit (2026-09-07), which has the verified
      // มติ ครม. 14 ก.ค. 2569 citation, fee, and dates this page guessed at.
      { source: '/foreign/deadline-2569', destination: '/foreign/workpermit', permanent: true },
      // The voucher quiz is retired (2026-11-28): call / LINE on the service
      // page is the only CTA now. Old ads, blog posts and LINE posts still
      // link to /quiz/*, so send them to the service page (query, incl.
      // utm_* and gclid, is kept). Temporary on purpose, in case it returns.
      { source: '/quiz/:service(glp1|ckd|std|mens|women|mind|dna)', destination: '/:service', permanent: false },
      // The LINE-broadcast / LIFF callback forms went the same way.
      { source: '/lead/line', destination: '/contact', permanent: false },
      { source: '/lead/liff', destination: '/contact', permanent: false },
    ];
  },
  images: {
    remotePatterns: [
      {
        protocol: 'https',
        hostname: '**.supabase.co',
      },
      {
        protocol: 'https',
        hostname: 'images.unsplash.com',
      },
      {
        protocol: 'https',
        hostname: 'i.ytimg.com',
      },
      {
        protocol: 'https',
        hostname: 'img.youtube.com',
      },
    ],
  },
};

export default nextConfig;
