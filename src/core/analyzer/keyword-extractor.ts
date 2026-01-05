/**
 * Keyword Extractor
 * Extracts keywords and phrases from Reddit posts and comments
 */

import natural from 'natural';
import { NlpProcessor } from './nlp-processor';
import { RedditPost, RedditComment } from '../../types/reddit.types';
import { KeywordResult } from '../../types/analysis.types';
import { KEYWORD_EXTRACTION } from '../../config/constants';
import { logger } from '../../config/logger';

/**
 * Keyword extraction options
 */
export interface KeywordExtractionOptions {
  /** Maximum number of keywords to return */
  maxKeywords?: number;
  /** Minimum word frequency */
  minFrequency?: number;
  /** Whether to extract bigrams (two-word phrases) */
  extractBigrams?: boolean;
  /** Whether to extract trigrams (three-word phrases) */
  extractTrigrams?: boolean;
}

/**
 * Default extraction options
 */
const DEFAULT_OPTIONS: KeywordExtractionOptions = {
  maxKeywords: KEYWORD_EXTRACTION.DEFAULT_MAX_KEYWORDS,
  minFrequency: KEYWORD_EXTRACTION.MIN_FREQUENCY,
  extractBigrams: true,
  extractTrigrams: false,
};

/**
 * Term frequency data
 */
interface TermData {
  term: string;
  frequency: number;
  docFrequency: number; // Number of documents containing this term
}

/**
 * Keyword extractor service
 */
export class KeywordExtractor {
  private nlpProcessor: NlpProcessor;
  private tfidf: natural.TfIdf;

  constructor() {
    this.nlpProcessor = new NlpProcessor();
    this.tfidf = new natural.TfIdf();
    logger.info('Keyword extractor initialized');
  }

  /**
   * Extract keywords from posts and comments
   * @param posts - Array of Reddit posts
   * @param comments - Array of Reddit comments
   * @param options - Extraction options
   * @returns Array of keyword results
   */
  async extract(
    posts: RedditPost[],
    comments: RedditComment[],
    options: KeywordExtractionOptions = {}
  ): Promise<KeywordResult[]> {
    const opts = { ...DEFAULT_OPTIONS, ...options };

    logger.info('Starting keyword extraction', {
      postCount: posts.length,
      commentCount: comments.length,
      maxKeywords: opts.maxKeywords,
    });

    // Prepare documents
    const documents = this.prepareDocuments(posts, comments);

    if (documents.length === 0) {
      logger.warn('No documents to process');
      return [];
    }

    // Calculate TF-IDF
    this.tfidf = new natural.TfIdf();
    documents.forEach(doc => {
      this.tfidf.addDocument(doc.tokens);
    });

    // Extract terms with frequency data
    const termData = this.calculateTermFrequencies(documents);

    // Calculate TF-IDF scores for each term
    const keywords: KeywordResult[] = [];

    for (const [term, data] of termData.entries()) {
      // Calculate average TF-IDF score
      let tfidfScore = 0;
      this.tfidf.tfidfs(term, (i, measure) => {
        tfidfScore += measure;
      });
      tfidfScore /= documents.length;

      keywords.push({
        word: term,
        frequency: data.frequency,
        weight: tfidfScore * data.frequency, // Combined weight
        tfidf: tfidfScore,
        contexts: this.extractContexts(term, documents, 3),
      });
    }

    // Sort by weight and filter by minimum frequency
    const filteredKeywords = keywords
      .filter(k => k.frequency >= opts.minFrequency!)
      .sort((a, b) => b.weight - a.weight)
      .slice(0, opts.maxKeywords!);

    // Optionally add n-grams
    if (opts.extractBigrams) {
      const bigrams = this.extractNgrams(documents, 2);
      filteredKeywords.push(...bigrams.slice(0, opts.maxKeywords! / 4));
    }

    if (opts.extractTrigrams) {
      const trigrams = this.extractNgrams(documents, 3);
      filteredKeywords.push(...trigrams.slice(0, opts.maxKeywords! / 10));
    }

    // Re-sort after adding n-grams
    const sortedKeywords = filteredKeywords
      .sort((a, b) => b.weight - a.weight)
      .slice(0, opts.maxKeywords!);

    logger.info('Keyword extraction complete', {
      keywordCount: sortedKeywords.length,
    });

    return sortedKeywords;
  }

  /**
   * Prepare documents from posts and comments
   * @param posts - Array of posts
   * @param comments - Array of comments
   * @returns Array of processed documents
   */
  private prepareDocuments(posts: RedditPost[], comments: RedditComment[]): Array<{
    text: string;
    tokens: string[];
    sourceId: string;
  }> {
    const documents: Array<{
      text: string;
      tokens: string[];
      sourceId: string;
    }> = [];

    // Process posts
    for (const post of posts) {
      const text = this.combinePostText(post);
      const processed = this.nlpProcessor.process(text);

      if (processed.tokens.length > 0) {
        documents.push({
          text,
          tokens: processed.tokens,
          sourceId: post.id,
        });
      }
    }

    // Process comments
    for (const comment of comments) {
      const processed = this.nlpProcessor.process(comment.body);

      if (processed.tokens.length > 0) {
        documents.push({
          text: comment.body,
          tokens: processed.tokens,
          sourceId: comment.id,
        });
      }
    }

    return documents;
  }

  /**
   * Calculate term frequencies across all documents
   * @param documents - Array of processed documents
   * @returns Map of term to frequency data
   */
  private calculateTermFrequencies(documents: Array<{
    text: string;
    tokens: string[];
    sourceId: string;
  }>): Map<string, TermData> {
    const termFreq = new Map<string, TermData>();

    for (const doc of documents) {
      const seenTerms = new Set<string>();

      for (const token of doc.tokens) {
        // Skip very short or very long words
        if (
          token.length < KEYWORD_EXTRACTION.MIN_WORD_LENGTH ||
          token.length > KEYWORD_EXTRACTION.MAX_WORD_LENGTH
        ) {
          continue;
        }

        if (!termFreq.has(token)) {
          termFreq.set(token, {
            term: token,
            frequency: 0,
            docFrequency: 0,
          });
        }

        const data = termFreq.get(token)!;
        data.frequency++;

        if (!seenTerms.has(token)) {
          data.docFrequency++;
          seenTerms.add(token);
        }
      }
    }

    return termFreq;
  }

  /**
   * Extract n-grams from documents
   * @param documents - Array of processed documents
   * @param n - N-gram size
   * @returns Array of keyword results for n-grams
   */
  private extractNgrams(
    documents: Array<{
      text: string;
      tokens: string[];
      sourceId: string;
    }>,
    n: number
  ): KeywordResult[] {
    const ngramFreq = new Map<string, { frequency: number; contexts: string[] }>();

    for (const doc of documents) {
      const tokens = doc.tokens;
      const seen = new Set<string>();

      for (let i = 0; i <= tokens.length - n; i++) {
        const ngram = tokens.slice(i, i + n).join(' ');

        // Skip n-grams with stop words at boundaries
        const words = ngram.split(' ');
        if (this.shouldSkipNgram(words)) {
          continue;
        }

        if (!ngramFreq.has(ngram)) {
          ngramFreq.set(ngram, { frequency: 0, contexts: [] });
        }

        const data = ngramFreq.get(ngram)!;
        data.frequency++;

        if (!seen.has(ngram) && data.contexts.length < 3) {
          data.contexts.push(this.getNgramContext(doc.tokens, i, n));
          seen.add(ngram);
        }
      }
    }

    // Convert to keyword results
    const results: KeywordResult[] = [];
    for (const [ngram, data] of ngramFreq.entries()) {
      if (data.frequency >= KEYWORD_EXTRACTION.MIN_FREQUENCY) {
        results.push({
          word: ngram,
          frequency: data.frequency,
          weight: data.frequency * Math.log10(n), // Boost multi-word phrases
          tfidf: 0, // TF-IDF not calculated for n-grams in MVP
          contexts: data.contexts,
        });
      }
    }

    return results.sort((a, b) => b.weight - a.weight);
  }

  /**
   * Check if n-gram should be skipped
   * @param words - Array of words in n-gram
   * @returns True if should skip
   */
  private shouldSkipNgram(words: string[]): boolean {
    const stopWordsAtStart = ['the', 'a', 'an', 'and', 'or', 'but', 'is', 'are', 'was', 'were'];
    const stopWordsAtEnd = ['the', 'a', 'an', 'and', 'or', 'but', 'in', 'on', 'at', 'to', 'for'];

    return stopWordsAtStart.includes(words[0]) || stopWordsAtEnd.includes(words[words.length - 1]);
  }

  /**
   * Get context for n-gram
   * @param tokens - Document tokens
   * @param startIndex - Start index of n-gram
   * @param n - N-gram size
   * @returns Context string
   */
  private getNgramContext(tokens: string[], startIndex: number, n: number): string {
    const contextStart = Math.max(0, startIndex - 3);
    const contextEnd = Math.min(tokens.length, startIndex + n + 3);
    return tokens.slice(contextStart, contextEnd).join(' ');
  }

  /**
   * Extract contexts for a term
   * @param term - Term to find contexts for
   * @param documents - Array of documents
   * @param count - Maximum number of contexts to extract
   * @returns Array of context strings
   */
  private extractContexts(
    term: string,
    documents: Array<{
      text: string;
      tokens: string[];
      sourceId: string;
    }>,
    count: number
  ): string[] {
    const contexts: string[] = [];

    for (const doc of documents) {
      if (contexts.length >= count) break;

      const termLower = term.toLowerCase();
      const textLower = doc.text.toLowerCase();

      if (textLower.includes(termLower)) {
        // Find the sentence containing the term
        const sentences = doc.text.split(/[.!?]+/);
        for (const sentence of sentences) {
          if (sentence.toLowerCase().includes(termLower)) {
            contexts.push(sentence.trim());
            if (contexts.length >= count) break;
          }
        }
      }
    }

    return contexts;
  }

  /**
   * Combine post title and selftext
   * @param post - Reddit post
   * @returns Combined text
   */
  private combinePostText(post: RedditPost): string {
    return `${post.title}\n\n${post.selftext || ''}`;
  }

  /**
   * Get trending keywords
   * Compares keyword frequency between two time periods
   * @param recentKeywords - Keywords from recent period
   * @param olderKeywords - Keywords from older period
   * @returns Array of trending keywords
   */
  getTrendingKeywords(
    recentKeywords: KeywordResult[],
    olderKeywords: KeywordResult[]
  ): KeywordResult[] {
    // Create frequency maps
    const recentFreq = new Map<string, number>();
    const olderFreq = new Map<string, number>();

    for (const kw of recentKeywords) {
      recentFreq.set(kw.word.toLowerCase(), kw.frequency);
    }

    for (const kw of olderKeywords) {
      olderFreq.set(kw.word.toLowerCase(), kw.frequency);
    }

    // Calculate trending score
    const trending: KeywordResult[] = [];

    for (const [word, recentCount] of recentFreq.entries()) {
      const olderCount = olderFreq.get(word) || 0;

      // Trending score: growth rate with minimum frequency
      if (recentCount >= 5) {
        const growthRate = olderCount > 0 ? (recentCount - olderCount) / olderCount : recentCount;

        trending.push({
          word,
          frequency: recentCount,
          weight: growthRate * recentCount,
          tfidf: growthRate,
          contexts: [],
        });
      }
    }

    return trending.sort((a, b) => b.weight - a.weight).slice(0, 20);
  }
}
