/**
 * Reddit Scraper Service
 * High-level interface for Reddit data collection
 */

import { v4 as uuidv4 } from 'uuid';
import { ApifyClientService } from './apify-client';
import { RedditData, ApifyDatasetItem } from '../../types/reddit.types';
import { CollectionConfig, CollectionResult } from '../../types/apify.types';
import { logger } from '../../config/logger';
import { APIFY, REDDIT } from '../../config/constants';

/**
 * Service for collecting Reddit data
 */
export class RedditScraperService {
  private apifyClient: ApifyClientService;

  constructor() {
    this.apifyClient = new ApifyClientService();
  }

  /**
   * Collect Reddit data based on configuration
   * @param config - Collection configuration
   * @returns Promise with collection result
   */
  async collect(config: CollectionConfig): Promise<CollectionResult> {
    const taskId = uuidv4();

    try {
      logger.info('Starting Reddit data collection', {
        taskId,
        subreddits: config.subreddits,
        keywords: config.keywords,
        urls: config.urls,
      });

      // Build Apify scraper configuration
      const scraperConfig = this.buildScraperConfig(config);

      // Start the scraping task
      const runId = await this.apifyClient.startScraping(scraperConfig);

      logger.info('Apify run started', { taskId, runId });

      // Wait for completion
      const runInfo = await this.apifyClient.waitForRunCompletion(runId);

      if (runInfo.status !== 'SUCCEEDED') {
        throw new Error(`Apify run failed with status: ${runInfo.status}`);
      }

      if (!runInfo.defaultDatasetId) {
        throw new Error('No dataset ID returned from Apify');
      }

      // Fetch and process the data
      const rawItems = await this.apifyClient.fetchDatasetItems(runInfo.defaultDatasetId);

      logger.info('Raw data fetched from Apify', {
        taskId,
        itemCount: rawItems.length,
      });

      // Parse and categorize the data
      const redditData = this.parseRawData(rawItems);

      logger.info('Reddit data parsed successfully', {
        taskId,
        posts: redditData.posts.length,
        comments: redditData.comments.length,
        subreddits: redditData.subreddits.length,
        users: redditData.users.length,
      });

      // Return collection result
      const result: CollectionResult = {
        taskId,
        postCount: redditData.posts.length,
        commentCount: redditData.comments.length,
        subredditCount: redditData.subreddits.length,
        userCount: redditData.users.length,
        apifyRunId: runId,
        datasetId: runInfo.defaultDatasetId,
      };

      return result;
    } catch (error) {
      logger.error('Reddit data collection failed', {
        taskId,
        error: (error as Error).message,
      });
      throw error;
    }
  }

  /**
   * Collect Reddit data and return parsed data
   * @param config - Collection configuration
   * @returns Promise with parsed Reddit data
   */
  async collectAndParse(config: CollectionConfig): Promise<RedditData> {
    const taskId = uuidv4();

    try {
      logger.info('Starting Reddit data collection (with parse)', {
        taskId,
        subreddits: config.subreddits,
      });

      // Build Apify scraper configuration
      const scraperConfig = this.buildScraperConfig(config);

      // Start the scraping task
      const runId = await this.apifyClient.startScraping(scraperConfig);

      // Wait for completion
      const runInfo = await this.apifyClient.waitForRunCompletion(runId);

      if (runInfo.status !== 'SUCCEEDED') {
        throw new Error(`Apify run failed with status: ${runInfo.status}`);
      }

      if (!runInfo.defaultDatasetId) {
        throw new Error('No dataset ID returned from Apify');
      }

      // Fetch and parse the data
      const rawItems = await this.apifyClient.fetchDatasetItems(runInfo.defaultDatasetId);
      const redditData = this.parseRawData(rawItems);

      return redditData;
    } catch (error) {
      logger.error('Reddit data collection (with parse) failed', {
        taskId,
        error: (error as Error).message,
      });
      throw error;
    }
  }

  /**
   * Build Apify scraper configuration from collection config
   * @param config - User-facing collection configuration
   * @returns Apify scraper configuration
   */
  private buildScraperConfig(config: CollectionConfig): any {
    const scraperConfig: any = {
      sort: config.sort ?? REDDIT.DEFAULT_SORT,
      time: config.time ?? REDDIT.DEFAULT_TIME_RANGE,
      maxItems: config.maxItems ?? APIFY.DEFAULT_MAX_ITEMS,
      maxComments: config.maxComments ?? APIFY.DEFAULT_MAX_COMMENTS,
      includeNSFW: config.includeNSFW ?? false,
      skipComments: false,
      skipUserPosts: false,
      skipCommunity: false,
    };

    // Build start URLs from subreddits
    if (config.subreddits && config.subreddits.length > 0) {
      scraperConfig.startUrls = config.subreddits.map(sub => ({
        url: `https://www.reddit.com/r/${sub}/`,
      }));
    }

    // Build start URLs from direct URLs
    if (config.urls && config.urls.length > 0) {
      scraperConfig.startUrls = [
        ...(scraperConfig.startUrls || []),
        ...config.urls.map(url => ({ url })),
      ];
    }

    // Set searches if keywords provided
    if (config.keywords && config.keywords.length > 0) {
      scraperConfig.searches = config.keywords;
      scraperConfig.searchPosts = true;
      scraperConfig.searchComments = true;
    }

    return scraperConfig;
  }

  /**
   * Parse raw Apify dataset items into typed Reddit data
   * @param items - Raw items from Apify dataset
   * @returns Parsed Reddit data
   */
  private parseRawData(items: ApifyDatasetItem[]): RedditData {
    const posts: RedditData['posts'] = [];
    const comments: RedditData['comments'] = [];
    const subreddits: RedditData['subreddits'] = [];
    const users: RedditData['users'] = [];

    for (const item of items) {
      try {
        // Determine type based on available fields
        const type = item.type || this.inferType(item);

        switch (type) {
          case 'post':
            posts.push(this.parsePost(item));
            break;

          case 'comment':
            comments.push(this.parseComment(item));
            break;

          case 'subreddit':
            subreddits.push(this.parseSubreddit(item));
            break;

          case 'user':
            users.push(this.parseUser(item));
            break;

          default:
            // Try to infer type
            if (item.title && !item.body) {
              posts.push(this.parsePost(item));
            } else if (item.body && item.parent_id) {
              comments.push(this.parseComment(item));
            }
        }
      } catch (error) {
        logger.warn('Failed to parse item', {
          itemId: item.id,
          error: (error as Error).message,
        });
      }
    }

    return {
      posts,
      comments,
      subreddits,
      users,
      metadata: {
        collectedAt: new Date(),
        source: 'apify',
        totalCount: items.length,
      },
    };
  }

  /**
   * Infer item type from available fields
   * @param item - Dataset item
   * @returns Inferred type
   */
  private inferType(item: ApifyDatasetItem): 'post' | 'comment' | 'subreddit' | 'user' {
    if (item.title && !item.body) return 'post';
    if (item.body && item.parent_id) return 'comment';
    if (item.subscribers) return 'subreddit';
    if (item.link_karma !== undefined || item.comment_karma !== undefined) return 'user';
    return 'post'; // Default
  }

  /**
   * Parse a post item
   * @param item - Raw dataset item
   * @returns Parsed post
   */
  private parsePost(item: ApifyDatasetItem): RedditData['posts'][0] {
    return {
      id: item.id || '',
      title: item.title || '',
      selftext: item.selftext || null,
      author: item.author || '[unknown]',
      subreddit: item.subreddit || '',
      score: item.score || 0,
      upvoteRatio: item.upvote_ratio || 0,
      numComments: item.num_comments || 0,
      createdAt: item.created_utc ? new Date(item.created_utc * 1000) : new Date(),
      updatedAt: null, // Apify doesn't provide edit time
      url: item.url || '',
      permalink: item.permalink || '',
      isSelf: !item.url || item.url.includes('reddit.com'),
      over18: item.over_18 || false,
      media: this.parseMedia(item),
      externalLinks: this.extractExternalLinks(item),
    };
  }

  /**
   * Parse a comment item
   * @param item - Raw dataset item
   * @returns Parsed comment
   */
  private parseComment(item: ApifyDatasetItem): RedditData['comments'][0] {
    return {
      id: item.id || '',
      parentId: item.parent_id || null,
      postId: item.link_id || '',
      author: item.author || '[unknown]',
      body: item.body || '',
      score: item.score || 0,
      createdAt: item.created_utc ? new Date(item.created_utc * 1000) : new Date(),
      depth: item.depth || 0,
      isSubmitter: item.is_submitter || false,
    };
  }

  /**
   * Parse a subreddit item
   * @param item - Raw dataset item
   * @returns Parsed subreddit
   */
  private parseSubreddit(item: ApifyDatasetItem): RedditData['subreddits'][0] {
    return {
      name: item.id || '',
      title: item.title || '',
      description: item.description || '',
      subscribers: item.subscribers || 0,
      createdAt: item.created_utc ? new Date(item.created_utc * 1000) : new Date(),
      over18: item.over_18 || false,
    };
  }

  /**
   * Parse a user item
   * @param item - Raw dataset item
   * @returns Parsed user
   */
  private parseUser(item: ApifyDatasetItem): RedditData['users'][0] {
    const linkKarma = item.link_karma || 0;
    const commentKarma = item.comment_karma || 0;

    return {
      username: item.id || '',
      karma: linkKarma + commentKarma,
      createdAt: item.created_utc ? new Date(item.created_utc * 1000) : new Date(),
      avatar: null, // Apify may not provide avatar
    };
  }

  /**
   * Parse media information from item
   * @param item - Raw dataset item
   * @returns Media information
   */
  private parseMedia(item: ApifyDatasetItem): RedditData['posts'][0]['media'] {
    // Check for image post
    if (item.url && (item.url.match(/\.(jpg|jpeg|png|gif|webp)$/i) || item.url.includes('i.redd.it'))) {
      return {
        type: 'image',
        url: item.url,
      };
    }

    // Check for video post
    if (item.url && (item.url.includes('v.redd.it') || item.is_video)) {
      return {
        type: 'video',
        url: item.url,
      };
    }

    // Check for gallery
    if (item.is_gallery) {
      return {
        type: 'gallery',
        url: item.url || null,
      };
    }

    // No media
    return {
      type: 'none',
      url: null,
    };
  }

  /**
   * Extract external links from post
   * @param item - Raw dataset item
   * @returns Array of external links
   */
  private extractExternalLinks(item: ApifyDatasetItem): string[] {
    const links: string[] = [];

    if (item.url) {
      // Add URL if it's external (not reddit.com)
      if (!item.url.includes('reddit.com')) {
        links.push(item.url);
      }
    }

    // Could also parse selftext for additional links
    // This would require more sophisticated link extraction

    return links;
  }
}
