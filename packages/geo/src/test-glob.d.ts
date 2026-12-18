// Vitest (Vite) import.meta.glob type; used only in tests.
interface ImportMeta {
  glob<T = unknown>(pattern: string | string[], options: { eager: true; import?: string; query?: string }): Record<string, T>;
}
