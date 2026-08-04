import fs from 'fs';
import path from 'path';

// Load .env
if (fs.existsSync('.env')) {
  const envText = fs.readFileSync('.env', 'utf8');
  for (const line of envText.split('\n')) {
    const trimmed = line.trim();
    if (trimmed && !trimmed.startsWith('#') && trimmed.includes('=')) {
      const [key, ...vals] = trimmed.split('=');
      process.env[key.trim()] = vals.join('=').trim();
    }
  }
}

import handler from '../api/analyze.js';

const sampleResume = `
Jane Doe - Senior Full Stack Software Engineer
Experience:
- Led engineering team of 6 developers building scalable SaaS platform serving 500k monthly active users.
- Redesigned backend microservices using Node.js and PostgreSQL, cutting API latency by 45%.
- Implemented CI/CD pipelines using GitHub Actions, reducing deployment cycle times from 2 hours to 15 minutes.
Education:
BS Computer Science, Tech University
Skills: JavaScript, React, Node.js, Python, PostgreSQL, Docker, AWS
`;

const sampleJD = `
Senior Software Engineer - Full Stack
Requirements:
- 5+ years of experience in React and Node.js
- Strong database optimization skills in PostgreSQL
- Hands-on experience with AWS cloud infrastructure and microservices
- Track record of leading technical projects and mentoring junior engineers
`;

async function testSuccessPath() {
  console.log('=== TEST 1: End-to-End Analysis (Success Path) ===');
  
  let responseData = null;
  let responseStatus = null;

  const mockReq = {
    method: 'POST',
    body: { resumeText: sampleResume, type: 'feedback' }
  };

  const mockRes = {
    status(code) {
      responseStatus = code;
      return mockRes;
    },
    json(data) {
      responseData = data;
      return mockRes;
    }
  };

  await handler(mockReq, mockRes);

  console.log('HTTP Status:', responseStatus);
  console.log('Clarity Score:', responseData?.clarityScore);
  console.log('ATS Score:', responseData?.atsScore);
  console.log('Impact vs Duties:', responseData?.impactVsDutiesRatio);
  console.log('Top Strengths Count:', responseData?.topStrengths?.length);
  console.log('Top Weaknesses Count:', responseData?.topWeaknesses?.length);
  console.log('Rewrite Suggestions Count:', responseData?.rewriteSuggestions?.length);

  const isValid = responseStatus === 200 &&
    typeof responseData?.clarityScore === 'number' &&
    typeof responseData?.atsScore === 'number' &&
    Array.isArray(responseData?.rewriteSuggestions);

  console.log('Success Path Validated:', isValid ? 'PASSED ✓' : 'FAILED ✗');
  return isValid;
}

async function testJDMatchPath() {
  console.log('\n=== TEST 2: Job Description Matching (Success Path) ===');

  let responseData = null;
  let responseStatus = null;

  const mockReq = {
    method: 'POST',
    body: { resumeText: sampleResume, jobDescription: sampleJD, type: 'jdMatch' }
  };

  const mockRes = {
    status(code) {
      responseStatus = code;
      return mockRes;
    },
    json(data) {
      responseData = data;
      return mockRes;
    }
  };

  await handler(mockReq, mockRes);

  console.log('HTTP Status:', responseStatus);
  console.log('Match Score:', responseData?.matchScore);
  console.log('Matched Skills:', responseData?.matchedSkills);
  console.log('Missing Skills:', responseData?.missingSkills);
  console.log('Tailoring Tips:', responseData?.tailoringTips?.length);

  const isValid = responseStatus === 200 &&
    typeof responseData?.matchScore === 'number' &&
    Array.isArray(responseData?.matchedSkills);

  console.log('JD Match Path Validated:', isValid ? 'PASSED ✓' : 'FAILED ✗');
  return isValid;
}

async function testRateLimitResponseContract() {
  console.log('\n=== TEST 3: Rate Limit Error Data Contract (429 Response Shape) ===');

  // Temporarily replace fetch to simulate Gemini 429 response
  const originalFetch = globalThis.fetch;
  globalThis.fetch = async function () {
    return {
      ok: false,
      status: 429,
      statusText: 'Too Many Requests',
      json: async () => ({
        error: {
          code: 429,
          message: 'Resource has been exhausted (e.g. check quota). Rate limit exceeded.',
          status: 'RESOURCE_EXHAUSTED'
        }
      })
    };
  };

  let responseData = null;
  let responseStatus = null;

  const mockReq = {
    method: 'POST',
    body: { resumeText: sampleResume, type: 'feedback' }
  };

  const mockRes = {
    status(code) {
      responseStatus = code;
      return mockRes;
    },
    json(data) {
      responseData = data;
      return mockRes;
    }
  };

  try {
    await handler(mockReq, mockRes);
  } finally {
    globalThis.fetch = originalFetch;
  }

  console.log('HTTP Status:', responseStatus);
  console.log('Response Payload:', JSON.stringify(responseData, null, 2));

  const matchesContract = responseStatus === 429 &&
    responseData?.isRateLimit === true &&
    responseData?.code === 'RATE_LIMIT_EXCEEDED' &&
    responseData?.error === "We've hit our AI analysis limit for now, please try again in a few minutes.";

  console.log('Rate Limit Contract Match:', matchesContract ? 'PASSED ✓' : 'FAILED ✗');
  return matchesContract;
}

async function main() {
  const t1 = await testSuccessPath();
  const t2 = await testJDMatchPath();
  const t3 = await testRateLimitResponseContract();

  if (t1 && t2 && t3) {
    console.log('\nALL VERIFICATION TESTS PASSED SUCCESSFULLY! 🎉');
  } else {
    console.error('\nSOME VERIFICATION TESTS FAILED.');
    process.exit(1);
  }
}

main();
