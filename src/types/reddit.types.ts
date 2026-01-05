/**
 * Reddit data types
 * Defines the structure for posts, comments, subreddits, and users
 */

/**
 * Reddit post data structure
 */
export interface RedditPost {
  /** Unique post ID */
  id: string;
  /** Post title */
  title: string;
  /** Post body content (null if link post) */
  selftext: string | null;
  /** Author username */
  author: string;
  /** Subreddit name (without r/ prefix) */
  subreddit: string;
  /** Net score (upvotes - downvotes) */
  score: number;
  /** Upvote ratio (0-1) */
  upvoteRatio: number;
  /** Number of comments */
  numComments: number;
  /** Post creation timestamp */
  createdAt: Date;
  /** Last edit timestamp (null if never edited) */
  updatedAt: Date | null;
  /** Full Reddit URL */
  url: string;
  /** Permalink path */
  permalink: string;
  /** True if text post, false if link post */
  isSelf: boolean;
  /** True if NSFW content */
  over18: boolean;
  /** Media information */
  media: {
    type: 'image' | 'video' | 'none' | 'gallery';
    url: string | null;
  } | null;
  /** External links found in post */
  externalLinks: string[];
}

/**
 * Reddit comment data structure
 */
export interface RedditComment {
  /** Unique comment ID */
  id: string;
  /** Parent comment ID (null if top-level) */
  parentId: string | null;
  /** Post ID this comment belongs to */
  postId: string;
  /** Author username */
  author: string;
  /** Comment body text */
  body: string;
  /** Net score */
  score: number;
  /** Comment creation timestamp */
  createdAt: Date;
  /** Nesting depth (0 for top-level) */
  depth: number;
  /** True if author is also post author */
  isSubmitter: boolean;
}

/**
 * Reddit subreddit information
 */
export interface RedditSubreddit {
  /** Subreddit name (without r/ prefix) */
  name: string;
  /** Display title */
  title: string;
  /** Community description */
  description: string;
  /** Number of subscribers */
  subscribers: number;
  /** Creation timestamp */
  createdAt: Date;
  /** True if NSFW subreddit */
  over18: boolean;
}

/**
 * Reddit user profile information
 */
export interface RedditUser {
  /** Username */
  username: string;
  /** Total karma score */
  karma: number;
  /** Account creation timestamp */
  createdAt: Date;
  /** Avatar image URL */
  avatar: string | null;
}

/**
 * Complete Reddit dataset
 */
export interface RedditData {
  /** Array of posts */
  posts: RedditPost[];
  /** Array of comments */
  comments: RedditComment[];
  /** Array of subreddit info */
  subreddits: RedditSubreddit[];
  /** Array of user info */
  users: RedditUser[];
  /** Collection metadata */
  metadata: {
    /** When data was collected */
    collectedAt: Date;
    /** Data source identifier */
    source: string;
    /** Total number of items */
    totalCount: number;
  };
}

/**
 * Raw Apify dataset item format
 * This matches the output format from Apify Reddit Data Scraper
 */
export interface ApifyDatasetItem {
  id?: string;
  type?: 'post' | 'comment' | 'subreddit' | 'user';
  title?: string;
  selftext?: string | null;
  author?: string;
  subreddit?: string;
  score?: number;
  upvote_ratio?: number;
  num_comments?: number;
  created_utc?: number;
  body?: string;
  parent_id?: string;
  depth?: number;
  is_submitter?: boolean;
  over_18?: boolean;
  url?: string;
  permalink?: string;
  subscribers?: number;
  description?: string;
  link_karma?: number;
  comment_karma?: number;
  // Additional fields may exist
  [key: string]: any;
}
