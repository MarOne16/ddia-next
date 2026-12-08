import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Make sure the markdown course content ships with the server routes that read it.
  outputFileTracingIncludes: {
    "/api/grade": ["./content/**/*"],
    "/api/book/[chapterId]/[moduleId]": ["./content/**/*"],
  },
};

export default nextConfig;
