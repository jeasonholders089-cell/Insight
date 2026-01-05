/**
 * Analyzer Service
 * Main service that orchestrates all analysis modules
 * Supports both traditional NLP analysis and Qwen3 AI-powered analysis
 */

import { v4 as uuidv4 } from 'uuid';
import { RedditPost, RedditComment } from '../../types/reddit.types';
import { AnalysisResult, AnalysisConfig, PainPointCategory } from '../../types/analysis.types';
import { SentimentAnalyzer } from './sentiment-analyzer';
import { KeywordExtractor } from './keyword-extractor';
import { PainPointDetector } from './pain-point-detector';
import { TrendAnalyzer } from './trend-analyzer';
import { Qwen3ClientService, AnalysisResult as Qwen3AnalysisResult } from '../ai/qwen3-client';
import { logger } from '../../config/logger';
import { config } from '../../config/env';

/**
 * Default analysis configuration
 */
const DEFAULT_ANALYSIS_CONFIG: AnalysisConfig = {
  includeSentiment: true,
  includeKeywords: true,
  includePainPoints: true,
  includeTrends: true,
  maxKeywords: 50,
  maxPainPoints: 50,
};

/**
 * Main analyzer service
 */
export class AnalyzerService {
  private sentimentAnalyzer: SentimentAnalyzer;
  private keywordExtractor: KeywordExtractor;
  private painPointDetector: PainPointDetector;
  private trendAnalyzer: TrendAnalyzer;
  private qwen3Client: Qwen3ClientService;
  private readonly useAI: boolean;

  constructor() {
    this.sentimentAnalyzer = new SentimentAnalyzer();
    this.keywordExtractor = new KeywordExtractor();
    this.painPointDetector = new PainPointDetector();
    this.trendAnalyzer = new TrendAnalyzer();
    this.qwen3Client = new Qwen3ClientService();
    // Use AI analysis if Qwen3 API key is configured
    this.useAI = !!config.qwen3.apiKey && config.qwen3.apiKey.length > 10;
    logger.info('Analyzer service initialized', { useAI: this.useAI });
  }

  /**
   * Perform complete analysis on Reddit data
   * @param posts - Array of Reddit posts
   * @param comments - Array of Reddit comments
   * @param config - Analysis configuration
   * @returns Complete analysis result
   */
  async analyze(
    posts: RedditPost[],
    comments: RedditComment[],
    config: Partial<AnalysisConfig> = {}
  ): Promise<AnalysisResult> {
    // Use AI-powered analysis if enabled and data is substantial enough
    if (this.useAI && posts.length >= 5) {
      logger.info('Using Qwen3 AI-powered analysis');
      return await this.analyzeWithAI(posts, comments, config);
    }

    // Fall back to traditional NLP analysis
    logger.info('Using traditional NLP analysis');
    return await this.analyzeWithNLP(posts, comments, config);
  }

  /**
   * Perform AI-powered analysis using Qwen3
   * @param posts - Array of Reddit posts
   * @param comments - Array of Reddit comments
   * @param config - Analysis configuration
   * @returns Complete analysis result
   */
  private async analyzeWithAI(
    posts: RedditPost[],
    comments: RedditComment[],
    config: Partial<AnalysisConfig> = {}
  ): Promise<AnalysisResult> {
    const analysisConfig = { ...DEFAULT_ANALYSIS_CONFIG, ...config };
    const analysisId = uuidv4();

    logger.info('Starting AI-powered analysis', {
      analysisId,
      postCount: posts.length,
      commentCount: comments.length,
    });

    const dataRange = this.calculateDateRange(posts, comments);

    try {
      // Get AI analysis from Qwen3
      const aiResult: Qwen3AnalysisResult = await this.qwen3Client.analyzeRedditData(posts, comments);

      // Convert Qwen3 result to AnalysisResult format
      const result: AnalysisResult = {
        id: analysisId,
        taskId: '', // To be filled by caller
        createdAt: new Date(),
        dataRange,
        sentiment: this.convertAISentiment(aiResult.sentiment),
        keywords: this.convertAIKeywords(aiResult.keywords),
        topics: this.convertAITopics(aiResult.topics),
        painPoints: this.convertAIPainPoints(aiResult.painPoints),
        stats: {
          totalPosts: posts.length,
          totalComments: comments.length,
          uniqueUsers: this.countUniqueUsers(posts),
          avgEngagement: this.calculateAvgEngagement(posts),
          dateRange: dataRange,
        },
      };

      logger.info('AI analysis complete', {
        analysisId,
        keywordCount: result.keywords.length,
        painPointCount: result.painPoints.length,
      });

      return result;
    } catch (error) {
      logger.warn('AI analysis failed, falling back to NLP analysis', {
        error: (error as Error).message,
      });
      return await this.analyzeWithNLP(posts, comments, config);
    }
  }

  /**
   * Perform traditional NLP-based analysis
   * @param posts - Array of Reddit posts
   * @param comments - Array of Reddit comments
   * @param config - Analysis configuration
   * @returns Complete analysis result
   */
  private async analyzeWithNLP(
    posts: RedditPost[],
    comments: RedditComment[],
    config: Partial<AnalysisConfig> = {}
  ): Promise<AnalysisResult> {
    const analysisConfig = { ...DEFAULT_ANALYSIS_CONFIG, ...config };
    const analysisId = uuidv4();

    logger.info('Starting complete analysis', {
      analysisId,
      postCount: posts.length,
      commentCount: comments.length,
    });

    // Calculate date range
    const dataRange = this.calculateDateRange(posts, comments);

    // Initialize result
    const result: AnalysisResult = {
      id: analysisId,
      taskId: '', // To be filled by caller
      createdAt: new Date(),
      dataRange,
      sentiment: {
        overall: { positive: 0, negative: 0, neutral: 0, avgScore: 0 },
        distribution: [],
        trend: [],
      },
      keywords: [],
      topics: [], // Topic clustering for Phase 3+
      painPoints: [],
      stats: {
        totalPosts: posts.length,
        totalComments: comments.length,
        uniqueUsers: this.countUniqueUsers(posts),
        avgEngagement: this.calculateAvgEngagement(posts),
        dateRange: dataRange,
      },
    };

    // Run analyses in parallel for efficiency
    const analyses: Promise<any>[] = [];

    if (analysisConfig.includeSentiment) {
      analyses.push(this.runSentimentAnalysis(posts, comments).then(r => {
        result.sentiment = r;
      }));
    }

    if (analysisConfig.includeKeywords) {
      analyses.push(this.runKeywordExtraction(posts, comments, analysisConfig.maxKeywords!).then(r => {
        result.keywords = r;
      }));
    }

    if (analysisConfig.includePainPoints) {
      analyses.push(this.runPainPointDetection(comments, analysisConfig.maxPainPoints!).then(r => {
        result.painPoints = r;
      }));
    }

    if (analysisConfig.includeTrends) {
      analyses.push(this.runTrendAnalysis(posts, comments).then(r => {
        result.sentiment.trend = r;
      }));
    }

    // Wait for all analyses to complete
    await Promise.all(analyses);

    logger.info('Analysis complete', {
      analysisId,
      keywordCount: result.keywords.length,
      painPointCount: result.painPoints.length,
    });

    return result;
  }

  /**
   * Run sentiment analysis
   * @param posts - Array of posts
   * @param comments - Array of comments
   * @returns Sentiment analysis results
   */
  private async runSentimentAnalysis(posts: RedditPost[], comments: RedditComment[]) {
    return await this.sentimentAnalyzer.analyze(posts, comments);
  }

  /**
   * Run keyword extraction
   * @param posts - Array of posts
   * @param comments - Array of comments
   * @param maxKeywords - Maximum keywords to extract
   * @returns Array of keywords
   */
  private async runKeywordExtraction(
    posts: RedditPost[],
    comments: RedditComment[],
    maxKeywords: number
  ) {
    return await this.keywordExtractor.extract(posts, comments, { maxKeywords });
  }

  /**
   * Run pain point detection
   * @param comments - Array of comments
   * @param maxPainPoints - Maximum pain points to detect
   * @returns Array of pain points
   */
  private async runPainPointDetection(comments: RedditComment[], maxPainPoints: number) {
    return await this.painPointDetector.detect(comments, { maxPainPoints });
  }

  /**
   * Run trend analysis
   * @param posts - Array of posts
   * @param comments - Array of comments
   * @returns Array of trend data
   */
  private async runTrendAnalysis(posts: RedditPost[], comments: RedditComment[]) {
    return await this.trendAnalyzer.analyze(posts, comments);
  }

  /**
   * Calculate date range from posts and comments
   * @param posts - Array of posts
   * @param comments - Array of comments
   * @returns Date range object
   */
  private calculateDateRange(posts: RedditPost[], comments: RedditComment[]): {
    startDate: Date;
    endDate: Date;
  } {
    const allDates: Date[] = [];

    for (const post of posts) {
      allDates.push(post.createdAt);
    }

    for (const comment of comments) {
      allDates.push(comment.createdAt);
    }

    if (allDates.length === 0) {
      return {
        startDate: new Date(),
        endDate: new Date(),
      };
    }

    allDates.sort((a, b) => a.getTime() - b.getTime());

    return {
      startDate: allDates[0],
      endDate: allDates[allDates.length - 1],
    };
  }

  /**
   * Count unique users
   * @param posts - Array of posts
   * @returns Number of unique users
   */
  private countUniqueUsers(posts: RedditPost[]): number {
    const users = new Set<string>();

    for (const post of posts) {
      users.add(post.author);
    }

    return users.size;
  }

  /**
   * Calculate average engagement
   * @param posts - Array of posts
   * @returns Average engagement (comments per post)
   */
  private calculateAvgEngagement(posts: RedditPost[]): number {
    if (posts.length === 0) return 0;

    const totalComments = posts.reduce((sum, post) => sum + post.numComments, 0);
    return totalComments / posts.length;
  }

  /**
   * Get analysis summary
   * @param result - Analysis result
   * @returns Summary string
   */
  getSummary(result: AnalysisResult): string {
    const lines: string[] = [];

    lines.push('=== Analysis Summary ===');
    lines.push(`Analysis ID: ${result.id}`);
    lines.push(`Date Range: ${result.dataRange.startDate.toISOString()} to ${result.dataRange.endDate.toISOString()}`);
    lines.push('');

    // Stats
    lines.push('Statistics:');
    lines.push(`  Posts: ${result.stats.totalPosts}`);
    lines.push(`  Comments: ${result.stats.totalComments}`);
    lines.push(`  Unique Users: ${result.stats.uniqueUsers}`);
    lines.push(`  Avg Engagement: ${result.stats.avgEngagement.toFixed(2)} comments/post`);
    lines.push('');

    // Sentiment
    lines.push('Sentiment:');
    lines.push(`  Positive: ${(result.sentiment.overall.positive * 100).toFixed(1)}%`);
    lines.push(`  Negative: ${(result.sentiment.overall.negative * 100).toFixed(1)}%`);
    lines.push(`  Neutral: ${(result.sentiment.overall.neutral * 100).toFixed(1)}%`);
    lines.push(`  Average Score: ${result.sentiment.overall.avgScore.toFixed(2)}`);
    lines.push('');

    // Top keywords
    lines.push('Top 5 Keywords:');
    for (const kw of result.keywords.slice(0, 5)) {
      lines.push(`  ${kw.word}: ${kw.frequency} mentions`);
    }
    lines.push('');

    // Top pain points
    if (result.painPoints.length > 0) {
      lines.push('Top 3 Pain Points:');
      for (const pp of result.painPoints.slice(0, 3)) {
        lines.push(`  [${pp.severity.toUpperCase()}] ${pp.category}: ${pp.mentions} mentions`);
      }
    }

    return lines.join('\n');
  }

  /**
   * Convert Qwen3 sentiment to internal format
   */
  private convertAISentiment(aiSentiment: Qwen3AnalysisResult['sentiment']): AnalysisResult['sentiment'] {
    const score = aiSentiment.score;
    let positive = 0, negative = 0, neutral = 0;

    if (aiSentiment.overall === 'positive') {
      positive = 0.7;
      neutral = 0.2;
      negative = 0.1;
    } else if (aiSentiment.overall === 'negative') {
      negative = 0.7;
      neutral = 0.2;
      positive = 0.1;
    } else {
      neutral = 0.7;
      positive = 0.15;
      negative = 0.15;
    }

    return {
      overall: {
        positive,
        negative,
        neutral,
        avgScore: score,
      },
      distribution: [],
      trend: [],
    };
  }

  /**
   * Convert Qwen3 keywords to internal format
   */
  private convertAIKeywords(aiKeywords: Qwen3AnalysisResult['keywords']): AnalysisResult['keywords'] {
    return aiKeywords.map(kw => ({
      word: kw.text,
      frequency: Math.round(kw.relevance * 100),
      weight: kw.relevance,
      tfidf: kw.relevance,
      contexts: [],
    }));
  }

  /**
   * Convert Qwen3 topics to internal format
   */
  private convertAITopics(aiTopics: Qwen3AnalysisResult['topics']): AnalysisResult['topics'] {
    return aiTopics.map((topic, index) => ({
      id: `topic-${index}`,
      name: topic,
      keywords: [topic],
      postCount: 0,
      avgSentiment: 0,
      topPosts: [],
      relatedTopics: [],
    }));
  }

  /**
   * Convert Qwen3 pain points to internal format
   */
  private convertAIPainPoints(aiPainPoints: Qwen3AnalysisResult['painPoints']): AnalysisResult['painPoints'] {
    return aiPainPoints.map((pp, index) => ({
      id: `pain-point-${index}`,
      category: this.mapPainPointCategory(pp.category),
      description: pp.description + (pp.impact ? `\n\n影响: ${pp.impact}` : ''),
      severity: pp.severity,
      mentions: pp.mentions,
      avgSentiment: pp.severity === 'high' ? -0.5 : pp.severity === 'medium' ? -0.2 : 0,
      examples: (pp.userQuotes || []).slice(0, 3).map((quote, i) => ({
        text: quote,
        source: `user-quote-${i}`,
        sentiment: pp.severity === 'high' ? -0.5 : pp.severity === 'medium' ? -0.2 : 0,
      })),
    }));
  }

  /**
   * Map Qwen3 pain point category to internal category
   */
  private mapPainPointCategory(category: string): PainPointCategory {
    const lower = category.toLowerCase();
    if (lower.includes('feature') || lower.includes('function')) return 'feature';
    if (lower.includes('slow') || lower.includes('crash') || lower.includes('performance')) return 'performance';
    if (lower.includes('ux') || lower.includes('ui') || lower.includes('design') || lower.includes('interface')) return 'ux';
    if (lower.includes('price') || lower.includes('cost') || lower.includes('payment')) return 'pricing';
    if (lower.includes('bug') || lower.includes('error')) return 'bug';
    if (lower.includes('support') || lower.includes('service') || lower.includes('help')) return 'support';
    return 'other';
  }
}
