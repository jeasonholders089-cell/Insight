import { useState, useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import { Card, CardContent, CardFooter } from '../components/ui/Card'
import { Button } from '../components/ui/Button'
import { Input } from '../components/ui/Input'
import { Select } from '../components/ui/Select'
import { Badge } from '../components/ui/Badge'
import { Search, Trash2, Eye, RefreshCw } from 'lucide-react'
import * as api from '../lib/api'

export function Tasks() {
  const navigate = useNavigate()
  const [tasks, setTasks] = useState<api.Task[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [searchQuery, setSearchQuery] = useState('')
  const [typeFilter, setTypeFilter] = useState<string>('all')
  const [statusFilter, setStatusFilter] = useState<string>('all')

  const fetchTasks = async () => {
    try {
      setLoading(true)
      setError(null)
      const data = await api.getTasks()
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

    // Poll for updates every 10 seconds
    const interval = setInterval(fetchTasks, 10000)
    return () => clearInterval(interval)
  }, [])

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

  const getTypeText = (type: string) => {
    switch (type) {
      case 'collection':
        return '数据采集'
      case 'analysis':
        return '需求分析'
      default:
        return type
    }
  }

  const getTypeBadge = (type: string) => {
    switch (type) {
      case 'collection':
        return <Badge variant="info">采集</Badge>
      case 'analysis':
        return <Badge variant="success">分析</Badge>
      default:
        return <Badge variant="default">{type}</Badge>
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

  const getStatusBadge = (status: string) => {
    switch (status) {
      case 'completed':
        return <Badge variant="success">{getStatusText(status)}</Badge>
      case 'running':
        return <Badge variant="info">{getStatusText(status)}</Badge>
      case 'failed':
        return <Badge variant="danger">{getStatusText(status)}</Badge>
      default:
        return <Badge variant="default">{getStatusText(status)}</Badge>
    }
  }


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

  // Filter tasks
  const filteredTasks = tasks.filter(task => {
    const matchesSearch = task.name.toLowerCase().includes(searchQuery.toLowerCase())
    const matchesType = typeFilter === 'all' || task.type === typeFilter
    const matchesStatus = statusFilter === 'all' || task.status === statusFilter
    return matchesSearch && matchesType && matchesStatus
  })

  const stats = [
    { label: '总任务', value: tasks.length, color: 'bg-gray-100 text-gray-800' },
    {
      label: '已完成',
      value: tasks.filter(t => t.status === 'completed').length,
      color: 'bg-green-100 text-green-800',
    },
    {
      label: '处理中',
      value: tasks.filter(t => t.status === 'running').length,
      color: 'bg-blue-100 text-blue-800',
    },
    {
      label: '失败',
      value: tasks.filter(t => t.status === 'failed').length,
      color: 'bg-red-100 text-red-800',
    },
  ]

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
          <h1 className="text-2xl font-bold text-gray-900">任务管理</h1>
          <p className="mt-1 text-sm text-gray-500">查看和管理所有采集与分析任务</p>
        </div>
        <div className="flex gap-3">
          <Button variant="outline" onClick={fetchTasks} disabled={loading}>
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

      {/* Stats */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {stats.map((stat) => (
          <div key={stat.label} className="rounded-lg border border-gray-200 bg-white p-4">
            <div className="flex items-center justify-between">
              <div>
                <div className="text-2xl font-bold text-gray-900">{stat.value}</div>
                <div className="text-sm text-gray-500">{stat.label}</div>
              </div>
              <span className={`rounded-full px-3 py-1 text-sm font-medium ${stat.color}`}>
                {tasks.length > 0 ? Math.round((stat.value / tasks.length) * 100) : 0}%
              </span>
            </div>
          </div>
        ))}
      </div>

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
              value={typeFilter}
              onChange={(e) => setTypeFilter(e.target.value)}
              className="w-[150px]"
            >
              <option value="all">所有类型</option>
              <option value="collection">数据采集</option>
              <option value="analysis">需求分析</option>
            </Select>

            <Select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="w-[150px]"
            >
              <option value="all">所有状态</option>
              <option value="completed">已完成</option>
              <option value="running">处理中</option>
              <option value="failed">失败</option>
              <option value="pending">等待中</option>
            </Select>
          </div>
        </CardContent>
      </Card>

      {/* Tasks List */}
      {filteredTasks.length === 0 ? (
        <Card>
          <CardContent>
            <div className="py-12 text-center text-gray-500">
              <p>暂无任务</p>
              <p className="mt-2 text-sm">前往"数据采集"或"需求分析"页面创建任务</p>
            </div>
          </CardContent>
        </Card>
      ) : (
        <Card>
          <CardContent className="p-0">
            <div className="overflow-x-auto">
              <table className="w-full">
                <thead>
                  <tr className="border-b border-gray-200 bg-gray-50">
                    <th className="px-6 py-3 text-left text-xs font-medium uppercase tracking-wider text-gray-500">
                      任务
                    </th>
                    <th className="px-6 py-3 text-left text-xs font-medium uppercase tracking-wider text-gray-500">
                      目标
                    </th>
                    <th className="px-6 py-3 text-left text-xs font-medium uppercase tracking-wider text-gray-500">
                      状态
                    </th>
                    <th className="px-6 py-3 text-left text-xs font-medium uppercase tracking-wider text-gray-500">
                      创建时间
                    </th>
                    <th className="px-6 py-3 text-left text-xs font-medium uppercase tracking-wider text-gray-500">
                      结果
                    </th>
                    <th className="px-6 py-3 text-right text-xs font-medium uppercase tracking-wider text-gray-500">
                      操作
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100">
                  {filteredTasks.map((task) => (
                    <tr key={task.id} className="bg-white hover:bg-gray-50 transition-colors">
                      <td className="px-6 py-4">
                        <div className="flex items-center gap-3">
                          {getTypeBadge(task.type)}
                          <span className="text-sm font-medium text-gray-900">
                            {getTypeText(task.type)}
                          </span>
                        </div>
                      </td>

                      <td className="px-6 py-4">
                        <div className="text-sm text-gray-900">{task.name}</div>
                      </td>

                      <td className="px-6 py-4">
                        {getStatusBadge(task.status)}
                      </td>

                      <td className="px-6 py-4">
                        <div className="text-sm text-gray-900">{formatDate(task.createdAt)}</div>
                        {task.completedAt && (
                          <div className="text-xs text-gray-500">完成于 {formatDate(task.completedAt)}</div>
                        )}
                      </td>

                      <td className="px-6 py-4">
                        {task.status === 'completed' && task.result && (
                          <div className="text-sm">
                            {task.type === 'collection' ? (
                              <div>
                                <div className="text-gray-900">{task.result.postCount || 0} 帖子</div>
                                <div className="text-xs text-gray-500">{task.result.commentCount || 0} 评论</div>
                              </div>
                            ) : (
                              <div>
                                <div className="text-gray-900">{task.result.keywordCount || 0} 关键词</div>
                                <div className="text-xs text-gray-500">{task.result.painPointCount || 0} 痛点</div>
                              </div>
                            )}
                          </div>
                        )}
                        {task.status === 'failed' && task.error && (
                          <div className="text-sm text-red-600">{task.error}</div>
                        )}
                        {task.status === 'running' && (
                          <div className="text-sm text-gray-500">处理中...</div>
                        )}
                        {task.status === 'pending' && (
                          <div className="text-sm text-gray-500">等待开始</div>
                        )}
                      </td>

                      <td className="px-6 py-4">
                        <div className="flex justify-end gap-2">
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => navigate(`/tasks/${task.id}`)}
                            title={task.type === 'collection' ? '查看采集结果' : '查看分析结果'}
                          >
                            <Eye className="h-4 w-4 text-gray-500" />
                          </Button>
                          <Button variant="ghost" size="sm" onClick={() => handleDeleteTask(task.id)}>
                            <Trash2 className="h-4 w-4 text-red-500" />
                          </Button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </CardContent>

          {/* Pagination */}
          <CardFooter className="flex items-center justify-between">
            <div className="text-sm text-gray-500">
              显示 {filteredTasks.length} 个任务
            </div>
          </CardFooter>
        </Card>
      )}
    </div>
  )
}
