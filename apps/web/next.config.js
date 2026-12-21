const path = require('path');
/** @type {import('next').NextConfig} */
const API_ORIGIN = process.env.API_ORIGIN || "http://localhost:3001";

module.exports = {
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
  experimental: {
    optimizePackageImports: ['@heroicons/react'],
  },
  // Phaser is client-only (dynamic import in RoomCanvas). Stub its dev-only
  // hard require so source-resolution can never break the build.
  webpack: (config) => {
    const NormalModuleReplacementPlugin = require('webpack').NormalModuleReplacementPlugin;
    config.resolve.alias = {
      ...config.resolve.alias,
      '@': path.resolve(__dirname, './src'),
      phaser3spectorjs: path.resolve(__dirname, './lib/phaser3spectorjs-stub.js'),
    };
    config.plugins.push(
      new NormalModuleReplacementPlugin(
        /^phaser3spectorjs$/,
        path.resolve(__dirname, './lib/phaser3spectorjs-stub.js')
      )
    );
    return config;
  },
};
