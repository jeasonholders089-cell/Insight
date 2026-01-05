/**
 * Table Printer Utilities
 * Helper functions for displaying tables in CLI
 */

import Table from 'cli-table3';
import chalk from 'chalk';

/**
 * Table configuration options
 */
export interface TableOptions {
  head?: string[];
  colWidths?: number[];
  rows?: Array<any[]>;
  style?: any;
}

/**
 * Create and display a formatted table
 * @param options - Table options
 */
export function printTable(options: TableOptions): void {
  const table = new Table({
    head: options.head || [],
    colWidths: options.colWidths,
    style: {
      head: [],
      border: [],
      ...options.style,
    },
  });

  if (options.rows) {
    options.rows.forEach(row => table.push(row));
  }

  console.log(table.toString());
}

/**
 * Create a task list table
 * @param tasks - Array of task objects
 */
export function printTaskList(tasks: Array<{
  id: string;
  name: string;
  type: string;
  status: string;
  createdAt: Date;
  completedAt?: Date | null;
}>): void {
  const table = new Table({
    head: [
      chalk.gray('ID'),
      chalk.gray('Name'),
      chalk.gray('Type'),
      chalk.gray('Status'),
      chalk.gray('Created'),
      chalk.gray('Duration'),
    ],
    colWidths: [10, 25, 12, 12, 20, 12],
    style: { head: [], border: [] },
  });

  tasks.forEach(task => {
    const statusColor =
      task.status === 'completed' ? chalk.green :
      task.status === 'running' ? chalk.yellow :
      task.status === 'failed' ? chalk.red :
      chalk.gray;

    let duration = '-';
    if (task.completedAt) {
      const mins = Math.round((task.completedAt.getTime() - task.createdAt.getTime()) / 60000);
      duration = mins > 0 ? `${mins}m` : '<1m';
    }

    table.push([
      task.id.substring(0, 8),
      task.name.substring(0, 23),
      task.type,
      statusColor(task.status),
      task.createdAt.toISOString().split('T')[0],
      duration,
    ]);
  });

  console.log(table.toString());
}

/**
 * Create a keyword table
 * @param keywords - Array of keyword objects
 */
export function printKeywordTable(keywords: Array<{
  word: string;
  frequency: number;
  weight: number;
  contexts?: string[];
}>): void {
  const table = new Table({
    head: [
      chalk.gray('#'),
      chalk.gray('Keyword'),
      chalk.gray('Frequency'),
      chalk.gray('Weight'),
      chalk.gray('Context'),
    ],
    colWidths: [5, 25, 12, 12, 50],
    style: { head: [], border: [] },
  });

  keywords.forEach((kw, i) => {
    const context = kw.contexts && kw.contexts.length > 0
      ? kw.contexts[0].substring(0, 47) + '...'
      : '-';

    table.push([
      (i + 1).toString(),
      kw.word.substring(0, 23),
      kw.frequency.toString(),
      kw.weight.toFixed(2),
      chalk.gray(context),
    ]);
  });

  console.log(table.toString());
}

/**
 * Create a pain point table
 * @param painPoints - Array of pain point objects
 */
export function printPainPointTable(painPoints: Array<{
  category: string;
  severity: string;
  description: string;
  mentions: number;
}>): void {
  const table = new Table({
    head: [
      chalk.gray('#'),
      chalk.gray('Category'),
      chalk.gray('Severity'),
      chalk.gray('Mentions'),
      chalk.gray('Description'),
    ],
    colWidths: [5, 15, 12, 12, 60],
    style: { head: [], border: [] },
  });

  painPoints.forEach((pp, i) => {
    const severityColor =
      pp.severity === 'high' ? chalk.red :
      pp.severity === 'medium' ? chalk.yellow :
      chalk.gray;

    table.push([
      (i + 1).toString(),
      pp.category,
      severityColor(pp.severity.toUpperCase()),
      pp.mentions.toString(),
      chalk.gray(pp.description.substring(0, 57)),
    ]);
  });

  console.log(table.toString());
}

/**
 * Create a simple key-value table
 * @param data - Object with key-value pairs
 */
export function printKeyValueTable(data: Record<string, string | number>): void {
  const table = new Table({
    colWidths: [25, 50],
    style: { head: [], border: [] },
  });

  for (const [key, value] of Object.entries(data)) {
    table.push([chalk.gray(key + ':'), value.toString()]);
  }

  console.log(table.toString());
}
