/**
 * Keeps interviews with the same settings from repeating each other.
 *
 * The same job title, stack and settings give Gemini the same prompt, and it
 * then picks the same most-likely questions. Two things change that:
 *   1. the questions the candidate already practiced for this kind of role
 *      go into the prompt as questions not to repeat, and
 *   2. each interview leans toward a few angles picked at random.
 *
 * Pure module, covered by unit tests.
 */

import { parseInterviewQuestions } from "./questions.js";

/** Angles an interview of each type can lean toward. Three are picked per interview. */
export const FOCUS_ANGLES = {
  technical: [
    "debugging a real problem step by step",
    "performance and optimization",
    "design trade-offs and when to choose each approach",
    "testing and code quality",
    "common security pitfalls",
    "how a tool or feature works under the hood",
    "a hands-on scenario from real project work",
    "edge cases and failure handling",
    "tooling, builds and deployment",
    "asynchronous behaviour, concurrency and state",
  ],
  behavioral: [
    "a conflict with a teammate",
    "a failure or mistake and what changed after it",
    "leading or influencing without authority",
    "delivering under a tight deadline",
    "working through ambiguity",
    "receiving tough feedback",
    "a decision made with incomplete information",
    "helping someone who was struggling",
    "disagreeing with a manager or a decision",
    "going beyond the expected scope",
  ],
  "system-design": [
    "read-heavy scaling and caching",
    "write-heavy ingestion",
    "real-time updates and notifications",
    "data modeling and consistency",
    "reliability and recovering from failures",
    "rate limiting and abuse prevention",
    "search and indexing",
    "latency across regions",
    "observability and debugging in production",
    "cost trade-offs",
  ],
  hr: [
    "motivation for this company and role",
    "career goals for the next few years",
    "strengths backed by evidence",
    "weaknesses and how they are being worked on",
    "preferred working style",
    "handling pressure and stress",
    "learning something new quickly",
    "values and team fit",
    "expectations from the role and manager",
    "the reasons behind past career choices",
  ],
};
FOCUS_ANGLES.mixed = [...FOCUS_ANGLES.technical.slice(0, 5), ...FOCUS_ANGLES.behavioral.slice(0, 5)];

/** Picks `count` different angles for `interviewType` (technical when unknown). */
export function pickFocusAngles(interviewType, count = 3, random = Math.random) {
  const pool = [...(Object.prototype.hasOwnProperty.call(FOCUS_ANGLES, interviewType) ? FOCUS_ANGLES[interviewType] : FOCUS_ANGLES.technical)];
  const picked = [];
  while (picked.length < count && pool.length > 0) {
    picked.push(pool.splice(Math.floor(random() * pool.length), 1)[0]);
  }
  return picked;
}

/** Lower-case, single-spaced text, for comparing titles, stacks and questions. */
export function normalizeText(value) {
  return String(value ?? "")
    .toLowerCase()
    .replace(/\s+/g, " ")
    .trim();
}

/**
 * Questions the candidate already practiced in interviews like this one, to
 * tell Gemini not to repeat them. `interviews` are the candidate's earlier
 * interviews, newest first ({ jobPosition, techStacks, interviewType,
 * jsonMockResp }). An interview counts as alike when it has the same type
 * (older ones without a type are technical) and the same job title or tech
 * stack. Returns up to `limit` distinct questions, the most recent first.
 */
export function questionsToAvoid(interviews, { jobPosition, techStacks, interviewType }, limit = 40) {
  const type = interviewType || "technical";
  const title = normalizeText(jobPosition);
  const stack = normalizeText(techStacks);

  const seen = new Set();
  const questions = [];
  for (const interview of interviews ?? []) {
    if ((interview.interviewType || "technical") !== type) continue;
    const sameTitle = title && normalizeText(interview.jobPosition) === title;
    const sameStack = stack && normalizeText(interview.techStacks) === stack;
    if (!sameTitle && !sameStack) continue;

    for (const { ques } of parseInterviewQuestions(interview.jsonMockResp)) {
      const key = normalizeText(ques);
      if (seen.has(key)) continue;
      seen.add(key);
      questions.push(ques);
      if (questions.length >= limit) return questions;
    }
  }
  return questions;
}
