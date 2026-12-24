import fs from 'node:fs';
import path from 'node:path';
import { defineConfig, type Plugin } from 'vite';

const AUDIO_EXTS = new Set(['.mp3', '.m4a', '.wav', '.ogg', '.flac', '.aac']);

function scanPublicMusic(rootDir: string): Record<string, string> {
  const musicDir = path.resolve(rootDir, 'public', 'music');
  const map: Record<string, string> = {};
  if (!fs.existsSync(musicDir)) return map;

  const files = fs
    .readdirSync(musicDir)
    .filter((f) => AUDIO_EXTS.has(path.extname(f).toLowerCase()))
    .sort();

  const matchSlot = (filename: string): string | null => {
    const low = filename.toLowerCase();
    if (low.includes('santa') || low.includes('ariana') || low.startsWith('01') || low.startsWith('1-') || low.startsWith('1_')) {
      return 'santa-tell-me';
    }
    if (low.includes('all') || low.includes('mariah') || low.includes('christmas') || low.startsWith('02') || low.startsWith('2-') || low.startsWith('2_')) {
      return 'all-i-want';
    }
    if (low.includes('summertime') || low.includes('niki') || low.startsWith('03') || low.startsWith('3-') || low.startsWith('3_')) {
      return 'every-summertime';
    }
    if (low.includes('first') || low.includes('utada') || low.includes('宇多田') || low.startsWith('04') || low.startsWith('4-') || low.startsWith('4_')) {
      return 'first-love';
    }
    if (low.includes('winter') || low.includes('without') || low.includes('xg') || low.startsWith('05') || low.startsWith('5-') || low.startsWith('5_')) {
      return 'winter-without-you';
    }
    return null;
  };

  for (const file of files) {
    const slot = matchSlot(file);
    if (slot && !map[slot]) {
      map[slot] = `./music/${encodeURIComponent(file)}`;
    }
  }
  return map;
}

function musicManifestPlugin(): Plugin {
  const virtualId = 'virtual:music-manifest';
  const resolvedId = '\0' + virtualId;
  let root = process.cwd();

  return {
    name: 'solstice-music-manifest',
    configResolved(config) {
      root = config.root;
    },
    resolveId(id) {
      if (id === virtualId) return resolvedId;
      return null;
    },
    load(id) {
      if (id !== resolvedId) return null;
      const manifest = scanPublicMusic(root);
      return `export const PUBLIC_MUSIC_FILES = ${JSON.stringify(manifest)};`;
    },
    configureServer(server) {
      // Safe on-demand scan endpoint (zero Windows fs.watch EBUSY risk when copying large MP3s!)
      server.middlewares.use('/__music_manifest.json', (_req, res) => {
        res.setHeader('Content-Type', 'application/json; charset=utf-8');
        res.end(JSON.stringify(scanPublicMusic(root)));
      });
    },
  };
}

export default defineConfig({
  base: './',
  plugins: [musicManifestPlugin()],
  build: {
    target: 'es2022',
    sourcemap: false,
    rollupOptions: {
      output: {
        manualChunks: {
          three: ['three'],
        },
      },
    },
  },
  server: {
    port: 5173,
    host: true,
    watch: {
      ignored: ['**/public/music/**'],
    },
  },
});
