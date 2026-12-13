import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // 영어 주소 /en은 첫 화면을 영어로 연 것이다. ?r=, ?d=는 그대로 따라온다.
  async rewrites() {
    return [{ source: "/en", destination: "/?lang=en" }];
  },
};

export default nextConfig;
