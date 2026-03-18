import { parseNotes } from './lib/parser.js';
import { extractFlashcards } from './lib/extract-flashcards.js';
import { writeFileSync } from 'fs';

const topics = parseNotes('./AWS SAA-C03 Exam.txt');
const out = topics.map(t => ({
  id: t.id,
  name: t.name,
  contentHash: t.contentHash,
  flashcards: extractFlashcards(t),
  sectionCount: t.sections.length
}));
writeFileSync('/tmp/topics-with-cards.json', JSON.stringify(out, null, 2));
console.log(`${topics.length} topics, ${out.reduce((n,t)=>n+t.flashcards.length,0)} total flashcards`);
topics.forEach(t => console.log(`  ${t.id}: ${t.sectionCount} sections`));
