import Anthropic from '@anthropic-ai/sdk';

const client = new Anthropic(); // reads ANTHROPIC_API_KEY from env

const MODEL = 'claude-haiku-4-5-20251001';

async function callClaude(prompt) {
  const msg = await client.messages.create({
    model: MODEL,
    max_tokens: 2048,
    messages: [{ role: 'user', content: prompt }],
  });
  const text = msg.content[0].text.trim();
  // Extract JSON from response (may be wrapped in markdown code blocks)
  const match = text.match(/```(?:json)?\s*([\s\S]*?)```/) || [null, text];
  const jsonText = match[1] || text;
  try {
    return JSON.parse(jsonText);
  } catch (e) {
    console.error('JSON parse failed for response:', text.slice(0, 200));
    throw new Error(`Failed to parse Claude response as JSON: ${e.message}`);
  }
}

export async function generateMCQ(topicName, rawText) {
  const prompt = `You are generating exam revision questions for the AWS Solutions Architect Associate (SAA-C03) exam.

Generate 8 multiple choice questions based on these notes about "${topicName}".

Requirements:
- Questions should test real exam knowledge, not trivial facts
- Each question must have exactly 4 options labelled A, B, C, D
- Only one option is correct
- Wrong options should be plausible (common misconceptions or similar services)
- Include a brief explanation for why the correct answer is right
- Match the style of real AWS certification exam questions

Return ONLY a JSON array with this exact structure (no other text):
[
  {
    "question": "Which of the following...",
    "options": ["A. ...", "B. ...", "C. ...", "D. ..."],
    "correct": 0,
    "explanation": "A is correct because..."
  }
]

Notes:
${rawText.slice(0, 6000)}`;

  return callClaude(prompt);
}

export async function generateTrueFalse(topicName, rawText) {
  const prompt = `You are generating exam revision questions for the AWS Solutions Architect Associate (SAA-C03) exam.

Generate 6 true/false statements based on these notes about "${topicName}".

Requirements:
- Mix of true and false statements (roughly 50/50)
- False statements should use common misconceptions or swap similar concepts
- Include a brief explanation

Return ONLY a JSON array (no other text):
[
  {
    "statement": "IAM Roles use long-term credentials like access keys.",
    "answer": false,
    "explanation": "IAM Roles use temporary credentials provided by STS, not long-term access keys."
  }
]

Notes:
${rawText.slice(0, 6000)}`;

  return callClaude(prompt);
}

export async function generateFillBlank(topicName, rawText) {
  const prompt = `You are generating exam revision questions for the AWS Solutions Architect Associate (SAA-C03) exam.

Generate 6 fill-in-the-blank questions based on these notes about "${topicName}".

Requirements:
- Replace one KEY term per sentence with ___
- The missing term should be a specific AWS service name, acronym, or important concept
- Include a short hint (one word category like "service", "acronym", "number")

Return ONLY a JSON array (no other text):
[
  {
    "sentence": "IAM ___ use temporary credentials and are assumed by principals.",
    "answer": "Roles",
    "hint": "identity type"
  }
]

Notes:
${rawText.slice(0, 6000)}`;

  return callClaude(prompt);
}
