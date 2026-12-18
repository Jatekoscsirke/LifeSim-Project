declare module '*.png' {
  const src: string;
  export default src;
}
declare module '*.ogg' {
  const src: string;
  export default src;
}
declare module '*.jpg' {
  const src: string;
  export default src;
}
declare module '*.mp4' {
  const src: string;
  export default src;
}
declare module '*.webp' {
  const src: string;
  export default src;
}
/** Vite's import.meta.glob, used to bundle every picture in an art folder. */
interface ImportMeta {
  glob<T = unknown>(
    pattern: string,
    options: { eager: true; import: 'default' },
  ): Record<string, T>;
}
