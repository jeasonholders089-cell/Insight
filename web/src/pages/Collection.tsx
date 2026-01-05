import { useState, useEffect } from 'react'
import { Card, CardHeader, CardContent, CardFooter } from '../components/ui/Card'
import { Button } from '../components/ui/Button'
import { Input } from '../components/ui/Input'
import { Select } from '../components/ui/Select'
import { Badge } from '../components/ui/Badge'
import { Progress } from '../components/ui/Progress'
import { Plus, Search, Play, Trash2, CheckCircle, Clock, AlertCircle, RefreshCw } from 'lucide-react'
import * as api from '../lib/api'
import type { Task, TaskStatus, CollectionConfig } from '../lib/api'

export function Collection() {
  const [showNewForm, setShowNewForm] = useState(false)
  const [tasks, setTasks] = useState<Task[]>([])
  const [loading, setLoading] = useState(true)
  const [submitting, setSubmitting] = useState(false)
  const [searchQuery, setSearchQuery] = useState('')
  const [statusFilter, setStatusFilter] = useState<string>('all')
  const [error, setError] = useState<string | null>(null)

  // Form state
  const [subreddits, setSubreddits] = useState('')
  const [maxItems, setMaxItems] = useState('1000')
  const [time, setTime] = useState('month')
  const [sort, setSort] = useState('hot')
  const [keywords, setKeywords] = useState('')

  // Fetch tasks
  const fetchTasks = async () => {
    try {
      setLoading(true)
      setError(null)
      const data = await api.getTasks({ type: 'collection' })
      setTasks(data)
    } catch (err) {
      setError(err instanceof Error ? err.message : '加载任务失败')
      console.error('Failed to fetch tasks:', err)
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    fetchTasks()

    // Poll for updates every 5 seconds
    const interval = setInterval(fetchTasks, 5000)
    return () => clearInterval(interval)
  }, [])

  const handleStartCollection = async () => {
    if (!subreddits.trim()) {
      alert('请输入至少一个 Subreddit 名称')
      return
    }

    try {
      setSubmitting(true)

      const config: CollectionConfig = {
        subreddits: subreddits.split(',').map(s => s.trim()),
        sort: sort as any,
        time: time as any,
        maxItems: parseInt(maxItems) || 1000,
      }

      if (keywords.trim()) {
        config.keywords = keywords.split(',').map(k => k.trim())
      }

      await api.startCollection(config)

      // Reset form
      setSubreddits('')
      setMaxItems('1000')
      setTime('month')
      setSort('hot')
      setKeywords('')
      setShowNewForm(false)

      // Refresh tasks
      await fetchTasks()
    } catch (err) {
      alert(err instanceof Error ? err.message : '创建采集任务失败')
      console.error('Failed to start collection:', err)
    } finally {
      setSubmitting(false)
    }
  }

  const handleDeleteTask = async (taskId: string) => {
    if (!confirm('确定要删除此任务吗？')) return

    try {
      await api.deleteTask(taskId)
      await fetchTasks()
    } catch (err) {
      alert(err instanceof Error ? err.message : '删除任务失败')
      console.error('Failed to delete task:', err)
    }
  }

  const getStatusIcon = (status: TaskStatus) => {
    switch (status) {
      case 'completed':
        return <CheckCircle className="h-5 w-5 text-green-600" />
      case 'running':
        return <Clock className="h-5 w-5 text-blue-600 animate-spin" />
      case 'failed':
        return <AlertCircle className="h-5 w-5 text-red-600" />
      default:
        return <Clock className="h-5 w-5 text-gray-400" />
    }
  }

  const getStatusBadge = (status: TaskStatus) => {
    switch (status) {
      case 'completed':
        return <Badge variant="success">已完成</Badge>
      case 'running':
        return <Badge variant="info">采集中</Badge>
      case 'failed':
        return <Badge variant="danger">失败</Badge>
      default:
        return <Badge variant="default">等待中</Badge>
    }
  }

  const getStatusText = (status: TaskStatus) => {
    switch (status) {
      case 'completed':
        return '已完成'
      case 'running':
        return '采集中'
      case 'failed':
        return '失败'
      case 'pending':
        return '等待中'
      default:
        return status
    }
  }

  // Filter tasks
  const filteredTasks = tasks.filter(task => {
    const matchesSearch = task.name.toLowerCase().includes(searchQuery.toLowerCase())
    const matchesStatus = statusFilter === 'all' || task.status === statusFilter
    return matchesSearch && matchesStatus
  })

  // Calculate stats
  const stats = [
    { label: '总任务', value: tasks.length.toString(), icon: '📊' },
    { label: '进行中', value: tasks.filter(t => t.status === 'running').length.toString(), icon: '⏳' },
    { label: '已完成', value: tasks.filter(t => t.status === 'completed').length.toString(), icon: '✅' },
    { label: '失败', value: tasks.filter(t => t.status === 'failed').length.toString(), icon: '❌' },
  ]

  // Format date
  const formatDate = (dateString: string) => {
    const date = new Date(dateString)
    return date.toLocaleString('zh-CN', {
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
    })
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">数据采集</h1>
          <p className="mt-1 text-sm text-gray-500">从 Reddit 收集用户讨论数据</p>
        </div>
        <div className="flex gap-3">
          <Button variant="outline" onClick={fetchTasks} disabled={loading}>
            <RefreshCw className={`mr-2 h-4 w-4 ${loading ? 'animate-spin' : ''}`} />
            刷新
          </Button>
          <Button onClick={() => setShowNewForm(!showNewForm)}>
            <Plus className="mr-2 h-4 w-4" />
            新建采集任务
          </Button>
        </div>
      </div>

      {/* Error message */}
      {error && (
        <div className="rounded-lg bg-red-50 p-4 text-red-700">
          {error}
        </div>
      )}

      {/* Stats */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {stats.map((stat) => (
          <div key={stat.label} className="rounded-lg border border-gray-200 bg-white p-4">
            <div className="flex items-center gap-3">
              <span className="text-2xl">{stat.icon}</span>
              <div>
                <div className="text-2xl font-bold text-gray-900">{stat.value}</div>
                <div className="text-sm text-gray-500">{stat.label}</div>
              </div>
            </div>
          </div>
        ))}
      </div>

      {/* New Collection Form */}
      {showNewForm && (
        <Card>
          <CardHeader>
            <h2 className="text-lg font-semibold text-gray-900">新建采集任务</h2>
          </CardHeader>
          <CardContent>
            <div className="grid gap-4 md:grid-cols-2">
              <div className="md:col-span-2">
                <label className="mb-2 block text-sm font-medium text-gray-700">
                  Subreddit 名称 <span className="text-red-500">*</span>
                </label>
                <Input
                  placeholder="例如: webdev, reactjs, javascript"
                  prefix="r/"
                  value={subreddits}
                  onChange={(e) => setSubreddits(e.target.value)}
                />
                <p className="mt-1 text-xs text-gray-500">多个 Subreddit 用逗号分隔</p>
              </div>

              <div>
                <label className="mb-2 block text-sm font-medium text-gray-700">
                  目标帖子数
                </label>
                <Input
                  type="number"
                  placeholder="默认: 1000"
                  value={maxItems}
                  onChange={(e) => setMaxItems(e.target.value)}
                />
              </div>

              <div>
                <label className="mb-2 block text-sm font-medium text-gray-700">
                  时间范围
                </label>
                <Select value={time} onChange={(e) => setTime(e.target.value)}>
                  <option value="day">最近 24 小时</option>
                  <option value="week">最近一周</option>
                  <option value="month">最近一个月</option>
                  <option value="year">最近一年</option>
                  <option value="all">全部时间</option>
                </Select>
              </div>

              <div>
                <label className="mb-2 block text-sm font-medium text-gray-700">
                  排序方式
                </label>
                <Select value={sort} onChange={(e) => setSort(e.target.value)}>
                  <option value="hot">热门</option>
                  <option value="new">最新</option>
                  <option value="top">最佳</option>
                  <option value="controversial">争议</option>
                </Select>
              </div>

              <div className="md:col-span-2">
                <label className="mb-2 block text-sm font-medium text-gray-700">
                  关键词过滤 (可选)
                </label>
                <Input
                  placeholder="用逗号分隔多个关键词，例如: bug, error, problem"
                  value={keywords}
                  onChange={(e) => setKeywords(e.target.value)}
                />
              </div>
            </div>
          </CardContent>
          <CardFooter className="flex justify-end gap-3">
            <Button variant="outline" onClick={() => setShowNewForm(false)} disabled={submitting}>
              取消
            </Button>
            <Button onClick={handleStartCollection} disabled={submitting}>
              <Play className="mr-2 h-4 w-4" />
              {submitting ? '创建中...' : '开始采集'}
            </Button>
          </CardFooter>
        </Card>
      )}

      {/* Filters */}
      <Card>
        <CardContent>
          <div className="flex flex-wrap gap-4">
            <div className="flex-1 min-w-[200px]">
              <div className="relative">
                <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400" />
                <Input
                  placeholder="搜索任务..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="pl-10"
                />
              </div>
            </div>

            <Select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="w-[150px]"
            >
              <option value="all">所有状态</option>
              <option value="running">进行中</option>
              <option value="completed">已完成</option>
              <option value="failed">失败</option>
              <option value="pending">等待中</option>
            </Select>
          </div>
        </CardContent>
      </Card>

      {/* Tasks List */}
      {loading ? (
        <div className="flex items-center justify-center py-12">
          <RefreshCw className="h-8 w-8 animate-spin text-blue-600" />
        </div>
      ) : filteredTasks.length === 0 ? (
        <Card>
          <CardContent>
            <div className="py-12 text-center text-gray-500">
              <p>暂无采集任务</p>
              <p className="mt-2 text-sm">点击上方"新建采集任务"按钮开始</p>
            </div>
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-4">
          {filteredTasks.map((task) => (
            <Card key={task.id} className="hover:border-blue-300 transition-colors">
              <CardContent>
                <div className="flex items-start justify-between">
                  <div className="flex items-start gap-4 flex-1">
                    {getStatusIcon(task.status)}

                    <div className="flex-1">
                      <div className="flex items-center gap-3">
                        <h3 className="text-lg font-semibold text-gray-900">{task.name}</h3>
                        {getStatusBadge(task.status)}
                      </div>

                      <div className="mt-2 grid gap-4 sm:grid-cols-3">
                        <div>
                          <div className="text-xs text-gray-500">状态</div>
                          <div className="text-sm font-medium text-gray-900">
                            {getStatusText(task.status)}
                          </div>
                        </div>
                        <div>
                          <div className="text-xs text-gray-500">创建时间</div>
                          <div className="text-sm text-gray-900">{formatDate(task.createdAt)}</div>
                        </div>
                        <div>
                          <div className="text-xs text-gray-500">
                            {task.status === 'running' ? '开始时间' : task.status === 'completed' ? '完成时间' : '错误信息'}
                          </div>
                          <div className="text-sm text-gray-900">
                            {task.status === 'completed' && task.completedAt
                              ? formatDate(task.completedAt)
                              : task.status === 'failed' && task.error
                              ? task.error
                              : '-'}
                          </div>
                        </div>
                      </div>

                      {task.result && (
                        <div className="mt-2 text-xs text-gray-500">
                          已采集 {task.result.postCount || 0} 帖子，{task.result.commentCount || 0} 评论
                        </div>
                      )}

                      {task.status === 'running' && (
                        <div className="mt-4">
                          <div className="mb-2 flex items-center justify-between text-sm">
                            <span className="text-gray-600">采集中...</span>
                          </div>
                          <Progress />
                        </div>
                      )}
                    </div>
                  </div>

                  <div className="flex gap-2">
                    <Button variant="ghost" size="sm" onClick={() => handleDeleteTask(task.id)}>
                      <Trash2 className="h-4 w-4 text-gray-500" />
                    </Button>
                  </div>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </div>
  )
}
