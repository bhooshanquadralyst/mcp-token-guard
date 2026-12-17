#!/usr/bin/env node
import * as fs from 'fs';
import * as path from 'path';
import { guardContext } from './index';

const args = process.argv.slice(2);

if (args.length === 0 || args.includes('--help') || args.includes('-h')) {
  console.log(`
🛡️  mcp-token-guard — Optimize & guard LLM/MCP payloads from your terminal

Usage:
  npx mcp-token-guard <file-path> [--max-tokens <number>] [--output <file>]

Example:
  npx mcp-token-guard server.log --max-tokens 2000
  `);
  process.exit(0);
}

const filePath = path.resolve(process.cwd(), args[0]);
const maxTokensIdx = args.indexOf('--max-tokens');
const maxTokens = maxTokensIdx !== -1 ? Number(args[maxTokensIdx + 1]) || 4000 : 4000;

const outputIdx = args.indexOf('--output');
const outputPath = outputIdx !== -1 ? path.resolve(process.cwd(), args[outputIdx + 1]) : null;

if (!fs.existsSync(filePath)) {
  console.error(`❌ Error: File not found -> ${filePath}`);
  process.exit(1);
}

const rawContent = fs.readFileSync(filePath, 'utf-8');
const result = guardContext(rawContent, { maxTokens });

console.log('\n🛡️  MCP Token Guard Report');
console.log('────────────────────────────────────────');
console.log(`📄 File:            ${path.basename(filePath)}`);
console.log(`📊 Original Tokens: ${result.originalTokens.toLocaleString()}`);
console.log(`✅ Final Tokens:    ${result.finalTokens.toLocaleString()}`);
console.log(`💰 Tokens Saved:    ${result.savedPercent}%`);
console.log(`💵 Est. API Cost:   $${result.estimatedCostUSD}`);
console.log(`✂️  Truncated:       ${result.wasTruncated ? 'Yes (Budget limit reached)' : 'No'}`);
console.log('────────────────────────────────────────\n');

if (outputPath) {
  fs.writeFileSync(outputPath, result.safeText, 'utf-8');
  console.log(`💾 Optimized payload saved to: ${outputPath}\n`);
}
