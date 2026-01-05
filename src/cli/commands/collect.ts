/**
 * Collect Command
 * Collect Reddit data using Apify
 */

import { Command } from 'commander';
import inquirer from 'inquirer';
import chalk from 'chalk';
import ora, { Ora } from 'ora';
import { v4 as uuidv4 } from 'uuid';
import { RedditScraperService } from '../../core/collector/reddit-scraper';
import { getDatabase } from '../../core/storage/database';
import { CollectionConfig } from '../../types/apify.types';
import { logger } from '../../config/logger';

/**
 * Create collect command
 */
export function createCollectCommand(): Command {
  return new Command('collect')
    .description('Collect Reddit data')
    .option('-s, --subreddit <names>', 'Subreddit name(s) (comma-separated)')
    .option('-k, --keywords <keywords>', 'Keywords to search (comma-separated)')
    .option('-u, --urls <urls>', 'Direct URLs to scrape (comma-separated)')
    .option('-t, --time <period>', 'Time period: day, week, month, year, all')
    .option('-m, --max-items <number>', 'Maximum items to collect', '100')
    .option('-c, --max-comments <number>', 'Maximum comments per post', '50')
    .option('--sort <order>', 'Sort order: hot, new, top, controversial')
    .option('--no-save', 'Do not save to database')
    .action(async (options) => collectAction(options));
}

/**
 * Collect command action
 */
async function collectAction(options: {
  subreddit?: string;
  keywords?: string;
  urls?: string;
  time?: string;
  maxItems?: string;
  maxComments?: string;
  sort?: string;
  save?: boolean;
}) {
  let spinner: Ora | undefined;

  try {
    // Get collection configuration
    const config = await getCollectionConfig(options);

    spinner = ora('Initializing collection...').start();

    // Initialize scraper
    const scraper = new RedditScraperService();
    const db = await getDatabase();

    // Create task in database
    const taskId = uuidv4();
    db.createTask({
      id: taskId,
      name: `Collection: ${config.subreddits?.join(', ') || config.keywords?.join(', ') || 'Custom'}`,
      type: 'collection',
      status: 'running',
      config: JSON.stringify(config),
      result: null,
      error: null,
    });

    spinner.text = 'Starting data collection from Reddit...';

    // Perform collection
    const redditData = await scraper.collectAndParse(config);

    // Save to database if requested
    if (options.save !== false) {
      spinner.text = 'Saving data to database...';
      db.saveRedditData(taskId, redditData);
    }

    // Update task status
    db.updateTaskStatus(
      taskId,
      'completed',
      JSON.stringify({
        postCount: redditData.posts.length,
        commentCount: redditData.comments.length,
        subredditCount: redditData.subreddits.length,
        userCount: redditData.users.length,
      })
    );

    spinner.succeed(chalk.green('Data collection completed!'));

    // Display results
    console.log();
    console.log(chalk.bold('Collection Summary:'));
    console.log(chalk.gray('─'.repeat(40)));
    console.log(`  Posts:        ${chalk.cyan(redditData.posts.length)}`);
    console.log(`  Comments:     ${chalk.cyan(redditData.comments.length)}`);
    console.log(`  Subreddits:   ${chalk.cyan(redditData.subreddits.length)}`);
    console.log(`  Users:        ${chalk.cyan(redditData.users.length)}`);
    console.log();

    if (redditData.posts.length > 0) {
      console.log(chalk.bold('Sample Posts:'));
      redditData.posts.slice(0, 3).forEach((post, i) => {
        console.log(chalk.gray(`  ${i + 1}. r/${post.subreddit}: ${post.title.substring(0, 60)}...`));
      });
      console.log();
    }

    console.log(chalk.gray('Task ID: ') + chalk.cyan(taskId));
    console.log();
    console.log(chalk.gray('Run ') + chalk.cyan(`insight analyze --task ${taskId}`) + chalk.gray(' to analyze this data.'));
    console.log();

  } catch (error) {
    if (spinner) {
      spinner.fail(chalk.red('Collection failed'));
    }
    console.error(chalk.red('Error:'), (error as Error).message);
    logger.error('Collection failed', { error: (error as Error).stack });
    process.exit(1);
  }
}

/**
 * Get collection configuration from options or interactive prompts
 */
async function getCollectionConfig(options: any): Promise<CollectionConfig> {
  // If subreddits provided via CLI, use them
  if (options.subreddit) {
    return {
      subreddits: options.subreddit.split(',').map((s: string) => s.trim()),
      keywords: options.keywords?.split(',').map((k: string) => k.trim()),
      urls: options.urls?.split(',').map((u: string) => u.trim()),
      sort: options.sort as any,
      time: options.time as any,
      maxItems: parseInt(options.maxItems) || undefined,
      maxComments: parseInt(options.maxComments) || undefined,
    };
  }

  // Otherwise, use interactive prompts
  console.log();
  console.log(chalk.cyan('Let\'s collect some Reddit data!'));
  console.log();

  const answers = await inquirer.prompt([
    {
      type: 'list',
      name: 'collectionType',
      message: 'What would you like to collect?',
      choices: [
        { name: 'Posts from specific subreddits', value: 'subreddits' },
        { name: 'Posts by keyword search', value: 'keywords' },
        { name: 'Specific posts/URLs', value: 'urls' },
      ],
    },
  ]);

  const config: CollectionConfig = {};

  if (answers.collectionType === 'subreddits') {
    const { subreddits } = await inquirer.prompt([
      {
        type: 'input',
        name: 'subreddits',
        message: 'Enter subreddit names (comma-separated, without r/):',
        validate: (input: string) => {
          if (!input || input.trim().length === 0) {
            return 'Please enter at least one subreddit';
          }
          return true;
        },
        filter: (input: string) => input.split(',').map((s: string) => s.trim()),
      },
    ]);
    config.subreddits = subreddits;
  } else if (answers.collectionType === 'keywords') {
    const { keywords } = await inquirer.prompt([
      {
        type: 'input',
        name: 'keywords',
        message: 'Enter keywords to search (comma-separated):',
        validate: (input: string) => {
          if (!input || input.trim().length === 0) {
            return 'Please enter at least one keyword';
          }
          return true;
        },
        filter: (input: string) => input.split(',').map((k: string) => k.trim()),
      },
    ]);
    config.keywords = keywords;
  } else {
    const { urls } = await inquirer.prompt([
      {
        type: 'input',
        name: 'urls',
        message: 'Enter Reddit URLs (comma-separated):',
        validate: (input: string) => {
          if (!input || input.trim().length === 0) {
            return 'Please enter at least one URL';
          }
          return true;
        },
        filter: (input: string) => input.split(',').map((u: string) => u.trim()),
      },
    ]);
    config.urls = urls;
  }

  // Additional options
  const advancedOptions = await inquirer.prompt([
    {
      type: 'list',
      name: 'sort',
      message: 'Sort order:',
      choices: [
        { name: 'Hot', value: 'hot' },
        { name: 'New', value: 'new' },
        { name: 'Top', value: 'top' },
        { name: 'Controversial', value: 'controversial' },
      ],
      default: 'hot',
    },
    {
      type: 'list',
      name: 'time',
      message: 'Time range:',
      choices: [
        { name: 'Past 24 hours', value: 'day' },
        { name: 'Past week', value: 'week' },
        { name: 'Past month', value: 'month' },
        { name: 'Past year', value: 'year' },
        { name: 'All time', value: 'all' },
      ],
      default: 'month',
    },
    {
      type: 'number',
      name: 'maxItems',
      message: 'Maximum items to collect:',
      default: 100,
    },
    {
      type: 'number',
      name: 'maxComments',
      message: 'Maximum comments per post:',
      default: 50,
    },
  ]);

  return {
    ...config,
    sort: advancedOptions.sort as any,
    time: advancedOptions.time as any,
    maxItems: advancedOptions.maxItems,
    maxComments: advancedOptions.maxComments,
  };
}
