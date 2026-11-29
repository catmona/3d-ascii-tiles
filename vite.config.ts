import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react-swc'

// https://vitejs.dev/config/
export default defineConfig({
    plugins: [react()],
    // GitHub Pages serves the site from /<repo>/ — CI sets VITE_BASE accordingly.
    base: process.env.VITE_BASE || '/',
    build: {
        target: 'es2020',
        chunkSizeWarningLimit: 1200,
    },
})
