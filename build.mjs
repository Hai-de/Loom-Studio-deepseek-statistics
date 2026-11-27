import { copyFile, rm } from 'node:fs/promises'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { build } from 'vite'

const root = fileURLToPath(new URL('./', import.meta.url))
const outDir = join(root, '.build')
try {
  await build({
    configFile: false,
    root,
    publicDir: false,
    define: { 'process.env.NODE_ENV': JSON.stringify('production') },
    build: {
      rolldownOptions: { external: ['react', 'react-dom', 'react-dom/client', 'react/jsx-runtime', 'react/jsx-dev-runtime', '@loom-studio/ui'] },
      outDir,
      emptyOutDir: true,
      minify: true,
      lib: { entry: join(root, 'ui/entry.tsx'), formats: ['es'], fileName: () => 'client.js' },
    },
  })
  await copyFile(join(outDir, 'client.js'), join(root, 'client.js'))
} finally {
  await rm(outDir, { recursive: true, force: true })
}
