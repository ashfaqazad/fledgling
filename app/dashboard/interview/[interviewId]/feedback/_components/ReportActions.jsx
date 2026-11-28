"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { LoaderCircle, Printer, RotateCcw, Shuffle } from "lucide-react";

import { newQuestions, retakeInterview } from "@/actions/interview";
import { startNavigationProgress } from "@/components/site/NavigationProgress";
import { Button } from "@/components/ui/button";
import { toastActionError } from "@/lib/action-error";

/** Opens the print dialog with every section expanded ("Save as PDF" works too). */
export function PrintButton() {
  const print = () => {
    document.querySelectorAll("details").forEach((details) => {
      details.open = true;
    });
    window.print();
  };

  return (
    <Button type="button" variant="glass" onClick={print}>
      <Printer /> Save as PDF
    </Button>
  );
}

/** Starts a new attempt with the same questions, to try to beat the score. */
export function RetakeButton({ mockId }) {
  const router = useRouter();
  const [pending, setPending] = useState(false);

  const retake = async () => {
    setPending(true);
    try {
      const result = await retakeInterview(mockId);
      if (result?.success) {
        startNavigationProgress();
        router.push(`/dashboard/interview/${result.mockId}`);
        return;
      }
      toast.error(result?.error ?? "Could not start a new attempt.");
    } catch (error) {
      toastActionError(error, "Could not start a new attempt. Please try again.");
    }
    setPending(false);
  };

  return (
    <Button type="button" variant="glass" onClick={retake} disabled={pending} title="The same questions again, to beat your score">
      {pending ? <LoaderCircle className="animate-spin" /> : <RotateCcw />} Practice again
    </Button>
  );
}

/**
 * A new interview with the same settings and a fresh set of questions that
 * avoids the ones already practiced. A resume is never stored, so for a
 * resume-based interview the new questions can't use it.
 */
export function NewQuestionsButton({ mockId, resumeUsed = false }) {
  const router = useRouter();
  const [pending, setPending] = useState(false);

  const create = async () => {
    setPending(true);
    try {
      const result = await newQuestions(mockId);
      if (result?.success) {
        toast.success(
          resumeUsed ? "New questions are ready. Your resume isn't stored, so these aren't based on it." : "New questions are ready."
        );
        startNavigationProgress();
        router.push(`/dashboard/interview/${result.mockId}`);
        return; // keep the loading state until the next page loads
      }
      toast.error(result?.error ?? "Could not write new questions.");
    } catch (error) {
      toastActionError(error, "Could not write new questions. Please try again.");
    }
    setPending(false);
  };

  return (
    <Button type="button" variant="glass" onClick={create} disabled={pending} title="Same role and settings, a fresh set of questions">
      {pending ? (
        <>
          <LoaderCircle className="animate-spin" /> Writing new questions…
        </>
      ) : (
        <>
          <Shuffle /> New questions
        </>
      )}
    </Button>
  );
}
