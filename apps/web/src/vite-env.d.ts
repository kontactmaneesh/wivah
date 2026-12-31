/// <reference types="vite/client" />

declare const __PUBLIC_BRAND__: {
  name: string;
  website: string;
  tagline: string;
  footerTagline: string;
};

interface ImportMetaEnv {
  readonly VITE_API_BASE_URL?: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}
