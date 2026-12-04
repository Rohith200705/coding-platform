"use client";

import { useSyncExternalStore } from "react";

/**
 * Tiny global store for the full-screen loading overlay.
 *
 * Any component (pages, ConsolePanel, AI panels) can call showLoading() /
 * hideLoading() without prop-drilling, and the single <LoadingOverlay />
 * mounted in the (main) layout renders it.
 */
export interface LoadingState {
  active: boolean;
  label: string;
  /** 0-100 when known; null = indeterminate (animated bar, no percentage) */
  progress: number | null;
}

const INITIAL: LoadingState = { active: false, label: "Loading…", progress: null };

let state: LoadingState = INITIAL;
const listeners = new Set<() => void>();

function setState(patch: Partial<LoadingState>) {
  state = { ...state, ...patch };
  listeners.forEach((listener) => listener());
}

/** Show the overlay with a label. `progress` defaults to indeterminate. */
export function showLoading(label: string, progress: number | null = null): void {
  setState({ active: true, label, progress });
}

/** Update label and/or progress of the visible overlay. */
export function updateLoading(label?: string, progress?: number | null): void {
  setState({
    active: true,
    ...(label !== undefined ? { label } : {}),
    ...(progress !== undefined ? { progress } : {}),
  });
}

/** Hide the overlay. Safe to call when nothing is shown. */
export function hideLoading(): void {
  setState({ active: false, progress: null });
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

function getSnapshot(): LoadingState {
  return state;
}

function getServerSnapshot(): LoadingState {
  return INITIAL;
}

export function useLoading(): LoadingState {
  return useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);
}
