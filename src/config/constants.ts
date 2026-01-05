/**
 * Application constants
 * Defines constant values used throughout the application
 */

/**
 * Apify configuration constants
 */
export const APIFY = {
  ACTOR_ID: '3XedXIRBcjfKrnsDJ',
  DEFAULT_PROXY_GROUPS: ['RESIDENTIAL'],
  DEFAULT_MAX_ITEMS: 100,
  DEFAULT_MAX_COMMENTS: 50,
  DEFAULT_SCROLL_TIMEOUT: 40,
} as const;

/**
 * Reddit API limits and defaults
 */
export const REDDIT = {
  MAX_POSTS_PER_REQUEST: 100,
  MAX_COMMENTS_PER_POST: 500,
  DEFAULT_SORT: 'hot' as const,
  DEFAULT_TIME_RANGE: 'month' as const,
  SUPPORTED_SORTS: ['hot', 'new', 'top', 'controversial'] as const,
  SUPPORTED_TIME_RANGES: ['hour', 'day', 'week', 'month', 'year', 'all'] as const,
} as const;

/**
 * Sentiment analysis thresholds
 */
export const SENTIMENT = {
  POSITIVE_THRESHOLD: 0.1,
  NEGATIVE_THRESHOLD: -0.1,
  MAX_SCORE: 1,
  MIN_SCORE: -1,
} as const;

/**
 * Keyword extraction settings
 */
export const KEYWORD_EXTRACTION = {
  DEFAULT_MAX_KEYWORDS: 50,
  MIN_WORD_LENGTH: 3,
  MAX_WORD_LENGTH: 30,
  MIN_FREQUENCY: 2,
} as const;

/**
 * Pain point detection patterns
 * Keywords and phrases that indicate user problems
 */
export const PAIN_POINT_PATTERNS = {
  // Feature requests
  feature: [
    'wish', 'want', 'need', 'would be nice', 'should have', 'missing',
    'add', 'implement', 'feature', 'functionality', 'capability',
  ],

  // Performance issues
  performance: [
    'slow', 'lag', 'freeze', 'crash', 'hang', 'stuck', 'timeout',
    'performance', 'slowdown', 'unresponsive', 'delay',
  ],

  // UX problems
  ux: [
    'confusing', 'complicated', 'difficult to use', 'hard to use',
    'unintuitive', 'clunky', 'awkward', 'ugly', 'not user friendly',
    'hard to find', 'can\'t find', 'where is', 'how do i',
  ],

  // Pricing concerns
  pricing: [
    'expensive', 'cost', 'price', 'pricing', 'too much', 'overpriced',
    'not worth', 'free', 'cheaper', 'affordable', 'subscription',
  ],

  // Bugs and errors
  bug: [
    'bug', 'error', 'broken', 'doesn\'t work', 'not working', 'issue',
    'problem', 'fail', 'failed', 'glitch', 'wrong', 'incorrect',
  ],

  // Support issues
  support: [
    'support', 'help', 'customer service', 'no response', 'ignored',
    'ticket', 'contact', 'reach out', 'assistance',
  ],
} as const;

/**
 * Pain point severity mapping
 */
export const PAIN_POINT_SEVERITY = {
  HIGH: ['critical', 'urgent', 'major', 'severe', 'broken', 'crash', 'fail'],
  MEDIUM: ['issue', 'problem', 'difficult', 'confusing', 'slow', 'expensive'],
  LOW: ['wish', 'want', 'nice to have', 'minor', 'small'],
} as const;

/**
 * Stop words for text processing
 * Common words to filter out during keyword extraction
 */
export const STOP_WORDS = new Set([
  // Articles
  'a', 'an', 'the',

  // Conjunctions
  'and', 'or', 'but', 'if', 'while',

  // Prepositions
  'in', 'on', 'at', 'to', 'for', 'of', 'with', 'by', 'from', 'about',

  // Pronouns
  'i', 'you', 'he', 'she', 'it', 'we', 'they', 'my', 'your', 'his', 'her', 'its',

  // Common verbs
  'is', 'are', 'was', 'were', 'be', 'been', 'being', 'have', 'has', 'had', 'do', 'does', 'did',

  // Others
  'this', 'that', 'these', 'those', 'what', 'which', 'who', 'when', 'where', 'why', 'how',

  // Reddit-specific
  'reddit', 'subreddit', 'post', 'comment', 'thread', 'upvote', 'downvote',
]);

/**
 * File size limits
 */
export const FILE_LIMITS = {
  MAX_EXPORT_SIZE: 50 * 1024 * 1024, // 50MB
  MAX_LOG_SIZE: 10 * 1024 * 1024, // 10MB
} as const;

/**
 * Time constants (in milliseconds)
 */
export const TIME = {
  SECOND: 1000,
  MINUTE: 60 * 1000,
  HOUR: 60 * 60 * 1000,
  DAY: 24 * 60 * 60 * 1000,
  WEEK: 7 * 24 * 60 * 60 * 1000,
  MONTH: 30 * 24 * 60 * 60 * 1000,
} as const;

/**
 * Task timeout values
 */
export const TASK_TIMEOUTS = {
  COLLECTION: 60 * 60 * 1000, // 1 hour
  ANALYSIS: 30 * 60 * 1000,   // 30 minutes
  REPORT: 10 * 60 * 1000,     // 10 minutes
} as const;

/**
 * HTTP status codes
 */
export const HTTP_STATUS = {
  OK: 200,
  CREATED: 201,
  BAD_REQUEST: 400,
  UNAUTHORIZED: 401,
  FORBIDDEN: 403,
  NOT_FOUND: 404,
  INTERNAL_SERVER_ERROR: 500,
} as const;

/**
 * Error codes
 */
export const ERROR_CODES = {
  INVALID_CONFIG: 'INVALID_CONFIG',
  APIFY_ERROR: 'APIFY_ERROR',
  DATABASE_ERROR: 'DATABASE_ERROR',
  ANALYSIS_ERROR: 'ANALYSIS_ERROR',
  REPORT_ERROR: 'REPORT_ERROR',
  TASK_NOT_FOUND: 'TASK_NOT_FOUND',
  TASK_FAILED: 'TASK_FAILED',
} as const;

/**
 * Export format extensions
 */
export const FILE_EXTENSIONS = {
  PDF: '.pdf',
  EXCEL: '.xlsx',
  JSON: '.json',
  HTML: '.html',
  CSV: '.csv',
} as const;
