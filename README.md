# 🛡️ mcp-token-guard

A zero-dependency **token budget guard, JSON/log compressor, and cost estimator** for **MCP (Model Context Protocol) servers, AI Agents, and LLM pipelines**.

Stop blowing up your API bills or crashing LLM context windows when passing large database responses, API payloads, or repetitive server logs to AI models.

## ✨ Why `mcp-token-guard`?
- **Zero Dependencies (< 10KB):** No heavy WASM tokenizers or bloated setups. Works everywhere in Node.js, Edge, and TypeScript.
- **Smart JSON Minification:** Recursively strips `null`, `undefined`, empty strings `""`, and empty objects/arrays without losing meaningful data.
- **Log Deduplication:** Collapses repeated log lines (e.g., 200 identical timeout errors) into a single line with `[x200 repeated]`.
- **Hard Token Budget Enforcement:** Prevents context-window crashes by safely truncating oversized payloads with an explicit LLM-readable notice.
- **Dual Mode:** Use as a TypeScript/JavaScript library **or** run directly via CLI (`npx mcp-token-guard`).

---

## 📦 Installation

```bash
npm install mcp-token-guard
```

---

## 🚀 Usage in Code (MCP Servers & AI Agents)

```typescript
import { guardContext } from 'mcp-token-guard';

const largeApiResponse = {
  users: [
    { id: 1, name: 'Bhooshan', bio: '', middleName: null, metadata: {} },
    { id: 2, name: 'Aarav', bio: null, tags: [] }
  ]
};

const result = guardContext(largeApiResponse, {
  maxTokens: 4000,
  stripEmpty: true,
  dedupeLogs: true,
  costPerMillionTokens: 2.5
});

console.log(result.safeText);
console.log(`Saved ${result.savedPercent}% tokens! Est. cost: $${result.estimatedCostUSD}`);
```

---

## 💻 CLI Usage (Test Any File in 1 Second)

```bash
npx mcp-token-guard ./server-error.log --max-tokens 2000
```

Save compressed output to a file:

```bash
npx mcp-token-guard ./data.json --max-tokens 4000 --output ./clean-data.json
```

---

## 👨‍💻 Author
Built by **Bhooshan Pandre** — Software Developer (Angular, Ionic, TypeScript, AI Agents)
- Portfolio: `https://bhooshan-pandre.web.app/`
- GitHub: `https://github.com/bhooshanquadralyst`
- LinkedIn: `https://www.linkedin.com/in/bhooshan-pandre-10793b237/`
