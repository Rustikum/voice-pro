
import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  
  // Создаём статическую версию сайта
   output: "export",
  trailingSlash: true,
  // Отключаем функции, несовместимые со статическим экспортом
  cacheComponents: false,
  partialPrefetching: false,

  // Отключаем серверную оптимизацию изображений
  images: {
    unoptimized: true,
  },

  experimental: {
    agentFeedback: true,
  },

 turbopack: {
  root: process.cwd(),
  rules: {
    "*.css": {
      loaders: ["@tailwindcss/turbopack"],
      as: "*.css",
    },
  },
},
};

export default nextConfig;
