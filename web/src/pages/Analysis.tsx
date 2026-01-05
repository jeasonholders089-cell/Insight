import { useState, useEffect } from 'react'
import { Card, CardHeader, CardContent } from '../components/ui/Card'
import { Button } from '../components/ui/Button'
import { Badge } from '../components/ui/Badge'
import { Select } from '../components/ui/Select'
import { Progress } from '../components/ui/Progress'
import { TrendingUp, TrendingDown, Minus, Download, Eye, RefreshCw, Play } from 'lucide-react'
import * as api from '../lib/api'

export function Analysis() {
  const [tasks, setTasks] = useState<api.Task[]>([])
  const [selectedTaskId, setSelectedTaskId] = useState<string | null>(null)
  const [analysisResult, setAnalysisResult] = useState<api.AnalysisResult | null>(null)
  const [loading, setLoading] = useState(true)
  const [creatingAnalysis, setCreatingAnalysis] = useState(false)
  const [error, setError] = useState<string | null>(null)

  // Fetch completed collection tasks and existing analysis tasks
  const fetchData = async () => {
    try {
      setLoading(true)
      setError(null)
      const allTasks = await api.getTasks()

      // Get completed collection tasks (for starting new analysis)
      const collectionTasks = allTasks.filter(t => t.type === 'collection' && t.status === 'completed')

      // Get analysis tasks (for viewing results)
      const analysisTasks = allTasks.filter(t => t.type === 'analysis')

      setTasks([...analysisTasks, ...collectionTasks])

      // Auto-select first analysis task if available
      if (analysisTasks.length > 0 && !selectedTaskId) {
        setSelectedTaskId(analysisTasks[0].id)
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : '加载数据失败')
      console.error('Failed to fetch data:', err)
    } finally {
      setLoading(false)
    }
  }

  // Fetch analysis result for selected task
  const fetchAnalysisResult = async (taskId: string) => {
    try {
      const task = tasks.find(t => t.id === taskId)
      if (!task) return


      if (task.type === 'analysis' && task.status === 'completed') {
        const result = await api.getAnalysis(taskId)
        setAnalysisResult(result.result)
      } else {
        setAnalysisResult(null)
      }
    } catch (err) {
      console.error('Failed to fetch analysis result:', err)
    }
  }

  useEffect(() => {
    fetchData()

    // Poll for updates every 10 seconds
    const interval = setInterval(fetchData, 10000)
    return () => clearInterval(interval)
  }, [])

  useEffect(() => {
    if (selectedTaskId) {
      fetchAnalysisResult(selectedTaskId)
    }
  }, [selectedTaskId, tasks])

  const handleStartAnalysis = async () => {
    if (!selectedTaskId) return

    const task = tasks.find(t => t.id === selectedTaskId)
    if (!task) return

    try {
      setCreatingAnalysis(true)

      if (task.type === 'collection') {
        // Start new analysis
        await api.startAnalysis(task.id)
      } else {
        // Start analysis from the source task
        const sourceTaskId = task.config?.sourceTaskId
        if (sourceTaskId) {
          await api.startAnalysis(sourceTaskId)
        }
      }

      // Refresh data
      await fetchData()
    } catch (err) {
      alert(err instanceof Error ? err.message : '启动分析失败')
      console.error('Failed to start analysis:', err)
    } finally {
      setCreatingAnalysis(false)
    }
  }

  const getSeverityColor = (severity: string) => {
    switch (severity) {
      case 'high':
        return 'bg-red-100 text-red-800'
      case 'medium':
        return 'bg-yellow-100 text-yellow-800'
      case 'low':
        return 'bg-blue-100 text-blue-800'
      default:
        return 'bg-gray-100 text-gray-800'
    }
  }

  const getSeverityText = (severity: string) => {
    switch (severity) {
      case 'high':
        return '高'
      case 'medium':
        return '中'
      case 'low':
        return '低'
      default:
        return severity
    }
  }

  const getKeywordSentimentIcon = (sentiment: number) => {
    if (sentiment > 0.1) {
      return <TrendingUp className="h-4 w-4 text-green-600" />
    } else if (sentiment < -0.1) {
      return <TrendingDown className="h-4 w-4 text-red-600" />
    } else {
      return <Minus className="h-4 w-4 text-gray-400" />
    }
  }

  const analysisTasks = tasks.filter(t => t.type === 'analysis')
  const collectionTasks = tasks.filter(t => t.type === 'collection' && t.status === 'completed')
  const selectedTask = tasks.find(t => t.id === selectedTaskId)

  if (loading) {
    return (
      <div className="flex items-center justify-center h-full">
        <RefreshCw className="h-8 w-8 animate-spin text-blue-600" />
      </div>
    )
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">分析结果</h1>
          <p className="mt-1 text-sm text-gray-500">查看 Reddit 用户需求的 NLP 分析结果</p>
        </div>
        <div className="flex gap-3">
          <Button variant="outline" onClick={fetchData} disabled={loading}>
            <RefreshCw className={`mr-2 h-4 w-4 ${loading ? 'animate-spin' : ''}`} />
            刷新
          </Button>
          {analysisResult && (
            <Button>
              <Download className="mr-2 h-4 w-4" />
              导出报告
            </Button>
          )}
        </div>
      </div>

      {/* Error message */}
      {error && (
        <div className="rounded-lg bg-red-50 p-4 text-red-700">
          {error}
        </div>
      )}

      {/* Analysis Selector */}
      <Card>
        <CardContent>
          <div className="flex flex-wrap gap-4">
            <div className="flex-1 min-w-[200px]">
              <label className="mb-2 block text-sm font-medium text-gray-700">
                选择分析结果
              </label>
              <Select
                value={selectedTaskId || ''}
                onChange={(e) => setSelectedTaskId(e.target.value)}
              >
                {analysisTasks.length === 0 && collectionTasks.length === 0 && (
                  <option value="">暂无可用数据</option>
                )}
                {analysisTasks.length > 0 && (
                  <optgroup label="已有分析">
                    {analysisTasks.map((task) => (
                      <option key={task.id} value={task.id}>
                        {task.name} ({new Date(task.createdAt).toLocaleDateString('zh-CN')})
                      </option>
                    ))}
                  </optgroup>
                )}
                {collectionTasks.length > 0 && (
                  <optgroup label="可分析数据">
                    {collectionTasks.map((task) => (
                      <option key={task.id} value={task.id}>
                        {task.name} (点击开始分析)
                      </option>
                    ))}
                  </optgroup>
                )}
              </Select>
            </div>

            {selectedTask && (
              <div className="flex-1 min-w-[200px]">
                <label className="mb-2 block text-sm font-medium text-gray-700">
                  操作
                </label>
                <div className="flex gap-3">
                  {selectedTask.type === 'collection' ? (
                    <Button onClick={handleStartAnalysis} disabled={creatingAnalysis}>
                      <Play className="mr-2 h-4 w-4" />
                      {creatingAnalysis ? '创建中...' : '开始分析'}
                    </Button>
                  ) : (
                    <>
                      <Badge variant={selectedTask.status === 'completed' ? 'success' : selectedTask.status === 'running' ? 'info' : 'default'}>
                        {selectedTask.status === 'completed' ? '已完成' : selectedTask.status === 'running' ? '分析中' : selectedTask.status === 'failed' ? '失败' : '等待中'}
                      </Badge>
                      {selectedTask.result && (
                        <div className="text-sm text-gray-600">
                          {selectedTask.result.keywordCount || 0} 关键词 · {selectedTask.result.painPointCount || 0} 痛点
                        </div>
                      )}
                    </>
                  )}
                </div>
              </div>
            )}
          </div>
        </CardContent>
      </Card>

      {/* Show loading or empty state */}
      {!selectedTask || selectedTask.type === 'collection' ? (
        <Card>
          <CardContent>
            <div className="py-12 text-center text-gray-500">
              <p>请选择一个已完成的分析结果，或对采集数据开始新的分析</p>
            </div>
          </CardContent>
        </Card>
      ) : selectedTask.status === 'running' ? (
        <Card>
          <CardContent>
            <div className="py-12 text-center">
              <RefreshCw className="mx-auto h-8 w-8 animate-spin text-blue-600 mb-4" />
              <p className="text-gray-900 font-medium">分析进行中...</p>
              <p className="mt-2 text-sm text-gray-500">NLP 引擎正在处理数据，请稍候</p>
              <Progress className="mt-6" />
            </div>
          </CardContent>
        </Card>
      ) : selectedTask.status === 'failed' ? (
        <Card>
          <CardContent>
            <div className="py-12 text-center text-red-600">
              <p>分析失败</p>
              <p className="mt-2 text-sm text-gray-500">{selectedTask.error || '未知错误'}</p>
            </div>
          </CardContent>
        </Card>
      ) : !analysisResult ? (
        <Card>
          <CardContent>
            <div className="py-12 text-center text-gray-500">
              <p>暂无分析结果</p>
            </div>
          </CardContent>
        </Card>
      ) : (
        <>
          {/* Sentiment Overview */}
          <div className="grid gap-6 md:grid-cols-3">
            <Card>
              <CardContent className="text-center">
                <div className="text-4xl font-bold text-green-600">
                  {(analysisResult.sentiment.overall.positive * 100).toFixed(1)}%
                </div>
                <div className="mt-1 text-sm font-medium text-gray-700">积极情感</div>
                <div className="mt-2 text-xs text-gray-500">
                  平均得分: {analysisResult.sentiment.overall.avgScore.toFixed(2)}
                </div>
              </CardContent>
            </Card>

            <Card>
              <CardContent className="text-center">
                <div className="text-4xl font-bold text-gray-600">
                  {(analysisResult.sentiment.overall.neutral * 100).toFixed(1)}%
                </div>
                <div className="mt-1 text-sm font-medium text-gray-700">中性情感</div>
                <div className="mt-2 text-xs text-gray-500">
                  客观陈述为主
                </div>
              </CardContent>
            </Card>

            <Card>
              <CardContent className="text-center">
                <div className="text-4xl font-bold text-red-600">
                  {(analysisResult.sentiment.overall.negative * 100).toFixed(1)}%
                </div>
                <div className="mt-1 text-sm font-medium text-gray-700">消极情感</div>
                <div className="mt-2 text-xs text-gray-500">
                  需要关注的问题
                </div>
              </CardContent>
            </Card>
          </div>

          <div className="grid gap-6 lg:grid-cols-2">
            {/* Top Keywords */}
            <Card>
              <CardHeader>
                <h2 className="text-lg font-semibold text-gray-900">热门关键词</h2>
                <p className="text-sm text-gray-500">用户讨论中最常出现的话题</p>
              </CardHeader>
              <CardContent>
                <div className="space-y-3">
                  {analysisResult.keywords.slice(0, 10).map((keyword, index) => (
                    <div key={keyword.word} className="flex items-center justify-between">
                      <div className="flex items-center gap-3">
                        <span className="flex h-6 w-6 items-center justify-center rounded-full bg-blue-100 text-xs font-medium text-blue-600">
                          {index + 1}
                        </span>
                        <span className="font-medium text-gray-900">{keyword.word}</span>
                      </div>
                      <div className="flex items-center gap-3">
                        <span className="text-sm text-gray-600">{keyword.frequency} 次</span>
                        {getKeywordSentimentIcon(keyword.weight)}
                      </div>
                    </div>
                  ))}
                </div>
              </CardContent>
            </Card>

            {/* Pain Points Summary */}
            <Card>
              <CardHeader>
                <h2 className="text-lg font-semibold text-gray-900">痛点概览</h2>
                <p className="text-sm text-gray-500">识别出的主要用户需求问题</p>
              </CardHeader>
              <CardContent>
                <div className="space-y-3">
                  {analysisResult.painPoints.slice(0, 5).map((point, index) => (
                    <div key={point.id} className="flex items-center justify-between rounded-lg border border-gray-200 bg-gray-50 p-3">
                      <div className="flex items-center gap-3">
                        <span className="flex h-6 w-6 items-center justify-center rounded-full bg-orange-100 text-xs font-medium text-orange-600">
                          {index + 1}
                        </span>
                        <div>
                          <div className="font-medium text-gray-900">{point.category}</div>
                          <div className="text-xs text-gray-500">{point.description}</div>
                        </div>
                      </div>
                      <div className="text-right">
                        <div className="text-sm font-semibold text-gray-900">{point.mentions}</div>
                        <span className={`rounded-full px-2 py-1 text-xs font-medium ${getSeverityColor(point.severity)}`}>
                          {getSeverityText(point.severity)}
                        </span>
                      </div>
                    </div>
                  ))}
                </div>
              </CardContent>
            </Card>
          </div>

          {/* Detailed Pain Points */}
          <Card>
            <CardHeader>
              <h2 className="text-lg font-semibold text-gray-900">详细痛点分析</h2>
              <p className="text-sm text-gray-500">深入了解每个痛点的具体内容</p>
            </CardHeader>
            <CardContent>
              <div className="space-y-6">
                {analysisResult.painPoints.map((point, index) => (
                  <div key={point.id} className="rounded-lg border border-gray-200 p-5">
                    <div className="flex items-start justify-between">
                      <div className="flex items-start gap-4 flex-1">
                        <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-orange-100">
                          <span className="text-lg font-bold text-orange-600">{index + 1}</span>
                        </div>

                        <div className="flex-1">
                          <div className="flex items-center gap-3">
                            <h3 className="text-lg font-semibold text-gray-900">{point.category}</h3>
                            <span className={`rounded-full px-2 py-1 text-xs font-medium ${getSeverityColor(point.severity)}`}>
                              严重程度: {getSeverityText(point.severity)}
                            </span>
                          </div>

                          <p className="mt-1 text-sm text-gray-600">{point.description}</p>

                          <div className="mt-3 flex flex-wrap gap-4 text-sm">
                            <div>
                              <span className="text-gray-500">提及次数:</span>
                              <span className="ml-1 font-semibold text-gray-900">{point.mentions}</span>
                            </div>
                            <div>
                              <span className="text-gray-500">平均情感:</span>
                              <span className={`ml-1 font-semibold ${point.avgSentiment > 0 ? 'text-green-600' : point.avgSentiment < 0 ? 'text-red-600' : 'text-gray-600'}`}>
                                {point.avgSentiment.toFixed(2)}
                              </span>
                            </div>
                          </div>

                          {point.examples && point.examples.length > 0 && (
                            <div className="mt-4">
                              <h4 className="mb-2 text-sm font-medium text-gray-700">典型用户反馈:</h4>
                              <div className="space-y-2">
                                {point.examples.slice(0, 3).map((example, i) => (
                                  <div key={i} className="rounded-lg bg-gray-50 p-3 text-sm text-gray-700">
                                    "{example.text}"
                                  </div>
                                ))}
                              </div>
                            </div>
                          )}
                        </div>
                      </div>

                      <Button variant="outline" size="sm">
                        <Eye className="mr-2 h-4 w-4" />
                        查看详情
                      </Button>
                    </div>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>
        </>
      )}
    </div>
  )
}
