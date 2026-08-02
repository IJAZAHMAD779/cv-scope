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

function parseAIJson(text) {
  try {
    const jsonStr = extractJsonString(text);
    const rawParsed = JSON.parse(jsonStr);
    
    // Normalize keys to camelCase if Gemini returned snake_case or variant keys
    const parsed = {
      ...rawParsed,
      clarityScore: rawParsed.clarityScore ?? rawParsed.clarity_score ?? rawParsed.clarity,
      atsScore: rawParsed.atsScore ?? rawParsed.ats_score ?? rawParsed.ats,
      impactVsDutiesRatio: rawParsed.impactVsDutiesRatio ?? rawParsed.impact_vs_duties_ratio ?? rawParsed.impact_vs_duties ?? rawParsed.impactVsDuties,
      toneFeedback: rawParsed.toneFeedback ?? rawParsed.tone_feedback ?? rawParsed.tone ?? rawParsed.tone_analysis,
      topStrengths: rawParsed.topStrengths ?? rawParsed.top_strengths ?? rawParsed.strengths,
      topWeaknesses: rawParsed.topWeaknesses ?? rawParsed.top_weaknesses ?? rawParsed.weaknesses,
      rewriteSuggestions: (rawParsed.rewriteSuggestions ?? rawParsed.rewrite_suggestions ?? rawParsed.bullet_rewrites ?? []).map((item) => ({
        original: item.original ?? item.original_bullet ?? item.before ?? item.bullet,
        improved: item.improved ?? item.improved_bullet ?? item.after ?? item.rewrite,
        reason: item.reason ?? item.explanation ?? item.why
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
- Return ONLY real analysis values, never return the schema template or placeholder text like the word 'string' — every field must contain your actual generated feedback based on the resume provided.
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
  const models = ['gemma-4-31b-it', 'gemini-2.5-flash-lite', 'gemini-2.0-flash'];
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
          } catch (err) { void err; }

          if (isBusyOrRateLimited(response.status, errMessage)) {
            const busyErr = new Error('AI service is currently busy, please try again in a moment.');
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
          const busyErr = new Error('AI service is currently busy, please try again in a moment.');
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
        return res.status(503).json({ error: 'AI service is currently busy, please try again in a moment.' });
      }
      return res.status(502).json({ error: `AI service call failed: ${apiErr.message}` });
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
        if (secondParseErr?.isBusy || secondParseErr?.message?.includes('currently busy')) {
          return res.status(503).json({ error: 'AI service is currently busy, please try again in a moment.' });
        }
        return res.status(500).json({
          error: 'Failed to parse AI response as JSON.',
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

