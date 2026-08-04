import { parseResumeStructure, stripPageArtifacts } from '../src/utils/resumeParser.js';

const sampleText = `--- Page 1 ---
Alex Mercer
alex.mercer@dev.io | (555) 987-6543 | San Francisco, CA

SUMMARY
Experienced Senior Software Engineer with 8+ years building cloud solutions.

WORK EXPERIENCE
Senior Full Stack Engineer | TechCorp Inc. | 2021 - Present
• Managed team software projects across 5 cross-functional departments.
• Reduced latency by 35% using Redis caching.

EDUCATION
B.S. in Computer Science | Stanford University | 2017

SKILLS
React, Node.js, Python, PostgreSQL, AWS, Docker
--- Page 2 ---
`;

console.log('--- STRIPPED ARTIFACTS TEST ---');
const cleanText = stripPageArtifacts(sampleText);
console.log('Page break present in cleanText?:', cleanText.includes('--- Page 1 ---') ? 'FAILED' : 'PASSED ✓');

console.log('--- PARSER STRUCTURE TEST ---');
const parsed = parseResumeStructure(sampleText);
console.log('Extracted Name:', parsed.name);
console.log('Contact Items:', parsed.contactItems);
console.log('Section Count:', parsed.sections.length);
console.log('Section Titles:', parsed.sections.map(s => s.title));

if (parsed.name === 'Alex Mercer' && parsed.sections.length === 4) {
  console.log('Resume Structure Parser Test: PASSED ✓');
} else {
  console.log('Resume Structure Parser Test: FAILED ✗');
}
