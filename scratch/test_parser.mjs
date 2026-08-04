import { parseResumeStructure, extractCandidateName } from '../src/utils/resumeParser.js';

const sampleResume1 = `
Jane Doe - Senior Software Engineer
jane.doe@example.com | (555) 123-4567 | San Francisco, CA | linkedin.com/in/janedoe

PROFESSIONAL SUMMARY
Results-driven Senior Software Engineer with 8+ years of experience building high-scale web applications.

WORK EXPERIENCE
Senior Full Stack Engineer | TechCorp Inc.
Jan 2021 - Present
• Spearheaded backend architecture migration to React 19 and Node.js microservices.
• Reduced API response latency by 45% through Redis caching optimization.

EDUCATION
BS in Computer Science - Tech University
2016 - 2020

TECHNICAL SKILLS
Languages: JavaScript, TypeScript, Python, SQL
Frameworks: React, Node.js, Express, Next.js
`;

const sampleResume2 = `
JANE DOE
Phone: +1 555-987-6543
Email: jdoe@company.com

SUMMARY
Passionate product manager...
`;

console.log('=== TEST 1: Sample Resume 1 Parsing ===');
const parsed1 = parseResumeStructure(sampleResume1, 'Jane_Doe_Resume.pdf');
console.log('Parsed Name:', parsed1.name);
console.log('Contact Items:', parsed1.contactItems);
console.log('Sections Count:', parsed1.sections.length);
console.log('Section Titles:', parsed1.sections.map(s => s.title));

console.log('\n=== TEST 2: Sample Resume 2 Parsing ===');
const parsed2 = parseResumeStructure(sampleResume2, 'Jane_Doe_CV.pdf');
console.log('Parsed Name:', parsed2.name);
console.log('Contact Items:', parsed2.contactItems);

const test1Passed = parsed1.name === 'Jane Doe' && parsed1.contactItems.length > 0 && parsed1.sections.length >= 3;
const test2Passed = parsed2.name === 'JANE DOE' && parsed2.contactItems.length > 0;

console.log('\nParser Validation Results:');
console.log('Test 1 Passed:', test1Passed ? 'PASSED ✓' : 'FAILED ✗');
console.log('Test 2 Passed:', test2Passed ? 'PASSED ✓' : 'FAILED ✗');

if (!test1Passed || !test2Passed) {
  process.exit(1);
}
