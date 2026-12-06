import path from 'path';
import { fileURLToPath } from 'url';
import { defineConfig } from 'vite';
import { vitePlugin } from 'iconfontlibrary';

const root = path.dirname(fileURLToPath(import.meta.url));

export default defineConfig({
  build: {
    assetsInlineLimit: 0
  },
  logLevel: 'silent',
  plugins: [
    vitePlugin({
      familyName: 'Icons',
      outputDirectory: path.join(root, 'src', 'icons'),
      svgDirectories: [process.env.ICONS_DIR]
    })
  ]
});
