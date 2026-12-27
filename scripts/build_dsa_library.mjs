import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { EASY_DSA_CONCEPTS } from './dsa/easyConcepts.mjs';
import { EASY_DSA_CONCEPTS_EXTRA } from './dsa/easyConceptsExtra.mjs';
import { MEDIUM_DSA_CONCEPTS } from './dsa/mediumConcepts.mjs';
import { MEDIUM_DSA_CONCEPTS_EXTRA } from './dsa/mediumConceptsExtra.mjs';
import { HARD_DSA_CONCEPTS } from './dsa/hardConcepts.mjs';
import { HARD_DSA_CONCEPTS_EXTRA } from './dsa/hardConceptsExtra.mjs';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const rootDir = path.resolve(__dirname, '..');
const outDir = path.join(rootDir, 'src', 'data', 'libraries');
fs.mkdirSync(outDir, { recursive: true });

function normalizeText(str) {
  return String(str)
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

function hashText(str) {
  const norm = normalizeText(str);
  let h1 = 0xdeadbeef;
  let h2 = 0x41c6ce57;
  for (let i = 0; i < norm.length; i++) {
    const ch = norm.charCodeAt(i);
    h1 = Math.imul(h1 ^ ch, 2654435761);
    h2 = Math.imul(h2 ^ ch, 1597334677);
  }
  h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909);
  h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909);
  return (h2 >>> 0).toString(16).padStart(8, '0') + (h1 >>> 0).toString(16).padStart(8, '0');
}

function validateLine(line) {
  const t = line
    .replace(/[\u2018\u2019]/g, "'")
    .replace(/[\u201C\u201D]/g, '"')
    .replace(/[\u2013\u2014]/g, '-')
    .trim();
  if (t.length < 22) throw new Error(`Line too short: "${t}"`);
  if (t.includes('?')) throw new Error(`Question forbidden: "${t}"`);
  if (/^(define |what is |explain |describe )/i.test(t)) throw new Error(`Prompt forbidden: "${t}"`);
  if (/—\s*DEFINITION\s*:/i.test(t)) throw new Error(`Heading forbidden: "${t}"`);
  if (/[()\[\]{}<>*+=\\/_^~`|@#$%&;]/.test(t)) throw new Error(`Forbidden bracket or symbol in: "${t}"`);
  if (/[^\x20-\x7E]/.test(t)) throw new Error(`Non-ASCII character forbidden in: "${t}"`);
  if (!/[.]$/.test(t)) throw new Error(`Must end with period: "${t}"`);
  return t;
}

const globalParagraphHashes = new Set();
const globalLineRegistry = new Map(); // lineHash -> line text (for unique line bank)

function compileDifficulty(difficulty, concepts, targetPerLineCount = 22) {
  // 1. Validate & collect unique individual lines for this difficulty
  const uniqueLines = [];
  const seenLocalLine = new Set();
  const byTopic = {};
  let lSeq = 1;

  for (const concept of concepts) {
    if (!byTopic[concept.topic]) byTopic[concept.topic] = [];
    const cleanConcept = {
      topic: concept.topic,
      subtopic: concept.subtopic,
      s: concept.s.map(validateLine),
    };
    byTopic[concept.topic].push(cleanConcept);

    for (const text of cleanConcept.s) {
      const h = hashText(text);
      if (!seenLocalLine.has(h) && !globalLineRegistry.has(h)) {
        seenLocalLine.add(h);
        globalLineRegistry.set(h, text);
        uniqueLines.push({
          id: `${difficulty.slice(0, 1)}-dsa-${String(lSeq++).padStart(4, '0')}`,
          difficulty,
          category: concept.topic,
          subtopic: concept.subtopic,
          text,
          hash: h,
          wordCount: text.split(/\s+/).length,
          charCount: text.length,
        });
      }
    }
  }

  // Deterministic circular helper for picking cohesive same-topic companion sentences
  const allConcepts = concepts.map((c) => ({
    topic: c.topic,
    subtopic: c.subtopic,
    s: c.s.map(validateLine),
  }));

  function buildCohesiveLines(startConceptIdx, wantLines, variantOffset) {
    const first = allConcepts[startConceptIdx % allConcepts.length];
    const lines = [];
    const usedSent = new Set();

    // Start cleanly inside primary concept
    const startSentIdx = variantOffset % first.s.length;
    for (let i = 0; i < first.s.length && lines.length < wantLines; i++) {
      const sent = first.s[(startSentIdx + i) % first.s.length];
      const h = hashText(sent);
      if (!usedSent.has(h)) {
        usedSent.add(h);
        lines.push(sent);
      }
    }

    // Extend cleanly with closely related concepts from the SAME topic first
    const sameTopic = allConcepts.filter((c) => c.topic === first.topic && c.subtopic !== first.subtopic);
    const companionOrder = [
      ...sameTopic.slice(variantOffset % Math.max(1, sameTopic.length)),
      ...sameTopic.slice(0, variantOffset % Math.max(1, sameTopic.length)),
      ...allConcepts.filter((c) => c.topic !== first.topic).slice((startConceptIdx + variantOffset) % allConcepts.length),
      ...allConcepts.filter((c) => c.topic !== first.topic),
    ];

    for (const comp of companionOrder) {
      if (lines.length >= wantLines) break;
      for (let i = 0; i < comp.s.length && lines.length < wantLines; i++) {
        const sent = comp.s[i];
        const h = hashText(sent);
        if (!usedSent.has(h)) {
          usedSent.add(h);
          lines.push(sent);
        }
      }
    }

    return { primary: first, lines };
  }

  // 2. Build >= 220 unique validated passages distributed cleanly across ALL 10 line counts (1..10)
  const paragraphs = [];
  let pSeq = 1;

  for (let lineCount = 1; lineCount <= 10; lineCount++) {
    let added = 0;
    let attempt = 0;

    while (added < targetPerLineCount && attempt < 400) {
      const conceptIdx = (attempt + lineCount * 7) % allConcepts.length;
      const variantOffset = Math.floor(attempt / allConcepts.length);
      attempt++;

      const { primary, lines } = buildCohesiveLines(conceptIdx, lineCount, variantOffset);
      if (lines.length !== lineCount) continue;

      const text = lines.join(' ');
      const contentHash = hashText(text);
      if (globalParagraphHashes.has(contentHash)) continue;
      globalParagraphHashes.add(contentHash);

      const lineHashes = lines.map((l) => hashText(l));
      paragraphs.push({
        id: `${difficulty.slice(0, 3)}-dsa-${lineCount}l-${String(pSeq++).padStart(3, '0')}`,
        difficulty,
        lineCount,
        category: primary.topic,
        subtopic: primary.subtopic,
        text,
        lines,
        lineIds: lineHashes.map((h) => h.slice(0, 8)),
        lineHashes,
        contentHash,
        wordCount: text.split(/\s+/).length,
        charCount: text.length,
      });
      added++;
    }

    if (added < targetPerLineCount) {
      console.warn(`Warning: ${difficulty} ${lineCount}L produced ${added}/${targetPerLineCount} passages`);
    }
  }

  const outPath = path.join(outDir, `${difficulty}DsaLibrary.json`);
  fs.writeFileSync(outPath, JSON.stringify({ difficulty, lines: uniqueLines, paragraphs }));

  const countsByLine = {};
  for (let lc = 1; lc <= 10; lc++) {
    countsByLine[lc] = paragraphs.filter((p) => p.lineCount === lc).length;
  }
  return {
    difficulty,
    uniquePassages: paragraphs.length,
    uniqueIndividualLines: uniqueLines.length,
    topics: Object.keys(byTopic).length,
    countsByLine,
  };
}

const rEasy = compileDifficulty('easy', [...EASY_DSA_CONCEPTS, ...EASY_DSA_CONCEPTS_EXTRA], 32);
const rMed = compileDifficulty('medium', [...MEDIUM_DSA_CONCEPTS, ...MEDIUM_DSA_CONCEPTS_EXTRA], 32);
const rHard = compileDifficulty('hard', [...HARD_DSA_CONCEPTS, ...HARD_DSA_CONCEPTS_EXTRA], 32);

console.log('=== DSA DEFINITION LIBRARY COMPILATION REPORT ===');
for (const r of [rEasy, rMed, rHard]) {
  console.log(`\n[${r.difficulty.toUpperCase()}]`);
  console.log(`  Unique validated passages : ${r.uniquePassages}`);
  console.log(`  Unique core sentences     : ${r.uniqueIndividualLines}`);
  console.log(`  DSA topics covered        : ${r.topics}`);
  console.log(`  Passages by line count    :`, JSON.stringify(r.countsByLine));
}
console.log(`\nTotal unique passages across ALL 3 libraries: ${globalParagraphHashes.size}`);
console.log(`Total unique individual DSA sentences       : ${globalLineRegistry.size}`);

// Also replace src/data/dsaParagraphPool.json with DSA passages ONLY so zero old general-purpose text remains!
const easyJson = JSON.parse(fs.readFileSync(path.join(outDir, 'easyDsaLibrary.json'), 'utf8'));
const medJson = JSON.parse(fs.readFileSync(path.join(outDir, 'mediumDsaLibrary.json'), 'utf8'));
const hardJson = JSON.parse(fs.readFileSync(path.join(outDir, 'hardDsaLibrary.json'), 'utf8'));

const combinedPool = [
  ...easyJson.paragraphs.filter((p) => p.lineCount >= 1 && p.lineCount <= 8).slice(0, 100),
  ...medJson.paragraphs.filter((p) => p.lineCount >= 1 && p.lineCount <= 8).slice(0, 100),
  ...hardJson.paragraphs.filter((p) => p.lineCount >= 1 && p.lineCount <= 8).slice(0, 100),
].map((p) => ({
  id: p.id,
  category: p.category,
  difficulty: p.difficulty,
  kind: 'paragraph',
  text: p.text,
  wordCount: p.wordCount,
  estimatedLines: p.lineCount,
}));

fs.writeFileSync(path.join(rootDir, 'src', 'data', 'dsaParagraphPool.json'), JSON.stringify(combinedPool, null, 2) + '\n');
console.log(`\nReplaced src/data/dsaParagraphPool.json with ${combinedPool.length} pure DSA passages (0 general prose left).`);
