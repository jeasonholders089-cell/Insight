/**
 * Apify Client Service
 * Handles communication with Apify API for Reddit data scraping
 */

import { ApifyClient } from 'apify';
import { RedditScraperConfig, ApifyRunInfo } from '../../types/apify.types';
import { config } from '../../config/env';
import { logger } from '../../config/logger';
import { APIFY } from '../../config/constants';

/**
 * Service for interacting with Apify Reddit Data Scraper
 */
export class ApifyClientService {
  private client: ApifyClient;
  private readonly actorId: string;

  /**
   * Initialize Apify client with API token
   */
  constructor() {
    this.client = new ApifyClient({
      token: config.apify.apiToken,
    });
    this.actorId = config.apify.actorId;
    logger.info('Apify client initialized');
  }

  /**
   * Start a new Reddit scraping task
   * @param scraperConfig - Configuration for the scraper
   * @returns Promise with the run ID
   */
  async startScraping(scraperConfig: RedditScraperConfig): Promise<string> {
    try {
      logger.info('Starting Reddit scraping task', {
        subreddits: scraperConfig.searches,
        maxItems: scraperConfig.maxItems,
      });

      // Build the input for the Actor
      const actorInput = this.buildActorInput(scraperConfig);

      // Call the Actor
      const run = await this.client.actor(this.actorId).call(actorInput);

      logger.info('Apify task started', { runId: run.id });
      return run.id;
    } catch (error) {
      logger.error('Failed to start Apify task', { error: (error as Error).message });
      throw new Error(`Failed to start Apify task: ${(error as Error).message}`);
    }
  }

  /**
   * Get the status of an Apify run
   * @param runId - The Apify run ID
   * @returns Promise with run status information
   */
  async getRunStatus(runId: string): Promise<ApifyRunInfo> {
    try {
      const run = await this.client.run(runId).get();
      if (!run) {
        throw new Error(`Run not found: ${runId}`);
      }

      return {
        id: run.id,
        status: run.status as ApifyRunInfo['status'],
        createdAt: new Date(),
        startedAt: run.startedAt ? new Date(run.startedAt) : null,
        finishedAt: run.finishedAt ? new Date(run.finishedAt) : null,
        defaultDatasetId: run.defaultDatasetId || '',
        error: run.statusMessage,
      };
    } catch (error) {
      logger.error('Failed to get run status', { runId, error: (error as Error).message });
      throw new Error(`Failed to get run status: ${(error as Error).message}`);
    }
  }

  /**
   * Wait for a run to complete
   * @param runId - The Apify run ID
   * @param timeoutMs - Maximum time to wait in milliseconds (default: 1 hour)
   * @returns Promise with final run status
   */
  async waitForRunCompletion(
    runId: string,
    timeoutMs: number = 60 * 60 * 1000
  ): Promise<ApifyRunInfo> {
    const startTime = Date.now();
    let lastStatus = '';

    logger.info('Waiting for Apify run to complete', { runId, timeoutMs });

    while (Date.now() - startTime < timeoutMs) {
      const runInfo = await this.getRunStatus(runId);

      // Log status changes
      if (runInfo.status !== lastStatus) {
        logger.info('Apify run status changed', {
          runId,
          from: lastStatus || '(initial)',
          to: runInfo.status,
        });
        lastStatus = runInfo.status;
      }

      // Check if run is in a terminal state
      if (['SUCCEEDED', 'FAILED', 'ABORTED', 'TIMED-OUT'].includes(runInfo.status)) {
        if (runInfo.status === 'SUCCEEDED') {
          logger.info('Apify run completed successfully', { runId });
        } else {
          logger.warn('Apify run did not succeed', { runId, status: runInfo.status });
        }
        return runInfo;
      }

      // Wait before checking again
      await this.sleep(5000); // Check every 5 seconds
    }

    throw new Error(`Timeout waiting for Apify run ${runId} to complete`);
  }

  /**
   * Fetch all items from an Apify dataset
   * @param datasetId - The Apify dataset ID
   * @returns Promise with array of dataset items
   */
  async fetchDatasetItems(datasetId: string): Promise<any[]> {
    try {
      logger.info('Fetching dataset items', { datasetId });

      const items: any[] = [];
      const dataset = this.client.dataset(datasetId);

      // Fetch items in batches
      let limit = 100;
      let offset = 0;
      let hasMore = true;

      while (hasMore) {
        const result = await dataset.listItems({ offset, limit });
        items.push(...result.items);
        hasMore = result.items.length === limit;
        offset += limit;
      }

      logger.info('Dataset items fetched', { datasetId, count: items.length });
      return items;
    } catch (error) {
      logger.error('Failed to fetch dataset items', {
        datasetId,
        error: (error as Error).message,
      });
      throw new Error(`Failed to fetch dataset items: ${(error as Error).message}`);
    }
  }

  /**
   * Fetch items from an Apify dataset with pagination
   * @param datasetId - The Apify dataset ID
   * @param offset - Number of items to skip
   * @param limit - Maximum number of items to return
   * @returns Promise with array of dataset items
   */
  async fetchDatasetItemsPaginated(
    datasetId: string,
    offset: number = 0,
    limit: number = 100
  ): Promise<any[]> {
    try {
      const dataset = this.client.dataset(datasetId);
      const items = await dataset.listItems({
        offset,
        limit,
      });

      return items.items;
    } catch (error) {
      logger.error('Failed to fetch paginated dataset items', {
        datasetId,
        offset,
        limit,
        error: (error as Error).message,
      });
      throw new Error(`Failed to fetch paginated dataset items: ${(error as Error).message}`);
    }
  }

  /**
   * Get dataset information
   * @param datasetId - The Apify dataset ID
   * @returns Promise with dataset information
   */
  async getDatasetInfo(datasetId: string): Promise<{
    id: string;
    itemCount: number;
    createdAt: Date;
  }> {
    try {
      const dataset = await this.client.dataset(datasetId).get();
      if (!dataset) {
        throw new Error(`Dataset not found: ${datasetId}`);
      }

      return {
        id: dataset.id,
        itemCount: dataset.itemCount || 0,
        createdAt: new Date(),
      };
    } catch (error) {
      logger.error('Failed to get dataset info', {
        datasetId,
        error: (error as Error).message,
      });
      throw new Error(`Failed to get dataset info: ${(error as Error).message}`);
    }
  }

  /**
   * Delete an Apify dataset
   * @param datasetId - The Apify dataset ID
   */
  async deleteDataset(datasetId: string): Promise<void> {
    try {
      await this.client.dataset(datasetId).delete();
      logger.info('Dataset deleted', { datasetId });
    } catch (error) {
      logger.error('Failed to delete dataset', {
        datasetId,
        error: (error as Error).message,
      });
      throw new Error(`Failed to delete dataset: ${(error as Error).message}`);
    }
  }

  /**
   * Build the input object for Apify Actor
   * Updated for Reddit Scraper Pro (3XedXIRBcjfKrnsDJ)
   * @param config - User-facing scraper configuration
   * @returns Actor input object
   */
  private buildActorInput(config: RedditScraperConfig): any {
    const input: any = {
      // Reddit Scraper Pro specific parameters
      crawlCommentsPerPost: config.crawlCommentsPerPost ?? true,
      fastMode: config.fastMode ?? true,
      searchTerms: config.searchTerms || config.searches || [],
      searchPosts: config.searchPosts ?? true,
      searchComments: config.searchComments ?? false,
      searchCommunities: config.searchCommunities ?? false,
      searchSort: config.searchSort || config.sort || 'hot',
      withinCommunity: config.withinCommunity || '',
      searchTime: config.searchTime || config.time || 'week',
      includeNSFW: config.includeNSFW ?? false,
      maxPostsCount: config.maxItems || config.maxPostsCount || APIFY.DEFAULT_MAX_ITEMS,
      maxCommentsCount: config.maxComments || config.maxCommentsCount || APIFY.DEFAULT_MAX_COMMENTS,
      maxCommentsPerPost: config.maxCommentsPerPost ?? 50,
      maxCommunitiesCount: config.maxCommunitiesCount ?? 10,
      proxy: config.proxy ?? {
        useApifyProxy: true,
        apifyProxyGroups: APIFY.DEFAULT_PROXY_GROUPS,
      },
    };

    // Add start URLs if provided
    if (config.startUrls && config.startUrls.length > 0) {
      input.startUrls = config.startUrls;
    }

    return input;
  }

  /**
   * Sleep for a specified number of milliseconds
   * @param ms - Milliseconds to sleep
   */
  private sleep(ms: number): Promise<void> {
    return new Promise(resolve => setTimeout(resolve, ms));
  }
}
