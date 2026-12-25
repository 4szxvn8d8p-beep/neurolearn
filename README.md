# NeuroLearn

A local-first learning app for students in grades 3–12. A short test compares five ways of presenting material (text, sketch, audio, video, interactive), and your own PDFs and notes become practice tasks. Recommendations are based on measured results, not on a fixed "learning style".

**Open the app:** https://4szxvn8d8p-beep.github.io/neurolearn/

- Runs entirely in the browser: learning data stays on your device.
- Optional AI model that runs on your own device (WebGPU, current Chrome or Edge). The app also works without it.
- English, German and French.

## Development

```bash
npm install
npm run setup
npm run dev        # http://localhost:3000
npm test
npm run test:e2e
```

Publish to GitHub Pages: `npm run deploy:pages` in `web/`.

Licenses of the recorded voices: [web/public/audio/test/README.md](web/public/audio/test/README.md)
