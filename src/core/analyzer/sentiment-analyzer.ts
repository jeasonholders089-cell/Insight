/**
 * Sentiment Analyzer
 * Analyzes sentiment of Reddit posts and comments
 */

import Sentiment from 'sentiment';
import { RedditPost, RedditComment } from '../../types/reddit.types';
import { SentimentResult, TrendData } from '../../types/analysis.types';
import { SENTIMENT } from '../../config/constants';
import { logger } from '../../config/logger';

/**
 * Sentiment analysis result with extended information
 */
export interface ExtendedSentimentResult extends SentimentResult {
  /** Raw score from sentiment library */
  rawScore: number;
  /** Comparative score (normalized by token count) */
  comparative: number;
  /** Positive words found */
  positiveWords: string[];
  /** Negative words found */
  negativeWords: string[];
}

/**
 * Sentiment trend data
 */
export interface SentimentTrend {
  date: Date;
  avgScore: number;
  positiveCount: number;
  negativeCount: number;
  neutralCount: number;
  totalCount: number;
}

/**
 * Sentiment analyzer service
 */
export class SentimentAnalyzer {
  private sentiment: Sentiment;
  private domainVocabulary: Record<string, number>;

  constructor() {
    this.sentiment = new Sentiment();
    this.domainVocabulary = this.getDomainVocabulary();
    this.registerDomainVocabulary();
    logger.info('Sentiment analyzer initialized');
  }

  /**
   * Analyze sentiment of posts and comments
   * @param posts - Array of Reddit posts
   * @param comments - Array of Reddit comments
   * @returns Sentiment analysis results
   */
  async analyze(
    posts: RedditPost[],
    comments: RedditComment[]
  ): Promise<{
    overall: {
      positive: number;
      negative: number;
      neutral: number;
      avgScore: number;
    };
    distribution: ExtendedSentimentResult[];
    trend: TrendData[];
  }> {
    logger.info('Starting sentiment analysis', {
      postCount: posts.length,
      commentCount: comments.length,
    });

    const results: ExtendedSentimentResult[] = [];

    // Analyze posts
    for (const post of posts) {
      const text = this.combinePostText(post);
      const result = this.analyzeText(text, 'post', post.id);
      results.push(result);
    }

    // Analyze comments
    for (const comment of comments) {
      const result = this.analyzeText(comment.body, 'comment', comment.id);
      results.push(result);
    }

    // Calculate overall statistics
    const overall = this.calculateOverallStats(results);

    // Calculate trend data
    const trend = this.calculateTrend(posts, comments, results);

    logger.info('Sentiment analysis complete', {
      totalItems: results.length,
      avgScore: overall.avgScore,
      positiveRatio: overall.positive,
      negativeRatio: overall.negative,
    });

    return {
      overall,
      distribution: results,
      trend,
    };
  }

  /**
   * Analyze sentiment of a single text
   * @param text - Text to analyze
   * @param type - Content type
   * @param id - Content ID
   * @returns Sentiment result
   */
  analyzeText(text: string, type: 'post' | 'comment', id: string): ExtendedSentimentResult {
    const scoreResult = this.sentiment.analyze(text);

    // Normalize score to -1 to 1 range
    const normalizedScore = this.normalizeScore(scoreResult.score);

    // Determine label
    const label = this.getLabel(normalizedScore);

    // Calculate confidence
    const confidence = Math.min(Math.abs(normalizedScore) * 1.5, 1);

    return {
      id,
      type,
      score: normalizedScore,
      label,
      confidence,
      keywords: [...scoreResult.positive.slice(0, 3), ...scoreResult.negative.slice(0, 3)],
      rawScore: scoreResult.score,
      comparative: scoreResult.comparative,
      positiveWords: scoreResult.positive,
      negativeWords: scoreResult.negative,
    };
  }

  /**
   * Calculate overall sentiment statistics
   * @param results - Array of sentiment results
   * @returns Overall statistics
   */
  private calculateOverallStats(results: ExtendedSentimentResult[]): {
    positive: number;
    negative: number;
    neutral: number;
    avgScore: number;
  } {
    const total = results.length;
    if (total === 0) {
      return { positive: 0, negative: 0, neutral: 0, avgScore: 0 };
    }

    const positive = results.filter(r => r.label === 'positive').length;
    const negative = results.filter(r => r.label === 'negative').length;
    const neutral = results.filter(r => r.label === 'neutral').length;
    const avgScore = results.reduce((sum, r) => sum + r.score, 0) / total;

    return {
      positive: positive / total,
      negative: negative / total,
      neutral: neutral / total,
      avgScore,
    };
  }

  /**
   * Calculate sentiment trend over time
   * @param posts - Array of posts
   * @param comments - Array of comments
   * @param results - Sentiment results
   * @returns Trend data array
   */
  private calculateTrend(
    posts: RedditPost[],
    comments: RedditComment[],
    results: ExtendedSentimentResult[]
  ): TrendData[] {
    // Create a map of ID to result
    const resultMap = new Map<string, ExtendedSentimentResult>();
    for (const result of results) {
      resultMap.set(result.id, result);
    }

    // Create date buckets (by day)
    const dateMap = new Map<string, SentimentTrend>();

    // Process posts
    for (const post of posts) {
      const dateKey = this.getDateKey(post.createdAt);
      const result = resultMap.get(post.id);

      if (result) {
        if (!dateMap.has(dateKey)) {
          dateMap.set(dateKey, {
            date: post.createdAt,
            avgScore: 0,
            positiveCount: 0,
            negativeCount: 0,
            neutralCount: 0,
            totalCount: 0,
          });
        }

        const trend = dateMap.get(dateKey)!;
        trend.avgScore += result.score;
        trend.totalCount++;

        if (result.label === 'positive') trend.positiveCount++;
        else if (result.label === 'negative') trend.negativeCount++;
        else trend.neutralCount++;
      }
    }

    // Process comments
    for (const comment of comments) {
      const dateKey = this.getDateKey(comment.createdAt);
      const result = resultMap.get(comment.id);

      if (result) {
        if (!dateMap.has(dateKey)) {
          dateMap.set(dateKey, {
            date: comment.createdAt,
            avgScore: 0,
            positiveCount: 0,
            negativeCount: 0,
            neutralCount: 0,
            totalCount: 0,
          });
        }

        const trend = dateMap.get(dateKey)!;
        trend.avgScore += result.score;
        trend.totalCount++;

        if (result.label === 'positive') trend.positiveCount++;
        else if (result.label === 'negative') trend.negativeCount++;
        else trend.neutralCount++;
      }
    }

    // Convert to trend data array
    const trendData: TrendData[] = [];
    for (const [key, trend] of dateMap) {
      trend.avgScore = trend.avgScore / trend.totalCount;

      // Get top keywords for this period (simplified)
      const topKeywords: string[] = [];

      trendData.push({
        date: trend.date,
        postCount: 0, // Would need separate tracking
        commentCount: trend.totalCount,
        avgSentiment: trend.avgScore,
        topKeywords,
      });
    }

    // Sort by date
    return trendData.sort((a, b) => a.date.getTime() - b.date.getTime());
  }

  /**
   * Normalize sentiment score to -1 to 1 range
   * @param score - Raw score from sentiment library
   * @returns Normalized score
   */
  private normalizeScore(score: number): number {
    // Sentiment library can produce scores outside -1 to 1
    // Normalize by dividing by a factor
    const normalized = score / 10;
    return Math.max(SENTIMENT.MIN_SCORE, Math.min(SENTIMENT.MAX_SCORE, normalized));
  }

  /**
   * Get sentiment label from score
   * @param score - Normalized sentiment score
   * @returns Sentiment label
   */
  private getLabel(score: number): 'positive' | 'negative' | 'neutral' {
    if (score > SENTIMENT.POSITIVE_THRESHOLD) return 'positive';
    if (score < SENTIMENT.NEGATIVE_THRESHOLD) return 'negative';
    return 'neutral';
  }

  /**
   * Get date key for grouping (by day)
   * @param date - Date to format
   * @returns Date key string
   */
  private getDateKey(date: Date): string {
    return date.toISOString().split('T')[0];
  }

  /**
   * Combine post title and selftext for analysis
   * @param post - Reddit post
   * @returns Combined text
   */
  private combinePostText(post: RedditPost): string {
    return `${post.title}\n\n${post.selftext || ''}`;
  }

  /**
   * Get domain-specific vocabulary
   * Words that are specific to Reddit/product discussions
   */
  private getDomainVocabulary(): Record<string, number> {
    return {
      // Product/feature related
      'feature': 2,
      'functionality': 2,
      'intuitive': 3,
      'user-friendly': 3,
      'clunky': -3,
      'buggy': -4,
      'glitchy': -3,
      'broken': -4,
      'seamless': 4,
      'smooth': 3,

      // Support/service
      'helpful': 3,
      'responsive': 3,
      'useless': -3,
      'ignored': -3,

      // Value/pricing
      'worth-it': 4,
      'overpriced': -3,
      'expensive': -2,
      'affordable': 3,
      'cheap': -2,
      'value': 2,

      // Performance
      'fast': 2,
      'slow': -2,
      'laggy': -3,
      'crashes': -4,
      'stable': 3,
      'reliable': 3,

      // General positive
      'awesome': 4,
      'amazing': 4,
      'excellent': 4,
      'great': 3,
      'good': 2,
      'love': 4,
      'recommend': 3,

      // General negative
      'terrible': -4,
      'horrible': -4,
      'awful': -4,
      'bad': -3,
      'poor': -3,
      'hate': -4,
      'disappointed': -3,
      'frustrating': -3,
    };
  }

  /**
   * Register domain vocabulary with sentiment analyzer
   */
  private registerDomainVocabulary(): void {
    // Use the registerLanguage API properly with labels
    // The sentiment library requires a labels property
    const languageModule: any = {
      labels: this.domainVocabulary
    };
    this.sentiment.registerLanguage('en', languageModule);
    logger.debug('Domain vocabulary registered');
  }
}
