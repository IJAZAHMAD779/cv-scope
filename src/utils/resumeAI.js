import { analyzeResume } from './resumeRules';

/**
 * Primary AI Model used for structured resume analysis & scoring
 */
export const PRIMARY_AI_MODEL = 'gemini-3.5-flash-lite';
export const FALLBACK_AI_MODEL = 'gemini-3.6-flash';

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
    let isRateLimit = response.status === 429;
    let isAuthError = response.status === 401 || response.status === 403;
    let isModelError = response.status === 404;
    let isBusy = response.status === 503;
    let code = `HTTP_${response.status}`;

    try {
      const errData = await response.json();
      if (errData?.error) errMessage = errData.error;
      if (errData?.isRateLimit) isRateLimit = true;
      if (errData?.isAuthError) isAuthError = true;
      if (errData?.isModelError) isModelError = true;
      if (errData?.isBusy) isBusy = true;
      if (errData?.code) code = errData.code;
    } catch (err) {
      void err;
    }

    const err = new Error(errMessage);
    err.status = response.status;
    err.isRateLimit = isRateLimit;
    err.isAuthError = isAuthError;
    err.isModelError = isModelError;
    err.isBusy = isBusy;
    err.code = code;
    throw err;
  }

  return await response.json();
}

/**
 * Calls backend serverless function /api/analyze to analyze resume text.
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

  try {
    const data = await callBackendAnalyze({ resumeText, type: 'feedback' });
    console.log('[resumeAI] Successfully received feedback from serverless /api/analyze! Raw:', data);
    return data;
  } catch (serverlessError) {
    console.error('[resumeAI] /api/analyze serverless call failed:', serverlessError.message);
    return {
      error: true,
      message: serverlessError.message || 'Failed to connect to backend serverless function /api/analyze.',
      isRateLimit: Boolean(serverlessError.isRateLimit),
      isAuthError: Boolean(serverlessError.isAuthError),
      isModelError: Boolean(serverlessError.isModelError),
      isBusy: Boolean(serverlessError.isBusy),
      status: serverlessError.status || 500,
      code: serverlessError.code || 'UNKNOWN_ERROR'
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

  try {
    const data = await callBackendAnalyze({ resumeText, jobDescription, type: 'jdMatch' });
    console.log('[resumeAI] Successfully received JD match from serverless /api/analyze! Raw:', data);
    return data;
  } catch (serverlessError) {
    console.error('[resumeAI] /api/analyze serverless call failed:', serverlessError.message);
    return {
      error: true,
      message: serverlessError.message || 'Failed to connect to backend serverless function /api/analyze.',
      isRateLimit: Boolean(serverlessError.isRateLimit),
      isAuthError: Boolean(serverlessError.isAuthError),
      isModelError: Boolean(serverlessError.isModelError),
      isBusy: Boolean(serverlessError.isBusy),
      status: serverlessError.status || 500,
      code: serverlessError.code || 'UNKNOWN_ERROR'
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

