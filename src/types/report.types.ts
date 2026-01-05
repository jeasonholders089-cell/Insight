/**
 * Report generation types
 * Defines the structure for reports and report configurations
 */

/**
 * Report type
 */
export type ReportType = 'user-research' | 'comment-analysis';

/**
 * Report output format
 */
export type ReportFormat = 'pdf' | 'excel' | 'json' | 'html';

/**
 * Report sections that can be included
 */
export type ReportSection =
  | 'executive-summary'   // Key findings and insights
  | 'data-overview'       // Collection statistics
  | 'user-profile'        // User demographics and behavior
  | 'topics'              // Topic analysis
  | 'pain-points'         // Pain points and issues
  | 'sentiment'           // Sentiment analysis
  | 'trends'              // Trend analysis
  | 'recommendations';    // Actionable recommendations

/**
 * Report configuration
 */
export interface ReportConfig {
  /** Report type */
  type: ReportType;
  /** Output format */
  format: ReportFormat;
  /** Whether to include charts */
  includeCharts: boolean;
  /** Date range for report */
  dateRange: {
    start: Date;
    end: Date;
  };
  /** Sections to include */
  sections: ReportSection[];
  /** Custom title (optional) */
  title?: string;
  /** Analysis ID to generate report from */
  analysisId: string;
}

/**
 * Chart data structure
 */
export interface ChartData {
  /** Chart type */
  type: 'pie' | 'bar' | 'line' | 'wordcloud' | 'table';
  /** Chart title */
  title: string;
  /** Chart data (format depends on type) */
  data: any;
  /** Chart options (format depends on type) */
  options?: any;
}

/**
 * Insight or finding
 */
export interface Insight {
  /** Insight category */
  category: string;
  /** Insight title */
  title: string;
  /** Detailed description */
  description: string;
  /** Supporting evidence (quotes, stats) */
  evidence: string[];
  /** Priority level */
  priority: 'high' | 'medium' | 'low';
}

/**
 * Recommendation
 */
export interface Recommendation {
  /** Recommendation ID */
  id: string;
  /** Category this recommendation belongs to */
  category: string;
  /** Action title */
  title: string;
  /** Detailed description */
  description: string;
  /** Expected impact */
  impact: 'high' | 'medium' | 'low';
  /** Estimated effort */
  effort: 'high' | 'medium' | 'low';
  /** Related pain points or issues */
  relatedIssues: string[];
}

/**
 * Complete report data
 */
export interface ReportData {
  /** Report title */
  title: string;
  /** Report subtitle */
  subtitle: string;
  /** When report was generated */
  generatedAt: Date;
  /** Analysis results used */
  analysisResult: any; // AnalysisResult from analysis.types.ts
  /** Charts for the report */
  charts: ChartData[];
  /** Key insights */
  insights: Insight[];
  /** Actionable recommendations */
  recommendations: Recommendation[];

  /** Report metadata */
  metadata: {
    /** Analysis ID */
    analysisId: string;
    /** Task ID */
    taskId: string;
    /** Data range */
    dataRange: {
      start: Date;
      end: Date;
    };
    /** Number of data points analyzed */
    dataPoints: number;
  };
}

/**
 * Generated report information
 */
export interface GeneratedReport {
  /** Unique report ID */
  id: string;
  /** Report name */
  name: string;
  /** Report type */
  type: ReportType;
  /** Output format */
  format: ReportFormat;
  /** Path to generated file */
  filePath: string;
  /** File size in bytes */
  fileSize: number;
  /** When report was generated */
  createdAt: Date;
  /** Analysis ID used */
  analysisId: string;
}
