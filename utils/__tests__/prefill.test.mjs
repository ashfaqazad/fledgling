import { describe, it } from "node:test";
import assert from "node:assert/strict";

import { FIELD_LIMITS, parseInterviewSettings } from "../interview-options.js";
import { initialFormValues, prefillFromLink } from "../prefill.js";

describe("prefill from a link", () => {
  it("reads the role, company and skills an EarlyBird alert sends", () => {
    assert.deepEqual(
      prefillFromLink({ type: "technical", role: "  Backend   Engineer I ", company: "Stripe", skills: "Java,Spring Boot, ,Kafka" }),
      { jobPosition: "Backend Engineer I", company: "Stripe", techStacks: "Java, Spring Boot, Kafka" },
    );
  });

  it("ignores missing, empty and non-text values, and takes the first of repeated ones", () => {
    assert.deepEqual(prefillFromLink({}), {});
    assert.deepEqual(prefillFromLink(undefined), {});
    assert.deepEqual(prefillFromLink({ role: "   ", company: 42, skills: ["Go", "Rust"] }), { techStacks: "Go" });
  });

  it("cuts every field to the form's limits, so the prefilled form is always valid to send", () => {
    const long = prefillFromLink({ role: "a".repeat(500), company: "b".repeat(500), skills: "c,".repeat(1000) });
    assert.equal(long.jobPosition.length, FIELD_LIMITS.jobPosition);
    assert.equal(long.company.length, FIELD_LIMITS.company);
    assert.ok(long.techStacks.length <= FIELD_LIMITS.techStacks);
    const check = parseInterviewSettings({
      ...long,
      jobExperience: "1",
      interviewType: "technical",
      difficulty: "medium",
      questionCount: 5,
    });
    assert.equal(check.ok, true, check.error);
  });
});

describe("the form's starting values", () => {
  const defaults = { jobPosition: "", company: "", techStacks: "", jobDescription: "", interviewType: "technical", difficulty: "medium" };
  const draft = { jobPosition: "Old role", jobDescription: "An old pasted description", difficulty: "hard" };

  it("shows the saved draft when there's no prefill", () => {
    assert.deepEqual(initialFormValues({ defaults, draft }), { ...defaults, ...draft });
  });

  it("replaces the draft's job with the link's, but keeps its settings", () => {
    const values = initialFormValues({ defaults, draft, prefill: { jobPosition: "Data Engineer", company: "Razorpay" } });
    assert.equal(values.jobPosition, "Data Engineer");
    assert.equal(values.company, "Razorpay");
    assert.equal(values.jobDescription, "", "a description pasted for another job is dropped");
    assert.equal(values.difficulty, "hard", "the draft's settings are kept");
  });

  it("lets a ?type= link choose the interview type over the draft", () => {
    assert.equal(initialFormValues({ defaults, draft: { interviewType: "hr" }, requestedType: "behavioral" }).interviewType, "behavioral");
  });
});
