export type Scale = 10 | 100;

export interface GradeItem {
  id: string;
  weight: string;
  score: string;
}

export interface CalculatorState {
  items: GradeItem[];
  target: string;
  scale: Scale;
}

export interface ItemCalculation {
  id: string;
  name: string;
  weightPct: number;
  share: number;
  score: number | null;
  graded: boolean;
  contribution: number;
  required: number | null;
}

export type ResultStatus =
  | "empty"
  | "no-weight"
  | "secured"
  | "missed"
  | "impossible"
  | "needs-score";

export interface Calculation {
  status: ResultStatus;
  max: number;
  target: number;
  items: ItemCalculation[];
  pending: ItemCalculation[];
  totalWeight: number;
  gradedShare: number;
  pendingShare: number;
  earned: number;
  currentAverage: number | null;
  neededPoints: number;
  neededPendingAverage: number | null;
  nextMin: number | null;
  ceiling: number;
  headlineValue: number;
  headlineLabel: string;
}

const EPS = 1e-9;

export const EXAMPLE_STATE: CalculatorState = {
  scale: 10,
  target: "6",
  items: [
    { id: "ex-1", weight: "0,3", score: "" },
    { id: "ex-2", weight: "0,3", score: "" },
    { id: "ex-3", weight: "0,3", score: "" },
  ],
};

export function parseNumber(raw: string): number | null {
  if (typeof raw !== "string") return null;
  const cleaned = raw.trim().replace(/\s/g, "").replace(",", ".");
  if (cleaned === "") return null;
  const value = Number(cleaned);
  return Number.isFinite(value) ? value : null;
}

export function normalizeWeight(raw: string): number {
  const value = parseNumber(raw);
  if (value === null || value < 0) return 0;
  const percent = value > 0 && value <= 1 ? value * 100 : value;
  return Math.min(100, percent);
}

export function parseScore(raw: string, max: number): number | null {
  const value = parseNumber(raw);
  if (value === null) return null;
  return clamp(value, 0, max);
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

function rawNumber(value: number): string {
  return String(Number(value.toFixed(2)));
}

export function convertScale(state: CalculatorState, scale: Scale): CalculatorState {
  if (state.scale === scale) return state;
  const factor = scale / state.scale;
  const convert = (raw: string): string => {
    const value = parseNumber(raw);
    return value === null ? raw : rawNumber(value * factor);
  };

  return {
    ...state,
    scale,
    target: convert(state.target),
    items: state.items.map((item) => ({ ...item, score: convert(item.score) })),
  };
}

function format(value: number, max: number): string {
  const fractionDigits = max === 10 ? 2 : 1;
  return new Intl.NumberFormat("pt-BR", {
    minimumFractionDigits: 0,
    maximumFractionDigits: fractionDigits,
  }).format(value);
}

export function formatGrade(value: number, max: number): string {
  return format(clamp(value, 0, max), max);
}

export function formatShortfall(value: number, max: number, past = false): string {
  const text = formatGrade(value, max);
  if (past) {
    return text === "1" ? "Faltou 1 ponto" : `Faltaram ${text} pontos`;
  }
  return text === "1" ? "Falta 1 ponto" : `Faltam ${text} pontos`;
}

export function formatInput(raw: string): string {
  const value = parseNumber(raw);
  return value === null ? raw : String(value).replace(".", ",");
}

export function calculate(state: CalculatorState): Calculation {
  const max = state.scale;
  const parsedTarget = parseNumber(state.target);
  const target = clamp(parsedTarget === null ? max * 0.6 : parsedTarget, 0, max);
  const weights = state.items.map((item) => normalizeWeight(item.weight));
  const totalWeight = weights.reduce((sum, value) => sum + value, 0);
  const shareOf = (index: number): number =>
    totalWeight > EPS ? weights[index] / totalWeight : 0;

  const baseItems: ItemCalculation[] = state.items.map((item, index) => {
    const share = shareOf(index);
    const score = parseScore(item.score, max);
    return {
      id: item.id,
      name: `Avaliação ${index + 1}`,
      weightPct: weights[index],
      share,
      score,
      graded: score !== null,
      contribution: score === null ? 0 : score * share,
      required: null,
    };
  });

  const earned = baseItems.reduce((sum, item) => sum + item.contribution, 0);
  const gradedShare = baseItems.reduce(
    (sum, item) => sum + (item.graded ? item.share : 0),
    0,
  );
  const pendingShare = baseItems.reduce(
    (sum, item) => sum + (item.graded ? 0 : item.share),
    0,
  );
  const currentAverage = gradedShare > EPS ? earned / gradedShare : null;
  const neededPoints = target - earned;
  const neededPendingAverage =
    pendingShare > EPS ? neededPoints / pendingShare : null;

  const pendingItems = baseItems.filter(
    (item) => !item.graded && item.share > EPS,
  );
  const next = pendingItems[0] ?? null;
  const nextMin =
    next === null
      ? null
      : clamp(
          (target - earned - (pendingShare - next.share) * max) / next.share,
          0,
          max,
        );
  const items = baseItems.map((item) =>
    next !== null && item.id === next.id ? { ...item, required: nextMin } : item,
  );
  const pending = items.filter((item) => !item.graded && item.share > EPS);

  const ceiling = earned + pendingShare * max;

  let status: ResultStatus;
  if (state.items.length === 0) status = "empty";
  else if (totalWeight <= EPS) status = "no-weight";
  else if (pendingShare <= EPS)
    status = earned + EPS >= target ? "secured" : "missed";
  else if (neededPoints <= EPS) status = "secured";
  else if (neededPendingAverage !== null && neededPendingAverage > max + EPS)
    status = "impossible";
  else status = "needs-score";

  let headlineLabel: string;
  let headlineValue: number;

  switch (status) {
    case "empty":
      headlineLabel = "Adicione notas";
      headlineValue = 0;
      break;
    case "no-weight":
      headlineLabel = "Defina os pesos";
      headlineValue = 0;
      break;
    case "secured":
      headlineLabel = "Meta batida";
      headlineValue = earned;
      break;
    case "missed":
      headlineLabel = "Nota final";
      headlineValue = earned;
      break;
    case "impossible":
      headlineLabel = "No máximo";
      headlineValue = ceiling;
      break;
    case "needs-score":
    default:
      headlineLabel = "Mínimo na próxima";
      headlineValue = nextMin ?? 0;
      break;
  }

  return {
    status,
    max,
    target,
    items,
    pending,
    totalWeight,
    gradedShare,
    pendingShare,
    earned,
    currentAverage,
    neededPoints,
    neededPendingAverage,
    nextMin,
    ceiling,
    headlineValue,
    headlineLabel,
  };
}

export function isCalculatorState(value: unknown): value is CalculatorState {
  if (typeof value !== "object" || value === null) return false;
  const candidate = value as Record<string, unknown>;
  if (candidate.scale !== 10 && candidate.scale !== 100) return false;
  if (typeof candidate.target !== "string") return false;
  if (!Array.isArray(candidate.items)) return false;
  return candidate.items.every((item) => {
    if (typeof item !== "object" || item === null) return false;
    const row = item as Record<string, unknown>;
    return (
      typeof row.id === "string" &&
      typeof row.weight === "string" &&
      typeof row.score === "string"
    );
  });
}
