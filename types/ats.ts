export interface ATSResult {
  overallScore: number;       // 0–100
  keywordsFound: string[];    // resume keywords that match the JD
  keywordsMissing: string[];  // important JD keywords absent from resume
  suggestions: string[];      // concrete bullet-point improvements
  summary: string;            // 2–3 sentence overall assessment
}
