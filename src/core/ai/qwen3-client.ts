/**
 * Qwen3 AI Client Service
 * Handles communication with Qwen3 API for AI-powered text analysis
 * Uses OpenAI-compatible protocol
 */

import { config } from '../../config/env';
import { logger } from '../../config/logger';

/**
 * Chat message for Qwen3 API
 */
export interface ChatMessage {
  role: 'system' | 'user' | 'assistant';
  content: string;
}

/**
 * Qwen3 API response (non-streaming)
 */
export interface Qwen3Response {
  id: string;
  choices: Array<{
    message: {
      role: string;
      content: string;
    };
    finish_reason: string;
    index: number;
  }>;
  created: number;
  model: string;
  object: string;
  usage: {
    prompt_tokens: number;
    completion_tokens: number;
    total_tokens: number;
  };
}

/**
 * Analysis result from Qwen3
 */
export interface AnalysisResult {
  keywords: Array<{
    text: string;
    relevance: number;
    context?: string;
  }>;
  painPoints: Array<{
    category: string;
    description: string;
    mentions: number;
    severity: 'low' | 'medium' | 'high';
    userQuotes?: string[];
    impact?: string;
  }>;
  topics: string[];
  sentiment: {
    overall: 'positive' | 'neutral' | 'negative';
    score: number;
    breakdown?: {
      positive_aspects?: string[];
      negative_aspects?: string[];
      neutral_observations?: string[];
    };
  };
  userNeeds?: Array<{
    need: string;
    priority: 'high' | 'medium' | 'low';
    description: string;
  }>;
  recommendations?: Array<{
    action: string;
    rationale: string;
    priority: 'high' | 'medium' | 'low';
  }>;
  summary: string;
}

/**
 * Service for interacting with Qwen3 API
 */
export class Qwen3ClientService {
  private readonly baseUrl: string;
  private readonly apiKey: string;
  private readonly model: string;

  /**
   * Initialize Qwen3 client with configuration
   */
  constructor() {
    this.baseUrl = config.qwen3.baseUrl;
    this.apiKey = config.qwen3.apiKey;
    this.model = config.qwen3.model;
    logger.info('Qwen3 client initialized', { model: this.model });
  }

  /**
   * Send a chat completion request to Qwen3
   * @param messages - Array of chat messages
   * @param temperature - Sampling temperature (0-2)
   * @param maxTokens - Maximum tokens to generate
   * @returns Promise with the response content
   */
  async chatCompletion(
    messages: ChatMessage[],
    temperature: number = 0.7,
    maxTokens: number = 2000
  ): Promise<string> {
    try {
      logger.debug('Sending chat completion request', {
        messageCount: messages.length,
        temperature,
        maxTokens,
      });

      const response = await fetch(`${this.baseUrl}/chat/completions`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${this.apiKey}`,
        },
        body: JSON.stringify({
          model: this.model,
          messages,
          temperature,
          max_tokens: maxTokens,
        }),
      });

      if (!response.ok) {
        const errorText = await response.text();
        logger.error('Qwen3 API error', {
          status: response.status,
          error: errorText,
        });
        throw new Error(`Qwen3 API error: ${response.status} - ${errorText}`);
      }

      const data: Qwen3Response = await response.json() as Qwen3Response;

      const content = data.choices[0]?.message?.content || '';
      logger.debug('Chat completion received', {
        usage: data.usage,
        finishReason: data.choices[0]?.finish_reason,
      });

      return content;
    } catch (error) {
      logger.error('Failed to call Qwen3 API', { error: (error as Error).message });
      throw error;
    }
  }

  /**
   * Analyze Reddit posts and comments to extract insights
   * @param posts - Array of Reddit posts
   * @param comments - Array of Reddit comments
   * @returns Promise with analysis results
   */
  async analyzeRedditData(
    posts: any[],
    comments: any[]
  ): Promise<AnalysisResult> {
    try {
      logger.info('Starting Reddit data analysis with Qwen3', {
        postCount: posts.length,
        commentCount: comments.length,
      });

      // Prepare data for analysis
      // Sample posts and comments to fit within token limits
      const maxPosts = Math.min(posts.length, 50);
      const maxComments = Math.min(comments.length, 100);

      const sampledPosts = posts.slice(0, maxPosts);
      const sampledComments = comments.slice(0, maxComments);

      // Create a summary of the data
      const dataSummary = this.createDataSummary(sampledPosts, sampledComments);

      // Build analysis prompt
      const systemPrompt: ChatMessage = {
        role: 'system',
        content: `You are an expert product manager and UX researcher specializing in deep user needs analysis. Your task is to perform a comprehensive analysis of Reddit discussions to extract actionable insights about user pain points, needs, desires, and behavioral patterns.

You must respond with a valid JSON object containing the following structure:
{
  "keywords": [
    {"text": "keyword", "relevance": 0.9, "context": "brief context of why this keyword matters"}
  ],
  "painPoints": [
    {
      "category": "specific category name (e.g., Performance Issues, UI/UX Problems, Missing Features)",
      "description": "detailed description explaining what users are struggling with",
      "mentions": 10,
      "severity": "high|medium|low",
      "userQuotes": ["example quote from users", "another example"],
      "impact": "description of how this affects user experience"
    }
  ],
  "topics": [
    "specific discussion topic with context",
    "another topic users are actively discussing"
  ],
  "sentiment": {
    "overall": "positive|neutral|negative",
    "score": 0.5,
    "breakdown": {
      "positive_aspects": ["what users like"],
      "negative_aspects": ["what users dislike"],
      "neutral_observations": ["objective observations"]
    }
  },
  "userNeeds": [
    {"need": "specific user need", "priority": "high|medium|low", "description": "detailed explanation"},
    {"need": "another user need", "priority": "high|medium|low", "description": "detailed explanation"}
  ],
  "recommendations": [
    {"action": "specific improvement suggestion", "rationale": "why this would help", "priority": "high|medium|low"},
    {"action": "another suggestion", "rationale": "reasoning", "priority": "high|medium|low"}
  ],
  "summary": "Comprehensive 4-5 sentence summary covering: main themes, critical pain points, user sentiment, and top recommendations"
}

Analysis Guidelines:
1. **Keywords**: Extract 8-12 most relevant keywords with relevance scores (0-1) and brief context explaining their significance
2. **Pain Points**: Identify 4-6 specific pain point categories with:
   - Clear categorization (Performance, UI/UX, Features, Content, Reliability, etc.)
   - Detailed descriptions of the actual problem
   - Actual user quotes/examples when available
   - Impact assessment on user experience
   - Severity based on frequency and intensity of user complaints
3. **Topics**: List 4-6 main discussion themes with context
4. **Sentiment**: Provide nuanced breakdown with:
   - Overall assessment (positive/neutral/negative)
   - Score from -1 (very negative) to 1 (very positive)
   - Specific aspects users like/dislike
   - Emotional tone indicators
5. **User Needs**: Extract 3-5 explicit or implicit user needs with priority levels
6. **Recommendations**: Provide 3-5 actionable, specific recommendations based on the analysis
7. **Summary**: Comprehensive synthesis that would be valuable to product teams

Focus on actionable insights that could drive product improvements. Be specific and detailed in your analysis.`,
      };

      const userPrompt: ChatMessage = {
        role: 'user',
        content: `Please perform a deep analysis of the following Reddit data. Focus on extracting:
1. Explicit and implicit user needs
2. Pain points and their root causes
3. User sentiment drivers
4. Actionable product recommendations
5. Discussion themes and patterns

Data to analyze:
${dataSummary}

Provide your comprehensive analysis as a JSON object following the specified structure.`,
      };

      // Get analysis from Qwen3
      const response = await this.chatCompletion(
        [systemPrompt, userPrompt],
        0.3, // Lower temperature for more consistent output
        4000 // Increased max_tokens for more detailed analysis
      );

      // Parse JSON response
      let analysis: AnalysisResult;
      try {
        // Extract JSON from response (handle cases where there might be markdown code blocks)
        const jsonMatch = response.match(/```json\s*([\s\S]*?)\s*```/) || response.match(/```\s*([\s\S]*?)\s*```/);
        const jsonStr = jsonMatch ? jsonMatch[1] : response;
        analysis = JSON.parse(jsonStr);
      } catch (parseError) {
        logger.warn('Failed to parse JSON response, using fallback analysis', {
          error: (parseError as Error).message,
          response: response.substring(0, 500),
        });
        analysis = this.createFallbackAnalysis(sampledPosts, sampledComments);
      }

      // Validate and fill in missing fields
      analysis = this.validateAnalysis(analysis);

      logger.info('Reddit data analysis completed', {
        keywordCount: analysis.keywords.length,
        painPointCount: analysis.painPoints.length,
        topicCount: analysis.topics.length,
      });

      return analysis;
    } catch (error) {
      logger.error('Failed to analyze Reddit data', { error: (error as Error).message });
      throw error;
    }
  }

  /**
   * Create a summary of Reddit data for analysis
   */
  private createDataSummary(posts: any[], comments: any[]): string {
    const parts: string[] = [];

    parts.push(`=== DATA SUMMARY ===`);
    parts.push(`Total Posts: ${posts.length}`);
    parts.push(`Total Comments: ${comments.length}`);
    parts.push('');

    // Add post summaries
    parts.push('=== POSTS ===');
    posts.forEach((post, i) => {
      parts.push(`${i + 1}. Subreddit: r/${post.subreddit || 'unknown'}`);
      parts.push(`   Title: ${post.title || 'No title'}`);
      parts.push(`   Upvotes: ${post.upvotes || post.score || 0}`);
      if (post.text && post.text.length > 0) {
        parts.push(`   Text: ${(post.text || '').substring(0, 200)}...`);
      }
      parts.push('');
    });

    // Add comment summaries
    parts.push('=== COMMENTS ===');
    comments.forEach((comment, i) => {
      if (i < 20) { // Limit to first 20 comments
        parts.push(`${i + 1}. ${comment.text?.substring(0, 150) || 'No text'}...`);
      }
    });

    return parts.join('\n');
  }

  /**
   * Create a fallback analysis when JSON parsing fails
   */
  private createFallbackAnalysis(posts: any[], comments: any[]): AnalysisResult {
    // Simple keyword extraction based on frequency
    const wordMap = new Map<string, number>();
    const allText = [
      ...posts.map(p => (p.title || '') + ' ' + (p.text || '')),
      ...comments.slice(0, 50).map(c => c.text || ''),
    ].join(' ').toLowerCase();

    // Extract words (simple approach)
    const words = allText.match(/\b[a-z]{4,}\b/g) || [];
    words.forEach(word => {
      // Filter common words
      if (
        !['this', 'that', 'with', 'from', 'have', 'been', 'were', 'they', 'what', 'when', 'your', 'does'].includes(word)
      ) {
        wordMap.set(word, (wordMap.get(word) || 0) + 1);
      }
    });

    // Get top keywords
    const sortedWords = Array.from(wordMap.entries())
      .sort((a, b) => b[1] - a[1])
      .slice(0, 10);

    return {
      keywords: sortedWords.map(([text, count]) => ({
        text,
        relevance: Math.min(1, count / 20),
      })),
      painPoints: [
        {
          category: 'General Issues',
          description: 'Common problems mentioned in discussions',
          mentions: Math.floor(posts.length / 2),
          severity: 'medium',
        },
      ],
      topics: sortedWords.slice(0, 5).map(([word]) => word),
      sentiment: {
        overall: 'neutral',
        score: 0,
      },
      summary: 'Analysis based on keyword frequency extraction.',
    };
  }

  /**
   * Validate and ensure all required fields exist
   */
  private validateAnalysis(analysis: any): AnalysisResult {
    const validated: AnalysisResult = {
      keywords: analysis.keywords || [],
      painPoints: analysis.painPoints || [],
      topics: analysis.topics || [],
      sentiment: analysis.sentiment || { overall: 'neutral', score: 0 },
      summary: analysis.summary || 'No summary provided',
    };

    // Ensure arrays are not empty
    if (validated.keywords.length === 0) {
      validated.keywords = [{ text: 'general', relevance: 0.5 }];
    }
    if (validated.painPoints.length === 0) {
      validated.painPoints = [{
        category: 'Uncategorized',
        description: 'No specific pain points identified',
        mentions: 0,
        severity: 'low',
      }];
    }
    if (validated.topics.length === 0) {
      validated.topics = ['general discussion'];
    }

    return validated;
  }
}
