"use client";

import {
  formatGrade,
  formatInput,
  parseNumber,
  type GradeItem,
  type ItemCalculation,
  type ResultStatus,
} from "@/lib/grades";
import { DuplicateIcon, TrashIcon } from "@/components/icons";

interface ItemCardProps {
  item: GradeItem;
  calculation?: ItemCalculation;
  index: number;
  max: number;
  status: ResultStatus;
  onChange: (id: string, patch: Partial<GradeItem>) => void;
  onRemove: (id: string) => void;
  onDuplicate: (id: string) => void;
  alternative?: string;
}

type Tone = "good" | "amber" | "bad";

export function ItemCard({
  item,
  calculation,
  index,
  max,
  status,
  onChange,
  onRemove,
  onDuplicate,
  alternative,
}: ItemCardProps) {
  const scoreValue = parseNumber(item.score);
  const weightValue = parseNumber(item.weight);
  const invalidScore =
    scoreValue !== null && (scoreValue < 0 || scoreValue > max);
  const invalidWeight = weightValue !== null && weightValue < 0;

  const normalizeScoreField = () => {
    const next = formatInput(item.score);
    if (next !== item.score) onChange(item.id, { score: next });
  };
  const normalizeWeightField = () => {
    const next = formatInput(item.weight);
    if (next !== item.weight) onChange(item.id, { weight: next });
  };

  const share = calculation?.share ?? 0;
  const required = calculation?.required ?? null;

  let chipText = "";
  let tone: Tone = "amber";
  if (status === "impossible" && required !== null) {
    chipText = "Não basta";
    tone = "bad";
  } else if (required !== null) {
    if (required <= 0) {
      chipText = "0 basta";
      tone = "good";
    } else {
      chipText = `Mínimo ${formatGrade(required, max)}`;
    }
  }

  const chipClass = {
    good: "bg-[var(--good-soft)] text-good",
    amber: "bg-[var(--amber-soft)] text-amber",
    bad: "bg-[var(--bad-soft)] text-bad",
  }[tone];

  return (
    <article className="card p-3 sm:p-3.5">
      <p className="text-[12px] font-medium text-ink-soft">
        Avaliação{" "}
        <span className="num text-ink-faint">
          {String(index + 1).padStart(2, "0")}
        </span>
      </p>

      <div className="mt-2 grid grid-cols-2 gap-2">
        <input
          aria-label={`Nota da avaliação ${index + 1}`}
          aria-invalid={invalidScore}
          className={`field num !min-h-10 w-full px-2 text-[13px] ${invalidScore ? "field-invalid" : ""}`}
          value={item.score}
          onChange={(event) => onChange(item.id, { score: event.target.value })}
          onBlur={normalizeScoreField}
          inputMode="decimal"
          autoComplete="off"
          placeholder="Nota"
          title={invalidScore ? `Nota entre 0 e ${formatGrade(max, max)}` : undefined}
        />
        <input
          aria-label={`Peso da avaliação ${index + 1}`}
          aria-invalid={invalidWeight}
          className={`field num !min-h-10 w-full px-2 text-[13px] ${invalidWeight ? "field-invalid" : ""}`}
          value={item.weight}
          onChange={(event) => onChange(item.id, { weight: event.target.value })}
          onBlur={normalizeWeightField}
          inputMode="decimal"
          autoComplete="off"
          placeholder="Peso"
          title={invalidWeight ? "Peso não pode ser negativo" : undefined}
        />
      </div>

      {required !== null ? (
        <div className="mt-2 flex flex-wrap items-center gap-1.5">
          <span
            className={`num rounded-md px-1.5 py-0.5 text-[11px] font-semibold ${chipClass}`}
          >
            {chipText}
          </span>
          {alternative ? (
            <span className="num rounded-md bg-[var(--paper-deep)] px-1.5 py-0.5 text-[11px] text-ink-soft">
              {alternative}
            </span>
          ) : null}
        </div>
      ) : null}

      <div className="mt-2 flex min-h-6 items-center justify-between gap-2 border-t border-line pt-1.5">
        <span className="num text-[11px] text-ink-faint">
          {formatGrade(share * 100, 100)}%
        </span>
        <div className="flex shrink-0 items-center gap-0.5">
          <button
            type="button"
            className="icon-btn !h-7 !w-7"
            aria-label={`Duplicar avaliação ${index + 1}`}
            title="Duplicar"
            onClick={() => onDuplicate(item.id)}
          >
            <DuplicateIcon className="h-4 w-4" />
          </button>
          <button
            type="button"
            className="icon-btn icon-btn-danger !h-7 !w-7"
            aria-label={`Remover avaliação ${index + 1}`}
            title="Remover"
            onClick={() => onRemove(item.id)}
          >
            <TrashIcon className="h-4 w-4" />
          </button>
        </div>
      </div>
    </article>
  );
}
