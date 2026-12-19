import { useId } from "react";
import { FieldNote } from "../../design-system/FieldNote";
import { Icon } from "../../design-system/Icon";
import { Notice } from "../../design-system/Notice";
import type { Grade, Question, WritingReview } from "../../data/types";
import { Button } from "../ui/button";
import { PasscodeField } from "../writing-review/PasscodeField";
import { problemOf, retryable, type ReviewResult } from "../writing-review/requestReview";
import { useWritingReviews } from "../writing-review/useWritingReviews";
import { WritingFeedback } from "../writing-review/WritingFeedback";
import { QuestionFooter } from "./QuestionFooter";

const BOX = "mt-5 flex flex-col gap-3.5 rounded-lg border px-5 py-4 max-md:p-3.5";

// Icon and text carry the result, so it does not depend on colour.
const FLAGS = {
  perfect: {
    label: "Passed",
    icon: "check",
    border: "border-success/20",
    badge: "bg-success-subtle text-success",
  },
  good: {
    label: "Partly passed",
    icon: "repeat",
    border: "border-border",
    badge: "bg-muted text-foreground",
  },
  bad: {
    label: "Not passed yet",
    icon: "x",
    border: "border-destructive/20",
    badge: "bg-destructive-subtle text-destructive",
  },
};

// A passed review whose every correction changes only accents or ¿ ? (ADR 0011).
const notedReview = (review: WritingReview, grade: Grade) =>
  grade === "perfect" &&
  review.corrections.length > 0 &&
  review.corrections.every((c) => c.accentOnly);

type ResultProps = { q: Question; review: WritingReview; grade: Grade; onContinue: () => void };

const WritingResult = ({ q, review, grade, onContinue }: ResultProps) => {
  const flag = FLAGS[grade];
  // Focus moves to Continue as the result appears, so the flag describes Continue.
  const flagId = useId();

  return (
    <div className={`${BOX} bg-card ${flag.border}`}>
      <div
        id={flagId}
        role="status"
        className={`flex items-center gap-2 self-start rounded-2xl px-3 py-1.5 ${flag.badge}`}
      >
        <Icon name={flag.icon} size={18} />
        <h3 className="text-sm font-semibold tracking-tight">{flag.label}</h3>
      </div>
      <WritingFeedback review={review} minWords={q.minWords} maxWords={q.maxWords} />
      <div className="flex items-center justify-between gap-5 mt-1 max-md:flex-wrap max-md:gap-3.5">
        <small className="text-xs leading-relaxed text-muted-foreground">
          {grade === "bad" || notedReview(review, grade)
            ? "Added to your mistake review."
            : "Your practice is saved."}
        </small>
        <Button
          type="button"
          size="lg"
          className="max-md:ml-auto"
          autoFocus
          aria-describedby={flagId}
          onClick={onContinue}
        >
          Continue
          <Icon name="arrow" />
        </Button>
      </div>
    </div>
  );
};

type RequestProps = {
  needsPasscode: boolean;
  passcode: string;
  onPasscode: (passcode: string) => void;
  error?: string;
  // After an error, focus goes to the passcode field when the review cannot be asked again yet.
  focusPasscode: boolean;
  // Sends the same answer again after a problem a new passcode does not fix.
  onRetry?: () => void;
};

const WritingRequest = ({
  needsPasscode,
  passcode,
  onPasscode,
  error,
  focusPasscode,
  onRetry,
}: RequestProps) => (
  <div className={`${BOX} border-border bg-card`}>
    <FieldNote>
      Get feedback from an AI tutor on every requested point, with corrections and a revised
      version. Your answer goes to OpenRouter for the feedback. The result is saved, and a task not
      passed goes to your mistake review.
    </FieldNote>
    {needsPasscode && (
      <PasscodeField passcode={passcode} onPasscode={onPasscode} autoFocus={focusPasscode} />
    )}
    {error && (
      <Notice as="p" role="alert">
        {problemOf(error)}
      </Notice>
    )}
    {onRetry && (
      <Button
        type="button"
        variant="outline"
        size="lg"
        className="self-start max-sm:self-stretch"
        autoFocus
        onClick={onRetry}
      >
        Try again
      </Button>
    )}
  </div>
);

// A review with a grade, the only kind a practice task gets.
const gradedOf = (result?: ReviewResult) =>
  result && "review" in result && result.review.grade
    ? { review: result.review, grade: result.review.grade }
    : undefined;

const errorOf = (result?: ReviewResult) => (result && "error" in result ? result.error : undefined);

type Props = {
  q: Question;
  // The answer as it is saved: a form's fields are "Label: value" lines.
  answer: string;
  canSubmit: boolean | undefined;
  assisted: boolean;
  onLock: (locked: boolean) => void;
  // `correct` is null, with no grade, when the answer is saved without feedback.
  onEvaluated?: (
    answer: string,
    correct: boolean | null,
    assisted: boolean,
    grade?: Grade,
    noted?: boolean,
  ) => void;
  onSubmit: (answer: string, correct: boolean | null, assisted: boolean) => void;
};

// A lesson or practice writing task: the AI tutor's review is its result, recorded like a
// live talk's grade. The answer stays locked while the review loads and once it arrives.
// Without a passcode, or after a failed review, the answer can be saved ungraded instead
// (ADR 0005). A failed review keeps the answer locked, so trying again sends the same answer.
export const WritingCheck = ({
  q,
  answer,
  canSubmit,
  assisted,
  onLock,
  onEvaluated,
  onSubmit,
}: Props) => {
  const { passcode, setPasscode, needsPasscode, loading, results, check } = useWritingReviews();
  const graded = gradedOf(results[q.id]);

  const request = async () => {
    onLock(true);
    const reviewed = await check({ [q.id]: answer });

    if (!reviewed) {
      return;
    }

    const next = gradedOf(reviewed[q.id]);

    if (next) {
      onEvaluated?.(
        answer,
        next.grade !== "bad",
        assisted,
        next.grade,
        notedReview(next.review, next.grade),
      );
    } else if (!retryable(errorOf(reviewed[q.id]) ?? "")) {
      onLock(false);
    }
  };

  if (loading) {
    return (
      <div className={`${BOX} border-border bg-card`}>
        <FieldNote role="status">Checking your writing…</FieldNote>
      </div>
    );
  }

  if (graded) {
    return (
      <WritingResult
        q={q}
        {...graded}
        onContinue={() => onSubmit(answer, graded.grade !== "bad", assisted)}
      />
    );
  }

  const error = errorOf(results[q.id]);
  const failed = !!error && retryable(error);
  const ready = !!canSubmit && !!passcode.trim();

  const saveWithoutFeedback = () => {
    onEvaluated?.(answer, null, assisted);
    onSubmit(answer, null, assisted);
  };

  return (
    <>
      <WritingRequest
        needsPasscode={needsPasscode}
        passcode={passcode}
        onPasscode={setPasscode}
        error={error}
        focusPasscode={!!error && !ready}
        onRetry={failed ? request : undefined}
      />
      <QuestionFooter
        exam={false}
        productive
        kind={q.kind}
        canSubmit={ready && !failed}
        autoFocus={!!error && ready && !failed}
        onCheck={request}
        saveWithoutFeedback={
          passcode.trim() && !failed
            ? undefined
            : { enabled: !!canSubmit, onSave: saveWithoutFeedback }
        }
      />
    </>
  );
};
