"use client";

import { useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import { ItemCard } from "@/components/ItemCard";
import { ResultPanel } from "@/components/ResultPanel";
import { CheckIcon, PlusIcon, UndoIcon } from "@/components/icons";
import {
  EXAMPLE_STATE,
  calculate,
  convertScale,
  formatGrade,
  formatShortfall,
  isCalculatorState,
  parseNumber,
  type CalculatorState,
  type GradeItem,
  type Scale,
} from "@/lib/grades";

const STORAGE_KEY = "calculapramim:v2";

type Listener = () => void;

const listeners = new Set<Listener>();
let currentState: CalculatorState = EXAMPLE_STATE;
let loaded = false;

function subscribe(listener: Listener): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

function getSnapshot(): CalculatorState {
  if (!loaded) {
    loaded = true;
    try {
      const raw = window.localStorage.getItem(STORAGE_KEY);
      const parsed: unknown = raw ? JSON.parse(raw) : null;
      if (parsed !== null && isCalculatorState(parsed)) currentState = parsed;
    } catch {
      void 0;
    }
  }
  return currentState;
}

function getServerSnapshot(): CalculatorState {
  return EXAMPLE_STATE;
}

function commit(next: CalculatorState): void {
  currentState = next;
  listeners.forEach((listener) => listener());
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
  } catch {
    void 0;
  }
}

function newId(): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return crypto.randomUUID();
  }
  return `item-${Date.now()}-${Math.random().toString(36).slice(2)}`;
}

interface ToastState {
  message: string;
  undo: boolean;
}

export function Calculator() {
  const state = useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);
  const [toast, setToast] = useState<ToastState | null>(null);
  const undoSnapshot = useRef<CalculatorState | null>(null);
  const toastTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    return () => {
      if (toastTimer.current) clearTimeout(toastTimer.current);
    };
  }, []);

  const showToast = useCallback((message: string, snapshot?: CalculatorState) => {
    if (toastTimer.current) clearTimeout(toastTimer.current);
    undoSnapshot.current = snapshot ?? null;
    setToast({ message, undo: Boolean(snapshot) });
    toastTimer.current = setTimeout(() => {
      setToast(null);
      undoSnapshot.current = null;
    }, 6500);
  }, []);

  const calc = useMemo(() => calculate(state), [state]);
  const needsScore = calc.status === "needs-score";
  const pendingCount = calc.pending.length;
  const alternative =
    needsScore && pendingCount > 1
      ? `Ou ${formatGrade(calc.neededPendingAverage ?? 0, calc.max)} nas ${pendingCount} próximas`
      : undefined;

  const updateItem = useCallback(
    (id: string, patch: Partial<GradeItem>) => {
      commit({
        ...state,
        items: state.items.map((item) =>
          item.id === id ? { ...item, ...patch } : item,
        ),
      });
    },
    [state],
  );

  const addItem = useCallback(() => {
    const reusableWeight = state.items.find(
      (item) => parseNumber(item.weight) !== null,
    );
    const item: GradeItem = {
      id: newId(),
      weight: reusableWeight?.weight ?? "30",
      score: "",
    };
    commit({ ...state, items: [...state.items, item] });
  }, [state]);

  const duplicateItem = useCallback(
    (id: string) => {
      const original = state.items.find((item) => item.id === id);
      if (!original) return;
      commit({
        ...state,
        items: [...state.items, { ...original, id: newId() }],
      });
      showToast("Duplicado", state);
    },
    [state, showToast],
  );

  const removeItem = useCallback(
    (id: string) => {
      commit({ ...state, items: state.items.filter((item) => item.id !== id) });
      showToast("Removido", state);
    },
    [state, showToast],
  );

  const clearItems = useCallback(() => {
    if (state.items.length === 0) return;
    commit({ ...state, items: [] });
    showToast("Limpado", state);
  }, [state, showToast]);

  const loadExample = useCallback(() => {
    commit(EXAMPLE_STATE);
    showToast("Exemplo carregado", state);
  }, [state, showToast]);

  const undo = useCallback(() => {
    const snapshot = undoSnapshot.current;
    if (!snapshot) return;
    commit(snapshot);
    undoSnapshot.current = null;
    setToast(null);
  }, []);

  const copySummary = useCallback(async () => {
    const placeholder = calc.status === "empty" || calc.status === "no-weight";
    const lines = [
      `Meta: ${formatGrade(calc.target, calc.max)}`,
      ...(placeholder
        ? []
        : [
            `Já tenho: ${formatGrade(calc.earned, calc.max)} pontos de ${formatGrade(calc.target, calc.max)}`,
            calc.status === "secured"
              ? "Meta batida"
              : calc.status === "impossible"
                ? "Meta inalcançável com as notas restantes"
                : formatShortfall(
                    Math.max(0, calc.neededPoints),
                    calc.max,
                    calc.status === "missed",
                  ),
          ]),
      `${calc.headlineLabel}: ${formatGrade(calc.headlineValue, calc.max)}`,
      ...(needsScore && pendingCount > 1
        ? [
            `Ou média nas ${pendingCount} próximas: ${formatGrade(calc.neededPendingAverage ?? 0, calc.max)}`,
          ]
        : []),
      `Média das notas: ${calc.currentAverage === null ? "Sem notas" : formatGrade(calc.currentAverage, calc.max)}`,
      `Teto possível: ${formatGrade(calc.ceiling, calc.max)}`,
      ...(needsScore || calc.status === "impossible"
        ? calc.items
            .filter((item) => item.required !== null)
            .map((item) => {
              const needed =
                calc.status === "impossible"
                  ? "Não basta"
                  : (item.required as number) <= 0
                    ? "0 basta"
                    : formatGrade(item.required as number, calc.max);
              return `${item.name}: ${needed}`;
            })
        : []),
    ];
    const text = lines.join("\n");

    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(text);
      } else {
        const textarea = document.createElement("textarea");
        textarea.value = text;
        textarea.style.position = "fixed";
        textarea.style.opacity = "0";
        document.body.appendChild(textarea);
        textarea.select();
        document.execCommand("copy");
        textarea.remove();
      }
      showToast("Copiado");
    } catch {
      showToast("Não foi possível copiar");
    }
  }, [calc, needsScore, pendingCount, showToast]);

  return (
    <div className="mx-auto w-full max-w-5xl px-4 pb-10 pt-6 sm:px-6 sm:pt-8">
      <div className="grid items-start gap-4 lg:grid-cols-[minmax(0,1.05fr)_minmax(0,1fr)] lg:gap-5">
        <section
          aria-label="Resultado do cálculo"
          className="order-1 lg:sticky lg:top-6 lg:order-2"
        >
          <ResultPanel
            calc={calc}
            target={state.target}
            onTargetChange={(target) => commit({ ...state, target })}
            onScaleChange={(scale: Scale) => commit(convertScale(state, scale))}
            onCopy={copySummary}
          />
        </section>

        <section aria-labelledby="items-title" className="order-2 lg:order-1">
          <div className="mb-2.5 flex items-center justify-between gap-2">
            <h2 id="items-title" className="ml-1 text-sm font-semibold">
              Avaliações
            </h2>
            <div className="flex gap-1">
              <button
                type="button"
                className="btn btn-quiet !min-h-8 px-2 text-[11px]"
                onClick={loadExample}
              >
                Exemplo
              </button>
              <button
                type="button"
                className="btn btn-quiet !min-h-8 px-2 text-[11px]"
                onClick={clearItems}
                disabled={state.items.length === 0}
              >
                Limpar
              </button>
            </div>
          </div>

          <button
            type="button"
            className="btn btn-secondary mb-3 w-full"
            onClick={addItem}
          >
            <PlusIcon className="h-4 w-4" />
            Adicionar avaliação
          </button>

          {state.items.length === 0 ? (
            <div className="card border-dashed px-4 py-9 text-center">
              <p className="text-sm text-ink-soft">Nada por aqui ainda.</p>
              <button
                type="button"
                className="btn btn-primary mt-3"
                onClick={loadExample}
              >
                Carregar exemplo
              </button>
            </div>
          ) : (
            <div className="flex flex-col gap-2.5">
              {state.items.map((item, index) => (
                <ItemCard
                  key={item.id}
                  item={item}
                  index={index}
                  max={state.scale}
                  calculation={calc.items[index]}
                  status={calc.status}
                  onChange={updateItem}
                  onRemove={removeItem}
                  onDuplicate={duplicateItem}
                  alternative={alternative}
                />
              ))}
            </div>
          )}
        </section>
      </div>

      {toast ? (
        <div
          role="status"
          aria-live="polite"
          className="toast fixed inset-x-4 bottom-4 z-50 mx-auto flex max-w-sm items-center gap-3 rounded-xl border border-line bg-card px-4 py-3 shadow-[0_12px_36px_rgba(28,36,51,.16)]"
        >
          <CheckIcon className="h-4 w-4 shrink-0 text-good" />
          <span className="flex-1 text-[13px]">{toast.message}</span>
          {toast.undo ? (
            <button
              type="button"
              className="btn btn-quiet !min-h-8 gap-1.5 px-2 text-xs"
              onClick={undo}
            >
              <UndoIcon className="h-4 w-4" />
              Desfazer
            </button>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}
