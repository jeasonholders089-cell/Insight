/**
 * Init Command
 * Initialize Insight configuration
 */

import { Command } from 'commander';
import inquirer from 'inquirer';
import chalk from 'chalk';
import ora from 'ora';
import fs from 'fs';
import path from 'path';
import { logger } from '../../config/logger';
import { config } from '../../config/env';

/**
 * Create init command
 */
export function createInitCommand(): Command {
  return new Command('init')
    .description('Initialize Insight configuration')
    .option('-f, --force', 'Overwrite existing configuration')
    .action(async (options) => initAction(options));
}

/**
 * Init command action
 */
async function initAction(options: { force?: boolean }) {
  console.log();
  console.log(chalk.cyan.bold('Welcome to Insight!'));
  console.log(chalk.gray('Reddit User Needs Analysis System'));
  console.log();

  // Check if .env already exists
  const envPath = path.join(process.cwd(), '.env');
  if (fs.existsSync(envPath) && !options.force) {
    const spinner = ora('Checking existing configuration...').start();

    // Try to load existing config
    require('dotenv').config({ path: envPath });

    if (process.env.APIFY_API_TOKEN) {
      spinner.succeed(chalk.green('Configuration already exists!'));

      const { overwrite } = await inquirer.prompt([
        {
          type: 'confirm',
          name: 'overwrite',
          message: 'Do you want to overwrite the existing configuration?',
          default: false,
        },
      ]);

      if (!overwrite) {
        console.log(chalk.yellow('Keeping existing configuration.'));
        return;
      }
    } else {
      spinner.fail('Configuration file exists but is incomplete.');
    }
  }

  // Ask for configuration
  const answers = await inquirer.prompt([
    {
      type: 'input',
      name: 'apifyToken',
      message: 'Enter your Apify API Token:',
      validate: (input: string) => {
        if (!input || input.trim().length === 0) {
          return 'API Token is required';
        }
        if (input.length < 30) {
          return 'API Token seems too short. Please check your token.';
        }
        return true;
      },
      default: process.env.APIFY_API_TOKEN,
    },
    {
      type: 'number',
      name: 'port',
      message: 'Web server port (for web interface):',
      default: 3000,
    },
    {
      type: 'list',
      name: 'logLevel',
      message: 'Log level:',
      choices: ['error', 'warn', 'info', 'debug'],
      default: 'info',
    },
  ]);

  // Validate Apify token
  const spinner = ora('Validating Apify API Token...').start();

  try {
    const { ApifyClient } = require('apify');
    const client = new ApifyClient({ token: answers.apifyToken });

    // Try to get user info to validate token
    await client.user().get();

    spinner.succeed(chalk.green('Apify API Token validated!'));
  } catch (error) {
    spinner.fail(chalk.red('Failed to validate Apify API Token'));
    console.error(chalk.red((error as Error).message));
    console.log(chalk.yellow('\nPlease check your token at: https://apify.com/storage'));
    process.exit(1);
  }

  // Create .env file
  spinner.start('Creating configuration file...');

  const envContent = `# Apify Configuration
APIFY_API_TOKEN=${answers.apifyToken}
APIFY_ACTOR_ID=FgJtjDwJCLhRH9saM

# Database Configuration
DATABASE_PATH=./data/database/insight.db

# Server Configuration
PORT=${answers.port}
NODE_ENV=development

# Logging Configuration
LOG_LEVEL=${answers.logLevel}
LOG_DIR=./logs

# Cache Configuration
CACHE_TTL=3600

# Security Configuration
# API_KEY=optional_api_key_for_web_api
CORS_ORIGIN=*
`;

  fs.writeFileSync(envPath, envContent);

  spinner.succeed(chalk.green('Configuration file created!'));

  console.log();
  console.log(chalk.green.bold('Setup complete!'));
  console.log();
  console.log('Your configuration has been saved to ' + chalk.cyan('.env'));
  console.log();
  console.log(chalk.bold('Next steps:'));
  console.log(chalk.gray('  1. Collect data:  ') + chalk.cyan('insight collect --subreddit productmanagement'));
  console.log(chalk.gray('  2. Analyze data:  ') + chalk.cyan('insight analyze'));
  console.log();
  console.log(chalk.gray('Run ') + chalk.cyan('insight --help') + chalk.gray(' for more commands.'));
  console.log();
}
