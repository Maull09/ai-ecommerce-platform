export default {
  agentRules: false,
  devIndicators: false,
  experimental: {proxyTimeout: 195000},
  async rewrites() {
    return [
      {
        source: "/shop/:path*",
        destination: "http://127.0.0.1:3101/shop/:path*",
      },
      {
        source: "/assistant/:path*",
        destination: "http://127.0.0.1:3102/assistant/:path*",
      },
      {
        source: "/sim/:path*",
        destination: "http://127.0.0.1:3103/sim/:path*",
      },
    ];
  },
};
