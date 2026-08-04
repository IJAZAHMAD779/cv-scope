import { applySingleRewrite, computeImprovedDraft } from '../src/utils/draftHelper.js';

// Test 1: Exact Match
const text1 = "Summary\n• Managed software engineering team of 5 people.\n• Reduced latency by 20%.";
const res1 = applySingleRewrite(text1, "Managed software engineering team of 5 people.", "Spearheaded 5-person engineering team delivering 40% efficiency gains.");
console.log('Test 1 (Exact Match):', res1.success ? 'PASSED ✓' : 'FAILED ✗');

// Test 2: Inconsistent Whitespace Match
const text2 = "Summary\n•   Managed   software\nengineering team   of 5 people.\n• Reduced latency.";
const res2 = applySingleRewrite(text2, "Managed software engineering team of 5 people.", "Spearheaded 5-person engineering team.");
console.log('Test 2 (Inconsistent Whitespace):', res2.success ? 'PASSED ✓' : 'FAILED ✗');

// Test 3: Token Sequence / Bullet Symbol Variant Match
const text3 = "Experience\n- Led cross-functional product roadmap initiatives for enterprise clients.";
const res3 = applySingleRewrite(text3, "Led cross functional product roadmap initiatives for enterprise clients", "Orchestrated end-to-end enterprise product roadmap driving $2M ARR.");
console.log('Test 3 (Token Sequence / Bullet Variant):', res3.success ? 'PASSED ✓' : 'FAILED ✗');

// Test 4: Hallucinated / Non-existent Bullet (Should Fail with Warning)
const text4 = "Experience\n• Built high throughput backend systems.";
const res4 = applySingleRewrite(text4, "Completely fake bullet point that does not exist in resume", "Some improved version.");
console.log('Test 4 (Non-existent Bullet Failure):', !res4.success && res4.error ? 'PASSED ✓ (Failed correctly without false-positive)' : 'FAILED ✗');
console.log('Test 4 Error Message:', res4.error);
