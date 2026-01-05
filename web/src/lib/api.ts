/**
 * API Client
 * Handles all API communication with the backend server
 */

const API_BASE_URL = 'http://localhost:3000/api';

/**
 * API response wrapper
 */
interface ApiResponse<T> {
  success: boolean;
  data?: T;
  error?: string;
}

/**
 * Task types
 */
export type TaskType = 'collection' | 'analysis';
export type TaskStatus = 'pending' | 'running' | 'completed' | 'failed' | 'cancelled';

/**
 * Task data structure
 */
export interface Task {
  id: string;
  name: string;
  type: TaskType;
  status: TaskStatus;
  config: any;
  result: any;
  error: string | null;
  createdAt: string;
  updatedAt: string;
  completedAt: string | null;
}

/**
 * Collection task configuration
 */
export interface CollectionConfig {
  subreddits?: string[];
  keywords?: string[];
  urls?: string[];
  sort?: 'hot' | 'new' | 'top' | 'controversial';
  time?: 'day' | 'week' | 'month' | 'year' | 'all';
  maxItems?: number;
  maxComments?: number;
}

/**
 * Analysis result structure
 */
export interface AnalysisResult {
  id: string;
  taskId: string;
  createdAt: string;
  dataRange: {
    startDate: string;
    endDate: string;
  };
  sentiment: {
    overall: {
      positive: number;
      negative: number;
      neutral: number;
      avgScore: number;
    };
    distribution: Array<{
      id: string;
      type: 'post' | 'comment';
      score: number;
      label: 'positive' | 'negative' | 'neutral';
      confidence: number;
      keywords: string[];
    }>;
    trend: Array<{
      date: string;
      postCount: number;
      commentCount: number;
      avgSentiment: number;
      topKeywords: string[];
    }>;
  };
  keywords: Array<{
    word: string;
    frequency: number;
    weight: number;
    tfidf: number;
    contexts: string[];
  }>;
  topics: any[];
  painPoints: Array<{
    id: string;
    category: string;
    description: string;
    severity: 'high' | 'medium' | 'low';
    mentions: number;
    avgSentiment: number;
    examples: Array<{
      text: string;
      source: string;
      sentiment: number;
    }>;
  }>;
  stats: {
    totalPosts: number;
    totalComments: number;
    uniqueUsers: number;
    avgEngagement: number;
    dateRange: {
      startDate: string;
      endDate: string;
    };
  };
}

/**
 * Statistics structure
 */
export interface Stats {
  tasks: {
    total: number;
    collections: number;
    analyses: number;
  };
  data: {
    totalPosts: number;
    totalComments: number;
  };
  painPoints: Array<{
    name: string;
    count: number;
    change: string;
  }>;
}

/**
 * API error class
 */
export class ApiError extends Error {
  message: string;
  statusCode?: number;

  constructor(message: string, statusCode?: number) {
    super(message);
    this.message = message;
    this.statusCode = statusCode;
    this.name = 'ApiError';
  }
}

/**
 * Helper function to make API requests
 */
async function request<T>(
  endpoint: string,
  options: RequestInit = {}
): Promise<T> {
  const url = `${API_BASE_URL}${endpoint}`;

  const response = await fetch(url, {
    ...options,
    headers: {
      'Content-Type': 'application/json',
      ...options.headers,
    },
  });

  const data: ApiResponse<T> = await response.json();

  if (!data.success) {
    throw new ApiError(data.error || 'Request failed', response.status);
  }

  if (!data.data) {
    throw new ApiError('No data returned from server');
  }

  return data.data;
}

/**
 * Get all tasks
 */
export async function getTasks(filters?: {
  type?: TaskType;
  status?: TaskStatus;
  limit?: number;
  offset?: number;
}): Promise<Task[]> {
  const params = new URLSearchParams();
  if (filters?.type) params.append('type', filters.type);
  if (filters?.status) params.append('status', filters.status);
  if (filters?.limit) params.append('limit', filters.limit.toString());
  if (filters?.offset) params.append('offset', filters.offset.toString());

  const queryString = params.toString();
  return request<Task[]>(`/tasks${queryString ? `?${queryString}` : ''}`);
}

/**
 * Get a specific task by ID
 */
export async function getTask(taskId: string): Promise<Task> {
  return request<Task>(`/tasks/${taskId}`);
}

/**
 * Create a new task
 */
export async function createTask(
  name: string,
  type: TaskType,
  config?: CollectionConfig
): Promise<Task> {
  return request<Task>('/tasks', {
    method: 'POST',
    body: JSON.stringify({ name, type, config }),
  });
}

/**
 * Start a collection task
 */
export async function startCollection(config: CollectionConfig): Promise<Task> {
  const name = config.subreddits
    ? `Collection: ${config.subreddits.join(', ')}`
    : config.keywords
    ? `Collection: ${config.keywords.join(', ')}`
    : 'Collection: Custom';

  return createTask(name, 'collection', config);
}

/**
 * Start an analysis task
 */
export async function startAnalysis(sourceTaskId?: string): Promise<Task> {
  return request<Task>('/analysis', {
    method: 'POST',
    body: JSON.stringify({ taskId: sourceTaskId }),
  });
}

/**
 * Delete a task
 */
export async function deleteTask(taskId: string): Promise<void> {
  return request<void>(`/tasks/${taskId}`, {
    method: 'DELETE',
  });
}

/**
 * Get analysis results
 */
export async function getAnalysis(analysisId: string): Promise<{
  id: string;
  status: TaskStatus;
  result: AnalysisResult | null;
  error: string | null;
  createdAt: string;
  completedAt: string | null;
}> {
  return request(`/analysis/${analysisId}`);
}

/**
 * Collection post data structure
 */
export interface RedditPost {
  id: string;
  title: string;
  selftext: string;
  author: string;
  subreddit: string;
  score: number;
  upvoteRatio: number;
  numComments: number;
  createdAt: string;
  url: string;
  permalink: string;
  isSelf: boolean;
  over18: boolean;
}

/**
 * Collection comment data structure
 */
export interface RedditComment {
  id: string;
  postId: string;
  author: string;
  body: string;
  score: number;
  createdAt: string;
  depth: number;
}

/**
 * Collection result structure
 */
export interface CollectionResult {
  posts: RedditPost[];
  comments: RedditComment[];
  stats: {
    totalPosts: number;
    totalComments: number;
    uniqueSubreddits: number;
    uniqueAuthors: number;
  };
}

/**
 * Get collection task results (posts and comments)
 */
export async function getCollection(collectionId: string): Promise<{
  id: string;
  status: TaskStatus;
  result: CollectionResult | null;
  error: string | null;
  createdAt: string;
  completedAt: string | null;
}> {
  return request(`/collection/${collectionId}`);
}

/**
 * Get overall statistics
 */
export async function getStats(): Promise<Stats> {
  return request<Stats>('/stats');
}

/**
 * Check health
 */
export async function checkHealth(): Promise<{
  status: string;
  version: string;
  timestamp: string;
  database: {
    totalTasks: number;
    totalPosts: number;
    totalComments: number;
  };
}> {
  const baseUrl = API_BASE_URL.replace('/api', '');
  const response = await fetch(`${baseUrl}/health`);
  return response.json();
}
