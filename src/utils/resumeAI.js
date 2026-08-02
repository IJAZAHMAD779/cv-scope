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
    } catch (err) {
      void err;
    }
    throw new Error(errMessage);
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

  try {
    const data = await callBackendAnalyze({ resumeText, jobDescription, type: 'jdMatch' });
    console.log('[resumeAI] Successfully received JD match from serverless /api/analyze! Raw:', data);
    return data;
  } catch (serverlessError) {
    console.error('[resumeAI] /api/analyze serverless call failed:', serverlessError.message);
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
