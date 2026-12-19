import {
  test,
  expect,
  openLesson,
  answer,
  stabilise,
  capture,
  resumeMockExam,
  seedProgress,
} from "../fixtures/app";
import { progressSeed } from "../fixtures/progressSeed";
import { rehearsalResponses } from "../fixtures/rehearsalResponses";
import { allLessons, allQuestions, visualQuestions } from "../../src/data/curriculum";
import type { Page, Route } from "@playwright/test";
import { examiner, mockLiveTalk } from "../fixtures/live";
import { writingReview } from "../fixtures/writing";

const shot = async (page: Page, name: string) => {
  const stop = page.getByRole("button", { name: /^(Stop|Pause) audio$/ });

  // Views render once progress has loaded, and a clip may start only then.
  await expect(page.getByText("Loading your progress…")).toBeHidden();

  if (await stop.isVisible()) {
    await stop.click();
  }

  await stabilise(page);
  const dialog = page.getByRole("dialog");
  const modal = (await dialog.count()) > 0;

  if (modal) {
    await dialog.evaluate((el) => (el.scrollTop = 0));
  }

  await capture(page, name, { fullPage: !modal });

  if (modal && (await dialog.evaluate((el) => el.scrollHeight > el.clientHeight + 4))) {
    await dialog.evaluate((el) => (el.scrollTop = el.scrollHeight));
    await capture(page, `${name}-bottom`);
  }

  expect(
    await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth),
    "No horizontal overflow",
  ).toBe(true);
};

for (const view of ["today", "path", "practice", "exam", "guide", "backoffice"]) {
  test(`view: ${view}`, async ({ page }) => {
    // The full exercise list is about 147,000px tall, so its screenshot can take over 30s in CI.
    test.slow(view === "backoffice");
    await page.goto(`/${view}`);
    await shot(page, view);
  });
}

for (const skill of ["Reading", "Listening", "Writing", "Speaking"]) {
  test(`practice filter: ${skill}`, async ({ page }) => {
    await page.goto("/practice");
    await page.getByRole("button", { name: skill, exact: true }).click();
    await shot(page, `practice-${skill.toLowerCase()}`);
  });
}

for (const tab of ["Audio", "Images"]) {
  test(`backoffice: ${tab} tab`, async ({ page }) => {
    await page.goto("/backoffice");
    await page.getByRole("tab", { name: new RegExp(tab) }).click();
    await page.getByRole("combobox", { name: "Unit" }).selectOption("Unit 1");
    await shot(page, `backoffice-${tab.toLowerCase()}`);
  });
}

test("mistakes: empty and populated", async ({ page }) => {
  await page.goto("/practice");
  await page.getByRole("button", { name: "My mistakes (0)" }).click();
  await shot(page, "mistakes-empty");

  // A mistake comes from a wrong answer.
  await seedProgress(page, {
    ...progressSeed(),
    mistakes: [allQuestions[0].id],
    attempts: [
      {
        id: "wrong",
        questionId: allQuestions[0].id,
        skill: allQuestions[0].skill,
        answer: "",
        correct: false,
        at: "2026-09-09T08:00:00Z",
      },
    ],
  });

  await page.reload();
  await page.getByRole("button", { name: "My mistakes (1)" }).click();
  await page.locator("summary").filter({ hasText: allQuestions[0].prompt }).click();
  await shot(page, "mistakes-with-explanation");
});

test("vocabulary: overview, review, feedback and no results", async ({ page }) => {
  const p = progressSeed();

  p.completed["u6-words"] = { at: "2026-01-01T00:00:00Z", score: 8, total: 8 };

  await seedProgress(page, p);

  // Each card autoplays its word and revealing autoplays the example. Waiting for the clip
  // lets shot() stop it instead of racing it.
  const playing = page.getByRole("button", { name: "Pause audio" });

  await page.goto("/practice");
  await shot(page, "vocabulary-overview");
  await page.getByRole("button", { name: "Review flashcards" }).click();
  await expect(playing).toBeVisible();
  await shot(page, "vocabulary-review");
  await page.getByRole("button", { name: "Reveal answer" }).click();
  await expect(playing).toBeVisible();
  await shot(page, "vocabulary-flipped");
  await page.getByRole("button", { name: /Got it wrong/ }).click();
  await expect(playing).toBeVisible();
  await shot(page, "vocabulary-feedback");
  await page.getByRole("button", { name: "Close vocabulary review" }).click();
  await page.getByRole("textbox", { name: "Search vocabulary" }).fill("no-such-word");
  await shot(page, "vocabulary-empty");
});

test("preferences and reset confirmation", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("button", { name: "Open your learning preferences" }).click();
  await shot(page, "preferences");
  await page.getByText("Start over", { exact: true }).click();
  await page.getByRole("button", { name: "Reset my progress", exact: true }).click();
  await shot(page, "preferences-reset");
});

test("progress not saved: a failed write and a refused one", async ({ page }) => {
  let status = 503;

  await page.route("**/api/progress", (route) =>
    route.request().method() === "POST"
      ? route.fulfill({ status, json: { error: "unavailable" } })
      : route.continue(),
  );

  // A checklist tick writes progress and plays no audio behind the dialog.
  await page.goto("/guide");
  await page.getByRole("checkbox").first().click();

  await expect(
    page.getByRole("heading", { name: "Your progress is not saved yet." }),
  ).toBeVisible();

  await shot(page, "save-failed");

  status = 400;

  await page.getByRole("button", { name: "Retry" }).click();
  await expect(page.getByRole("heading", { name: "One change was not saved." })).toBeVisible();
  await shot(page, "save-refused");
});

test("mobile navigation drawer", async ({ page }, info) => {
  test.skip(info.project.name !== "mobile", "Drawer is only a phone view");
  await page.goto("/");
  await page.getByRole("button", { name: "Open navigation" }).click();
  await shot(page, "navigation-drawer");
});

test("personalized dashboard with completed lessons and activity", async ({ page }) => {
  const p = progressSeed();

  p.name = "Bruno";
  p.goal = 5;
  p.examDate = "2026-10-09";
  p.completed[allLessons[0].id] = { score: 7, total: 8, at: "2026-09-09T08:00:00Z" };

  p.attempts = allLessons[0].questions.map((q, i) => ({
    id: String(i),
    questionId: q.id,
    skill: q.skill,
    answer: q.answer,
    correct: i !== 0,
    at: "2026-09-09T08:00:00Z",
  }));

  p.mistakes = [allLessons[0].questions[0].id];
  await seedProgress(page, p);
  await page.goto("/");
  await shot(page, "dashboard-progress");
});

test("guide failing score groups and checklist", async ({ page }) => {
  await page.goto("/guide");
  const first = page.getByRole("checkbox").first();

  await first.click();
  await expect(first).toBeChecked();
  await page.getByRole("slider").nth(2).fill("0");
  await shot(page, "guide-below-threshold");
});

test("question: choice, immediate error and memory hint", async ({ page }) => {
  const lesson = await openLesson(page, 0);

  await shot(page, "question-choice");
  await page.getByRole("button", { name: lesson.questions[0].options![1], exact: true }).click();
  await shot(page, "question-error");
  await page.getByRole("button", { name: "Continue", exact: true }).click();
  // The visual compare job also runs this spec against the base branch's app, which may
  // still label the playing listening clip "Stop audio".
  await expect(page.getByRole("button", { name: /^(Stop|Pause) audio$/ })).toBeVisible();
  await shot(page, "question-listening");
  await page.getByRole("button", { name: "Need a hand? Show transcript" }).click();
  await shot(page, "question-transcript");
  await page.getByRole("button", { name: "Close lesson" }).click();
  await shot(page, "lesson-leave");
});

test("question: immediate vocabulary feedback for nombre and apellido", async ({ page }) => {
  const lesson = await openLesson(page, 4);

  await answer(page, lesson.questions[0]);
  await shot(page, "question-nombre-feedback");
  await page.getByRole("button", { name: "Continue", exact: true }).click();
  await answer(page, lesson.questions[1]);
  await shot(page, "question-apellido-feedback");
});

test("question: completed grammar sentence and a checked reading question", async ({ page }) => {
  const grammar = await openLesson(page, 5);

  await answer(page, grammar.questions[0]);
  await page.getByRole("button", { name: "Continue", exact: true }).click();
  await answer(page, grammar.questions[1]);
  await shot(page, "question-grammar-feedback");
  await page.getByRole("button", { name: "Close lesson" }).click();
  await page.getByRole("button", { name: "Save & leave" }).click();
  const reading = await openLesson(page, 6);

  await answer(page, reading.questions[0]);
  await shot(page, "question-apellidos-reading-feedback");
});

test("recent answers and the previous attempt", async ({ page }) => {
  const [first, second] = allLessons[0].questions;
  const writing = allQuestions.find((q) => q.kind === "write")!;

  const answers = [
    [first, first.options!.find((o) => o !== first.answer)!, false],
    [second, second.answer, true],
    [writing, "Me llamo Bruno y vivo en Madrid.", null],
  ] as const;

  await seedProgress(page, {
    ...progressSeed(),
    // A finished lesson starts over, so it opens at the first question and its last attempt.
    completed: { [allLessons[0].id]: { score: 1, total: 2, at: "2026-09-08T10:00:00Z" } },
    attempts: answers.map(([q, answer, correct], i) => ({
      id: `seed-${i}`,
      questionId: q.id,
      skill: q.skill,
      answer,
      correct,
      at: `2026-09-0${8 - i}T10:00:00Z`,
    })),
  });

  await page.goto("/practice");
  await shot(page, "practice-recent-answers");
  await openLesson(page, 0);
  await shot(page, "question-last-time");
});

test("asking questions: the set page and M01 on its introduction card", async ({ page }) => {
  await page.goto("/practice/questions");
  await shot(page, "practice-questions");
  await page.getByRole("button", { name: /What and how/ }).click();
  await expect(page.getByRole("heading", { name: "New question words: qué, cómo" })).toBeVisible();
  await shot(page, "practice-questions-m01-intro");
});

// A gap item with an instruction and a long context, and a translation item with an
// instruction only.
const instructionItems = [
  {
    id: "WD-T01-E04",
    lead: ["Complete the gap", "A displayed calendar says Monday, not the actual date."],
    prompt: "Hoy es ___.",
  },
  {
    id: "WD-T01-N01",
    lead: ["Translate into Spanish"],
    prompt: "My mother works on Monday.",
  },
];

for (const { id, lead, prompt } of instructionItems) {
  test(`practice set: ${id} with its instruction and context apart from the sentence`, async ({
    page,
  }) => {
    await page.goto("/backoffice");
    const row = page.getByRole("button", { name: [...lead, prompt].join(" ") });

    await row.click();
    await expect(page.getByRole("heading", { name: prompt, exact: true })).toBeVisible();

    for (const line of lead) {
      await expect(page.getByRole("dialog").getByText(line, { exact: true })).toBeVisible();
    }

    await shot(page, `question-instruction-${id.toLowerCase()}`);
  });
}

test("weekdays: the set page and L01 on its introduction card", async ({ page }) => {
  await page.goto("/practice/weekdays");
  await shot(page, "practice-weekdays");
  await page.getByRole("button", { name: /^Monday to Wednesday/ }).click();

  await expect(
    page.getByRole("heading", { name: "New days: lunes, martes, miércoles" }),
  ).toBeVisible();

  await shot(page, "practice-weekdays-l01-intro");
});

test("placement: the set page and pl-m01 on its introduction card", async ({ page }) => {
  await page.goto("/practice/placement");
  await shot(page, "practice-placement");
  await page.getByRole("button", { name: /In, inside and outside/ }).click();

  await expect(page.getByRole("heading", { name: "New phrases", exact: true })).toBeVisible();
  await expect(page.getByRole("term")).toHaveText(["en", "dentro de", "fuera de"]);

  await shot(page, "practice-placement-l01-intro");
});

test("time words: the set page and M01 on its introduction card", async ({ page }) => {
  await page.goto("/practice/time-words");
  await shot(page, "practice-time-words");
  await page.getByRole("button", { name: /Today/ }).click();
  await expect(page.getByRole("heading", { name: "New words", exact: true })).toBeVisible();
  await shot(page, "practice-time-words-m01-intro");
});

test("numbers: the set page and M01 on its introduction card", async ({ page }) => {
  await page.goto("/practice/numbers");
  await shot(page, "practice-numbers");
  await page.getByRole("button", { name: /Zero and one/ }).click();
  await expect(page.getByRole("heading", { name: "New numbers", exact: true })).toBeVisible();
  await expect(page.getByRole("term")).toHaveText(["cero", "uno"]);
  await shot(page, "practice-numbers-m01-intro");
});

test("lesson completion", async ({ page }) => {
  const l = await openLesson(page, 0);

  for (const q of l.questions) {
    await answer(page, q);
    await page.getByRole("button", { name: "Continue", exact: true }).click();
  }

  await shot(page, "lesson-complete");
});

test("question: a wrong typed answer with its mistakes marked", async ({ page }) => {
  const l = await openLesson(page, 3);

  await answer(page, l.questions[0]);
  await page.getByRole("button", { name: "Continue", exact: true }).click();
  const expected = l.questions[1].answer;

  // One letter left out of the last word.
  await page
    .getByRole("textbox", { name: "Your answer in Spanish" })
    .fill(expected.slice(0, -4) + expected.slice(-3));

  await page.getByRole("button", { name: "Check answer", exact: true }).click();
  await expect(page.getByRole("heading", { name: "A good moment to learn." })).toBeVisible();
  await shot(page, "question-type-mistake-marked");
});

test("question: a typed answer that misses only its accents", async ({ page }) => {
  const q = allQuestions.find(
    (question) => question.kind === "type" && /[áéíóú]/.test(question.answer),
  )!;

  await seedProgress(page, {
    ...progressSeed(),
    mistakes: [q.id],
    attempts: [
      {
        id: "wrong",
        questionId: q.id,
        skill: q.skill,
        answer: "",
        correct: false,
        at: "2026-09-09T08:00:00Z",
      },
    ],
  });

  await page.goto("/practice");
  await page.getByRole("button", { name: "My mistakes (1)" }).click();
  await page.locator("summary").filter({ hasText: q.prompt }).click();
  await page.getByRole("button", { name: /Try again/ }).click();

  await page
    .getByRole("textbox", { name: "Your answer in Spanish" })
    .fill(q.answer.normalize("NFD").replace(/\u0301/g, ""));

  await page.getByRole("button", { name: "Check answer", exact: true }).click();
  await expect(page.getByText(/^Missing accents? on/)).toBeVisible();
  await shot(page, "question-type-accent-marked");
});

test("question: sentence, typed answer, writing and its feedback", async ({ page }) => {
  const l = await openLesson(page, 3);

  await shot(page, "question-order");
  await answer(page, l.questions[0]);
  const stop = page.getByRole("button", { name: "Stop audio" });

  if (await stop.isVisible()) {
    await stop.click();
  }

  await shot(page, "question-order-correct");
  await page.getByRole("button", { name: "Continue", exact: true }).click();
  await shot(page, "question-type");
  await answer(page, l.questions[1]);
  await page.getByRole("button", { name: "Continue", exact: true }).click();

  await page
    .getByRole("textbox", { name: "Your answer in Spanish" })
    .fill("Me llamo Bruno. Soy veinte años.");

  // The request state: no passcode is stored, so the field shows under the answer.
  await shot(page, "question-writing");

  // Held until the loading state is captured, then answered with a fixed review.
  const held = Promise.withResolvers<Route>();

  await page.route("**/api/review-writing", held.resolve);
  await page.getByLabel("Passcode").fill("olé");
  await page.getByRole("button", { name: "Review my practice" }).click();
  await expect(page.getByText("Checking your writing…")).toBeVisible();
  await shot(page, "writing-feedback-loading");
  const route = await held.promise;

  await route.fulfill({ json: writingReview(l.questions[2].checklist!, "good") });
  await expect(page.getByRole("heading", { name: "Partly passed" })).toBeVisible();
  await shot(page, "writing-feedback-result");
});

test("question: writing not passed", async ({ page }) => {
  await page.addInitScript(() =>
    localStorage.setItem("paso-live-v1", JSON.stringify({ freeUsed: true, passcode: "olé" })),
  );

  const l = await openLesson(page, 3);

  await page.route("**/api/review-writing", (route) =>
    route.fulfill({ json: writingReview(l.questions[2].checklist!, "bad") }),
  );

  for (const q of l.questions.slice(0, 2)) {
    await answer(page, q);
    await page.getByRole("button", { name: "Continue", exact: true }).click();
  }

  await page
    .getByRole("textbox", { name: "Your answer in Spanish" })
    .fill("Me llamo Bruno. Soy veinte años.");

  await page.getByRole("button", { name: "Review my practice" }).click();
  await expect(page.getByRole("heading", { name: "Not passed yet" })).toBeVisible();
  await shot(page, "writing-feedback-not-passed");
});

test("question: form", async ({ page }) => {
  await page.goto("/practice");
  await page.getByRole("button", { name: "Fill in your story", exact: false }).click();
  await page.getByRole("textbox", { name: "Nombre y apellidos" }).fill("Bruno Mario López");
  await shot(page, "question-form");
});

test("question: image", async ({ page }) => {
  await page.goto("/practice");
  await page.getByRole("button", { name: "Picture this", exact: false }).click();
  await shot(page, "question-image");
});

test("exam history: responses of a rehearsal, and one saved before they were kept", async ({
  page,
}) => {
  await seedProgress(page, {
    mockResults: [
      { at: "2026-09-01T10:00:00.000Z", sections: [0, 1, 2, 3], reading: 10, listening: 12 },
      {
        at: "2026-09-09T10:00:00.000Z",
        sections: [0, 1, 2, 3],
        reading: 9,
        listening: 9,
        writing: 16.67,
        speaking: 16.67,
        recorded: true,
        responses: rehearsalResponses(),
      },
    ],
  });

  await page.goto("/exam");
  await expect(page.getByText("Responses not recorded")).toBeVisible();
  await shot(page, "exam-history");
  await page.getByRole("button", { name: "View responses" }).click();
  await expect(page.getByRole("dialog").getByText("No scored talk")).toBeAttached();
  await shot(page, "exam-responses");
});

const examCases = [
  ["reading", 0, 0, "run"],
  ["listening", 1, 0, "run"],
  ["form", 2, 0, "run"],
  ["writing", 2, 1, "run"],
  ["oral-preparation", 3, 0, "prep"],
  ["speaking", 3, 0, "run"],
  ["speaking-topic", 3, 1, "run"],
  ["reading-review", 0, 0, "review"],
  ["listening-review", 1, 0, "review"],
  ["writing-review", 2, 0, "review"],
  ["speaking-review", 3, 0, "review"],
  ["results", 3, 0, "done"],
] as const;

for (const [name, section, index, stage] of examCases) {
  test(`exam state: ${name}`, async ({ page }) => {
    await resumeMockExam(page, { section, index, stage });

    if (name === "listening") {
      // The clip starts itself, or the browser blocks it; either way the view then holds still.
      await expect(page.getByText(/^1\/2 plays$|^Tap the play button/)).toBeVisible();
    }

    await shot(page, `exam-${name}`);

    if (name === "reading-review") {
      // The first question was answered and the second was not.
      for (const summary of await page
        .locator("details summary")
        .all()
        .then((s) => s.slice(0, 2))) {
        await summary.click();
      }

      await shot(page, "exam-reading-review-answers");
    }

    if (name === "reading") {
      await page.getByRole("button", { name: "Finish section", exact: true }).click();
      await shot(page, "exam-finish-confirmation");
    }

    if (name === "results") {
      await page.getByRole("spinbutton", { name: "Writing score /25" }).fill("25");
      await page.getByRole("spinbutton", { name: "Speaking score /25" }).fill("25");
      await shot(page, "exam-results-entered-scores");
    }
  });
}

test("microphone denial", async ({ page }) => {
  await page.addInitScript(() => {
    navigator.mediaDevices.getUserMedia = async () => {
      throw new DOMException("Denied", "NotAllowedError");
    };
  });

  await resumeMockExam(page, { section: 3, index: 0, stage: "run" });
  await page.getByRole("button", { name: "Start the talk" }).click();
  await expect(page.getByText(/Microphone access was declined/)).toBeVisible();
  await shot(page, "microphone-denied");
});

test("illustrated scenarios in the picture studio", async ({ page }) => {
  await page.goto("/practice");
  await page.getByRole("button", { name: "Picture this", exact: false }).click();
  const seen = new Set();

  for (const q of visualQuestions) {
    if (!seen.has(q.image)) {
      await shot(page, `scene-${q.image}`);
      seen.add(q.image);
    }

    await answer(page, q);
    await page.getByRole("button", { name: "Continue", exact: true }).click();
  }
});

test("question: live talk with Lucía", async ({ page }) => {
  await mockLiveTalk(page, {
    grade: "bad",
    items: [
      { id: "name", label: "Name", level: "correct" },
      { id: "age", label: "Age", level: "understandable" },
      { id: "country", label: "Country", level: "missing" },
    ],
    corrections: [
      {
        original: "Soy veinte años",
        corrected: "Tengo veinte años",
        explanation: "Spanish uses tener for age.",
      },
    ],
  });

  await page.addInitScript(() =>
    localStorage.setItem("paso-live-v1", JSON.stringify({ freeUsed: true, passcode: "" })),
  );

  const lesson = await openLesson(page, 3);
  const next = page.getByRole("button", { name: "Continue", exact: true });

  for (const q of lesson.questions.slice(0, 3)) {
    await answer(page, q);
    await expect(next).toBeVisible();

    // The writing review stores the passcode it used; this shot shows a learner without one.
    await page.evaluate(() =>
      localStorage.setItem("paso-live-v1", JSON.stringify({ freeUsed: true, passcode: "" })),
    );

    await next.click();
  }

  await expect(page.getByLabel("Passcode")).toHaveValue("");
  await shot(page, "question-live-passcode");
  await page.getByLabel("Passcode").fill("olé");
  await page.getByRole("button", { name: "Start the talk" }).click();
  await expect(page.getByRole("status")).toHaveText("Connecting to Lucía…");
  await examiner(page, { type: "session.started", session: { id: "live_1" } });

  await examiner(page, {
    type: "session.output_transcript.delta",
    delta: "¿Cómo te llamas?",
    start_ms: 1000,
  });

  await examiner(page, {
    type: "session.input_transcript.delta",
    delta: "Me llamo Ana.",
    start_ms: 2000,
  });

  await examiner(page, {
    type: "session.output_transcript.delta",
    delta: "¿Cuántos años tienes?",
    start_ms: 3000,
  });

  await examiner(page, {
    type: "session.input_transcript.delta",
    delta: "Soy veinte años.",
    start_ms: 4000,
  });

  await expect(page.getByRole("status")).toHaveText("Live");
  await shot(page, "question-live-talk");
  await examiner(page, { type: "session.closed", reason: "close_requested" });
  await expect(page.getByRole("heading", { name: "Not yet. Talk again to pass." })).toBeVisible();
  await shot(page, "question-live-result");
  await page.getByText("Transcript", { exact: true }).click();
  await shot(page, "question-live-transcript");
});
