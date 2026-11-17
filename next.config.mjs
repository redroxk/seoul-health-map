const vercelBuild = process.env.SEOUL_MAP_VERCEL_BUILD === '1';
const development = process.env.NODE_ENV === 'development';

/** @type {import('next').NextConfig} */
const config = {
  images: { unoptimized: true },
  experimental: { webpackBuildWorker: false },
  // The Sites export and local proxy serve the API separately.
  pageExtensions: vercelBuild ? ['tsx', 'ts', 'jsx', 'js'] : ['tsx', 'jsx', 'js'],
  ...(vercelBuild ? {} : development ? {
    distDir: '.next-dev',
    async rewrites() {
      return [{ source: '/api/:path*', destination: 'http://127.0.0.1:8787/api/:path*' }];
    },
  } : { distDir: 'out', output: 'export' }),
};

export default config;
