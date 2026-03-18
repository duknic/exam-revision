// lib/test-api.js (delete after)
import { generateTrueFalse } from './generate-questions.js';

const sample = `IAM ROLES
IAM Roles use temporary credentials provided by STS.
They are assumed by principals like EC2 instances or Lambda functions.
Roles have trust policies and permissions policies.`;

console.log('Testing API call...');
const result = await generateTrueFalse('IAM Test', sample);
console.log('Result:', JSON.stringify(result, null, 2));
console.log(`Generated ${result.length} T/F questions.`);
