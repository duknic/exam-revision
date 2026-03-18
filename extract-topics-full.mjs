import { parseNotes } from './lib/parser.js';
import { extractFlashcards } from './lib/extract-flashcards.js';
import { writeFileSync } from 'fs';

const topics = parseNotes('./AWS SAA-C03 Exam.txt');
const out = topics.map(t => ({
  id: t.id,
  name: t.name,
  contentHash: t.contentHash,
  flashcards: extractFlashcards(t),
  rawText: t.rawText.slice(0, 8000) // cap for passing to agents
}));
writeFileSync('/tmp/topics-full.json', JSON.stringify(out, null, 2));
console.log('Written /tmp/topics-full.json');
