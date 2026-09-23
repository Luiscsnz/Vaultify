/// <reference types="vite/client" />

interface ImportMetaEnv {
  /** Base absoluta de la API. Vacío = mismo host (proxy de Vite). */
  readonly VITE_API_URL?: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}
