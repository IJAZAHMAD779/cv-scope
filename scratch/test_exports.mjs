import { exportToDoc, exportToTxt } from '../src/utils/exportResume.js';

const draftText = `Jane Doe
jane.doe@example.com | (555) 123-4567 | San Francisco, CA

PROFESSIONAL SUMMARY
Experienced Senior Full Stack Software Engineer.

WORK EXPERIENCE
Senior Full Stack Engineer | TechCorp Inc.
• Spearheaded backend architecture migration to React 19 and Node.js microservices.
• Reduced API response latency by 45% through Redis caching optimization.
`;

console.log('=== TEST EXPORTS ===');

// Mock DOM elements for link creation in Node environment
globalThis.document = {
  createElement: () => ({
    href: '',
    download: '',
    click: () => {},
    style: {}
  }),
  body: {
    appendChild: () => {},
    removeChild: () => {}
  }
};

globalThis.URL = {
  createObjectURL: () => 'blob:http://localhost/mock-uuid',
  revokeObjectURL: () => {}
};

globalThis.Blob = class Blob {
  constructor(content, opts) {
    this.content = content;
    this.opts = opts;
  }
};

const docRes = exportToDoc(draftText, 'test-resume.doc');
console.log('DOC Export Result:', docRes);

const txtRes = exportToTxt(draftText, 'test-resume.txt');
console.log('TXT Export Result:', txtRes);

if (docRes.success && txtRes.success) {
  console.log('ALL EXPORT TESTS PASSED ✓');
} else {
  console.error('EXPORT TESTS FAILED ✗');
  process.exit(1);
}
