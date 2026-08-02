import { analyzeResume } from './resumeRules';

/**
 * Helper function to call the backend Vercel serverless function at /api/analyze.
 * 
 * @param {Object} payload - { resumeText, jobDescription, type }
 * @returns {Promise<Object>} Parsed JSON response from serverless function.
 */
export async function callBackendAnalyze(payload) {
  const response = await fetch('/api/analyze', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(payload),
  });

  if (!response.ok) {
    let errMessage = `HTTP ${response.status} ${response.statusText}`;
    try {
      const errData = await response.json();
      if (errData?.error) {
        errMessage = errData.error;
      }
    } catch (_) {}
    throw new Error(errMessage);
  }

  return await response.json();
}

/**
 * Fallback helper function to call Gemini API directly from client (for local dev without serverless runtime).
 * 
 * @param {string} prompt - The user/system prompt sent to Gemini.
 * @returns {Promise<string>} Raw text string response.
 */
export async function callGeminiDirect(prompt) {
  const API_KEY = import.meta.env?.VITE_GEMINI_API_KEY;
  
  if (!API_KEY) {
    throw new Error('Missing VITE_GEMINI_API_KEY for client-side fallback.');
  }

  const models = ['gemini-flash-latest', 'gemini-2.0-flash', 'gemini-1.5-pro'];
  let lastError = null;

  for (const model of models) {
    const ENDPOINT = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${API_KEY}`;
    
    try {
      const response = await fetch(ENDPOINT, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          contents: [{ parts: [{ text: prompt }] }],
          generationConfig: {
            responseMimeType: "application/json",
            temperature: 0.2
          }
        })
      });

      if (!response.ok) {
        let errMessage = `HTTP ${response.status} ${response.statusText}`;
        try {
          const errData = await response.json();
          if (errData?.error?.message) errMessage = errData.error.message;
        } catch (_) {}
        lastError = new Error(`Gemini API Error (${model}): ${errMessage}`);
        continue;
      }

      const data = await response.json();
      const text = data?.candidates?.[0]?.content?.parts?.[0]?.text;
      
      if (!text) throw new Error('Empty response from Gemini API.');
      return text;
    } catch (err) {
      lastError = err;
    }
  }

  throw lastError || new Error('All Gemini API model attempts failed.');
}

/**
 * Extracts JSON substring between the first '{' and the last '}' in the response text.
 */
export function extractJsonString(text) {
  if (!text || typeof text !== 'string') return '';
  const firstBrace = text.indexOf('{');
  const lastBrace = text.lastIndexOf('}');

  if (firstBrace !== -1 && lastBrace !== -1 && lastBrace > firstBrace) {
    return text.substring(firstBrace, lastBrace + 1).trim();
  }

  return text
    .trim()
    .replace(/^```(?:json)?\s*/i, '')
    .replace(/\s*```$/i, '')
    .trim();
}

/**
 * Parses JSON substring from Gemini text response.
 */
export function parseAIJson(text) {
  const jsonStr = extractJsonString(text);
  try {
    return JSON.parse(jsonStr);
  } catch (err) {
    console.error('[resumeAI] JSON parse failed:', err.message);
    throw new Error(`JSON Parse Error: ${err.message}`);
  }
}

function buildSystemPrompt(resumeText) {
  return `You are an expert AI Resume Analyst and Career Coach. 
Analyze the following resume text and provide qualitative feedback.

STRICT INSTRUCTIONS:
- You MUST return ONLY a raw valid JSON object.
- Do NOT include any Markdown code fences (e.g. \`\`\`json), preamble, explanations, or postscript text.
- Follow this exact JSON schema:

{
  "clarityScore": number (1-10 rating for overall readability and presentation),
  "atsScore": number (1-10 rating for ATS parser compatibility and formatting),
  "impactVsDutiesRatio": string (e.g., "70% impact / 30% duties"),
  "toneFeedback": string (qualitative analysis of tone and language choice),
  "topStrengths": string[] (array of key strengths found in the resume),
  "topWeaknesses": string[] (array of areas needing improvement),
  "rewriteSuggestions": [
    {
      "original": string (exact or representative bullet point from the resume),
      "improved": string (action-oriented, quantified rewrite),
      "reason": string (why this rewrite is stronger)
    }
  ]
}

RESUME TEXT TO ANALYZE:
"""
${resumeText}
"""`;
}

function buildJDPrompt(resumeText, jobDescription) {
  return `You are an expert ATS (Applicant Tracking System) scanner and technical recruiter.
Compare the candidate's resume text against the target job description.

STRICT INSTRUCTIONS:
- You MUST return ONLY a raw valid JSON object.
- Do NOT include any Markdown code fences (e.g. \`\`\`json), preamble, explanations, or postscript text.
- Follow this exact JSON schema:

{
  "matchScore": number (an integer from 0 to 100 representing overall compatibility percentage),
  "matchedSkills": string[] (array of key skills, qualifications, or requirements present in BOTH the resume and job description),
  "missingSkills": string[] (array of important skills, tools, or qualifications required by the job description but missing or weak in the resume),
  "tailoringTips": string[] (array of specific, actionable suggestions to better tailor the resume to this specific job description)
}

TARGET JOB DESCRIPTION:
"""
${jobDescription}
"""

CANDIDATE RESUME TEXT:
"""
${resumeText}
"""`;
}

/**
 * Calls backend serverless function /api/analyze to analyze resume text.
 * Falls back to direct client-side call if backend route is unavailable (e.g. standalone local vite dev).
 * 
 * @param {string} resumeText - Extracted text content of the resume.
 * @returns {Promise<Object>} Parsed JSON feedback object or error object.
 */
export async function getAIFeedback(resumeText) {
  if (!resumeText || typeof resumeText !== 'string' || !resumeText.trim()) {
    return {
      error: true,
      message: 'Invalid input: Resume text is empty or missing.'
    };
  }

  // 1. Primary: Serverless function /api/analyze
  try {
    const data = await callBackendAnalyze({ resumeText, type: 'feedback' });
    console.log('[resumeAI] Successfully received feedback from serverless /api/analyze!');
    return data;
  } catch (serverlessError) {
    console.warn('[resumeAI] /api/analyze serverless call failed:', serverlessError.message);
    
    // 2. Client-side fallback if VITE_GEMINI_API_KEY exists
    if (import.meta.env?.VITE_GEMINI_API_KEY) {
      console.log('[resumeAI] Attempting client-side fallback with VITE_GEMINI_API_KEY...');
      try {
        const prompt = buildSystemPrompt(resumeText);
        const rawResponse = await callGeminiDirect(prompt);
        return parseAIJson(rawResponse);
      } catch (clientErr) {
        console.error('[resumeAI] Client fallback failed:', clientErr.message);
      }
    }

    return {
      error: true,
      message: serverlessError.message || 'Failed to connect to backend serverless function /api/analyze.'
    };
  }
}

/**
 * Calls backend serverless function /api/analyze to compare resume against Job Description.
 * 
 * @param {string} resumeText - Extracted text content of the resume.
 * @param {string} jobDescription - Target job description text.
 * @returns {Promise<Object>} Parsed JSON match object or error object.
 */
export async function getJDMatch(resumeText, jobDescription) {
  if (!resumeText || typeof resumeText !== 'string' || !resumeText.trim()) {
    return {
      error: true,
      message: 'Invalid input: Resume text is empty or missing.'
    };
  }

  if (!jobDescription || typeof jobDescription !== 'string' || !jobDescription.trim()) {
    return {
      error: true,
      message: 'Invalid input: Job description is empty or missing.'
    };
  }

  // 1. Primary: Serverless function /api/analyze
  try {
    const data = await callBackendAnalyze({ resumeText, jobDescription, type: 'jdMatch' });
    console.log('[resumeAI] Successfully received JD match from serverless /api/analyze!');
    return data;
  } catch (serverlessError) {
    console.warn('[resumeAI] /api/analyze serverless call failed:', serverlessError.message);
    
    // 2. Client-side fallback if VITE_GEMINI_API_KEY exists
    if (import.meta.env?.VITE_GEMINI_API_KEY) {
      console.log('[resumeAI] Attempting client-side fallback for JD match...');
      try {
        const prompt = buildJDPrompt(resumeText, jobDescription);
        const rawResponse = await callGeminiDirect(prompt);
        return parseAIJson(rawResponse);
      } catch (clientErr) {
        console.error('[resumeAI] Client fallback failed:', clientErr.message);
      }
    }

    return {
      error: true,
      message: serverlessError.message || 'Failed to connect to backend serverless function /api/analyze.'
    };
  }
}

/**
 * Merges rule-based results and AI qualitative feedback into one combined report object.
 */
export async function getCombinedResumeReport(resumeText) {
  const ruleBased = analyzeResume(resumeText);
  const aiFeedback = await getAIFeedback(resumeText);

  return {
    timestamp: new Date().toISOString(),
    ruleBased,
    aiFeedback
  };
}
