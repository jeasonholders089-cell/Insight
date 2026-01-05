/**
 * Data Validator
 * Validates collected Reddit data for quality and completeness
 */

import { RedditPost, RedditComment, RedditData } from '../../types/reddit.types';
import { logger } from '../../config/logger';

/**
 * Validation result
 */
export interface ValidationResult {
  isValid: boolean;
  errors: string[];
  warnings: string[];
  stats: {
    totalPosts: number;
    validPosts: number;
    totalComments: number;
    validComments: number;
  };
}

/**
 * Data validation options
 */
export interface ValidationOptions {
  /** Minimum number of posts required */
  minPosts?: number;
  /** Minimum number of comments required */
  minComments?: number;
  /** Whether to check for empty content */
  checkEmptyContent?: boolean;
  /** Whether to validate dates */
  validateDates?: boolean;
  /** Whether to check for deleted/removed content */
  checkDeletedContent?: boolean;
}

/**
 * Default validation options
 */
const DEFAULT_VALIDATION_OPTIONS: ValidationOptions = {
  minPosts: 1,
  minComments: 0,
  checkEmptyContent: true,
  validateDates: true,
  checkDeletedContent: true,
};

/**
 * Service for validating Reddit data
 */
export class DataValidator {
  /**
   * Validate complete Reddit dataset
   * @param data - Reddit data to validate
   * @param options - Validation options
   * @returns Validation result
   */
  validate(data: RedditData, options: ValidationOptions = {}): ValidationResult {
    const opts = { ...DEFAULT_VALIDATION_OPTIONS, ...options };
    const errors: string[] = [];
    const warnings: string[] = [];

    logger.info('Starting data validation', {
      postCount: data.posts.length,
      commentCount: data.comments.length,
    });

    // Validate posts
    const postValidation = this.validatePosts(data.posts, opts);
    errors.push(...postValidation.errors);
    warnings.push(...postValidation.warnings);

    // Validate comments
    const commentValidation = this.validateComments(data.comments, opts);
    errors.push(...commentValidation.errors);
    warnings.push(...commentValidation.warnings);

    // Check minimum counts
    if (opts.minPosts && data.posts.length < opts.minPosts) {
      errors.push(`Insufficient posts: ${data.posts.length} (minimum: ${opts.minPosts})`);
    }

    if (opts.minComments && data.comments.length < opts.minComments) {
      errors.push(`Insufficient comments: ${data.comments.length} (minimum: ${opts.minComments})`);
    }

    // Check for metadata
    if (!data.metadata) {
      warnings.push('Missing metadata');
    }

    const result: ValidationResult = {
      isValid: errors.length === 0,
      errors,
      warnings,
      stats: {
        totalPosts: data.posts.length,
        validPosts: postValidation.validCount,
        totalComments: data.comments.length,
        validComments: commentValidation.validCount,
      },
    };

    logger.info('Data validation complete', {
      isValid: result.isValid,
      errorCount: errors.length,
      warningCount: warnings.length,
    });

    return result;
  }

  /**
   * Validate posts array
   * @param posts - Posts to validate
   * @param options - Validation options
   * @returns Validation result for posts
   */
  private validatePosts(posts: RedditPost[], options: ValidationOptions): {
    errors: string[];
    warnings: string[];
    validCount: number;
  } {
    const errors: string[] = [];
    const warnings: string[] = [];
    let validCount = 0;

    for (let i = 0; i < posts.length; i++) {
      const post = posts[i];
      const postErrors = this.validatePost(post, options);

      if (postErrors.length > 0) {
        errors.push(...postErrors.map(e => `Post[${i}]: ${e}`));
      } else {
        validCount++;
      }
    }

    return { errors, warnings, validCount };
  }

  /**
   * Validate comments array
   * @param comments - Comments to validate
   * @param options - Validation options
   * @returns Validation result for comments
   */
  private validateComments(comments: RedditComment[], options: ValidationOptions): {
    errors: string[];
    warnings: string[];
    validCount: number;
  } {
    const errors: string[] = [];
    const warnings: string[] = [];
    let validCount = 0;

    for (let i = 0; i < comments.length; i++) {
      const comment = comments[i];
      const commentErrors = this.validateComment(comment, options);

      if (commentErrors.length > 0) {
        errors.push(...commentErrors.map(e => `Comment[${i}]: ${e}`));
      } else {
        validCount++;
      }
    }

    return { errors, warnings, validCount };
  }

  /**
   * Validate a single post
   * @param post - Post to validate
   * @param options - Validation options
   * @returns Array of error messages (empty if valid)
   */
  private validatePost(post: RedditPost, options: ValidationOptions): string[] {
    const errors: string[] = [];

    // Check required fields
    if (!post.id) {
      errors.push('Missing ID');
    }

    if (!post.title) {
      errors.push('Missing title');
    }

    // Check for empty content
    if (options.checkEmptyContent && !post.selftext && post.isSelf) {
      errors.push('Self post has no content');
    }

    // Check for deleted/removed content
    if (options.checkDeletedContent) {
      if (post.author === '[deleted]') {
        errors.push('Author deleted');
      }

      if (post.selftext === '[deleted]') {
        errors.push('Content deleted');
      }

      if (post.selftext === '[removed]') {
        errors.push('Content removed by moderator');
      }
    }

    // Validate dates
    if (options.validateDates) {
      if (!post.createdAt || isNaN(post.createdAt.getTime())) {
        errors.push('Invalid creation date');
      }

      if (post.updatedAt && isNaN(post.updatedAt.getTime())) {
        errors.push('Invalid update date');
      }
    }

    // Check scores
    if (typeof post.score !== 'number') {
      errors.push('Invalid score');
    }

    if (post.upvoteRatio < 0 || post.upvoteRatio > 1) {
      errors.push('Invalid upvote ratio');
    }

    return errors;
  }

  /**
   * Validate a single comment
   * @param comment - Comment to validate
   * @param options - Validation options
   * @returns Array of error messages (empty if valid)
   */
  private validateComment(comment: RedditComment, options: ValidationOptions): string[] {
    const errors: string[] = [];

    // Check required fields
    if (!comment.id) {
      errors.push('Missing ID');
    }

    // Check for empty body
    if (options.checkEmptyContent && !comment.body) {
      errors.push('Empty comment body');
    }

    // Check for deleted/removed content
    if (options.checkDeletedContent) {
      if (comment.author === '[deleted]') {
        errors.push('Author deleted');
      }

      if (comment.body === '[deleted]') {
        errors.push('Comment deleted');
      }

      if (comment.body === '[removed]') {
        errors.push('Comment removed');
      }
    }

    // Validate dates
    if (options.validateDates) {
      if (!comment.createdAt || isNaN(comment.createdAt.getTime())) {
        errors.push('Invalid creation date');
      }
    }

    // Check depth
    if (typeof comment.depth !== 'number' || comment.depth < 0) {
      errors.push('Invalid depth');
    }

    return errors;
  }

  /**
   * Filter out invalid posts
   * @param posts - Posts to filter
   * @param options - Validation options
   * @returns Filtered array of valid posts
   */
  filterValidPosts(posts: RedditPost[], options: ValidationOptions = {}): RedditPost[] {
    const opts = { ...DEFAULT_VALIDATION_OPTIONS, ...options };

    return posts.filter(post => {
      const errors = this.validatePost(post, opts);
      return errors.length === 0;
    });
  }

  /**
   * Filter out invalid comments
   * @param comments - Comments to filter
   * @param options - Validation options
   * @returns Filtered array of valid comments
   */
  filterValidComments(comments: RedditComment[], options: ValidationOptions = {}): RedditComment[] {
    const opts = { ...DEFAULT_VALIDATION_OPTIONS, ...options };

    return comments.filter(comment => {
      const errors = this.validateComment(comment, opts);
      return errors.length === 0;
    });
  }

  /**
   * Get validation statistics for a dataset
   * @param data - Reddit data to analyze
   * @returns Statistics about data quality
   */
  getDataQualityStats(data: RedditData): {
    postsWithDeletedAuthor: number;
    postsWithDeletedContent: number;
    commentsWithDeletedAuthor: number;
    commentsWithDeletedContent: number;
    emptyPosts: number;
    emptyComments: number;
    scoreDistribution: {
      avg: number;
      min: number;
      max: number;
    };
  } {
    let postsWithDeletedAuthor = 0;
    let postsWithDeletedContent = 0;
    let commentsWithDeletedAuthor = 0;
    let commentsWithDeletedContent = 0;
    let emptyPosts = 0;
    let emptyComments = 0;

    let totalPostScore = 0;
    let minPostScore = Infinity;
    let maxPostScore = -Infinity;

    for (const post of data.posts) {
      if (post.author === '[deleted]') postsWithDeletedAuthor++;
      if (post.selftext === '[deleted]' || post.selftext === '[removed]') postsWithDeletedContent++;
      if (!post.selftext && post.isSelf) emptyPosts++;

      totalPostScore += post.score;
      minPostScore = Math.min(minPostScore, post.score);
      maxPostScore = Math.max(maxPostScore, post.score);
    }

    for (const comment of data.comments) {
      if (comment.author === '[deleted]') commentsWithDeletedAuthor++;
      if (comment.body === '[deleted]' || comment.body === '[removed]') commentsWithDeletedContent++;
      if (!comment.body || comment.body.trim() === '') emptyComments++;
    }

    return {
      postsWithDeletedAuthor,
      postsWithDeletedContent,
      commentsWithDeletedAuthor,
      commentsWithDeletedContent,
      emptyPosts,
      emptyComments,
      scoreDistribution: {
        avg: data.posts.length > 0 ? totalPostScore / data.posts.length : 0,
        min: minPostScore === Infinity ? 0 : minPostScore,
        max: maxPostScore === -Infinity ? 0 : maxPostScore,
      },
    };
  }
}
