/**
 * Vercel Serverless Function: /api/analyze.js
 * 
 * Securely handles Gemini API requests on the server side without exposing API keys to the frontend.
 * Accepts POST requests containing { resumeText, jobDescription (optional), type (optional) }.
 */

function extractJsonString(text) {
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

function parseAIJson(text) {
  const jsonStr = extractJsonString(text);
  return JSON.parse(jsonStr);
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

const delay = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

function isBusyOrRateLimited(status, errMessage = '') {
  const msg = (errMessage || '').toLowerCase();
  return (
    status === 503 ||
    status === 429 ||
    msg.includes('503') ||
    msg.includes('429') ||
    msg.includes('high demand') ||
    msg.includes('overloaded') ||
    msg.includes('quota') ||
    msg.includes('rate limit') ||
    msg.includes('resource_exhausted') ||
    msg.includes('resource exhausted') ||
    msg.includes('unavailable') ||
    msg.includes('busy')
  );
}

async function callGeminiServer(prompt, apiKey) {
  const models = ['gemini-2.5-flash-lite', 'gemini-2.0-flash'];
  let lastError = null;

  for (const model of models) {
    const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${apiKey}`;
    const maxRetries = 3;

    for (let attempt = 0; attempt <= maxRetries; attempt++) {
      if (attempt > 0) {
        const backoffMs = Math.pow(2, attempt - 1) * 1000;
        console.warn(`[Gemini API] Retry attempt ${attempt}/${maxRetries} for ${model} after ${backoffMs}ms due to high demand / rate limit...`);
        await delay(backoffMs);
      }

      try {
        const response = await fetch(endpoint, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            contents: [{ parts: [{ text: prompt }] }],
            generationConfig: {
              responseMimeType: 'application/json',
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

          if (isBusyOrRateLimited(response.status, errMessage)) {
            const busyErr = new Error('Gemini is currently busy, please try again in a moment.');
            busyErr.isBusy = true;
            lastError = busyErr;

            if (attempt < maxRetries) {
              continue;
            } else {
              break;
            }
          } else {
            lastError = new Error(`Gemini API Error (${model}): ${errMessage}`);
            break;
          }
        }

        const data = await response.json();
        const text = data?.candidates?.[0]?.content?.parts?.[0]?.text;
        if (!text) throw new Error('Empty response from Gemini API.');
        return text;

      } catch (err) {
        if (err.isBusy) {
          lastError = err;
          if (attempt < maxRetries) continue;
          break;
        }

        if (isBusyOrRateLimited(0, err.message)) {
          const busyErr = new Error('Gemini is currently busy, please try again in a moment.');
          busyErr.isBusy = true;
          lastError = busyErr;
          if (attempt < maxRetries) continue;
          break;
        }

        lastError = err;
        break;
      }
    }
  }

  throw lastError || new Error('All Gemini API model attempts failed.');
}

export default async function handler(req, res) {
  // Enforce POST method
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method Not Allowed. Please send a POST request.' });
  }

  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    return res.status(500).json({ error: 'Server configuration error: GEMINI_API_KEY environment variable is missing.' });
  }

  try {
    const { resumeText, jobDescription, type } = req.body || {};

    if (!resumeText || typeof resumeText !== 'string' || !resumeText.trim()) {
      return res.status(400).json({ error: 'Invalid request: resumeText is required.' });
    }

    const isJdMatch = (type === 'jdMatch') || Boolean(jobDescription && jobDescription.trim());
    const prompt = isJdMatch
      ? buildJDPrompt(resumeText, jobDescription)
      : buildSystemPrompt(resumeText);

    let rawResponse;
    try {
      rawResponse = await callGeminiServer(prompt, apiKey);
    } catch (apiErr) {
      if (apiErr?.isBusy || apiErr?.message?.includes('currently busy')) {
        return res.status(503).json({ error: 'Gemini is currently busy, please try again in a moment.' });
      }
      return res.status(502).json({ error: `Gemini API call failed: ${apiErr.message}` });
    }

    let parsedResult;
    try {
      parsedResult = parseAIJson(rawResponse);
    } catch (firstParseErr) {
      // Retry once if formatting wasn't strict JSON
      try {
        const retryPrompt = `${prompt}\n\nIMPORTANT FOLLOW-UP: Your last response wasn't valid JSON, return ONLY the JSON object with no other text.`;
        rawResponse = await callGeminiServer(retryPrompt, apiKey);
        parsedResult = parseAIJson(rawResponse);
      } catch (secondParseErr) {
        if (secondParseErr?.isBusy || secondParseErr?.message?.includes('currently busy')) {
          return res.status(503).json({ error: 'Gemini is currently busy, please try again in a moment.' });
        }
        return res.status(500).json({
          error: 'Failed to parse Gemini response as JSON.',
          details: secondParseErr.message
        });
      }
    }

    return res.status(200).json(parsedResult);
  } catch (error) {
    console.error('[api/analyze] Server error:', error);
    return res.status(500).json({ error: error.message || 'Internal Server Error' });
  }
}
