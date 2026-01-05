/**
 * Progress Bar Utilities
 * Helper functions for displaying progress in CLI
 */

import ora, { Ora } from 'ora';
import chalk from 'chalk';

/**
 * Progress state
 */
interface ProgressState {
  spinner: Ora;
  current: number;
  total: number;
  startTime: number;
}

/**
 * Progress manager
 */
export class ProgressManager {
  private states: Map<string, ProgressState> = new Map();

  /**
   * Start a new progress tracker
   * @param id - Unique identifier for this progress
   * @param text - Initial text to display
   * @param total - Total items to process
   * @returns Progress state
   */
  start(id: string, text: string, total: number = 0): ProgressState {
    const state: ProgressState = {
      spinner: ora(text).start(),
      current: 0,
      total,
      startTime: Date.now(),
    };

    this.states.set(id, state);
    return state;
  }

  /**
   * Update progress
   * @param id - Progress identifier
   * @param current - Current progress value
   * @param text - Optional text update
   */
  update(id: string, current: number, text?: string): void {
    const state = this.states.get(id);
    if (!state) return;

    state.current = current;

    let displayText = text || state.spinner.text;

    if (state.total > 0) {
      const pct = Math.round((current / state.total) * 100);
      displayText += chalk.gray(` (${current}/${state.total} - ${pct}%)`);
    }

    state.spinner.text = displayText;
  }

  /**
   * Increment progress by 1
   * @param id - Progress identifier
   * @param text - Optional text update
   */
  increment(id: string, text?: string): void {
    const state = this.states.get(id);
    if (!state) return;

    this.update(id, state.current + 1, text);
  }

  /**
   * Complete progress
   * @param id - Progress identifier
   * @param text - Success text
   */
  succeed(id: string, text?: string): void {
    const state = this.states.get(id);
    if (!state) return;

    const elapsed = ((Date.now() - state.startTime) / 1000).toFixed(1);

    if (text) {
      state.spinner.succeed(chalk.green(`${text} (${elapsed}s)`));
    } else {
      state.spinner.succeed();
    }

    this.states.delete(id);
  }

  /**
   * Fail progress
   * @param id - Progress identifier
   * @param text - Failure text
   */
  fail(id: string, text?: string): void {
    const state = this.states.get(id);
    if (!state) return;

    if (text) {
      state.spinner.fail(chalk.red(text));
    } else {
      state.spinner.fail();
    }

    this.states.delete(id);
  }

  /**
   * Get progress info
   * @param id - Progress identifier
   * @returns Progress state or undefined
   */
  get(id: string): ProgressState | undefined {
    return this.states.get(id);
  }
}

/**
 * Global progress manager instance
 */
export const progress = new ProgressManager();
