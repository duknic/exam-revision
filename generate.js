/**
 * generate.js — Incremental question generator
 *
 * Uses the Claude API to regenerate questions for topics whose notes have
 * changed since the last run. Unchanged topics are preserved from the
 * existing data/questions.json.
 *
 * Usage:
 *   export ANTHROPIC_API_KEY=sk-ant-...
 *   node generate.js
 *
 * Adding new notes:
 *   1. Append to "AWS SAA-C03 Exam.txt" using ALL-CAPS section headers
 *   2. If the topic is new, add a mapping in lib/parser.js TOPIC_MAP
 *   3. Run: node generate.js  (only changed/new topics hit the API)
 */

import { readFileSync, writeFileSync, existsSync } from 'fs';
import { parseNotes } from './lib/parser.js';
import { extractFlashcards } from './lib/extract-flashcards.js';
import { generateMCQ, generateTrueFalse, generateFillBlank } from './lib/generate-questions.js';

const NOTES_FILE = './AWS SAA-C03 Exam.txt';
const OUTPUT_FILE = './data/questions.json';

async function main() {
  console.log('Parsing notes...');
  const topics = parseNotes(NOTES_FILE);
  console.log(`Found ${topics.length} topics.`);

  // Load existing data to enable incremental updates
  let existing = { topics: [] };
  if (existsSync(OUTPUT_FILE)) {
    existing = JSON.parse(readFileSync(OUTPUT_FILE, 'utf8'));
    console.log(`Loaded existing data with ${existing.topics.length} topics.`);
  }

  const existingByHash = {};
  for (const t of existing.topics) {
    existingByHash[t.id] = t;
  }

  const output = { generatedAt: new Date().toISOString(), topics: [] };
  let apiCallCount = 0;
  let skippedCount = 0;

  for (const topic of topics) {
    const prev = existingByHash[topic.id];

    if (prev && prev.contentHash === topic.contentHash) {
      console.log(`  ✓ ${topic.name} (unchanged, skipping API)`);
      output.topics.push(prev);
      skippedCount++;
      continue;
    }

    console.log(`  → ${topic.name} (${prev ? 'changed' : 'new'}, calling API...)`);

    const flashcards = extractFlashcards(topic);

    let multipleChoice = [], trueFalse = [], fillBlank = [];

    try {
      [multipleChoice, trueFalse, fillBlank] = await Promise.all([
        generateMCQ(topic.name, topic.rawText),
        generateTrueFalse(topic.name, topic.rawText),
        generateFillBlank(topic.name, topic.rawText),
      ]);
      apiCallCount += 3;
    } catch (err) {
      console.error(`  ✗ Error for ${topic.name}:`, err.message);
      if (prev) {
        console.log(`    Keeping existing questions for ${topic.name}`);
        output.topics.push(prev);
        continue;
      }
    }

    output.topics.push({
      id: topic.id,
      name: topic.name,
      contentHash: topic.contentHash,
      flashcards,
      multipleChoice,
      trueFalse,
      fillBlank,
    });

    await new Promise(r => setTimeout(r, 500));
  }

  writeFileSync(OUTPUT_FILE, JSON.stringify(output, null, 2));

  console.log(`\nDone!`);
  console.log(`  Topics processed: ${topics.length}`);
  console.log(`  API calls made: ${apiCallCount}`);
  console.log(`  Topics skipped (unchanged): ${skippedCount}`);
  console.log(`  Output: ${OUTPUT_FILE}`);
}

main().catch(err => {
  console.error('Fatal error:', err);
  process.exit(1);
});
