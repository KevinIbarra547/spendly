// Vite/Vitest `?raw` imports return the file's text (used to read the frozen golden-fixture output).
declare module "*?raw" {
  const text: string;
  export default text;
}
