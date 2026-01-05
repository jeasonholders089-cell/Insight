declare module 'sentiment' {
  export interface SentimentResult {
    score: number;
    comparative: number;
    tokens: string[];
    words: string[];
    positive: string[];
    negative: string[];
  }

  export interface SentimentOptions {
    extras?: Record<string, number>;
  }

  export default class Sentiment {
    constructor(options?: SentimentOptions);
    analyze(text: string, options?: SentimentOptions): SentimentResult;
    registerLanguage(language: string, vocabulary: Record<string, number>): void;
  }
}
