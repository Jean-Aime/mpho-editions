/// <reference types="vite/client" />

interface ImportMetaEnv {
  readonly VITE_WEB3FORMS_ACCESS_KEY?: string;
  readonly VITE_INQUIRY_USE_WEBHOOK?: string;
}

/** Fingerprint of content.json baked into each build (see vite.config.ts). */
declare const __SITE_VERSION__: string;
