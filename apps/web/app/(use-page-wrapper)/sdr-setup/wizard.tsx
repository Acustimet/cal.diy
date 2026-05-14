"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

type Step = "name" | "creating" | "done";

export default function SdrSetupWizard() {
  const router = useRouter();
  const [step, setStep] = useState<Step>("name");
  const [teamName, setTeamName] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [teamSlug, setTeamSlug] = useState<string | null>(null);
  const [teamId, setTeamId] = useState<number | null>(null);

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    if (!teamName.trim()) return;

    setStep("creating");
    setError(null);

    try {
      const res = await fetch("/api/teams/create", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: teamName.trim() }),
      });

      const data = await res.json();
      if (!res.ok) {
        setError(data.error ?? "Something went wrong");
        setStep("name");
        return;
      }

      setTeamSlug(data.slug);
      setTeamId(data.teamId);
      setStep("done");
    } catch {
      setError("Network error — please try again");
      setStep("name");
    }
  }

  function goToEventTypes() {
    if (!teamId) return;
    router.push(
      `/event-types?new=1&teamId=${teamId}&schedulingType=ROUND_ROBIN&title=Discovery+Call&length=30&slug=discovery-call`
    );
  }

  const baseUrl = typeof window !== "undefined" ? window.location.origin : "";
  const teamBookingUrl = teamSlug ? `${baseUrl}/team/${teamSlug}/discovery-call` : "";

  return (
    <div className="mx-auto max-w-lg px-4 py-16">
      <div className="mb-8 text-center">
        <h1 className="text-2xl font-bold text-gray-900">Set up your SDR team</h1>
        <p className="mt-2 text-sm text-gray-500">
          Create a round-robin Discovery Call link in 2 steps.
        </p>
      </div>

      {step === "name" && (
        <form onSubmit={handleCreate} className="space-y-6 rounded-xl border border-gray-200 bg-white p-8 shadow-sm">
          <div className="space-y-1">
            <div className="flex items-center gap-2 text-sm font-medium text-gray-700">
              <span className="flex h-6 w-6 items-center justify-center rounded-full bg-gray-900 text-xs text-white">1</span>
              Name your SDR team
            </div>
            <input
              type="text"
              required
              value={teamName}
              onChange={(e) => setTeamName(e.target.value)}
              placeholder="e.g. Acme Sales"
              className="mt-2 w-full rounded-lg border border-gray-300 px-3 py-2 text-sm shadow-sm focus:border-gray-900 focus:outline-none focus:ring-1 focus:ring-gray-900"
              autoFocus
            />
          </div>

          <div className="rounded-lg bg-gray-50 p-4 text-sm text-gray-600">
            <div className="flex items-center gap-2 font-medium text-gray-700">
              <span className="flex h-6 w-6 items-center justify-center rounded-full bg-gray-200 text-xs">2</span>
              Create your round-robin event type
            </div>
            <p className="mt-1 pl-8">We&#39;ll pre-fill a 30-min Discovery Call with round-robin routing. You can add teammates after.</p>
          </div>

          {error && (
            <p className="rounded-lg bg-red-50 p-3 text-sm text-red-600">{error}</p>
          )}

          <button
            type="submit"
            className="w-full rounded-lg bg-gray-900 px-4 py-2.5 text-sm font-semibold text-white hover:bg-gray-700 disabled:opacity-50"
          >
            Create team →
          </button>
        </form>
      )}

      {step === "creating" && (
        <div className="flex flex-col items-center gap-4 py-12 text-gray-500">
          <div className="h-8 w-8 animate-spin rounded-full border-2 border-gray-300 border-t-gray-900" />
          <p className="text-sm">Creating your team…</p>
        </div>
      )}

      {step === "done" && (
        <div className="space-y-6 rounded-xl border border-gray-200 bg-white p-8 shadow-sm">
          <div className="flex h-10 w-10 items-center justify-center rounded-full bg-green-100">
            <svg className="h-5 w-5 text-green-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
            </svg>
          </div>

          <div>
            <h2 className="text-lg font-semibold text-gray-900">Team &#34;{teamName}&#34; created</h2>
            <p className="mt-1 text-sm text-gray-500">
              Now create your round-robin Discovery Call event type. We&#39;ve pre-filled everything — just add your teammates.
            </p>
          </div>

          <button
            onClick={goToEventTypes}
            className="w-full rounded-lg bg-gray-900 px-4 py-2.5 text-sm font-semibold text-white hover:bg-gray-700"
          >
            Create Discovery Call event →
          </button>

          <div className="rounded-lg bg-gray-50 p-4">
            <p className="text-xs font-medium uppercase tracking-wide text-gray-400">Your future booking link</p>
            <p className="mt-1 break-all font-mono text-xs text-gray-600">{teamBookingUrl}</p>
            <p className="mt-1 text-xs text-gray-400">Live after you save the event type.</p>
          </div>
        </div>
      )}
    </div>
  );
}
