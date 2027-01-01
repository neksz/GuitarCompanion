import { readFile, writeFile } from 'fs/promises'
import { resolve } from 'path'
import { defineConfig, type Plugin } from 'vite'
import react from '@vitejs/plugin-react'
import { alphaTab } from '@coderline/alphatab-vite'

/** Tells the service worker which files this build has, so it can drop those of older builds. */
function serviceWorkerAssets(): Plugin {
  return {
    name: 'service-worker-assets',
    apply: 'build',
    async writeBundle(options, bundle) {
      const file = resolve(options.dir!, 'sw.js')
      const placeholder = 'const BUILD_ASSETS = []'
      const source = await readFile(file, 'utf8')
      if (!source.includes(placeholder)) this.error(`"${placeholder}" not found in sw.js`)
      const assets = Object.keys(bundle).filter((name) => name.startsWith('assets/'))
      await writeFile(
        file,
        source.replace(placeholder, `const BUILD_ASSETS = ${JSON.stringify(assets.sort())}`)
      )
    }
  }
}

export default defineConfig({
  base: '/GuitarCompanion/',
  root: 'src/renderer',
  publicDir: 'public',
  build: {
    outDir: '../../dist/web',
    emptyOutDir: true
  },
  resolve: {
    alias: {
      '@renderer': resolve(__dirname, 'src/renderer/src'),
      '@shared': resolve(__dirname, 'src/shared')
    }
  },
  plugins: [react(), alphaTab(), serviceWorkerAssets()]
})
