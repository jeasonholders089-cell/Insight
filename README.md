# Insight - Reddit User Needs Analysis System

An automated system for collecting Reddit data and generating product research reports using NLP analysis.

## Features

- **Data Collection**: Scrape Reddit posts and comments using Apify
- **Sentiment Analysis**: Analyze user sentiment (positive/negative/neutral)
- **Keyword Extraction**: Extract high-frequency keywords and phrases
- **Pain Point Detection**: Identify user complaints and issues
- **Report Generation**: Generate PDF and Excel reports
- **Dual Interface**: CLI tool and Web dashboard

## Tech Stack

- **Language**: TypeScript/Node.js
- **Data Collection**: Apify JavaScript SDK
- **NLP**: sentiment, natural, stopword
- **Database**: SQLite (better-sqlite3)
- **Reports**: PDFKit, ExcelJS
- **CLI**: Commander, Inquirer, Chalk
- **Web**: Express

## Installation

```bash
# Install dependencies
npm install

# Copy environment template
cp .env.example .env

# Edit .env and add your Apify API token
# Get your token at: https://apify.com/storage
```

## Usage

### CLI Commands

```bash
# Initialize configuration
npm run collect -- init

# Collect Reddit data
npm run collect -- --subreddit productmanagement --max-items 100

# Analyze collected data
npm run analyze

# Generate report
npm run analyze -- report
```

### Web Server

```bash
# Start development server
npm run dev:server

# Start production server
npm run start:server
```

## Configuration

Edit `.env` file with your settings:

```env
APIFY_API_TOKEN=your_token_here
DATABASE_PATH=./data/database/insight.db
PORT=3000
```

## Project Structure

```
insight/
├── src/
│   ├── index.ts          # CLI entry point
│   ├── server.ts         # Web server entry
│   ├── config/           # Configuration
│   ├── types/            # TypeScript types
│   ├── core/             # Core business logic
│   │   ├── collector/    # Data collection
│   │   ├── analyzer/     # NLP analysis
│   │   └── storage/      # Database
│   ├── cli/              # CLI commands
│   └── api/              # Web API
├── data/                 # Data directory
└── tests/                # Test files
```

## Development

```bash
# Run in development mode
npm run dev

# Build for production
npm run build

# Run tests
npm test

# Lint code
npm run lint
```

## License

MIT
