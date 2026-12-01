import { FIELD_LIMITS } from "./interview-options.js";

/**
 * A new interview started from a link, such as the Mock interview button on an
 * EarlyBird job alert:
 *
 *   /dashboard/new?type=technical&role=Backend+Engineer&company=Stripe&skills=Java,Kafka
 *
 * Only the role, company and skills are read: trimmed, cut to the form's own
 * limits and dropped when empty, so a link can start the form but never break
 * it. The server validates everything again when the form is sent.
 */
export function prefillFromLink(params) {
  const fields = {};
  const role = cleanText(params?.role, FIELD_LIMITS.jobPosition);
  const company = cleanText(params?.company, FIELD_LIMITS.company);
  const skills = cleanText(params?.skills, FIELD_LIMITS.techStacks * 2)
    .split(",")
    .map((skill) => skill.trim())
    .filter(Boolean)
    .join(", ")
    .slice(0, FIELD_LIMITS.techStacks)
    .trim();
  if (role) fields.jobPosition = role;
  if (company) fields.company = company;
  if (skills) fields.techStacks = skills;
  return fields;
}

/** The job fields a prefill replaces. A saved draft keeps its interview settings. */
const JOB_FIELDS = ["jobPosition", "company", "techStacks", "jobDescription", "jobExperience"];

/**
 * The form's starting values: the defaults, then the saved draft, then a link's
 * prefill and requested type. A prefill is a different job, so the draft's job
 * fields (including a pasted description) are dropped. Its settings (type,
 * difficulty, question count) are kept.
 */
export function initialFormValues({ defaults, draft = {}, prefill = {}, requestedType = null }) {
  const fromLink = Object.keys(prefill).length > 0;
  const saved = fromLink
    ? Object.fromEntries(Object.entries(draft).filter(([name]) => !JOB_FIELDS.includes(name)))
    : draft;
  return {
    ...defaults,
    ...saved,
    ...prefill,
    ...(requestedType ? { interviewType: requestedType } : {}),
  };
}

/** A query value (a string, or the first of several) as one line of text, at most `limit` characters. */
function cleanText(value, limit) {
  const first = Array.isArray(value) ? value[0] : value;
  if (typeof first !== "string") return "";
  return first.replace(/\s+/g, " ").trim().slice(0, limit).trim();
}
