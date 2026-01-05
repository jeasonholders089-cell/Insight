/**
 * Analyze Command
 * Analyze collected Reddit data
 */

import { Command } from 'commander';
import chalk from 'chalk';
import ora, { Ora } from 'ora';
import Table from 'cli-table3';
import { v4 as uuidv4 } from 'uuid';
import { AnalyzerService } from '../../core/analyzer/analyzer.service';
import { getDatabase } from '../../core/storage/database';
import { getFileStore } from '../../core/storage/file-store';
import { AnalysisResult } from '../../types/analysis.types';
import { logger } from '../../config/logger';

/**
 * Create analyze command
 */
export function createAnalyzeCommand(): Command {
  return new Command('analyze')
    .description('Analyze collected Reddit data')
    .option('-t, --task <id>', 'Task ID to analyze (default: latest)')
    .option('-o, --output <file>', 'Save results to JSON file')
    .option('--no-keywords', 'Skip keyword extraction')
    .option('--no-pain-points', 'Skip pain point detection')
    .option('--no-trends', 'Skip trend analysis')
    .option('-m, --max-keywords <number>', 'Maximum keywords to extract', '50')
    .option('-p, --max-pain-points <number>', 'Maximum pain points to detect', '50')
    .action(async (options) => analyzeAction(options));
}

/**
 * Analyze command action
 */
async function analyzeAction(options: {
  task?: string;
  output?: string;
  keywords?: boolean;
  painPoints?: boolean;
  trends?: boolean;
  maxKeywords?: string;
  maxPainPoints?: string;
}) {
  let spinner: Ora | undefined;

  try {
    const db = await getDatabase();
    const fileStore = getFileStore();

    // Get task to analyze
    let taskId = options.task;

    if (!taskId) {
      spinner = ora('Finding latest collection task...').start();

      // Get latest completed collection task
      const tasks = db.getTasks({ type: 'collection', status: 'completed', limit: 1 });

      if (tasks.length === 0) {
        spinner.fail(chalk.red('No completed collection tasks found'));
        console.log(chalk.yellow('\nRun ') + chalk.cyan('insight collect') + chalk.yellow(' to collect some data first.'));
        process.exit(1);
      }

      taskId = tasks[0].id;
      spinner.succeed(chalk.green(`Using latest task: ${taskId}`));
    } else {
      // Verify task exists
      const task = db.getTaskById(taskId);

      if (!task) {
        console.error(chalk.red(`Task not found: ${taskId}`));
        process.exit(1);
      }

      if (task.status !== 'completed') {
        console.error(chalk.red(`Task is not completed yet. Status: ${task.status}`));
        process.exit(1);
      }
    }

    spinner = ora('Loading Reddit data...').start();

    // Load Reddit data
    const redditData = db.getRedditDataByTaskId(taskId);

    if (redditData.posts.length === 0 && redditData.comments.length === 0) {
      spinner.fail(chalk.red('No data found for analysis'));
      process.exit(1);
    }

    spinner.text = `Analyzing ${redditData.posts.length} posts and ${redditData.comments.length} comments...`;

    // Create analysis task
    const analysisTaskId = uuidv4();
    db.createTask({
      id: analysisTaskId,
      name: `Analysis of task ${taskId}`,
      type: 'analysis',
      status: 'running',
      config: JSON.stringify({
        sourceTaskId: taskId,
        includeKeywords: options.keywords !== false,
        includePainPoints: options.painPoints !== false,
        includeTrends: options.trends !== false,
        maxKeywords: parseInt(options.maxKeywords || '50') || 50,
        maxPainPoints: parseInt(options.maxPainPoints || '50') || 50,
      }),
      result: null,
      error: null,
    });

    // Perform analysis
    const analyzer = new AnalyzerService();
    const result = await analyzer.analyze(redditData.posts, redditData.comments, {
      includeKeywords: options.keywords !== false,
      includePainPoints: options.painPoints !== false,
      includeTrends: options.trends !== false,
      maxKeywords: parseInt(options.maxKeywords || '50') || 50,
      maxPainPoints: parseInt(options.maxPainPoints || '50') || 50,
    });

    // Update result with task ID
    result.taskId = analysisTaskId;

    spinner.succeed(chalk.green('Analysis complete!'));

    // Save result to database
    db.saveAnalysisResult(analysisTaskId, result.id, 'full', JSON.stringify(result));
    db.updateTaskStatus(analysisTaskId, 'completed', JSON.stringify({
      analysisId: result.id,
      keywordCount: result.keywords.length,
      painPointCount: result.painPoints.length,
    }));

    // Display results
    displayAnalysisResults(result);

    // Save to file if requested
    if (options.output) {
      const filePath = await fileStore.saveJson(
        options.output,
        result,
        'analyses'
      );
      console.log(chalk.gray('Results saved to: ') + chalk.cyan(filePath));
    }

    console.log();

  } catch (error) {
    if (spinner) {
      spinner.fail(chalk.red('Analysis failed'));
    }
    console.error(chalk.red('Error:'), (error as Error).message);
    logger.error('Analysis failed', { error: (error as Error).stack });
    process.exit(1);
  }
}

/**
 * Display analysis results in a formatted way
 */
function displayAnalysisResults(result: AnalysisResult): void {
  console.log();
  console.log(chalk.bold.cyan('=== Analysis Results ==='));
  console.log();

  // Statistics
  console.log(chalk.bold('Statistics:'));
  console.log(chalk.gray('─'.repeat(40)));
  console.log(`  Posts:              ${chalk.cyan(result.stats.totalPosts)}`);
  console.log(`  Comments:           ${chalk.cyan(result.stats.totalComments)}`);
  console.log(`  Unique Users:       ${chalk.cyan(result.stats.uniqueUsers)}`);
  console.log(`  Avg Engagement:     ${chalk.cyan(result.stats.avgEngagement.toFixed(2))} comments/post`);
  console.log(`  Date Range:         ${chalk.gray(result.dataRange.startDate.toISOString().split('T')[0])} to ${chalk.gray(result.dataRange.endDate.toISOString().split('T')[0])}`);
  console.log();

  // Sentiment
  console.log(chalk.bold('Sentiment Analysis:'));
  console.log(chalk.gray('─'.repeat(40)));

  const positivePct = Math.round(result.sentiment.overall.positive * 100);
  const negativePct = Math.round(result.sentiment.overall.negative * 100);
  const neutralPct = Math.round(result.sentiment.overall.neutral * 100);

  function drawBar(label: string, pct: number, color: (s: string) => string) {
    const filled = Math.round(pct / 5);
    const empty = 20 - filled;
    const bar = color('█'.repeat(filled)) + chalk.gray('░'.repeat(empty));
    console.log(`  ${label.padEnd(12)} ${bar} ${pct.toString().padStart(3)}%`);
  }

  drawBar('Positive', positivePct, chalk.green);
  drawBar('Neutral', neutralPct, chalk.gray);
  drawBar('Negative', negativePct, chalk.red);

  console.log(`  Avg Score:         ${chalk.cyan(result.sentiment.overall.avgScore.toFixed(2))}`);
  console.log();

  // Top Keywords
  if (result.keywords.length > 0) {
    console.log(chalk.bold('Top Keywords:'));
    console.log(chalk.gray('─'.repeat(40)));

    const keywordTable = new Table({
      head: [chalk.gray('Keyword'), chalk.gray('Frequency'), chalk.gray('Weight')],
      colWidths: [25, 12, 12],
      style: { head: [], border: [] },
    });

    result.keywords.slice(0, 10).forEach(kw => {
      keywordTable.push([
        kw.word.substring(0, 23),
        kw.frequency.toString(),
        kw.weight.toFixed(2),
      ]);
    });

    console.log(keywordTable.toString());
    console.log();
  }

  // Pain Points
  if (result.painPoints.length > 0) {
    console.log(chalk.bold('Pain Points:'));
    console.log(chalk.gray('─'.repeat(40)));

    const painPointTable = new Table({
      head: [chalk.gray('Category'), chalk.gray('Severity'), chalk.gray('Mentions')],
      colWidths: [20, 12, 12],
      style: { head: [], border: [] },
    });

    result.painPoints.slice(0, 10).forEach(pp => {
      const severityColor = pp.severity === 'high' ? chalk.red : pp.severity === 'medium' ? chalk.yellow : chalk.gray;
      painPointTable.push([
        pp.category.substring(0, 18),
        severityColor(pp.severity.toUpperCase()),
        pp.mentions.toString(),
      ]);
    });

    console.log(painPointTable.toString());
    console.log();
  }

  // Analysis ID
  console.log(chalk.gray('Analysis ID: ') + chalk.cyan(result.id));
  console.log(chalk.gray('Run ') + chalk.cyan(`insight analyze --task ${result.taskId}`) + chalk.gray(' to re-analyze.'));
  console.log();
}
