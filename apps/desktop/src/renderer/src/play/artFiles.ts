/** Every bundled place picture and villager portrait (see art.ts for how they are picked). */
export const PLACE_ART = import.meta.glob<string>('../assets/places/*.webp', {
  eager: true,
  import: 'default',
});
export const VILLAGER_ART = import.meta.glob<string>('../assets/villagers/*.webp', {
  eager: true,
  import: 'default',
});
