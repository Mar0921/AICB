import type { NextConfig } from 'next';

// El frontend React vive en otro origen: se permite solo ese origen (sin cookies; se usa Bearer).
const origin = process.env.ALLOWED_ORIGIN ?? 'http://localhost:5173';

const nextConfig: NextConfig = {
  async headers() {
    return [
      {
        source: '/api/:path*',
        headers: [
          { key: 'Access-Control-Allow-Origin', value: origin },
          { key: 'Access-Control-Allow-Methods', value: 'GET,POST,OPTIONS' },
          { key: 'Access-Control-Allow-Headers', value: 'Authorization, Content-Type' },
          { key: 'Vary', value: 'Origin' },
        ],
      },
    ];
  },
};

export default nextConfig;
