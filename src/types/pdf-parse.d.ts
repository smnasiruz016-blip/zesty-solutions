// pdf-parse 1.1.1's inner library (imported directly: its index.js runs a debug test on load). Used by src/lib/intake/reader.
declare module "pdf-parse/lib/pdf-parse.js" {
  const pdfParse: (buffer: Buffer) => Promise<{ text: string; numpages: number }>;
  export default pdfParse;
}
