import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
export default defineConfig({
  base: './',
  plugins: [
    react(),
    tailwindcss(),
    {
      // Zod documents pure calls in prose. Rollup 4 treats the quoted examples as directives.
      name: 'zod-comment-examples',
      transform(source, id) {
        if (/\/zod\/v4\/core\/(util|regexes)\.js$/.test(id))
          return source.replaceAll('`@__PURE__`', 'pure')
      },
    },
  ],
})
