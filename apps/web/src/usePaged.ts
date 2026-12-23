import { useCallback, useEffect, useRef, useState } from "react";
import { api, errorMessage } from "./api";

export interface PagedResult<T> {
  items: T[];
  loading: boolean;
  loadingMore: boolean;
  error: string | null;
  hasMore: boolean;
  reload: () => void;
  loadMore: () => void;
}

/** O servidor aceita no máximo 50 por página em todas as listas paginadas. */
export const PAGE_SIZE = 50;

const pageUrl = (path: string, size: number, offset: number) =>
  `${path}${path.includes("?") ? "&" : "?"}limit=${size}&offset=${offset}`;

/**
 * Lista paginada: carrega a primeira página e acrescenta as seguintes com "Carregar mais".
 * Ao mudar o filtro, recomeça da primeira página; respostas antigas são descartadas.
 */
export function usePaged<D, T>(path: string, select: (data: D) => T[], pageSize = PAGE_SIZE): PagedResult<T> {
  const [items, setItems] = useState<T[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [hasMore, setHasMore] = useState(false);
  const [tick, setTick] = useState(0);
  const generation = useRef(0);

  useEffect(() => {
    const current = generation.current + 1;
    generation.current = current;
    const controller = new AbortController();
    setItems([]);
    setLoading(true);
    setLoadingMore(false);
    setError(null);
    setHasMore(false);
    api<D>(pageUrl(path, pageSize, 0), { signal: controller.signal }).then(
      (data) => {
        if (current !== generation.current) return;
        const list = select(data);
        setItems(list);
        setHasMore(list.length === pageSize);
        setLoading(false);
      },
      (cause: unknown) => {
        if (controller.signal.aborted || current !== generation.current) return;
        setError(errorMessage(cause));
        setLoading(false);
      },
    );
    return () => controller.abort();
  }, [path, pageSize, select, tick]);

  const reload = useCallback(() => setTick((value) => value + 1), []);

  const loadMore = useCallback(() => {
    if (loading || loadingMore || !hasMore) return;
    const current = generation.current;
    setLoadingMore(true);
    setError(null);
    api<D>(pageUrl(path, pageSize, items.length)).then(
      (data) => {
        if (current !== generation.current) return;
        const list = select(data);
        setItems((previous) => [...previous, ...list]);
        setHasMore(list.length === pageSize);
        setLoadingMore(false);
      },
      (cause: unknown) => {
        if (current !== generation.current) return;
        setError(errorMessage(cause));
        setLoadingMore(false);
      },
    );
  }, [hasMore, items.length, loading, loadingMore, pageSize, path, select]);

  return { items, loading, loadingMore, error, hasMore, reload, loadMore };
}
