// Vitest (Vite) import.meta.glob tipi; yalnızca testlerde kullanılır.
interface ImportMeta {
  glob<T = unknown>(pattern: string | string[], options: { eager: true; import?: string; query?: string }): Record<string, T>;
}
