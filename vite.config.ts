import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// https://vite.dev/config/
export default defineConfig({
  // Base relativa: funciona tanto en local como en GitHub Pages
  // (https://lechuga410.github.io/P_T_M/) sin rutas absolutas rotas.
  base: './',
  plugins: [react()],
})
