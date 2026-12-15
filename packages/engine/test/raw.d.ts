// Vite/Vitest `?raw` imports return the file's text (used to read the frozen golden output read-only).
declare module "*?raw" {
  const text: string;
  export default text;
}
