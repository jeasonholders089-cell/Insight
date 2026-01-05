/**
 * Apify configuration and types
 * Defines the structure for Apify client configuration and Reddit scraper parameters
 */

/**
 * Sort order for Reddit posts
 */
export type RedditSortType = 'hot' | 'new' | 'top' | 'controversial';

/**
 * Time range filter for Reddit posts
 */
export type RedditTimeRange = 'hour' | 'day' | 'week' | 'month' | 'year' | 'all';

/**
 * Data type to collect
 */
export type DataType = 'posts' | 'comments' | 'communities' | 'users';

/**
 * Reddit scraper configuration
 * Updated for Reddit Scraper Pro (3XedXIRBcjfKrnsDJ)
 */
export interface RedditScraperConfig {
  /** Direct URLs to scrape (posts, comments, subreddits, or users) */
  startUrls?: Array<{ url: string }>;

  /** Whether to crawl comments for each post */
  crawlCommentsPerPost?: boolean;
  /** Enable fast mode for quicker scraping */
  fastMode?: boolean;

  /** Search terms for general search */
  searches?: string[];
  /** Search terms alias */
  searchTerms?: string[];
  /** Whether to search posts */
  searchPosts?: boolean;
  /** Whether to search comments */
  searchComments?: boolean;
  /** Whether to search communities (subreddits) */
  searchCommunities?: boolean;
  /** Sort order for results */
  searchSort?: RedditSortType;
  /** Sort order alias */
  sort?: RedditSortType;
  /** Community to search within */
  withinCommunity?: string;
  /** Time range filter */
  searchTime?: RedditTimeRange;
  /** Time range alias */
  time?: RedditTimeRange;

  /** Whether to include NSFW content */
  includeNSFW?: boolean;

  /** Maximum number of posts to collect */
  maxItems?: number;
  /** Max posts count alias */
  maxPostsCount?: number;
  /** Maximum number of comments to collect */
  maxCommentsCount?: number;
  /** Max comments alias */
  maxComments?: number;
  /** Maximum comments per post */
  maxCommentsPerPost?: number;
  /** Maximum number of communities to collect */
  maxCommunitiesCount?: number;

  /** Proxy configuration */
  proxy?: {
    /** Whether to use Apify proxy */
    useApifyProxy: boolean;
    /** Proxy groups to use */
    apifyProxyGroups?: string[];
  };
}

/**
 * Collection task configuration
 * User-facing configuration for data collection
 */
export interface CollectionConfig {
  /** Subreddits to collect from (e.g., ['productmanagement', 'SaaS']) */
  subreddits?: string[];
  /** Keywords to search for */
  keywords?: string[];
  /** Direct URLs to scrape */
  urls?: string[];
  /** Sort order */
  sort?: RedditSortType;
  /** Time range */
  time?: RedditTimeRange;
  /** Maximum items to collect */
  maxItems?: number;
  /** Maximum comments per post */
  maxComments?: number;
  /** Whether to include NSFW content */
  includeNSFW?: boolean;
}

/**
 * Task status types
 */
export type TaskStatus = 'pending' | 'running' | 'completed' | 'failed' | 'cancelled';

/**
 * Task type
 */
export type TaskType = 'collection' | 'analysis' | 'report';

/**
 * Generic task information
 */
export interface Task {
  /** Unique task ID */
  id: string;
  /** Task name */
  name: string;
  /** Task type */
  type: TaskType;
  /** Current status */
  status: TaskStatus;
  /** Task configuration (JSON) */
  config: string;
  /** Result data (JSON, null if not completed) */
  result: string | null;
  /** Error message (null if no error) */
  error: string | null;
  /** When task was created */
  createdAt: Date;
  /** When task was last updated */
  updatedAt: Date;
  /** When task was completed (null if not completed) */
  completedAt: Date | null;
}

/**
 * Collection task result
 */
export interface CollectionResult {
  /** Task ID */
  taskId: string;
  /** Number of posts collected */
  postCount: number;
  /** Number of comments collected */
  commentCount: number;
  /** Number of subreddits collected */
  subredditCount: number;
  /** Number of users collected */
  userCount: number;
  /** Apify run ID */
  apifyRunId: string;
  /** Apify dataset ID */
  datasetId: string;
}

/**
 * Apify run information
 */
export interface ApifyRunInfo {
  /** Apify run ID */
  id: string;
  /** Run status */
  status: 'READY' | 'RUNNING' | 'SUCCEEDED' | 'FAILED' | 'ABORTED' | 'TIMED-OUT';
  /** When run was created */
  createdAt: Date;
  /** When run started (null if not started) */
  startedAt: Date | null;
  /** When run finished (null if not finished) */
  finishedAt: Date | null;
  /** Dataset ID with results */
  defaultDatasetId?: string;
  /** Error message if failed */
  error?: string;
}
