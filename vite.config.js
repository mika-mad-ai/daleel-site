import { defineConfig } from 'vite';

// Relative base so the built site works at a domain root or under any sub-path.
// Three pages: index.html (agencies), agent.html (Odysseus, the agents' programme) and faq.html (served at /faq).
export default defineConfig({
  base: './',
  build: { rollupOptions: { input: { main: 'index.html', agent: 'agent.html', faq: 'faq.html' } } },
});
