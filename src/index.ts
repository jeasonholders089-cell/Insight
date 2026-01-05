#!/usr/bin/env node
/**
 * Insight - Reddit User Needs Analysis System
 * Main CLI entry point
 */

import { Command } from 'commander';
import chalk from 'chalk';
import { config } from './config/env';
import { logger } from './config/logger';
import { createInitCommand } from './cli/commands/init';
import { createCollectCommand } from './cli/commands/collect';
import { createAnalyzeCommand } from './cli/commands/analyze';

/**
 * Main program
 */
async function main() {
  // Create CLI program
  const program = new Command();

  program
    .name('insight')
    .description('Reddit User Needs Analysis System - Analyze Reddit discussions for product insights')
    .version('1.0.0')
    .option('-v, --verbose', 'Enable verbose logging')
    .option('-q, --quiet', 'Suppress non-error output')
    .hook('preAction', (thisCommand) => {
      // Handle logging options
      const options = thisCommand.opts();

      if (options.verbose) {
        logger.level = 'debug';
      } else if (options.quiet) {
        logger.level = 'error';
      }
    });

  // Add commands
  program.addCommand(createInitCommand());
  program.addCommand(createCollectCommand());
  program.addCommand(createAnalyzeCommand());

  // Task management commands (placeholder for future)
  program
    .command('tasks')
    .description('List all tasks')
    .option('-t, --type <type>', 'Filter by task type')
    .option('-s, --status <status>', 'Filter by status')
    .option('-l, --limit <number>', 'Maximum number of tasks', '20')
    .action(async (options) => {
      try {
        const { getDatabase } = await import('./core/storage/database');
        const { printTaskList } = await import('./cli/utils/table-printer');

        const db = await getDatabase();
        const tasks = db.getTasks({
          type: options.type,
          status: options.status,
          limit: parseInt(options.limit) || 20,
        });

        if (tasks.length === 0) {
          console.log(chalk.yellow('No tasks found.'));
          return;
        }

        console.log();
        console.log(chalk.bold('Tasks:'));
        console.log();
        printTaskList(tasks);
        console.log();
      } catch (error) {
        console.error(chalk.red('Error:'), (error as Error).message);
        process.exit(1);
      }
    });

  // Stats command
  program
    .command('stats')
    .description('Show database statistics')
    .action(async () => {
      try {
        const { getDatabase } = await import('./core/storage/database');
        const { printKeyValueTable } = await import('./cli/utils/table-printer');

        const db = await getDatabase();
        const stats = db.getStats();

        console.log();
        console.log(chalk.bold('Database Statistics:'));
        console.log();
        printKeyValueTable({
          'Total Tasks': stats.totalTasks,
          'Total Posts': stats.totalPosts,
          'Total Comments': stats.totalComments,
          'Total Analyses': stats.totalAnalyses,
          'Storage Size': formatBytes(stats.storageSize),
        });
        console.log();
      } catch (error) {
        console.error(chalk.red('Error:'), (error as Error).message);
        process.exit(1);
      }
    });

  // Export command
  program
    .command('export')
    .description('Export analysis results to file')
    .option('-t, --task <id>', 'Task ID to export')
    .option('-o, --output <file>', 'Output file name')
    .option('-f, --format <format>', 'Output format (json)', 'json')
    .action(async (options) => {
      try {
        const { getDatabase } = await import('./core/storage/database');
        const { getFileStore } = await import('./core/storage/file-store');

        const db = await getDatabase();
        const fileStore = getFileStore();

        let taskId = options.task;

        if (!taskId) {
          // Get latest completed analysis task
          const tasks = db.getTasks({ type: 'analysis', status: 'completed', limit: 1 });
          if (tasks.length === 0) {
            console.error(chalk.red('No completed analysis tasks found'));
            process.exit(1);
          }
          taskId = tasks[0].id;
        }

        // Get analysis result
        const result = db.getAnalysisResult(taskId);
        if (!result) {
          console.error(chalk.red('Analysis result not found'));
          process.exit(1);
        }

        // Generate filename
        const filename = options.output || `analysis_${taskId}_${Date.now()}.json`;

        // Save to file
        const filePath = await fileStore.saveJson(filename, result.data, 'exports');

        console.log(chalk.green('Exported to:'), chalk.cyan(filePath));
      } catch (error) {
        console.error(chalk.red('Error:'), (error as Error).message);
        process.exit(1);
      }
    });

  // Parse and execute
  await program.parseAsync(process.argv);
}

/**
 * Format bytes to human readable string
 */
function formatBytes(bytes: number): string {
  if (bytes === 0) return '0 B';

  const k = 1024;
  const sizes = ['B', 'KB', 'MB', 'GB'];
  const i = Math.floor(Math.log(bytes) / Math.log(k));

  return `${(bytes / Math.pow(k, i)).toFixed(2)} ${sizes[i]}`;
}

/**
 * Error handler
 */
process.on('unhandledRejection', (reason, promise) => {
  logger.error('Unhandled Rejection at:', { promise, reason });
  console.error(chalk.red('Unexpected error:'), reason);
  process.exit(1);
});

process.on('uncaughtException', (error) => {
  logger.error('Uncaught Exception:', { error: error.stack });
  console.error(chalk.red('Unexpected error:'), error.message);
  process.exit(1);
});

// Run main program
main().catch(error => {
  logger.error('Fatal error:', { error: error.stack });
  console.error(chalk.red('Fatal error:'), error.message);
  process.exit(1);
});
