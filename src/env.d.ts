/// <reference types="vite/client" />
interface ImportMetaEnv { readonly VITE_GOOGLE_CLIENT_ID?: string; readonly VITE_GOOGLE_API_KEY?: string; readonly VITE_GOOGLE_APP_ID?: string; /** Addresses of our server, one for each of its parts. Without them the app does without. */ readonly VITE_SIGN_IN_SERVER?: string; readonly VITE_HANDS_SERVER?: string; readonly VITE_AGENTS_SERVER?: string }
declare const __VERSION__: string
