import { useState, useEffect } from 'react'
import { StatCard } from '../components/ui/StatCard'
import { Card, CardHeader, CardContent, CardFooter } from '../components/ui/Card'
import { Button } from '../components/ui/Button'
import { BarChart3, MessageSquare, FileText, TrendingUp, Users, RefreshCw } from 'lucide-react'
import * as api from '../lib/api'

export function Dashboard() {
  const [stats, setStats] = useState<api.Stats | null>(null)
  const [tasks, setTasks] = useState<api.Task[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  const fetchDashboardData = async () => {
    try {
      setLoading(true)
      setError(null)
      const [statsData, tasksData] = await Promise.all([
        api.getStats(),
        api.getTasks({ limit: 10 }),
      ])
      setStats(statsData)
      setTasks(tasksData)
    } catch (err) {
      setError(err instanceof Error ? err.message : '加载数据失败')
      console.error('Failed to fetch dashboard data:', err)
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    fetchDashboardData()

    // Poll for updates every 10 seconds
    const interval = setInterval(fetchDashboardData, 10000)
    return () => clearInterval(interval)
  }, [])

  const statCards = stats ? [
    {
      title: '总帖子数',
      value: stats.data.totalPosts.toLocaleString(),
      change: '+12.5%',
      changeType: 'increase' as const,
      icon: MessageSquare,
    },
    {
      title: '总评论数',
      value: stats.data.totalComments.toLocaleString(),
      change: '+8.2%',
      changeType: 'increase' as const,
      icon: BarChart3,
    },
    {
      title: '分析任务',
      value: stats.tasks.analyses.toString(),
      change: `+${stats.tasks.analyses}`,
      changeType: 'increase' as const,
      icon: FileText,
    },
    {
      title: '采集任务',
      value: stats.tasks.collections.toString(),
      change: `+${stats.tasks.collections}`,
      changeType: 'increase' as const,
      icon: TrendingUp,
    },
  ] : []

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'completed':
        return 'bg-green-100 text-green-800'
      case 'running':
        return 'bg-blue-100 text-blue-800'
      case 'failed':
        return 'bg-red-100 text-red-800'
      default:
        return 'bg-gray-100 text-gray-800'
    }
  }

  const getStatusText = (status: string) => {
    switch (status) {
      case 'completed':
        return '已完成'
      case 'running':
        return '处理中'
      case 'failed':
        return '失败'
      case 'pending':
        return '等待中'
      default:
        return status
    }
  }

  const getTypeText = (type: string) => {
    switch (type) {
      case 'collection':
        return '采集'
      case 'analysis':
        return '分析'
      default:
        return type
    }
  }

  const formatDate = (dateString: string) => {
    const date = new Date(dateString)
    const now = new Date()
    const diffMs = now.getTime() - date.getTime()
    const diffMins = Math.floor(diffMs / 60000)
    const diffHours = Math.floor(diffMs / 3600000)
    const diffDays = Math.floor(diffMs / 86400000)

    if (diffMins < 60) return `${diffMins}分钟前`
    if (diffHours < 24) return `${diffHours}小时前`
    if (diffDays < 7) return `${diffDays}天前`
    return date.toLocaleDateString('zh-CN')
  }

  const topPainPoints = stats?.painPoints.slice(0, 5) || []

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
          <h1 className="text-2xl font-bold text-gray-900">仪表板</h1>
          <p className="mt-1 text-sm text-gray-500">Reddit 用户需求分析系统概览</p>
        </div>
        <div className="flex gap-3">
          <Button variant="outline" onClick={fetchDashboardData} disabled={loading}>
            <RefreshCw className={`mr-2 h-4 w-4 ${loading ? 'animate-spin' : ''}`} />
            刷新
          </Button>
        </div>
      </div>

      {/* Error message */}
      {error && (
        <div className="rounded-lg bg-red-50 p-4 text-red-700">
          {error}
        </div>
      )}

      {/* Stats Grid */}
      <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-4">
        {statCards.map((stat) => (
          <StatCard key={stat.title} {...stat} />
        ))}
      </div>

      {/* Main Content Grid */}
      <div className="grid gap-6 lg:grid-cols-3">
        {/* Recent Tasks */}
        <div className="lg:col-span-2">
          <Card>
            <CardHeader>
              <h2 className="text-lg font-semibold text-gray-900">最近任务</h2>
            </CardHeader>
            <CardContent>
              {tasks.length === 0 ? (
                <div className="py-8 text-center text-gray-500">
                  <p>暂无任务</p>
                  <p className="mt-2 text-sm">前往"数据采集"或"需求分析"页面创建任务</p>
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full">
                    <thead>
                      <tr className="border-b border-gray-200">
                        <th className="pb-3 text-left text-sm font-medium text-gray-500">任务</th>
                        <th className="pb-3 text-left text-sm font-medium text-gray-500">目标</th>
                        <th className="pb-3 text-left text-sm font-medium text-gray-500">状态</th>
                        <th className="pb-3 text-left text-sm font-medium text-gray-500">时间</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-gray-100">
                      {tasks.map((task) => (
                        <tr key={task.id} className="hover:bg-gray-50">
                          <td className="py-3 text-sm font-medium text-gray-900">{getTypeText(task.type)}</td>
                          <td className="py-3 text-sm text-gray-600">{task.name}</td>
                          <td className="py-3">
                            <span className={`inline-flex rounded-full px-2 py-1 text-xs font-medium ${getStatusColor(task.status)}`}>
                              {getStatusText(task.status)}
                            </span>
                          </td>
                          <td className="py-3 text-sm text-gray-500">{formatDate(task.createdAt)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </CardContent>
            <CardFooter>
              <Button variant="ghost" className="w-full" onClick={() => window.location.hash = '#/tasks'}>
                查看所有任务
              </Button>
            </CardFooter>
          </Card>
        </div>

        {/* Top Pain Points */}
        <div>
          <Card>
            <CardHeader>
              <h2 className="text-lg font-semibold text-gray-900">热门痛点</h2>
            </CardHeader>
            <CardContent>
              {topPainPoints.length === 0 ? (
                <div className="py-8 text-center text-gray-500">
                  <p>暂无分析数据</p>
                  <p className="mt-2 text-sm">完成数据分析后显示</p>
                </div>
              ) : (
                <div className="space-y-4">
                  {topPainPoints.map((point, index) => (
                    <div key={point.name} className="flex items-center justify-between">
                      <div className="flex items-center gap-3">
                        <span className="flex h-6 w-6 items-center justify-center rounded-full bg-blue-100 text-xs font-medium text-blue-600">
                          {index + 1}
                        </span>
                        <span className="text-sm font-medium text-gray-900">{point.name}</span>
                      </div>
                      <div className="text-right">
                        <div className="text-sm font-semibold text-gray-900">{point.count}</div>
                        <div className={`text-xs ${point.change.startsWith('+') ? 'text-green-600' : 'text-red-600'}`}>
                          {point.change}
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
            <CardFooter>
              <Button variant="ghost" className="w-full" onClick={() => window.location.hash = '#/analysis'}>
                查看详细分析
              </Button>
            </CardFooter>
          </Card>
        </div>
      </div>

      {/* Quick Actions */}
      <Card>
        <CardHeader>
          <h2 className="text-lg font-semibold text-gray-900">快速操作</h2>
        </CardHeader>
        <CardContent>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <button
              className="flex items-center gap-3 rounded-lg border border-gray-200 bg-white p-4 transition-colors hover:bg-gray-50 hover:border-blue-300"
              onClick={() => window.location.hash = '#/collection'}
            >
              <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-blue-50">
                <MessageSquare className="h-5 w-5 text-blue-600" />
              </div>
              <div className="text-left">
                <div className="text-sm font-medium text-gray-900">数据采集</div>
                <div className="text-xs text-gray-500">从 Reddit 收集</div>
              </div>
            </button>

            <button
              className="flex items-center gap-3 rounded-lg border border-gray-200 bg-white p-4 transition-colors hover:bg-gray-50 hover:border-blue-300"
              onClick={() => window.location.hash = '#/analysis'}
            >
              <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-green-50">
                <TrendingUp className="h-5 w-5 text-green-600" />
              </div>
              <div className="text-left">
                <div className="text-sm font-medium text-gray-900">需求分析</div>
                <div className="text-xs text-gray-500">NLP 智能分析</div>
              </div>
            </button>

            <button
              className="flex items-center gap-3 rounded-lg border border-gray-200 bg-white p-4 transition-colors hover:bg-gray-50 hover:border-blue-300"
              onClick={() => window.location.hash = '#/analysis'}
            >
              <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-purple-50">
                <FileText className="h-5 w-5 text-purple-600" />
              </div>
              <div className="text-left">
                <div className="text-sm font-medium text-gray-900">生成报告</div>
                <div className="text-xs text-gray-500">导出分析结果</div>
              </div>
            </button>

            <button
              className="flex items-center gap-3 rounded-lg border border-gray-200 bg-white p-4 transition-colors hover:bg-gray-50 hover:border-blue-300"
              onClick={() => window.location.hash = '#/analysis'}
            >
              <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-orange-50">
                <Users className="h-5 w-5 text-orange-600" />
              </div>
              <div className="text-left">
                <div className="text-sm font-medium text-gray-900">用户洞察</div>
                <div className="text-xs text-gray-500">用户行为分析</div>
              </div>
            </button>
          </div>
        </CardContent>
      </Card>
    </div>
  )
}
