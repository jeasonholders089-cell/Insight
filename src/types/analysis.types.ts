/**
 * Analysis result types
 * Defines the structure for sentiment analysis, keyword extraction, and other analysis outputs
 */

/**
 * Sentiment analysis result for a single text
 */
export interface SentimentResult {
  /** Item ID (post or comment ID) */
  id: string;
  /** Item type */
  type: 'post' | 'comment';
  /** Sentiment score (-1 to 1, negative to positive) */
  score: number;
  /** Sentiment label */
  label: 'positive' | 'negative' | 'neutral';
  /** Confidence level (0 to 1) */
  confidence: number;
  /** Keywords contributing to sentiment */
  keywords: string[];
}

/**
 * Keyword extraction result
 */
export interface KeywordResult {
  /** The keyword or phrase */
  word: string;
  /** Frequency of occurrence */
  frequency: number;
  /** Weight score (calculated by TF-IDF) */
  weight: number;
  /** TF-IDF score */
  tfidf: number;
  /** Example contexts where keyword appears */
  contexts: string[];
}

/**
 * Topic cluster result
 * Note: This is for future implementation (Phase 3+)
 */
export interface TopicCluster {
  /** Unique topic ID */
  id: string;
  /** Topic name/label */
  name: string;
  /** Keywords associated with this topic */
  keywords: string[];
  /** Number of posts about this topic */
  postCount: number;
  /** Average sentiment for this topic */
  avgSentiment: number;
  /** Top post IDs in this topic */
  topPosts: string[];
  /** Related topic IDs */
  relatedTopics: string[];
}

/**
 * Pain point category
 */
export type PainPointCategory =
  | 'feature'      // Missing or desired features
  | 'performance'   // Performance issues (slow, crashes)
  | 'ux'           // User experience problems
  | 'pricing'      // Pricing and payment concerns
  | 'bug'          // Bugs and errors
  | 'support'      // Customer service issues
  | 'other';       // Other issues

/**
 * Pain point severity level
 */
export type PainPointSeverity = 'high' | 'medium' | 'low';

/**
 * Pain point detection result
 */
export interface PainPoint {
  /** Unique pain point ID */
  id: string;
  /** Category of pain point */
  category: PainPointCategory;
  /** Description of the pain point */
  description: string;
  /** Severity level */
  severity: PainPointSeverity;
  /** Number of times mentioned */
  mentions: number;
  /** Average sentiment when mentioned */
  avgSentiment: number;
  /** Example quotes from users */
  examples: {
    /** The quoted text */
    text: string;
    /** Source identifier (post/comment ID) */
    source: string;
    /** Sentiment of this example */
    sentiment: number;
  }[];
}

/**
 * Trend data point for time series analysis
 */
export interface TrendData {
  /** Date of this data point */
  date: Date;
  /** Number of posts on this date */
  postCount: number;
  /** Number of comments on this date */
  commentCount: number;
  /** Average sentiment score */
  avgSentiment: number;
  /** Top keywords for this period */
  topKeywords: string[];
}

/**
 * Overall statistics
 */
export interface AnalysisStats {
  /** Total number of posts analyzed */
  totalPosts: number;
  /** Total number of comments analyzed */
  totalComments: number;
  /** Number of unique users */
  uniqueUsers: number;
  /** Average engagement (comments per post) */
  avgEngagement: number;
  /** Date range of analyzed data */
  dateRange: {
    /** Earliest post/comment date */
    startDate: Date;
    /** Latest post/comment date */
    endDate: Date;
  };
}

/**
 * Complete analysis result
 */
export interface AnalysisResult {
  /** Unique analysis ID */
  id: string;
  /** Task ID this analysis belongs to */
  taskId: string;
  /** When analysis was performed */
  createdAt: Date;

  /** Date range of data */
  dataRange: {
    startDate: Date;
    endDate: Date;
  };

  /** Sentiment analysis results */
  sentiment: {
    overall: {
      positive: number;    // Ratio of positive items (0-1)
      negative: number;    // Ratio of negative items (0-1)
      neutral: number;     // Ratio of neutral items (0-1)
      avgScore: number;    // Average sentiment score (-1 to 1)
    };
    distribution: SentimentResult[];
    trend: TrendData[];
  };

  /** Keyword extraction results */
  keywords: KeywordResult[];

  /** Topic clusters (empty for MVP) */
  topics: TopicCluster[];

  /** Pain point detection results */
  painPoints: PainPoint[];

  /** Overall statistics */
  stats: AnalysisStats;
}

/**
 * Analysis configuration options
 */
export interface AnalysisConfig {
  /** Whether to perform sentiment analysis */
  includeSentiment: boolean;
  /** Whether to extract keywords */
  includeKeywords: boolean;
  /** Whether to detect pain points */
  includePainPoints: boolean;
  /** Whether to analyze trends */
  includeTrends: boolean;
  /** Maximum number of keywords to extract */
  maxKeywords: number;
  /** Maximum number of pain points to detect */
  maxPainPoints: number;
}
