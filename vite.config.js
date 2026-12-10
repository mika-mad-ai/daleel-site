import { defineConfig } from 'vite';

// Relative base so the built site works at a domain root or under any sub-path.
// Four pages: index.html (agencies), agent.html (Odysseus, the agents' programme) faq.html (served at /faq) and terms.html (served at /terms).
export default defineConfig({
  base: './',
  build: { rollupOptions: { input: { main: 'index.html', agent: 'agent.html', faq: 'faq.html', terms: 'terms.html' } } },
});
