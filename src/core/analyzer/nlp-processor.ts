/**
 * NLP Processor
 * Handles text preprocessing for NLP analysis
 */

import natural from 'natural';
import stopword from 'stopword';
import { STOP_WORDS } from '../../config/constants';
import { logger } from '../../config/logger';

/**
 * Processing options
 */
export interface ProcessingOptions {
  /** Whether to convert to lowercase */
  lowercase?: boolean;
  /** Whether to remove URLs */
  removeUrls?: boolean;
  /** Whether to remove HTML tags */
  removeHtml?: boolean;
  /** Whether to remove special characters */
  removeSpecialChars?: boolean;
  /** Whether to remove stop words */
  removeStopWords?: boolean;
  /** Minimum word length to keep */
  minWordLength?: number;
  /** Whether to stem words */
  stemWords?: boolean;
}

/**
 * Default processing options
 */
const DEFAULT_OPTIONS: ProcessingOptions = {
  lowercase: true,
  removeUrls: true,
  removeHtml: true,
  removeSpecialChars: true,
  removeStopWords: true,
  minWordLength: 3,
  stemWords: false,
};

/**
 * Tokenized text with metadata
 */
export interface TokenizedText {
  /** Original text */
  original: string;
  /** Cleaned text */
  cleaned: string;
  /** Array of tokens */
  tokens: string[];
  /** Array of sentences */
  sentences: string[];
  /** Token count */
  tokenCount: number;
  /** Word count */
  wordCount: number;
}

/**
 * NLP text processor
 */
export class NlpProcessor {
  private tokenizer: natural.WordTokenizer;
  private sentenceTokenizer: natural.SentenceTokenizer;

  constructor() {
    this.tokenizer = new natural.WordTokenizer();
    this.sentenceTokenizer = new natural.SentenceTokenizer([]);
  }

  /**
   * Process text according to options
   * @param text - Text to process
   * @param options - Processing options
   * @returns Tokenized text
   */
  process(text: string, options: ProcessingOptions = {}): TokenizedText {
    const opts = { ...DEFAULT_OPTIONS, ...options };

    let processed = text;

    // Remove URLs
    if (opts.removeUrls) {
      processed = this.removeUrls(processed);
    }

    // Remove HTML tags
    if (opts.removeHtml) {
      processed = this.removeHtml(processed);
    }

    // Remove special characters
    if (opts.removeSpecialChars) {
      processed = this.removeSpecialChars(processed);
    }

    // Convert to lowercase
    if (opts.lowercase) {
      processed = processed.toLowerCase();
    }

    // Tokenize
    let tokens = this.tokenizer.tokenize(processed) || [];

    // Remove stop words
    if (opts.removeStopWords) {
      tokens = this.removeStopWords(tokens);
    }

    // Filter by word length
    if (opts.minWordLength) {
      tokens = tokens.filter(token => token.length >= opts.minWordLength!);
    }

    // Remove empty tokens
    tokens = tokens.filter(token => token.trim().length > 0);

    // Stem words (optional)
    if (opts.stemWords) {
      tokens = tokens.map(token => natural.PorterStemmer.stem(token));
    }

    // Extract sentences
    const sentences = this.extractSentences(text);

    // Count words (original text, not tokens)
    const wordCount = this.countWords(text);

    const result: TokenizedText = {
      original: text,
      cleaned: processed,
      tokens,
      sentences,
      tokenCount: tokens.length,
      wordCount,
    };

    logger.debug('Text processed', {
      originalLength: text.length,
      cleanedLength: processed.length,
      tokenCount: tokens.length,
      wordCount,
    });

    return result;
  }

  /**
   * Process multiple texts
   * @param texts - Array of texts to process
   * @param options - Processing options
   * @returns Array of tokenized texts
   */
  processBatch(texts: string[], options: ProcessingOptions = {}): TokenizedText[] {
    return texts.map(text => this.process(text, options));
  }

  /**
   * Remove URLs from text
   * @param text - Text to process
   * @returns Text without URLs
   */
  private removeUrls(text: string): string {
    return text.replace(/https?:\/\/\S+/g, '');
  }

  /**
   * Remove HTML tags from text
   * @param text - Text to process
   * @returns Text without HTML
   */
  private removeHtml(text: string): string {
    return text.replace(/<[^>]*>/g, '');
  }

  /**
   * Remove special characters from text
   * @param text - Text to process
   * @returns Text without special characters
   */
  private removeSpecialChars(text: string): string {
    // Keep only alphanumeric, spaces, and basic punctuation
    return text.replace(/[^\w\s\.\,\!\?\-]/g, ' ');
  }

  /**
   * Remove stop words from tokens
   * @param tokens - Array of tokens
   * @returns Array without stop words
   */
  private removeStopWords(tokens: string[]): string[] {
    // Combine built-in stopword library with our custom list
    const customStopWords = Array.from(STOP_WORDS);
    return stopword.removeStopwords(tokens, stopword.eng).filter(
      token => !customStopWords.includes(token.toLowerCase())
    );
  }

  /**
   * Extract sentences from text
   * @param text - Text to process
   * @returns Array of sentences
   */
  private extractSentences(text: string): string[] {
    const sentences = this.sentenceTokenizer.tokenize(text);
    return sentences.map(s => s.trim()).filter(s => s.length > 0);
  }

  /**
   * Count words in text
   * @param text - Text to count
   * @returns Word count
   */
  private countWords(text: string): number {
    const tokens = this.tokenizer.tokenize(text);
    return (tokens || []).filter(token => token.trim().length > 0).length;
  }

  /**
   * Calculate text statistics
   * @param text - Text to analyze
   * @returns Statistics object
   */
  getTextStats(text: string): {
    charCount: number;
    charCountNoSpaces: number;
    wordCount: number;
    sentenceCount: number;
    avgWordLength: number;
    avgSentenceLength: number;
  } {
    const processed = this.process(text);

    const charCount = text.length;
    const charCountNoSpaces = text.replace(/\s/g, '').length;
    const wordCount = processed.wordCount;
    const sentenceCount = processed.sentences.length;

    const avgWordLength = wordCount > 0
      ? processed.tokens.join('').length / processed.tokens.length
      : 0;

    const avgSentenceLength = sentenceCount > 0
      ? wordCount / sentenceCount
      : 0;

    return {
      charCount,
      charCountNoSpaces,
      wordCount,
      sentenceCount,
      avgWordLength,
      avgSentenceLength,
    };
  }

  /**
   * Extract n-grams from text
   * @param text - Text to process
   * @param n - N-gram size (2 for bigrams, 3 for trigrams, etc.)
   * @returns Array of n-grams
   */
  extractNgrams(text: string, n: number): string[] {
    const processed = this.process(text, { stemWords: false });
    const ngrams: string[] = [];

    for (let i = 0; i <= processed.tokens.length - n; i++) {
      const ngram = processed.tokens.slice(i, i + n).join(' ');
      ngrams.push(ngram);
    }

    return ngrams;
  }

  /**
   * Find common words across multiple texts
   * @param texts - Array of texts to analyze
   * @param limit - Maximum number of words to return
   * @returns Array of [word, count] tuples sorted by frequency
   */
  getCommonWords(texts: string[], limit: number = 50): Array<[string, number]> {
    const wordFreq = new Map<string, number>();

    for (const text of texts) {
      const processed = this.process(text);
      for (const token of processed.tokens) {
        wordFreq.set(token, (wordFreq.get(token) || 0) + 1);
      }
    }

    // Convert to array and sort by frequency
    const sorted = Array.from(wordFreq.entries()).sort((a, b) => b[1] - a[1]);
    return sorted.slice(0, limit);
  }
}
