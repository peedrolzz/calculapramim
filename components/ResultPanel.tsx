"use client";

import {
  formatGrade,
  formatInput,
  formatShortfall,
  type Calculation,
  type Scale,
} from "@/lib/grades";
import { CopyIcon } from "@/components/icons";
import { ThemeToggle } from "@/components/ThemeToggle";

interface ResultPanelProps {
  calc: Calculation;
  target: string;
  onTargetChange: (value: string) => void;
  onScaleChange: (scale: Scale) => void;
  onCopy: () => void;
}

function Progress({
  earned,
  target,
  max,
}: {
  earned: number;
  target: number;
  max: number;
}) {
  const clampPercent = (value: number) =>
    Math.min(100, Math.max(0, value));
  const filled = clampPercent((earned / max) * 100);
  const cutoff = clampPercent((target / max) * 100);

  return (
    <div
      className="relative h-2 rounded-full bg-[var(--paper-deep)]"
      aria-hidden="true"
    >
      <div
        className="ruler-fill absolute inset-y-0 left-0 w-full origin-left rounded-full bg-accent"
        style={{ transform: `scaleX(${filled / 100})` }}
      />
      <div
        className="absolute -top-1 h-4 w-0.5 -translate-x-1/2 rounded-full bg-ink-soft ring-2 ring-[var(--card)]"
        data-cutoff="true"
        style={{ left: `${cutoff}%` }}
      />
    </div>
  );
}

function Row({
  label,
  value,
  detail,
}: {
  label: string;
  value: string;
  detail?: string;
}) {
  return (
    <div className="flex items-center justify-between gap-3 px-4 py-2.5">
      <dt className="min-w-0 text-xs text-ink-soft">
        {label}
        {detail ? (
          <span className="mt-0.5 block text-[11px] text-ink-faint">{detail}</span>
        ) : null}
      </dt>
      <dd className="num shrink-0 text-sm font-semibold text-ink">{value}</dd>
    </div>
  );
}

export function ResultPanel({
  calc,
  target,
  onTargetChange,
  onScaleChange,
  onCopy,
}: ResultPanelProps) {
  const pending = calc.pending;
  const next = pending[0] ?? null;
  const needsScore = calc.status === "needs-score";
  const missing = Math.max(0, calc.neededPoints);

  const summary =
    calc.status === "empty"
      ? "Adicione notas para começar"
      : calc.status === "no-weight"
        ? "Defina os pesos das avaliações"
        : calc.status === "secured"
          ? "Meta batida"
          : calc.status === "impossible"
            ? "Meta inalcançável com as notas restantes"
            : calc.status === "missed"
              ? formatShortfall(missing, calc.max, true)
              : `${formatShortfall(missing, calc.max)} para a meta`;

  const tone =
    calc.status === "secured"
      ? "text-good"
      : calc.status === "impossible" || calc.status === "missed"
        ? "text-bad"
        : "text-ink";

  return (
    <aside className="card overflow-hidden">
      <div className="flex items-center justify-between gap-2 border-b border-line px-4 py-2.5">
        <div className="flex items-center gap-2">
          <label className="text-xs text-ink-soft" htmlFor="target">
            Meta
          </label>
          <input
            id="target"
            className="field num !min-h-8 w-[68px] px-2 text-sm"
            value={target}
            onChange={(event) => onTargetChange(event.target.value)}
            onBlur={() => {
              const next = formatInput(target);
              if (next !== target) onTargetChange(next);
            }}
            inputMode="decimal"
            aria-label="Nota desejada"
          />
        </div>

        <div className="flex items-center gap-1">
          <div
            className="flex rounded-lg bg-[var(--paper-deep)] p-0.5"
            role="group"
            aria-label="Escala das notas"
          >
            <button
              type="button"
              className="segment !min-h-7 !px-2"
              aria-label="Escala de 0 a 10"
              aria-pressed={calc.max === 10}
              onClick={() => onScaleChange(10)}
            >
              10
            </button>
            <button
              type="button"
              className="segment !min-h-7 !px-2"
              aria-label="Escala de 0 a 100"
              aria-pressed={calc.max === 100}
              onClick={() => onScaleChange(100)}
            >
              100
            </button>
          </div>
          <ThemeToggle />
          <button
            type="button"
            className="icon-btn !h-8 !w-8"
            aria-label="Copiar resumo"
            title="Copiar resumo"
            onClick={onCopy}
          >
            <CopyIcon className="h-4 w-4" />
          </button>
        </div>
      </div>

      <div className="flex flex-col gap-3 p-4">
        <div
          className="rounded-xl border border-line px-4 py-4"
          role="status"
          aria-live="polite"
        >
          <p className="text-[10px] font-semibold uppercase tracking-wider text-ink-faint">
            Já tenho
          </p>
          <div className="mt-1 flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
            <span
              className={`num text-[52px] font-semibold leading-none tracking-tight sm:text-[58px] ${tone}`}
            >
              {formatGrade(calc.earned, calc.max)}
            </span>
            <span className="text-xs text-ink-soft">
              pontos de {formatGrade(calc.target, calc.max)}
            </span>
          </div>
          <div className="mt-3">
            <Progress
              earned={calc.earned}
              target={calc.target}
              max={calc.max}
            />
          </div>
          <p className={`mt-2 text-xs ${tone}`}>{summary}</p>
        </div>

        <dl className="divide-y divide-line rounded-xl border border-line">
          {needsScore && next ? (
            <Row
              label="Mínimo na próxima"
              value={formatGrade(calc.headlineValue, calc.max)}
              detail={`${next.name} · ${formatGrade(next.share * 100, 100)}% do total`}
            />
          ) : null}
          {needsScore && pending.length > 1 ? (
            <Row
              label={`Ou média nas ${pending.length} próximas`}
              value={formatGrade(calc.neededPendingAverage ?? 0, calc.max)}
            />
          ) : null}
          <Row
            label="Média das notas"
            value={
              calc.currentAverage === null
                ? "Sem notas"
                : formatGrade(calc.currentAverage, calc.max)
            }
          />
          <Row label="Teto possível" value={formatGrade(calc.ceiling, calc.max)} />
        </dl>
      </div>
    </aside>
  );
}
