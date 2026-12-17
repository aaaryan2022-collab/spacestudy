/** @type {import('next').NextConfig} */
const API_ORIGIN = process.env.API_ORIGIN || "http://localhost:3001";

const nextConfig = {
  reactStrictMode: true,
  transpilePackages: ['@spacestudy/contracts'],
  async rewrites() {
    return [
      {
        source: '/api/v1/:path*',
        destination: `${API_ORIGIN}/api/v1/:path*`,
      },
    ];
  },
};

module.exports = nextConfig;