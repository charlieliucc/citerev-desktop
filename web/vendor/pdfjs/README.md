# PDF.js resources

The existing `pdf.mjs` and `pdf.worker.mjs` are PDF.js **6.3.289**.

`cmaps/` is the complete, unmodified packed CMap directory from the same official
`pdfjs-dist@6.3.289` npm package: 168 `.bcmap` files and Adobe's `LICENSE`, totaling
1,167,747 bytes. Keep these resources and their license together when updating or
deploying PDF.js. The Web site and Electron snapshot serve the files locally;
PDF.js loads only the mappings required by the current document.

Source: https://registry.npmjs.org/pdfjs-dist/-/pdfjs-dist-6.3.289.tgz

npm package integrity (SHA-512):

```text
sha512-ZHjSVpDa3D6izMq8/04lvkhkATUmL9px6ChPaXc1k6nU2Mrhlg1/7F0bdUqCwUjw3NsPTfPZsMDUU6ZIcRaeQw==
```

Both parsing and the source viewer use the shared `documentOptions` in
`pdf-import.js`, with `cMapUrl` resolved relative to the local document and
`cMapPacked: true`. Unembedded fonts may fall back to system fonts.
