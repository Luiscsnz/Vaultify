import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";

// El front habla siempre con rutas relativas (/api/...). En desarrollo el
// proxy las reenvía a la API para evitar CORS; en producción se sirve detrás
// del mismo host o se define VITE_API_URL.
export default defineConfig({
  plugins: [react()],
  build: {
    rollupOptions: {
      output: {
        // Recharts pesa más que el resto junto: en su propio chunk sólo se
        // descarga al entrar a una vista con gráficos.
        manualChunks: {
          react: ["react", "react-dom", "react-router-dom"],
          charts: ["recharts"],
          query: ["@tanstack/react-query"],
        },
      },
    },
  },
  server: {
    port: 5173,
    proxy: {
      "/api": {
        target: process.env.VITE_PROXY_TARGET ?? "http://127.0.0.1:8000",
        changeOrigin: true,
      },
      "/health": {
        target: process.env.VITE_PROXY_TARGET ?? "http://127.0.0.1:8000",
        changeOrigin: true,
      },
    },
  },
});
