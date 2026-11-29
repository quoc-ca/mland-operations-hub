import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react';
import fs from 'fs';
import path from 'path';

function clarificationImageStoragePlugin() {
  const cacheFilePath = path.resolve(__dirname, '.clarification_images_cache.json');
  function loadCache() {
    try {
      if (fs.existsSync(cacheFilePath)) {
        return JSON.parse(fs.readFileSync(cacheFilePath, 'utf-8'));
      }
    } catch {}
    return {};
  }
  function saveCache(data) {
    try {
      fs.writeFileSync(cacheFilePath, JSON.stringify(data, null, 2), 'utf-8');
    } catch {}
  }

  return {
    name: 'clarification-image-storage',
    configureServer(server) {
      server.middlewares.use((req, res, next) => {
        const url = req.url || '';
        // 1. GET /api/v1/clarification-images/:requestId
        if (req.method === 'GET' && url.startsWith('/api/v1/clarification-images')) {
          const parts = url.split('?')[0].split('/');
          const reqId = parts[parts.length - 1];
          const cache = loadCache();
          const images = cache[reqId] || [];
          res.setHeader('Content-Type', 'application/json');
          res.end(JSON.stringify(images));
          return;
        }

        // 2. POST /api/v1/clarification-images/:requestId
        if (req.method === 'POST' && url.startsWith('/api/v1/clarification-images')) {
          const parts = url.split('?')[0].split('/');
          const reqId = parts[parts.length - 1];
          let body = '';
          req.on('data', chunk => { body += chunk; });
          req.on('end', () => {
            try {
              const payload = JSON.parse(body);
              const images = Array.isArray(payload) ? payload : (payload.images || []);
              const cache = loadCache();
              cache[reqId] = images;
              if (payload.requestReference) {
                cache[payload.requestReference] = images;
              }
              images.forEach(img => {
                if (img.imageReference) {
                  cache[`img_${img.imageReference}`] = img;
                }
              });
              saveCache(cache);
              res.setHeader('Content-Type', 'application/json');
              res.end(JSON.stringify({ ok: true, count: images.length }));
            } catch (err) {
              res.statusCode = 400;
              res.end(JSON.stringify({ error: err.message }));
            }
          });
          return;
        }

        // 3. GET /api/v1/design-requests/images/:imageRef
        if (req.method === 'GET' && url.startsWith('/api/v1/design-requests/images/')) {
          const parts = url.split('?')[0].split('/');
          const imageRef = decodeURIComponent(parts[parts.length - 1]);
          const cache = loadCache();
          const cachedImg = cache[`img_${imageRef}`];
          if (cachedImg && (cachedImg.dataUrl || cachedImg.imageUrl)) {
            const rawUrl = cachedImg.dataUrl || cachedImg.imageUrl;
            if (rawUrl.startsWith('data:')) {
              const matches = rawUrl.match(/^data:([A-Za-z-+\/]+);base64,(.+)$/);
              if (matches) {
                const contentType = matches[1];
                const buffer = Buffer.from(matches[2], 'base64');
                res.setHeader('Content-Type', contentType);
                res.setHeader('Content-Length', buffer.length);
                res.end(buffer);
                return;
              }
            }
          }
        }

        next();
      });
    }
  };
}

// Frontend foundation (002 T088): build with Vite, test with Vitest + Testing Library on jsdom.
export default defineConfig(({ mode }) => ({
  plugins: [react(), clarificationImageStoragePlugin()],
  server: {
    host: true,
    allowedHosts: ['.trycloudflare.com'],
    proxy: {
      '/api': {
        target: process.env.BACKEND_URL
          || loadEnv(mode, process.cwd(), 'BACKEND_URL').BACKEND_URL
          || process.env.VITE_PROXY_BACKEND_DEFAULT
          || 'http://localhost:8080',
        changeOrigin: true,
      },
      '/__/auth': {
        target: 'https://mland-operation-hub.firebaseapp.com',
        changeOrigin: true,
      },
      '/__/firebase': {
        target: 'https://mland-operation-hub.firebaseapp.com',
        changeOrigin: true,
      },
    },
    headers: {
      'Cross-Origin-Opener-Policy': 'same-origin-allow-popups',
    },
    watch: {
      usePolling: process.env.USE_POLLING === 'true',
    },
  },
  preview: {
    headers: {
      'Cross-Origin-Opener-Policy': 'same-origin-allow-popups',
    },
    proxy: {
      '/__/auth': {
        target: 'https://mland-operation-hub.firebaseapp.com',
        changeOrigin: true,
      },
      '/__/firebase': {
        target: 'https://mland-operation-hub.firebaseapp.com',
        changeOrigin: true,
      },
    },
  },
  // The existing local .env came from Firebase's generated snippet and uses
  // unprefixed public config names. Keep VITE_* as the canonical format while
  // exposing only these known Firebase Web config keys for compatibility.
  envPrefix: [
    'VITE_',
    'apiKey',
    'authDomain',
    'projectId',
    'storageBucket',
    'messagingSenderId',
    'appId',
    'measurementId',
  ],
  test: {
    environment: 'jsdom',
    setupFiles: ['./src/test/setup.js'],
    css: false,
    restoreMocks: true,
  },
}));
