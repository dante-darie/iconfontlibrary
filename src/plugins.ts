import { createUnplugin } from 'unplugin';
import type { UnpluginInstance } from 'unplugin';
import { IconFontLibrary } from '@main';
import type { IIconFontLibraryOptions } from '@main';

export type UnpluginIconFontOptions = IIconFontLibraryOptions;

const DEBOUNCE_MS = 200;

type TIconFontUnplugin = UnpluginInstance<UnpluginIconFontOptions, false>;

const plugins: TIconFontUnplugin = createUnplugin<UnpluginIconFontOptions, false>((options) => {
  const library = new IconFontLibrary(options);
  let debounceTimer: ReturnType<typeof setTimeout> | undefined;

  return {
    name: 'unplugin-iconfontlibrary',

    buildStart() {
      library.generateToFile();
    },

    watchChange(id) {
      if (id.endsWith('.svg')) {
        clearTimeout(debounceTimer);
        debounceTimer = setTimeout(() => library.generateToFile(), DEBOUNCE_MS);
      }
    }
  };
});

export const unplugin: TIconFontUnplugin = plugins;
export const vitePlugin: TIconFontUnplugin['vite'] = plugins.vite;
export const webpackPlugin: TIconFontUnplugin['webpack'] = plugins.webpack;
export const rollupPlugin: TIconFontUnplugin['rollup'] = plugins.rollup;
export const esbuildPlugin: TIconFontUnplugin['esbuild'] = plugins.esbuild;
