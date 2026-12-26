# RepoMind

Explore a public GitHub project's architecture, follow imports and identify files worth retesting before a change.

## Deploy on Vercel

1. Extract the ZIP. Push the contents of RepoMind to a GitHub repository. Keep package.json, public, api and vercel.json at the project root.
2. Import that repository into Vercel. Choose Other as the framework, Node.js 24, no build command and public as the output directory. If you pushed an enclosing folder, select RepoMind as Root Directory.
3. Add GEMINI_API_KEY as a server environment variable using a key from [Google AI Studio](https://aistudio.google.com/apikey). This enables the qualifier's AI action. Optionally set GEMINI_MODEL to an available generateContent model ID if the default gemini-2.5-flash is unavailable. Optionally add GITHUB_TOKEN with only public read access for larger GitHub request quotas. Never commit real keys.
4. Deploy. Redeploy after environment changes. Check Explain architecture on the demo, then map a small public repository. Submit your GitHub and live Vercel links. Update the Vibe Log with your own changes and deployment checks.

## Local development

Use Node 24. No third-party runtime packages or database required. Copy .env.example to .env.local, add credentials and run npm run dev. Open http://127.0.0.1:3000. Run npm test for dependency tests. The local server is for development only.

## 60-second walkthrough

- Start with demo/parcel, an illustrative in-memory TypeScript fixture. Select pricing.ts and open Impact. Trace the chain through orders.ts to both routes and the test.
- Select a file and jump to a definition. Use Files to search locally. For AI search, type “Where is an order persisted?” in Ask RepoMind and click Find by intent.
- Click Review impact for a proposed test plan or Write docs for a module guide. Export guide saves the reading order, current impact list and latest successful AI response as Markdown.
- Map a public GitHub repository using owner/name or its main URL. History lists up to 30 recent commit messages.

## Architecture and limits

The static UI in public uses vanilla browser modules and SVG. api/analyze.js fetches public GitHub REST metadata, the default branch tree, source blobs and commits. No repository code is executed. public/core.js uses pattern matching for relative JS/TS imports, CommonJS, basic @/ aliases and Python imports. A reverse graph traversal computes shortest importer distances and stops at cycles. The reading order uses filename priority and dependent counts. Definitions are approximate. Impact is file-level, not proof a particular function breaks a caller. Comments, dynamic imports, custom paths and incomplete trees can produce missing or incorrect links.

The app samples up to 30 JS/TS/Python files of up to 65,000 bytes each. Large trees may be truncated. Failed blob requests are skipped. Unauthenticated GitHub limits can be reached within a few scans. The fixture works offline once loaded. No data is persisted by the app.

AI buttons send the prompt, graph metadata and source excerpts (up to 5,000 characters for the selected file and 800 per other file, with an overall context cap) to Gemini via the server. Intent search uses model reasoning, not an embedding index. Never include secrets. Review generated answers against source. AI responses can be wrong or influenced by untrusted source comments. The public endpoint has only a per-instance throttle. Set provider spending limits and use deployment access controls or durable rate limiting before broad public use.

## Vibe Log

- **Brief** — Build an AI software architect with a functional frontend, GitHub input, visible AI action and Vercel deployment.
- **AI assistance** — ChatGPT/Codex developed the interface, GitHub adapter, dependency traversal, Gemini integration, sample fixture, documentation and tests from the project brief.
- **Iteration** — Chose a bounded source sample and browser-side graph analysis to keep the deployment lightweight. Added a key-free demo, scope counters, explicit missing-key feedback and Markdown export.
- **Validation** — Tested transitive impact, cycles and Python imports. Fetched a public repository via the local API. Live Gemini and hosted Vercel verification require deployment credentials.
