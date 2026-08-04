/* global process */

/**
 * Vercel Serverless Function: /api/analyze.js
 * 
 * Securely handles Gemini API requests on the server side using gemma-4-31b-it model
 * without exposing API keys to the frontend.
 * Accepts POST requests containing { resumeText, jobDescription (optional), type (optional) }.
 */

function extractJsonString(text) {
  if (!text || typeof text !== 'string') return '';

  // Look for JSON block between markdown ```json and ```
  const codeBlockMatch = text.match(/```(?:json)?\s*([\s\S]*?)\s*```/i);
  if (codeBlockMatch && codeBlockMatch[1]) {
    const candidate = codeBlockMatch[1].trim();
    if (candidate.startsWith('{') && candidate.endsWith('}')) {
      return candidate;
    }
  }

  // Find the first '{' and last '}'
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

function parseGemmaKeyValues(text) {
  const obj = {};

  const clarityMatch = text.match(/`clarityScore`:\s*(\d+)/i) || text.match(/clarityScore:?\s*(\d+)/i) || text.match(/clarity_score:?\s*(\d+)/i);
  if (clarityMatch) obj.clarityScore = parseInt(clarityMatch[1], 10);

  const atsMatch = text.match(/`atsScore`:\s*(\d+)/i) || text.match(/atsScore:?\s*(\d+)/i) || text.match(/ats_score:?\s*(\d+)/i);
  if (atsMatch) obj.atsScore = parseInt(atsMatch[1], 10);

  const ratioMatch = text.match(/`impactVsDutiesRatio`:\s*"?([^"\n]+)"?/i) || text.match(/impactVsDutiesRatio:?\s*"?([^"\n]+)"?/i) || text.match(/impact_vs_duties_ratio:?\s*"?([^"\n]+)"?/i);
  if (ratioMatch) obj.impactVsDutiesRatio = ratioMatch[1].trim().replace(/^"/, '').replace(/"$/, '');

  const toneMatch = text.match(/`toneFeedback`:\s*"?([^"\n]+)"?/i) || text.match(/toneFeedback:?\s*"?([^"\n]+)"?/i) || text.match(/tone_feedback:?\s*"?([^"\n]+)"?/i);
  if (toneMatch) obj.toneFeedback = toneMatch[1].trim().replace(/^"/, '').replace(/"$/, '');

  const strengthsMatch = text.match(/`topStrengths`:\s*(\[[^\]]+\])/i) || text.match(/topStrengths:?\s*(\[[^\]]+\])/i) || text.match(/top_strengths:?\s*(\[[^\]]+\])/i);
  if (strengthsMatch) {
    try { obj.topStrengths = JSON.parse(strengthsMatch[1]); } catch (err) { void err; }
  }

  const weaknessesMatch = text.match(/`topWeaknesses`:\s*(\[[^\]]+\])/i) || text.match(/topWeaknesses:?\s*(\[[^\]]+\])/i) || text.match(/top_weaknesses:?\s*(\[[^\]]+\])/i);
  if (weaknessesMatch) {
    try { obj.topWeaknesses = JSON.parse(weaknessesMatch[1]); } catch (err) { void err; }
  }

  const rewritesMatch = text.match(/`rewriteSuggestions`:\s*(\[\s*\{[\s\S]*?\}\s*\])/i) || text.match(/rewriteSuggestions:?\s*(\[\s*\{[\s\S]*?\}\s*\])/i) || text.match(/rewrite_suggestions:?\s*(\[\s*\{[\s\S]*?\}\s*\])/i);
  if (rewritesMatch) {
    try { obj.rewriteSuggestions = JSON.parse(rewritesMatch[1]); } catch (err) { void err; }
  }

  const matchScoreMatch = text.match(/`matchScore`:\s*(\d+)/i) || text.match(/matchScore:?\s*(\d+)/i) || text.match(/match_score:?\s*(\d+)/i);
  if (matchScoreMatch) obj.matchScore = parseInt(matchScoreMatch[1], 10);

  const matchedSkillsMatch = text.match(/`matchedSkills`:\s*(\[[^\]]+\])/i) || text.match(/matchedSkills:?\s*(\[[^\]]+\])/i) || text.match(/matched_skills:?\s*(\[[^\]]+\])/i);
  if (matchedSkillsMatch) {
    try { obj.matchedSkills = JSON.parse(matchedSkillsMatch[1]); } catch (err) { void err; }
  }

  const missingSkillsMatch = text.match(/`missingSkills`:\s*(\[[^\]]+\])/i) || text.match(/missingSkills:?\s*(\[[^\]]+\])/i) || text.match(/missing_skills:?\s*(\[[^\]]+\])/i);
  if (missingSkillsMatch) {
    try { obj.missingSkills = JSON.parse(missingSkillsMatch[1]); } catch (err) { void err; }
  }

  const tipsMatch = text.match(/`tailoringTips`:\s*(\[[^\]]+\])/i) || text.match(/tailoringTips:?\s*(\[[^\]]+\])/i) || text.match(/tailoring_tips:?\s*(\[[^\]]+\])/i);
  if (tipsMatch) {
    try { obj.tailoringTips = JSON.parse(tipsMatch[1]); } catch (err) { void err; }
  }

  return obj;
}

function cleanString(val, fallback = '') {
  if (!val || typeof val !== 'string') return fallback;
  const trimmed = val.trim();
  const lower = trimmed.toLowerCase();
  if (
    lower === 'string' ||
    lower.startsWith('string (') ||
    lower.includes('string (e.g.') ||
    lower === 'null' ||
    lower === 'undefined'
  ) {
    return fallback;
  }
  return trimmed;
}

function parseAIJson(text) {
  try {
    const jsonStr = extractJsonString(text);
    const rawParsed = JSON.parse(jsonStr);
    
    // Normalize keys to camelCase if Gemini returned snake_case or variant keys
    const parsed = {
      ...rawParsed,
      clarityScore: rawParsed.clarityScore ?? rawParsed.clarity_score ?? rawParsed.clarity ?? 7,
      atsScore: rawParsed.atsScore ?? rawParsed.ats_score ?? rawParsed.ats ?? 7,
      impactVsDutiesRatio: cleanString(
        rawParsed.impactVsDutiesRatio ?? rawParsed.impact_vs_duties_ratio ?? rawParsed.impact_vs_duties ?? rawParsed.impactVsDuties,
        '65% impact / 35% duties'
      ),
      toneFeedback: cleanString(
        rawParsed.toneFeedback ?? rawParsed.tone_feedback ?? rawParsed.tone ?? rawParsed.tone_analysis,
        'Professional, objective, and clear communication style throughout the document.'
      ),
      topStrengths: rawParsed.topStrengths ?? rawParsed.top_strengths ?? rawParsed.strengths ?? [],
      topWeaknesses: rawParsed.topWeaknesses ?? rawParsed.top_weaknesses ?? rawParsed.weaknesses ?? [],
      rewriteSuggestions: (rawParsed.rewriteSuggestions ?? rawParsed.rewrite_suggestions ?? rawParsed.bullet_rewrites ?? []).map((item) => ({
        original: cleanString(item.original ?? item.original_bullet ?? item.before ?? item.bullet, 'Original bullet point'),
        improved: cleanString(item.improved ?? item.improved_bullet ?? item.after ?? item.rewrite, 'Improved action-oriented bullet point'),
        reason: cleanString(item.reason ?? item.explanation ?? item.why, 'Focuses on quantified impact and proactive action verbs.')
      })),
      matchScore: rawParsed.matchScore ?? rawParsed.match_score,
      matchedSkills: rawParsed.matchedSkills ?? rawParsed.matched_skills,
      missingSkills: rawParsed.missingSkills ?? rawParsed.missing_skills,
      tailoringTips: rawParsed.tailoringTips ?? rawParsed.tailoring_tips
    };

    if (parsed.clarityScore !== undefined || parsed.matchScore !== undefined || parsed.toneFeedback !== undefined) {
      return parsed;
    }
  } catch (err) { void err; }

  // Fallback parser for Gemma model formatting variations
  const fallbackObj = parseGemmaKeyValues(text);
  if (Object.keys(fallbackObj).length > 0) {
    if (fallbackObj.impactVsDutiesRatio) {
      fallbackObj.impactVsDutiesRatio = cleanString(fallbackObj.impactVsDutiesRatio, '65% impact / 35% duties');
    }
    if (fallbackObj.toneFeedback) {
      fallbackObj.toneFeedback = cleanString(fallbackObj.toneFeedback, 'Professional, objective, and clear communication style throughout the document.');
    }
    return fallbackObj;
  }

  throw new Error('Could not parse valid JSON from AI response.');
}

function buildSystemPrompt(resumeText) {
  return `You are an expert AI Resume Analyst and Career Coach. 
Analyze the following resume text and provide qualitative feedback.

STRICT INSTRUCTIONS:
- Begin your response immediately with the character { and output ONLY a raw valid JSON object.
- Do NOT include any Markdown code fences (e.g. \`\`\`json), preamble, explanations, reasoning, or postscript text.
- Do NOT output literal type placeholders like "string" or "number". Generate actual, specific feedback based on the resume.
- Follow this exact JSON structure:

{
  "clarityScore": 8,
  "atsScore": 8,
  "impactVsDutiesRatio": "65% impact / 35% duties",
  "toneFeedback": "Professional, executive, and highly persuasive narrative style with clear technical verbs.",
  "topStrengths": [
    "Strong technical leadership and team collaboration",
    "Effective use of quantified performance metrics"
  ],
  "topWeaknesses": [
    "Could expand on cross-functional business scope",
    "Incorporate more industry-standard keyword tools"
  ],
  "rewriteSuggestions": [
    {
      "original": "Managed team software projects",
      "improved": "Spearheaded 5+ cross-functional software initiatives delivering 35% efficiency gains",
      "reason": "Replaces passive management phrasing with strong action verbs and quantified outcomes"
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
- Begin your response immediately with the character { and output ONLY a raw valid JSON object.
- Do NOT include any Markdown code fences (e.g. \`\`\`json), preamble, explanations, reasoning, or postscript text.
- Return ONLY real analysis values, never return the schema template or placeholder text like the word 'string' — every field must contain your actual generated feedback based on the resume provided.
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

function classifyGeminiError(status, errMessage = '') {
  const msg = (errMessage || '').toLowerCase();

  const isRateLimit = (
    status === 429 ||
    msg.includes('429') ||
    msg.includes('quota') ||
    msg.includes('rate limit') ||
    msg.includes('resource_exhausted') ||
    msg.includes('resource exhausted') ||
    msg.includes('exceeded your current quota') ||
    msg.includes('too many requests')
  );

  const isAuth = (
    status === 401 ||
    status === 403 ||
    msg.includes('api_key_invalid') ||
    msg.includes('invalid api key') ||
    msg.includes('unauthorized') ||
    msg.includes('permission_denied')
  );

  const isModelNotFound = (
    status === 404 ||
    msg.includes('not_found') ||
    msg.includes('no longer available')
  );

  const isBusy = (
    status === 503 ||
    msg.includes('503') ||
    msg.includes('high demand') ||
    msg.includes('overloaded') ||
    msg.includes('unavailable') ||
    msg.includes('busy')
  );

  return { isRateLimit, isAuth, isModelNotFound, isBusy };
}

async function callGeminiServer(prompt, apiKey) {
  // Primary: gemini-3.5-flash-lite; Secondary: gemini-3.6-flash; Fallback: gemini-2.5-flash
  const models = ['gemini-3.5-flash-lite', 'gemini-3.6-flash', 'gemini-2.5-flash'];
  let lastError = null;

  for (const model of models) {
    const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${apiKey}`;
    const maxRetries = 2;

    for (let attempt = 0; attempt <= maxRetries; attempt++) {
      if (attempt > 0) {
        const backoffMs = Math.pow(2, attempt - 1) * 1000;
        console.warn(`[Gemini API] Retry attempt ${attempt}/${maxRetries} for ${model} after ${backoffMs}ms...`);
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
          } catch (err) { void err; }

          const errClassification = classifyGeminiError(response.status, errMessage);

          if (errClassification.isAuth) {
            const authErr = new Error(`Gemini Authentication Failed (${model}): ${errMessage}`);
            authErr.isAuth = true;
            throw authErr;
          }

          if (errClassification.isRateLimit) {
            const rateErr = new Error("We've hit our AI analysis limit for now, please try again in a few minutes.");
            rateErr.isRateLimit = true;
            lastError = rateErr;
            if (attempt < maxRetries) continue;
            break; // Try next model fallback tier
          }

          if (errClassification.isBusy) {
            const busyErr = new Error('AI service is currently busy due to high demand, please try again in a moment.');
            busyErr.isBusy = true;
            lastError = busyErr;
            if (attempt < maxRetries) continue;
            break; // Try next model fallback tier
          }

          if (errClassification.isModelNotFound) {
            const modelErr = new Error(`Model ${model} is not available.`);
            modelErr.isModelNotFound = true;
            lastError = modelErr;
            break; // Try next model fallback tier
          }

          lastError = new Error(`Gemini API Error (${model}): ${errMessage}`);
          break;
        }

        const data = await response.json();
        const text = data?.candidates?.[0]?.content?.parts?.[0]?.text;
        if (!text) throw new Error('Empty response from Gemini API.');
        return text;

      } catch (err) {
        if (err.isAuth) throw err;
        if (err.isRateLimit || err.isBusy || err.isModelNotFound) {
          lastError = err;
          if (attempt < maxRetries) continue;
          break;
        }

        const errClassification = classifyGeminiError(0, err.message);
        if (errClassification.isRateLimit) {
          const rateErr = new Error("We've hit our AI analysis limit for now, please try again in a few minutes.");
          rateErr.isRateLimit = true;
          lastError = rateErr;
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
      if (apiErr?.isRateLimit) {
        return res.status(429).json({
          error: "We've hit our AI analysis limit for now, please try again in a few minutes.",
          code: 'RATE_LIMIT_EXCEEDED',
          isRateLimit: true,
          details: apiErr.message
        });
      }

      if (apiErr?.isAuth) {
        return res.status(401).json({
          error: "Invalid or unauthorized API key configuration.",
          code: 'AUTH_ERROR',
          isAuthError: true
        });
      }

      if (apiErr?.isModelNotFound) {
        return res.status(404).json({
          error: "The requested AI model is unavailable.",
          code: 'MODEL_NOT_FOUND',
          isModelError: true
        });
      }

      if (apiErr?.isBusy) {
        return res.status(503).json({
          error: "AI service is currently busy due to high demand, please try again in a moment.",
          code: 'SERVICE_BUSY',
          isBusy: true
        });
      }

      return res.status(502).json({
        error: `AI service call failed: ${apiErr.message || 'Unknown error'}`,
        code: 'AI_CALL_FAILED'
      });
    }

    let parsedResult;
    try {
      parsedResult = parseAIJson(rawResponse);
    } catch (firstParseErr) {
      // Retry once if formatting wasn't strict JSON
      try {
        const retryPrompt = `${prompt}\n\nIMPORTANT FOLLOW-UP: Your last response wasn't valid JSON (${firstParseErr.message}), return ONLY the JSON object starting with { with no other text.`;
        rawResponse = await callGeminiServer(retryPrompt, apiKey);
        parsedResult = parseAIJson(rawResponse);
      } catch (secondParseErr) {
        if (secondParseErr?.isRateLimit) {
          return res.status(429).json({
            error: "We've hit our AI analysis limit for now, please try again in a few minutes.",
            code: 'RATE_LIMIT_EXCEEDED',
            isRateLimit: true
          });
        }
        if (secondParseErr?.isBusy || secondParseErr?.message?.includes('currently busy')) {
          return res.status(503).json({ error: 'AI service is currently busy, please try again in a moment.', code: 'SERVICE_BUSY' });
        }
        return res.status(500).json({
          error: 'Failed to parse AI response as JSON.',
          code: 'JSON_PARSE_ERROR',
          details: secondParseErr.message
        });
      }
    }

    return res.status(200).json(parsedResult);
  } catch (error) {
    console.error('[api/analyze] Server error:', error);
    return res.status(500).json({ error: error.message || 'Internal Server Error', code: 'SERVER_ERROR' });
  }
}


