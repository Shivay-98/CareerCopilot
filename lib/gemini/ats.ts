import { getGeminiModel } from './client';
import type { ATSResult } from '@/types/ats';

function parseATSResult(raw: string): ATSResult {
  const cleaned = raw.replace(/```json|```/g, '').trim();
  const parsed = JSON.parse(cleaned) as unknown;

  if (
    typeof parsed !== 'object' || parsed === null ||
    typeof (parsed as Record<string, unknown>).overallScore !== 'number' ||
    !Array.isArray((parsed as Record<string, unknown>).keywordsFound) ||
    !Array.isArray((parsed as Record<string, unknown>).keywordsMissing) ||
    !Array.isArray((parsed as Record<string, unknown>).suggestions) ||
    typeof (parsed as Record<string, unknown>).summary !== 'string'
  ) {
    throw new Error('ATS response has invalid shape');
  }

  const result = parsed as ATSResult;
  result.overallScore = Math.min(100, Math.max(0, Math.round(result.overallScore)));
  return result;
}

/**
 * Analyse a resume against a job description using Gemini.
 * Returns an ATS-style compatibility score with actionable suggestions.
 */
export async function analyseResumeForATS(
  resumeText: string,
  jobDescription: string
): Promise<ATSResult> {
  const model = getGeminiModel();

  const prompt = `
You are an expert ATS (Applicant Tracking System) and resume coach.

Analyse the following resume against the provided job description and return an honest, actionable evaluation.

<resume>
${resumeText.slice(0, 6000)}
</resume>

<job_description>
${jobDescription.slice(0, 3000)}
</job_description>

Return ONLY a JSON object in this exact format with no explanation or markdown:
{
  "overallScore": <integer 0–100 representing ATS compatibility>,
  "keywordsFound": ["<keyword present in both resume and JD>", ...],
  "keywordsMissing": ["<important JD keyword absent from resume>", ...],
  "suggestions": ["<specific, actionable improvement>", ...],
  "summary": "<2–3 sentence honest overall assessment>"
}

Scoring guide:
90–100: Excellent match — strong keyword alignment
70–89:  Good match — minor gaps
50–69:  Moderate — several important keywords missing
30–49:  Weak — significant gaps in required skills
0–29:   Poor — resume needs substantial tailoring

Be specific and honest. List only genuinely important missing keywords, not trivial ones.
`.trim();

  const result = await model.generateContent(prompt);
  const raw = result.response.text();

  try {
    return parseATSResult(raw);
  } catch (err) {
    throw new Error(`Failed to parse ATS response: ${String(err)}\n\nRaw: ${raw}`);
  }
}
