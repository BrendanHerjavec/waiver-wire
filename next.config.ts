import path from "node:path";
import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Pin the workspace root: there is a stray package-lock.json further up the
  // tree and Turbopack otherwise walks out of the project directory.
  turbopack: { root: path.resolve(".") },
  // The floating dev badge sits on top of the board during a recording.
  devIndicators: false,
};

export default nextConfig;
