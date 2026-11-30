"use client";

import { useActionState } from "react";
import { submitCommunityGame, type SubmitState } from "@/lib/community/actions";

type Labels = {
  fTitle: string; fDesc: string; fCat: string; fLink: string; fLinkHint: string; fCover: string; fCoverHint: string;
  fPortrait: string; fProof: string; fProofHint: string; rights: string; submit: string; success: string;
  errors: Record<NonNullable<SubmitState["error"]>, string>;
};

const input = "h-11 w-full rounded-xl border border-border bg-surface-2 px-3 text-sm outline-none focus:border-accent";

/** Formular „Spiel einreichen“ */
export function SubmitForm({ labels, categories }: { labels: Labels; categories: { key: string; label: string }[] }) {
  const [state, action, pending] = useActionState<SubmitState, FormData>(submitCommunityGame, {});
  const v = state.values;
  if (state.ok) return <p className="rounded-2xl bg-success/15 p-4 text-center font-bold text-success">🎉 {labels.success}</p>;
  return (
    <form key={JSON.stringify(v ?? {})} action={action} className="flex flex-col gap-4">
      <label className="flex flex-col gap-1.5 text-sm font-bold">
        {labels.fTitle}
        <input name="title" defaultValue={v?.title} required minLength={3} maxLength={60} className={input} />
      </label>
      <label className="flex flex-col gap-1.5 text-sm font-bold">
        {labels.fDesc}
        <textarea name="description" defaultValue={v?.description} maxLength={600} rows={3} className="w-full rounded-xl border border-border bg-surface-2 px-3 py-2 text-sm font-normal outline-none focus:border-accent" />
      </label>
      <label className="flex flex-col gap-1.5 text-sm font-bold">
        {labels.fCat}
        <select name="category" className={input} defaultValue={v?.category ?? "casual"}>
          {categories.map((c) => (
            <option key={c.key} value={c.key}>
              {c.label}
            </option>
          ))}
        </select>
      </label>
      <label className="flex flex-col gap-1.5 text-sm font-bold">
        {labels.fLink}
        <input name="embed" type="url" defaultValue={v?.embed} required placeholder="https://yourname.itch.io/your-game" className={input} />
        <span className="text-xs font-normal text-subtle">{labels.fLinkHint}</span>
      </label>
      <label className="flex flex-col gap-1.5 text-sm font-bold">
        {labels.fCover}
        <input name="cover" type="url" defaultValue={v?.cover} required placeholder="https://img.itch.zone/…" className={input} />
        <span className="text-xs font-normal text-subtle">{labels.fCoverHint}</span>
      </label>
      <label className="flex flex-col gap-1.5 text-sm font-bold">
        {labels.fProof}
        <input name="proof" type="url" defaultValue={v?.proof} className={input} />
        <span className="text-xs font-normal text-subtle">{labels.fProofHint}</span>
      </label>
      <label className="flex items-center gap-2 text-sm">
        <input type="checkbox" name="portrait" defaultChecked={v?.portrait} className="h-4 w-4 accent-[var(--color-accent)]" />
        {labels.fPortrait}
      </label>
      <label className="flex items-start gap-2 rounded-xl border-2 border-amber-400/50 bg-amber-400/10 p-3 text-sm font-semibold">
        <input type="checkbox" name="rights" required className="mt-0.5 h-4 w-4 shrink-0 accent-[var(--color-accent)]" />
        {labels.rights}
      </label>
      {state.error && (
        <p role="alert" className="text-sm font-semibold text-red-600 dark:text-red-300">
          {labels.errors[state.error]}
        </p>
      )}
      <button type="submit" disabled={pending} className="h-12 rounded-xl bg-accent text-base font-black text-white hover:bg-accent-hover disabled:opacity-60">
        {labels.submit}
      </button>
    </form>
  );
}
