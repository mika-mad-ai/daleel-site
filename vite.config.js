import { defineConfig } from 'vite';
import { readFileSync } from 'node:fs';

// Relative base so the built site works at a domain root or under any sub-path.
// Three pages: index.html (agencies), agent.html (Odysseus, the agents' programme) and faq.html (served at /faq).

// llms-full.txt: the product page and every FAQ answer in Markdown, rebuilt from the pages'
// JSON-LD at each build so it never drifts from what the site says.
function graph(file) {
  const html = readFileSync(file, 'utf8');
  return [...html.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)]
    .flatMap(m => { const j = JSON.parse(m[1]); return j['@graph'] || [j]; });
}
const plain = s => String(s || '').replace(/<[^>]+>/g, '').replace(/\s+/g, ' ').trim();

function llmsFull() {
  return {
    name: 'llms-full',
    generateBundle() {
      const home = graph('index.html');
      const faq = graph('faq.html');
      const app = home.find(x => x['@type'] === 'SoftwareApplication') || {};
      const flow = home.find(x => x['@type'] === 'HowTo');
      const qa = (faq.find(x => x['@type'] === 'FAQPage') || {}).mainEntity || [];
      const out = [
        '# Daleel', '',
        `> ${plain(app.description)}`, '',
        'Daleel is built by Daleel Technology Limited, Dubai, United Arab Emirates. Website: https://daleel.io. Contact: WhatsApp +971 50 130 5942.', '',
        '## What Daleel does', '',
        ...(app.featureList || []).map(f => `- ${plain(f)}`), '',
      ];
      if (app.offers) {
        const offers = [].concat(app.offers);
        out.push('## Pricing', '', ...offers.map(o => `- ${o.name ? plain(o.name) + ': ' : ''}${plain(o.description)}`), '');
      }
      if (flow) {
        out.push(`## ${plain(flow.name)}`, '', plain(flow.description), '',
          ...flow.step.map(s => `${s.position}. **${plain(s.name)}.** ${plain(s.text)}`), '');
      }
      out.push('## Frequently asked questions', '');
      for (const q of qa) out.push(`### ${plain(q.name)}`, '', plain(q.acceptedAnswer && q.acceptedAnswer.text), '');
      out.push('## Links', '',
        '- [Daleel](https://daleel.io/)', '- [FAQ](https://daleel.io/faq)',
        '- [API documentation](https://developer.daleel.io/api)', '- [Agent partner programme](https://agent.daleel.io/)', '');
      this.emitFile({ type: 'asset', fileName: 'llms-full.txt', source: out.join('\n') });
    },
  };
}

export default defineConfig({
  base: './',
  plugins: [llmsFull()],
  build: { rollupOptions: { input: { main: 'index.html', agent: 'agent.html', faq: 'faq.html' } } },
});
