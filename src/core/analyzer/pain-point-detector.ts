/**
 * Pain Point Detector
 * Identifies user pain points, issues, and complaints from Reddit content
 */

import { RedditComment } from '../../types/reddit.types';
import { PainPoint, PainPointCategory, PainPointSeverity } from '../../types/analysis.types';
import { PAIN_POINT_PATTERNS, PAIN_POINT_SEVERITY } from '../../config/constants';
import { logger } from '../../config/logger';
import { v4 as uuidv4 } from 'uuid';

/**
 * Pain point detection options
 */
export interface PainPointDetectionOptions {
  /** Maximum number of pain points to return */
  maxPainPoints?: number;
  /** Minimum mentions to include */
  minMentions?: number;
  /** Categories to detect (all if not specified) */
  categories?: PainPointCategory[];
}

/**
 * Default detection options
 */
const DEFAULT_OPTIONS: PainPointDetectionOptions = {
  maxPainPoints: 50,
  minMentions: 2,
};

/**
 * Potential pain point match
 */
interface PainPointMatch {
  category: PainPointCategory;
  text: string;
  sourceId: string;
  severity: PainPointSeverity;
  sentiment: number;
}

/**
 * Pain point cluster
 */
interface PainPointCluster {
  category: PainPointCategory;
  description: string;
  matches: PainPointMatch[];
  totalMentions: number;
  avgSentiment: number;
  severity: PainPointSeverity;
}

/**
 * Pain point detector service
 */
export class PainPointDetector {
  /**
   * Detect pain points from comments
   * @param comments - Array of Reddit comments
   * @param options - Detection options
   * @returns Array of detected pain points
   */
  async detect(
    comments: RedditComment[],
    options: PainPointDetectionOptions = {}
  ): Promise<PainPoint[]> {
    const opts = { ...DEFAULT_OPTIONS, ...options };

    logger.info('Starting pain point detection', {
      commentCount: comments.length,
      maxPainPoints: opts.maxPainPoints,
    });

    // Find all potential pain point matches
    const matches = this.findMatches(comments, opts.categories);

    if (matches.length === 0) {
      logger.info('No pain points detected');
      return [];
    }

    // Cluster matches into pain points
    const clusters = this.clusterMatches(matches);

    // Convert to pain point results
    const painPoints: PainPoint[] = [];

    for (const cluster of clusters) {
      if (cluster.totalMentions < opts.minMentions!) {
        continue;
      }

      // Select representative examples
      const examples = this.selectExamples(cluster.matches);

      painPoints.push({
        id: uuidv4(),
        category: cluster.category,
        description: cluster.description,
        severity: cluster.severity,
        mentions: cluster.totalMentions,
        avgSentiment: cluster.avgSentiment,
        examples,
      });
    }

    // Sort by mentions and severity
    const sorted = painPoints
      .sort((a, b) => {
        const severityWeight = { high: 3, medium: 2, low: 1 };
        const severityDiff = severityWeight[b.severity] - severityWeight[a.severity];

        if (severityDiff !== 0) return severityDiff;

        return b.mentions - a.mentions;
      })
      .slice(0, opts.maxPainPoints!);

    logger.info('Pain point detection complete', {
      painPointCount: sorted.length,
      totalMatches: matches.length,
    });

    return sorted;
  }

  /**
   * Find all pain point matches in comments
   * @param comments - Array of comments
   * @param categories - Categories to detect (all if empty)
   * @returns Array of pain point matches
   */
  private findMatches(
    comments: RedditComment[],
    categories?: PainPointCategory[]
  ): PainPointMatch[] {
    const matches: PainPointMatch[] = [];
    const categoriesToCheck = categories || Object.keys(PAIN_POINT_PATTERNS) as PainPointCategory[];

    for (const comment of comments) {
      const text = comment.body.toLowerCase();

      for (const category of categoriesToCheck) {
        // Skip 'other' category as it has no patterns
        if (category === 'other') continue;

        const patterns = PAIN_POINT_PATTERNS[category as keyof typeof PAIN_POINT_PATTERNS];

        for (const pattern of patterns) {
          if (text.includes(pattern.toLowerCase())) {
            // Determine severity based on keywords
            const severity = this.determineSeverity(text);

            matches.push({
              category,
              text: comment.body,
              sourceId: comment.id,
              severity,
              sentiment: -0.3, // Pain points generally have negative sentiment
            });

            // Only record one match per comment per category
            break;
          }
        }
      }
    }

    return matches;
  }

  /**
   * Cluster matches into pain point groups
   * @param matches - Array of pain point matches
   * @returns Array of pain point clusters
   */
  private clusterMatches(matches: PainPointMatch[]): PainPointCluster[] {
    const clusterMap = new Map<PainPointCategory, PainPointMatch[]>();

    // Group by category
    for (const match of matches) {
      if (!clusterMap.has(match.category)) {
        clusterMap.set(match.category, []);
      }
      clusterMap.get(match.category)!.push(match);
    }

    // Create clusters
    const clusters: PainPointCluster[] = [];

    for (const [category, categoryMatches] of clusterMap.entries()) {
      const totalMentions = categoryMatches.length;
      const avgSentiment =
        categoryMatches.reduce((sum, m) => sum + m.sentiment, 0) / categoryMatches.length;

      // Determine overall severity
      const severity = this.determineClusterSeverity(categoryMatches);

      // Generate description
      const description = this.generateDescription(category, categoryMatches);

      clusters.push({
        category,
        description,
        matches: categoryMatches,
        totalMentions,
        avgSentiment,
        severity,
      });
    }

    return clusters;
  }

  /**
   * Determine severity from text
   * @param text - Text to analyze
   * @returns Severity level
   */
  private determineSeverity(text: string): PainPointSeverity {
    const lowerText = text.toLowerCase();

    // Check for high severity indicators
    for (const word of PAIN_POINT_SEVERITY.HIGH) {
      if (lowerText.includes(word)) {
        return 'high';
      }
    }

    // Check for medium severity indicators
    for (const word of PAIN_POINT_SEVERITY.MEDIUM) {
      if (lowerText.includes(word)) {
        return 'medium';
      }
    }

    // Default to low
    return 'low';
  }

  /**
   * Determine cluster severity from matches
   * @param matches - Array of matches in cluster
   * @returns Overall severity
   */
  private determineClusterSeverity(matches: PainPointMatch[]): PainPointSeverity {
    const highCount = matches.filter(m => m.severity === 'high').length;
    const mediumCount = matches.filter(m => m.severity === 'medium').length;

    // If more than 20% are high severity, cluster is high
    if (highCount / matches.length > 0.2) {
      return 'high';
    }

    // If more than 40% are medium or high, cluster is medium
    if ((highCount + mediumCount) / matches.length > 0.4) {
      return 'medium';
    }

    return 'low';
  }

  /**
   * Generate description for pain point
   * @param category - Pain point category
   * @param matches - Matches in this category
   * @returns Description string
   */
  private generateDescription(category: PainPointCategory, matches: PainPointMatch[]): string {
    const categoryNames: Record<PainPointCategory, string> = {
      feature: 'Missing or requested features',
      performance: 'Performance and stability issues',
      ux: 'User experience and usability problems',
      pricing: 'Pricing and payment concerns',
      bug: 'Bugs and technical issues',
      support: 'Customer support issues',
      other: 'Other issues',
    };

    const baseDescription = categoryNames[category];

    // Get common keywords from matches
    const keywords = this.extractKeywords(matches);

    if (keywords.length > 0) {
      return `${baseDescription} (related to: ${keywords.slice(0, 3).join(', ')})`;
    }

    return baseDescription;
  }

  /**
   * Extract common keywords from matches
   * @param matches - Array of matches
   * @returns Array of common keywords
   */
  private extractKeywords(matches: PainPointMatch[]): string[] {
    const keywordFreq = new Map<string, number>();

    for (const match of matches) {
      const words = match.text.toLowerCase().split(/\s+/);
      for (const word of words) {
        if (word.length > 3 && !/^\d+$/.test(word)) {
          keywordFreq.set(word, (keywordFreq.get(word) || 0) + 1);
        }
      }
    }

    // Sort by frequency and return top keywords
    return Array.from(keywordFreq.entries())
      .sort((a, b) => b[1] - a[1])
      .slice(0, 10)
      .map(([word]) => word);
  }

  /**
   * Select representative examples from matches
   * @param matches - Array of matches
   * @returns Array of examples
   */
  private selectExamples(matches: PainPointMatch[]): Array<{
    text: string;
    source: string;
    sentiment: number;
  }> {
    // Prioritize high severity and shorter, clearer examples
    const sorted = matches.sort((a, b) => {
      const severityWeight = { high: 3, medium: 2, low: 1 };
      const severityDiff = severityWeight[b.severity] - severityWeight[a.severity];

      if (severityDiff !== 0) return severityDiff;

      // Prefer shorter examples
      return a.text.length - b.text.length;
    });

    // Return top 3 examples, avoiding duplicates
    const seen = new Set<string>();
    const examples: Array<{ text: string; source: string; sentiment: number }> = [];

    for (const match of sorted) {
      // Create a simplified key for duplicate detection
      const key = match.text.toLowerCase().substring(0, 50);

      if (!seen.has(key) && examples.length < 3) {
        examples.push({
          text: match.text.substring(0, 200), // Limit length
          source: match.sourceId,
          sentiment: match.sentiment,
        });
        seen.add(key);
      }

      if (examples.length >= 3) break;
    }

    return examples;
  }

  /**
   * Get pain point summary statistics
   * @param painPoints - Array of detected pain points
   * @returns Summary statistics
   */
  getSummaryStats(painPoints: PainPoint[]): {
    totalPainPoints: number;
    byCategory: Record<PainPointCategory, number>;
    bySeverity: Record<PainPointSeverity, number>;
    totalMentions: number;
    avgSentiment: number;
  } {
    const byCategory: Record<string, number> = {};
    const bySeverity: Record<string, number> = {
      high: 0,
      medium: 0,
      low: 0,
    };

    let totalMentions = 0;
    let totalSentiment = 0;

    for (const pp of painPoints) {
      byCategory[pp.category] = (byCategory[pp.category] || 0) + 1;
      bySeverity[pp.severity]++;
      totalMentions += pp.mentions;
      totalSentiment += pp.avgSentiment;
    }

    return {
      totalPainPoints: painPoints.length,
      byCategory: byCategory as Record<PainPointCategory, number>,
      bySeverity: bySeverity as Record<PainPointSeverity, number>,
      totalMentions,
      avgSentiment: painPoints.length > 0 ? totalSentiment / painPoints.length : 0,
    };
  }
}
