/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  images: {
    remotePatterns: [
      {
        protocol: 'https',
        hostname: '*.amazonaws.com',
      },
    ],
  },
  headers: async () => [
    {
      source: '/api/:path*',
      headers: [
        { key: 'X-Frame-Options', value: 'DENY' },
        { key: 'X-Content-Type-Options', value: 'nosniff' },
        { key: 'Referrer-Policy', value: 'origin-when-cross-origin' },
      ],
    },
  ],
  redirects: async () => [
    { source: '/admin/leads', destination: '/admin-portal/leads', permanent: false },
    { source: '/admin/users', destination: '/admin-portal/users', permanent: false },
    { source: '/admin/newsletter', destination: '/admin-portal/newsletter', permanent: false },
    { source: '/admin/mail', destination: '/admin-portal/mail', permanent: false },
    { source: '/reports', destination: '/admin-portal/reports', permanent: false },
    { source: '/requests', destination: '/portal/requests', permanent: false },
    { source: '/invoices', destination: '/portal/invoices', permanent: false },
    { source: '/settings', destination: '/user/settings', permanent: false },
    { source: '/notifications', destination: '/user/notifications', permanent: false },
  ],
};

module.exports = nextConfig;
