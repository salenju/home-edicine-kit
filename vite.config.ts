import { defineConfig } from 'vite'
import vue from '@vitejs/plugin-vue'
import { VitePWA } from 'vite-plugin-pwa'
import { fileURLToPath, URL } from 'node:url'

// GitHub Pages 项目页地址为 https://<user>.github.io/<repo>/
const repoBase = process.env.GITHUB_PAGES === 'true' ? '/home-edicine-kit/' : '/'

export default defineConfig({
  base: repoBase,
  plugins: [
    vue(),
    VitePWA({
      registerType: 'autoUpdate',
      includeAssets: ['favicon.svg'],
      manifest: {
        name: '家庭小药箱',
        short_name: '小药箱',
        description: '家庭用药管理工具',
        theme_color: '#1a5c45',
        background_color: '#f3f6f4',
        display: 'standalone',
        lang: 'zh-CN',
        start_url: repoBase,
        scope: repoBase,
        icons: [
          {
            src: 'pwa-192.png',
            sizes: '192x192',
            type: 'image/png',
          },
          {
            src: 'pwa-512.png',
            sizes: '512x512',
            type: 'image/png',
          },
          {
            src: 'pwa-512.png',
            sizes: '512x512',
            type: 'image/png',
            purpose: 'maskable',
          },
        ],
      },
      workbox: {
        globPatterns: ['**/*.{js,css,html,ico,png,svg,woff2}'],
        navigateFallback: 'index.html',
      },
    }),
  ],
  resolve: {
    alias: {
      '@': fileURLToPath(new URL('./src', import.meta.url)),
    },
  },
})
