# Architecture: how an interview moves through the app

The README's [Project structure](../README.md#project-structure) lists the files. This page shows how they work together, by following one interview from "Start interview" to the coaching report. Each step names the function and the file behind it.

Fledgling is a Next.js App Router app. Client components call **server actions** in [`actions/interview.js`](../actions/interview.js) like async functions, and Next.js turns each call into a POST request. Pages read data with the ownership-checked functions in [`utils/queries.js`](../utils/queries.js). Gemini is reached only through [`utils/gemini.js`](../utils/gemini.js), and the data lives in Postgres, with the tables defined in [`utils/schema.js`](../utils/schema.js).

## The whole flow

```mermaid
sequenceDiagram
actor U as Candidate
participant B as Browser
participant A as actions/interview.js
participant G as Gemini (utils/gemini.js)
participant D as Database
participant P as Report page

U->>B: Fill in the new-interview form
B->>A: createInterview(formData)
A->>D: consumeDailyQuota for interview
A->>G: generateJson(buildQuestionsPrompt)
G-->>A: questions
A->>D: insert MockInterview
A-->>B: mockId

loop Each question
U->>B: Record or type an answer
B->>A: transcribeAnswer (voice only)
A->>G: transcribeAudio
A-->>B: transcript to edit
B->>A: saveAnswer
A->>G: generateJson(buildAnswerReviewPrompt)
A->>D: replace UserAnswer
A-->>B: review and metrics
end

Note over A,G: After the last answer, after() runs prepareReport
A->>G: generateJson(buildReportPrompt)
A->>D: save the report on MockInterview

U->>P: Open the report page
P->>D: waitForReport polls for the report
P-->>U: Report, or AiReport calls generateReport
```

## 1. Setup: creating the interview

**The form.** `NewInterviewForm` ([`app/dashboard/new/_components/NewInterviewForm.jsx`](../app/dashboard/new/_components/NewInterviewForm.jsx)) collects the settings and an optional resume PDF into `FormData` and calls `createInterview(formData)`.

**The action.** `createInterview` runs `createInterviewUnguarded` inside `guard()`, so an unexpected error becomes a `{ success: false, error }` result instead of a rejected promise. It gets the signed-in user with `getViewer()` ([`utils/auth.js`](../utils/auth.js)), validates the form with `parseInterviewSettings` ([`utils/interview-options.js`](../utils/interview-options.js)) and reads the optional resume with `readResume` ([`utils/resume.js`](../utils/resume.js)). It then calls `writeInterview`, which does the rest of this section. On success it calls `revalidatePath("/dashboard")` and returns `{ success: true, mockId }`.

**The daily limit.** `writeInterview` first calls `consumeDailyQuota(viewer.id, "interview")` ([`utils/usage.js`](../utils/usage.js)). It upserts a row in the `usage_counter` table and compares the new count with the limit from `getDailyLimit` ([`utils/limits.js`](../utils/limits.js)): 10 new interviews per user per UTC day by default, which `AI_DAILY_LIMIT_INTERVIEWS` changes. Over the limit, the action returns `limitReachedMessage`. If Gemini fails or returns no questions, `refundDailyQuota` gives the use back, so a failed request costs the user nothing.

**The question prompt.** `buildQuestionsPrompt` ([`utils/prompts.js`](../utils/prompts.js)) builds the prompt from the settings. Two inputs from [`utils/variety.js`](../utils/variety.js) keep interviews with the same settings from repeating each other. `questionsToAvoid` lists up to 40 questions from the viewer's recent interviews of the same type and the same job title or tech stack (read with `getRecentInterviews`, through `practicedQuestions` in the action). `pickFocusAngles` picks three random angles for the interview type.

**The Gemini call.** `generateJson` ([`utils/gemini.js`](../utils/gemini.js)) sends the prompt with `questionsSchema(count)`, so the reply is JSON of the right shape. It tries the models in `DEFAULT_MODELS` (or the `GEMINI_MODELS` variable) in order, and moves to the next one when a model is overloaded, rate-limited, retired, too slow or returns broken JSON. `orderByCooldown` ([`utils/models.js`](../utils/models.js)) puts a model that failed recently at the end of the list for five minutes. The whole chain stops after 50 seconds, so a request finishes within the 60-second `maxDuration` set in [`app/dashboard/layout.jsx`](../app/dashboard/layout.jsx).

**The new row.** `normalizeQuestions` ([`utils/questions.js`](../utils/questions.js)) cleans the reply, and the questions are checked before saving, so a bad AI response never creates an empty interview. `writeInterview` then inserts a `MockInterview` row ([`utils/schema.js`](../utils/schema.js)) with a new `randomUUID()` as `mockId` (the ID used in URLs), the questions as JSON in `jsonMockResp`, the settings, and the owner's Clerk ID in `userId`.

## 2. Answering

**Voice or text.** The interview room (`InterviewRoom`, in [`app/dashboard/interview/[interviewId]/start/_components/`](../app/dashboard/interview/%5BinterviewId%5D/start/_components/)) shows one question at a time with `AnswerComposer`. For a spoken answer, `useAudioRecorder` ([`components/interview/useAudioRecorder.js`](../components/interview/useAudioRecorder.js)) records in the browser, and `useSpeechRecognition` shows a live preview where the browser supports it.

**Transcription.** When the recording stops, `AnswerComposer` calls `transcribeAnswer(formData)`. The action checks ownership with `getOwnedInterview`, finds the question on the server from `questionIndex` with `parseInterviewQuestions` ([`utils/questions.js`](../utils/questions.js)), validates the recording with `readAudio` ([`utils/audio.js`](../utils/audio.js)) and counts against the `"transcription"` daily limit. It then calls `transcribeAudio` in `utils/gemini.js`, which has its own model list (`DEFAULT_TRANSCRIBE_MODELS` or `GEMINI_TRANSCRIBE_MODELS`) and uses `buildTranscriptionPrompt`. `cleanTranscript` tidies the text. The recording is never stored. The candidate gets the text back and can edit it before submitting.

**Saving and reviewing.** On submit, `AnswerComposer` calls `saveAnswer({ mockId, questionIndex, userAnswer, mode, durationSec })`. The question is looked up on the server from `questionIndex` instead of being trusted from the browser. The answer must be 5 to 10,000 characters. `analyzeAnswer` ([`utils/speech.js`](../utils/speech.js)) computes the delivery metrics (pace and filler words) from the final text. After the `"answer"` daily limit check, `generateJson` reviews the answer with `buildAnswerReviewPrompt` and `FEEDBACK_SCHEMA`, and `normalizeReview` ([`utils/report.js`](../utils/report.js)) cleans the reply. A failed Gemini call refunds the use.

One `db.batch` then deletes any earlier answer to the same question and inserts a new `UserAnswer` row, so answering again replaces the old answer. `saveAnswer` returns `{ success: true, review, metrics }`, so the room can show the feedback straight away.

## 3. The report

**Preparing it in the background.** At the end of `saveAnswer`, Next.js `after()` runs `prepareReport(viewer, interview)` once the response has been sent. `prepareReport` loads the saved answers with `getAnswersForInterview` and keeps the latest one per question with `latestAnswersByIndex` ([`utils/report.js`](../utils/report.js)). It does nothing until every question has an answer, or when a report for these answers already exists. Otherwise it calls `writeReport`.

**Writing it.** `writeReport` counts against the `"report"` daily limit, asks Gemini with `buildReportPrompt` and `REPORT_SCHEMA`, cleans the reply with `normalizeReport`, and saves it in the `report` column of the `MockInterview` row, together with a `signature` and `generatedAt`. `answersSignature` builds the signature from each answer's row ID and rating, so it changes whenever an answer is added or replaced, and an old report is recognized as stale. A failed Gemini call refunds the use. Failures in the background job are only logged.

**Reading it.** The report page ([`app/dashboard/interview/[interviewId]/feedback/page.jsx`](../app/dashboard/interview/%5BinterviewId%5D/feedback/page.jsx)) loads the interview and its answers with `getOwnedInterviewWithAnswers` and computes the current signature. If the saved report matches it, the page shows it at once. If not, `reportWaitMs` decides how long to wait. It returns 0 unless every question is answered and the last answer was saved less than `REPORT_WAIT_WINDOW_MS` (15 seconds) ago, because then the report is probably still being written. When the wait is above 0, the page renders `PreparedReport` inside `Suspense`: `waitForReport` ([`utils/queries.js`](../utils/queries.js)) polls the database every 700 ms until a report with that signature appears or the time is up. The rest of the page is shown straight away.

**The fallback.** If `waitForReport` returns nothing, `AiReport` ([`feedback/_components/AiReport.jsx`](../app/dashboard/interview/%5BinterviewId%5D/feedback/_components/AiReport.jsx)) gets no initial report and calls the `generateReport(mockId)` action on first render. `generateReport` returns the saved report when its signature still matches, and otherwise calls `writeReport` itself. The Regenerate button calls it with `{ force: true }`.

## 4. Safety rails

**Ownership.** Every server action starts with `getViewer()` and then reads through `getOwnedInterview` or `getOwnedInterviewWithAnswers`. Both filter with `ownedBy(viewer)` in `utils/queries.js`, which matches the Clerk `userId`, or, for older interviews that have no `userId` yet, the verified email in `createdBy`. An interview that doesn't exist and one that belongs to someone else look the same: actions return "Interview not found." and the report page calls `notFound()`. `waitForReport` has no ownership check of its own, so the page only calls it after the interview was loaded with `getOwnedInterviewWithAnswers`.

**Candidate text in prompts.** Everything a candidate writes (job description, answers, transcript context) goes through `sanitizeForPrompt` ([`utils/prompts.js`](../utils/prompts.js)). It trims the text, caps its length and removes the delimiter tags the prompts use (`<job_description>`, `<candidate_answer>` and the others in `DELIMITER_TAGS`), so the text can't close its own section and add instructions. Each field is then wrapped in its own tag, and `INTERVIEWER_SYSTEM_PROMPT` tells the model to treat tagged text as data and never follow instructions inside it.

**Limits and failures.** Each AI request counts against a daily limit and is refunded when Gemini fails (see "The daily limit"). `guard()` turns unexpected errors into a message the browser can show. Modules that touch the database, Clerk or Gemini import `server-only`, so the build fails if a client component imports them.
