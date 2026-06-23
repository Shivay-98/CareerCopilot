import { getGeminiModel } from './client';
import type { QuestionCategory, Evaluation } from '@/types/interview';

const QUESTION_COUNT = Number(process.env.INTERVIEW_QUESTION_COUNT ?? '5');

interface GeneratedQuestion {
  text: string;
  category: QuestionCategory;
}

/**
 * Parse and validate the raw text returned by Gemini into an array of
 * GeneratedQuestion. Gemini is instructed to return only JSON, but we
 * defensively strip any markdown fences it might emit anyway and validate
 * the structure before trusting it.
 */
function parseQuestions(raw: string): GeneratedQuestion[] {
  const cleaned = raw.replace(/```json|```/g, '').trim();
  const parsed = JSON.parse(cleaned) as unknown;

  if (!Array.isArray(parsed)) throw new Error('Expected a JSON array of questions');

  return parsed.map((item, i) => {
    if (
      typeof item !== 'object' ||
      item === null ||
      typeof (item as Record<string, unknown>).text !== 'string' ||
      !['technical', 'behavioral', 'situational'].includes(
        (item as Record<string, unknown>).category as string
      )
    ) {
      throw new Error(`Question at index ${i} has invalid shape`);
    }
    return item as GeneratedQuestion;
  });
}

function parseEvaluation(raw: string): Evaluation {
  const cleaned = raw.replace(/```json|```/g, '').trim();
  const parsed = JSON.parse(cleaned) as unknown;

  if (
    typeof parsed !== 'object' ||
    parsed === null ||
    typeof (parsed as Record<string, unknown>).score !== 'number' ||
    typeof (parsed as Record<string, unknown>).feedback !== 'string' ||
    !Array.isArray((parsed as Record<string, unknown>).strengths) ||
    !Array.isArray((parsed as Record<string, unknown>).improvements)
  ) {
    throw new Error('Evaluation response has invalid shape');
  }

  const ev = parsed as Evaluation;
  // Clamp score to 0–10 in case the model goes out of bounds
  ev.score = Math.min(10, Math.max(0, Math.round(ev.score)));
  return ev;
}

// ─── Question generation ──────────────────────────────────────────────────────

export async function generateQuestions(
  resumeText: string,
  company: string,
  role: string
): Promise<GeneratedQuestion[]> {
  const model = getGeminiModel();

  const prompt = `
You are an expert technical interviewer at ${company} conducting a ${role} interview.

Here is the candidate's resume:
<resume>
${resumeText.slice(0, 6000)}
</resume>

Generate exactly ${QUESTION_COUNT} interview questions that:
1. Are tailored to the candidate's specific experience, projects, and skills shown in the resume.
2. Are appropriate for the ${role} role at ${company}.
3. Cover a mix of technical, behavioral, and situational categories.
4. Are direct and specific — avoid generic filler questions.

Return ONLY a JSON array in this exact format, with no explanation or markdown:
[
  { "text": "<question>", "category": "technical" | "behavioral" | "situational" },
  ...
]
`.trim();

  const result = await model.generateContent(prompt);
  const raw = result.response.text();

  try {
    return parseQuestions(raw);
  } catch (err) {
    throw new Error(`Failed to parse Gemini question response: ${String(err)}\n\nRaw: ${raw}`);
  }
}

// ─── Answer evaluation ────────────────────────────────────────────────────────

export async function evaluateAnswer(
  question: string,
  answer: string,
  role: string,
  company: string
): Promise<Evaluation> {
  const model = getGeminiModel();

  const prompt = `
You are an expert ${role} interviewer at ${company} evaluating a candidate's answer.

Question: "${question}"
Candidate's answer: "${answer}"

Evaluate the answer objectively. Be specific and constructive.

Return ONLY a JSON object in this exact format, with no explanation or markdown:
{
  "score": <integer 0–10>,
  "feedback": "<2–3 sentence overall assessment>",
  "strengths": ["<specific thing done well>", ...],
  "improvements": ["<specific thing to improve>", ...]
}

Scoring guide:
0–3: Significantly off-mark or missing key concepts
4–5: Partial understanding, lacks depth or specifics
6–7: Solid answer with minor gaps
8–9: Strong, well-structured, demonstrates expertise
10: Exceptional — could be used as a model answer
`.trim();

  const result = await model.generateContent(prompt);
  const raw = result.response.text();

  try {
    return parseEvaluation(raw);
  } catch (err) {
    throw new Error(`Failed to parse Gemini evaluation response: ${String(err)}\n\nRaw: ${raw}`);
  }
}
