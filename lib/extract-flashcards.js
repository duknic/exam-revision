// Extracts flashcards from EXAM TIPS sections within a topic's raw text
export function extractFlashcards(topic) {
  const cards = [];

  for (const section of topic.sections) {
    const isExamTips = section.header.includes('EXAM TIP') || section.header.includes('MODULE SUMMARY');
    if (!isExamTips) continue;

    // Extract bullet points (lines starting with - or •)
    const lines = section.text.split('\n');
    for (const line of lines) {
      const trimmed = line.trim();
      if (!trimmed.startsWith('-') && !trimmed.startsWith('•')) continue;
      const content = trimmed.replace(/^[-•]\s*/, '').trim();
      if (content.length < 15) continue; // skip trivially short lines

      // Turn bullet into front/back: first sentence is front, rest is back
      const colonIdx = content.indexOf(':');
      const dashIdx = content.indexOf(' - ');

      const colonBack = colonIdx > 5 && colonIdx < 60 ? content.slice(colonIdx + 1).trim() : '';
      if (colonBack.length > 0) {
        cards.push({
          front: content.slice(0, colonIdx).trim(),
          back: colonBack
        });
      } else if (dashIdx > 5) {
        cards.push({
          front: content.slice(0, dashIdx).trim(),
          back: content.slice(dashIdx + 3).trim()
        });
      } else {
        // Use first 80 chars as a cue, full text as answer
        cards.push({
          front: content.length > 80 ? content.slice(0, 80) + '…' : content,
          back: content
        });
      }
    }

    // Also extract section header facts (key: value pattern lines)
    for (const line of lines) {
      const trimmed = line.trim();
      const match = trimmed.match(/^([A-Z][^:]{5,50}):\s+(.{20,})$/);
      if (match) {
        cards.push({ front: match[1].trim(), back: match[2].trim() });
      }
    }
  }

  // Deduplicate by front text
  const seen = new Set();
  return cards.filter(c => {
    if (seen.has(c.front)) return false;
    seen.add(c.front);
    return true;
  });
}
