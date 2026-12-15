/// <reference types="vitest/config" />
import { defineConfig, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, join } from 'node:path';

/**
 * Audiobooks AI (voice + translation run in the browser): serve the ONNX Runtime WebAssembly
 * files from our own site (/ort/) instead of a third-party CDN.
 */
const ORT_FILES = ['ort-wasm-simd-threaded.jsep.mjs', 'ort-wasm-simd-threaded.jsep.wasm'];
function ortAssetsPlugin(): Plugin {
  const require = createRequire(import.meta.url);
  const dir = dirname(require.resolve('@huggingface/transformers'));
  const read = (f: string) => readFileSync(join(dir, f));
  return {
    name: 'ort-assets',
    configureServer(server) {
      server.middlewares.use((req, res, next) => {
        const f = ORT_FILES.find((x) => req.url?.split('?')[0]?.endsWith(`/ort/${x}`));
        if (!f) return next();
        res.setHeader('Content-Type', f.endsWith('.wasm') ? 'application/wasm' : 'text/javascript');
        res.end(read(f));
      });
    },
    generateBundle() {
      for (const f of ORT_FILES) this.emitFile({ type: 'asset', fileName: `ort/${f}`, source: read(f) });
    },
  };
}

/**
 * Inyecta una Content-Security-Policy estricta SOLO en el build de producción.
 * (En desarrollo Vite necesita scripts inline para el hot-reload.)
 * GitHub Pages no permite cabeceras HTTP personalizadas, por eso se usa <meta>.
 */
function securityHeadersPlugin(): Plugin {
  const csp = [
    "default-src 'self'",
    // Songs: YouTube IFrame API and Spotify Web Playback SDK (official loaders).
    // 'wasm-unsafe-eval': WebAssembly for the audiobook AI voice/translation and the PDF reader.
    "script-src 'self' 'wasm-unsafe-eval' https://www.youtube.com https://sdk.scdn.co",
    "frame-src https://www.youtube-nocookie.com https://www.youtube.com https://sdk.scdn.co",
    "style-src 'self'",
    // Songs: YouTube thumbnails + Spotify album art.
    "img-src 'self' data: https://i.ytimg.com https://i.scdn.co",
    "font-src 'self'",
    // AI tutor: the learner's own key goes straight to these three providers (never to our servers).
    // Songs: synced lyrics from LRCLIB + Spotify login/API (PKCE, token only in memory).
    "connect-src 'self' https://*.supabase.co wss://*.supabase.co https://api.anthropic.com https://api.openai.com https://generativelanguage.googleapis.com https://lrclib.net https://accounts.spotify.com https://api.spotify.com https://huggingface.co https://*.hf.co",
    "media-src 'self'",
    "object-src 'none'",
    "base-uri 'self'",
    "form-action 'self'",
    'upgrade-insecure-requests',
  ].join('; ');
  return {
    name: 'security-headers',
    apply: 'build',
    transformIndexHtml(html) {
      return html.replace(
        '<meta charset="UTF-8" />',
        `<meta charset="UTF-8" />\n    <meta http-equiv="Content-Security-Policy" content="${csp}" />`,
      );
    },
  };
}

export default defineConfig({
  // Producción: dominio propio english.ragamesstudio.com (raíz "/"); el workflow define BASE_PATH.
  base: process.env.BASE_PATH ?? '/',
  plugins: [react(), securityHeadersPlugin(), ortAssetsPlugin()],
  server: { host: true, port: 5173 },
  build: {
    sourcemap: false,
    target: 'es2022',
  },
  test: {
    environment: 'jsdom',
    include: ['src/**/*.test.ts', 'src/**/*.test.tsx'],
  },
});
