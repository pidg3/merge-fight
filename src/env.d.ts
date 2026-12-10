// Build-time constant injected by Vite (see vite.config.ts), e.g. "v0.0.1 (build 12)".
declare const __APP_VERSION__: string;

interface Window {
  // Safari's prefixed AudioContext (older iOS); harmless elsewhere.
  webkitAudioContext?: typeof AudioContext;
}

declare module '*.css';
