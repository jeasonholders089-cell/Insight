/**
 * Trend Analyzer
 * Analyzes trends in Reddit data over time
 */

import { RedditPost, RedditComment } from '../../types/reddit.types';
import { TrendData } from '../../types/analysis.types';
import { logger } from '../../config/logger';

/**
 * Trend analysis options
 */
export interface TrendAnalysisOptions {
  /** Time bucket size in hours (default: 24 = daily) */
  bucketSizeHours?: number;
  /** Minimum items per bucket to include */
  minItemsPerBucket?: number;
}

/**
 * Default trend analysis options
 */
const DEFAULT_OPTIONS: TrendAnalysisOptions = {
  bucketSizeHours: 24, // Daily buckets
  minItemsPerBucket: 1,
};

/**
 * Time bucket data
 */
interface TimeBucket {
  timestamp: Date;
  postCount: number;
  commentCount: number;
  totalScore: number;
  keywords: Map<string, number>;
}

/**
 * Trend analyzer service
 */
export class TrendAnalyzer {
  /**
   * Analyze trends in posts and comments
   * @param posts - Array of Reddit posts
   * @param comments - Array of Reddit comments
   * @param options - Analysis options
   * @returns Array of trend data points
   */
  async analyze(
    posts: RedditPost[],
    comments: RedditComment[],
    options: TrendAnalysisOptions = {}
  ): Promise<TrendData[]> {
    const opts = { ...DEFAULT_OPTIONS, ...options };

    logger.info('Starting trend analysis', {
      postCount: posts.length,
      commentCount: comments.length,
      bucketSizeHours: opts.bucketSizeHours,
    });

    // Create time buckets
    const buckets = this.createTimeBuckets(posts, comments, opts.bucketSizeHours!);

    // Convert buckets to trend data
    const trendData: TrendData[] = [];

    for (const bucket of buckets.values()) {
      if (bucket.postCount + bucket.commentCount < opts.minItemsPerBucket!) {
        continue;
      }

      // Get top keywords for this bucket
      const topKeywords = this.getTopKeywords(bucket, 10);

      const avgScore = bucket.postCount > 0 ? bucket.totalScore / bucket.postCount : 0;

      trendData.push({
        date: bucket.timestamp,
        postCount: bucket.postCount,
        commentCount: bucket.commentCount,
        avgSentiment: 0, // Would be populated by sentiment analysis
        topKeywords,
      });
    }

    // Sort by date
    trendData.sort((a, b) => a.date.getTime() - b.date.getTime());

    logger.info('Trend analysis complete', {
      trendDataPoints: trendData.length,
    });

    return trendData;
  }

  /**
   * Create time buckets from posts and comments
   * @param posts - Array of posts
   * @param comments - Array of comments
   * @param bucketSizeHours - Size of each bucket in hours
   * @returns Map of bucket key to bucket data
   */
  private createTimeBuckets(
    posts: RedditPost[],
    comments: RedditComment[],
    bucketSizeHours: number
  ): Map<string, TimeBucket> {
    const buckets = new Map<string, TimeBucket>();

    // Add posts to buckets
    for (const post of posts) {
      const key = this.getBucketKey(post.createdAt, bucketSizeHours);

      if (!buckets.has(key)) {
        buckets.set(key, {
          timestamp: this.getBucketDate(post.createdAt, bucketSizeHours),
          postCount: 0,
          commentCount: 0,
          totalScore: 0,
          keywords: new Map(),
        });
      }

      const bucket = buckets.get(key)!;
      bucket.postCount++;
      bucket.totalScore += post.score;

      // Extract keywords from post title
      this.addKeywordsToBucket(bucket, `${post.title} ${post.selftext || ''}`);
    }

    // Add comments to buckets
    for (const comment of comments) {
      const key = this.getBucketKey(comment.createdAt, bucketSizeHours);

      if (!buckets.has(key)) {
        buckets.set(key, {
          timestamp: this.getBucketDate(comment.createdAt, bucketSizeHours),
          postCount: 0,
          commentCount: 0,
          totalScore: 0,
          keywords: new Map(),
        });
      }

      const bucket = buckets.get(key)!;
      bucket.commentCount++;

      // Extract keywords from comment body
      this.addKeywordsToBucket(bucket, comment.body);
    }

    return buckets;
  }

  /**
   * Get bucket key for a date
   * @param date - Date to bucket
   * @param bucketSizeHours - Size of bucket in hours
   * @returns Bucket key string
   */
  private getBucketKey(date: Date, bucketSizeHours: number): string {
    const timestamp = date.getTime();
    const bucketMs = bucketSizeHours * 60 * 60 * 1000;
    const bucketIndex = Math.floor(timestamp / bucketMs);
    return bucketIndex.toString();
  }

  /**
   * Get bucket date from a date
   * @param date - Date to bucket
   * @param bucketSizeHours - Size of bucket in hours
   * @returns Bucket date
   */
  private getBucketDate(date: Date, bucketSizeHours: number): Date {
    const timestamp = date.getTime();
    const bucketMs = bucketSizeHours * 60 * 60 * 1000;
    const bucketIndex = Math.floor(timestamp / bucketMs);
    return new Date(bucketIndex * bucketMs);
  }

  /**
   * Extract and add keywords to bucket
   * @param bucket - Time bucket
   * @param text - Text to extract keywords from
   */
  private addKeywordsToBucket(bucket: TimeBucket, text: string): void {
    // Simple keyword extraction
    const words = text
      .toLowerCase()
      .replace(/[^\w\s]/g, ' ')
      .split(/\s+/)
      .filter(word => word.length >= 4 && !this.isStopWord(word));

    for (const word of words) {
      bucket.keywords.set(word, (bucket.keywords.get(word) || 0) + 1);
    }
  }

  /**
   * Check if word is a stop word
   * @param word - Word to check
   * @returns True if stop word
   */
  private isStopWord(word: string): boolean {
    const stopWords = new Set([
      'the', 'this', 'that', 'with', 'from', 'have', 'been', 'were',
      'they', 'them', 'their', 'there', 'here', 'where', 'when', 'what',
      'which', 'each', 'about', 'into', 'through', 'during', 'before',
      'after', 'above', 'below', 'between', 'under', 'again', 'further',
    ]);

    return stopWords.has(word);
  }

  /**
   * Get top keywords from bucket
   * @param bucket - Time bucket
   * @param limit - Maximum number of keywords
   * @returns Array of top keywords
   */
  private getTopKeywords(bucket: TimeBucket, limit: number): string[] {
    return Array.from(bucket.keywords.entries())
      .sort((a, b) => b[1] - a[1])
      .slice(0, limit)
      .map(([word]) => word);
  }

  /**
   * Calculate trend statistics
   * @param trendData - Array of trend data points
   * @returns Trend statistics
   */
  getTrendStats(trendData: TrendData[]): {
    totalPosts: number;
    totalComments: number;
    avgDailyPosts: number;
    avgDailyComments: number;
    peakDate: Date | null;
    peakPosts: number;
  } {
    if (trendData.length === 0) {
      return {
        totalPosts: 0,
        totalComments: 0,
        avgDailyPosts: 0,
        avgDailyComments: 0,
        peakDate: null,
        peakPosts: 0,
      };
    }

    const totalPosts = trendData.reduce((sum, t) => sum + t.postCount, 0);
    const totalComments = trendData.reduce((sum, t) => sum + t.commentCount, 0);

    let peakDate = trendData[0].date;
    let peakPosts = trendData[0].postCount;

    for (const trend of trendData) {
      if (trend.postCount > peakPosts) {
        peakPosts = trend.postCount;
        peakDate = trend.date;
      }
    }

    return {
      totalPosts,
      totalComments,
      avgDailyPosts: totalPosts / trendData.length,
      avgDailyComments: totalComments / trendData.length,
      peakDate,
      peakPosts,
    };
  }
}
