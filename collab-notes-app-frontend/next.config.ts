import type { NextConfig } from 'next'

const nextConfig: NextConfig = {
  // Os testes E2E (../e2e) buildam com outra API embutida: numa pasta própria,
  // para não sobrescrever o .next do build normal
  distDir: process.env.NEXT_DIST_DIR ?? '.next',
  experimental: {
    agentFeedback: true,
  },
  cacheComponents: true,
  partialPrefetching: true,
  turbopack: {
    rules: {
      '*.css': {
        loaders: ['@tailwindcss/turbopack'],
        as: '*.css',
      },
    },
  },
}

export default nextConfig
