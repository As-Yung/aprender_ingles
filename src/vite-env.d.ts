/// <reference types="vite/client" />

interface ImportMetaEnv {
  readonly VITE_AUTH_MODE?: string;
  readonly VITE_SUPABASE_URL?: string;
  readonly VITE_SUPABASE_ANON_KEY?: string;
  readonly VITE_USERNAME_EMAIL_DOMAIN?: string;
  readonly VITE_LOCAL_ADMIN_PASSWORD?: string;
  /** Public Spotify Client ID (not a secret). Optional: without it the Spotify option is hidden. */
  readonly VITE_SPOTIFY_CLIENT_ID?: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}
