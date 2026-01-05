import { useState, useEffect } from 'react'
import { useParams, useNavigate } from 'react-router-dom'
import { Card, CardContent, CardHeader } from '../components/ui/Card'
import { Button } from '../components/ui/Button'
import { Badge } from '../components/ui/Badge'
import { ArrowLeft, MessageSquare, TrendingUp, User, Calendar, ExternalLink } from 'lucide-react'
import * as api from '../lib/api'

export function CollectionDetail() {
  const { id } = useParams<{ id: string }>()
  const navigate = useNavigate()
  const [data, setData] = useState<api.CollectionResult | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [selectedTab, setSelectedTab] = useState<'posts' | 'comments'>('posts')
  const [page, setPage] = useState(1)
  const itemsPerPage = 20

  useEffect(() => {
    const fetchData = async () => {
      if (!id) return

      try {
        setLoading(true)
        const response = await api.getCollection(id)
        if (response.result) {
          setData(response.result)
        } else {
          setError('暂无数据')
        }
      } catch (err) {
        setError(err instanceof Error ? err.message : '加载数据失败')
        console.error('Failed to fetch collection:', err)
      } finally {
        setLoading(false)
      }
    }

    fetchData()
  }, [id])

  const formatDate = (dateString: string) => {
    const date = new Date(dateString)
    return date.toLocaleString('zh-CN', {
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    })
  }

  const getSubredditColor = (subreddit: string) => {
    const colors = [
      'bg-blue-100 text-blue-800',
      'bg-green-100 text-green-800',
      'bg-purple-100 text-purple-800',
      'bg-pink-100 text-pink-800',
      'bg-indigo-100 text-indigo-800',
    ]
    const index = subreddit.charCodeAt(0) % colors.length
    return colors[index]
  }

  if (loading) {
    return (
      <div className="flex items-center justify-center h-full">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600"></div>
      </div>
    )
  }

  if (error || !data) {
    return (
      <div className="space-y-6">
        <div className="flex items-center gap-4">
          <Button variant="ghost" size="sm" onClick={() => navigate(-1)}>
            <ArrowLeft className="h-4 w-4 mr-2" />
            返回
          </Button>
        </div>
        <Card>
          <CardContent>
            <div className="py-12 text-center text-gray-500">
              <p>{error || '数据加载失败'}</p>
            </div>
          </CardContent>
        </Card>
      </div>
    )
  }

  const currentPosts = data.posts.slice(0, page * itemsPerPage)
  const currentComments = data.comments.slice(0, page * itemsPerPage)
  const hasMorePosts = page * itemsPerPage < data.posts.length
  const hasMoreComments = page * itemsPerPage < data.comments.length

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-4">
          <Button variant="ghost" size="sm" onClick={() => navigate(-1)}>
            <ArrowLeft className="h-4 w-4 mr-2" />
            返回
          </Button>
          <div>
            <h1 className="text-2xl font-bold text-gray-900">采集结果详情</h1>
            <p className="mt-1 text-sm text-gray-500">查看Reddit帖子与评论数据</p>
          </div>
        </div>
      </div>

      {/* Stats Overview */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Card>
          <CardContent className="p-4">
            <div className="flex items-center gap-3">
              <div className="rounded-lg bg-blue-100 p-2">
                <MessageSquare className="h-5 w-5 text-blue-600" />
              </div>
              <div>
                <div className="text-2xl font-bold text-gray-900">{data.stats.totalPosts}</div>
                <div className="text-sm text-gray-500">帖子总数</div>
              </div>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-4">
            <div className="flex items-center gap-3">
              <div className="rounded-lg bg-green-100 p-2">
                <TrendingUp className="h-5 w-5 text-green-600" />
              </div>
              <div>
                <div className="text-2xl font-bold text-gray-900">{data.stats.totalComments}</div>
                <div className="text-sm text-gray-500">评论总数</div>
              </div>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-4">
            <div className="flex items-center gap-3">
              <div className="rounded-lg bg-purple-100 p-2">
                <User className="h-5 w-5 text-purple-600" />
              </div>
              <div>
                <div className="text-2xl font-bold text-gray-900">{data.stats.uniqueAuthors}</div>
                <div className="text-sm text-gray-500">独立用户</div>
              </div>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-4">
            <div className="flex items-center gap-3">
              <div className="rounded-lg bg-pink-100 p-2">
                <ExternalLink className="h-5 w-5 text-pink-600" />
              </div>
              <div>
                <div className="text-2xl font-bold text-gray-900">{data.stats.uniqueSubreddits}</div>
                <div className="text-sm text-gray-500">子版块</div>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Tabs */}
      <Card>
        <CardHeader>
          <div className="flex gap-2">
            <Button
              variant={selectedTab === 'posts' ? 'default' : 'ghost'}
              onClick={() => { setSelectedTab('posts'); setPage(1) }}
            >
              帖子 ({data.stats.totalPosts})
            </Button>
            <Button
              variant={selectedTab === 'comments' ? 'default' : 'ghost'}
              onClick={() => { setSelectedTab('comments'); setPage(1) }}
            >
              评论 ({data.stats.totalComments})
            </Button>
          </div>
        </CardHeader>

        <CardContent className="p-0">
          <div className="divide-y divide-gray-100">
            {selectedTab === 'posts' ? (
              <>
                {currentPosts.map((post) => (
                  <div key={post.id} className="p-6 hover:bg-gray-50 transition-colors">
                    <div className="flex items-start justify-between gap-4">
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2 mb-2">
                          <Badge className={getSubredditColor(post.subreddit)}>
                            r/{post.subreddit}
                          </Badge>
                          {post.over18 && (
                            <Badge variant="danger">NSFW</Badge>
                          )}
                        </div>

                        <h3 className="text-lg font-semibold text-gray-900 mb-2 line-clamp-2">
                          {post.title}
                        </h3>

                        {post.selftext && (
                          <p className="text-sm text-gray-600 mb-3 line-clamp-3">
                            {post.selftext}
                          </p>
                        )}

                        <div className="flex items-center gap-4 text-sm text-gray-500">
                          <div className="flex items-center gap-1">
                            <User className="h-4 w-4" />
                            u/{post.author}
                          </div>
                          <div className="flex items-center gap-1">
                            <TrendingUp className="h-4 w-4" />
                            {post.score} upvotes
                          </div>
                          <div className="flex items-center gap-1">
                            <MessageSquare className="h-4 w-4" />
                            {post.numComments} 评论
                          </div>
                          <div className="flex items-center gap-1">
                            <Calendar className="h-4 w-4" />
                            {formatDate(post.createdAt)}
                          </div>
                        </div>
                      </div>

                      <a
                        href={post.permalink}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-blue-600 hover:text-blue-700 text-sm font-medium whitespace-nowrap"
                      >
                        查看原文 →
                      </a>
                    </div>
                  </div>
                ))}

                {currentPosts.length === 0 && (
                  <div className="py-12 text-center text-gray-500">
                    <p>暂无帖子数据</p>
                  </div>
                )}

                {hasMorePosts && (
                  <div className="p-4 text-center">
                    <Button onClick={() => setPage(page + 1)}>加载更多</Button>
                  </div>
                )}
              </>
            ) : (
              <>
                {currentComments.map((comment) => (
                  <div key={comment.id} className="p-6 hover:bg-gray-50 transition-colors">
                    <div className="flex items-start gap-4">
                      <div className="flex-1">
                        <div className="flex items-center gap-2 mb-2">
                          <User className="h-4 w-4 text-gray-400" />
                          <span className="text-sm font-medium text-gray-900">
                            u/{comment.author}
                          </span>
                          <span className="text-xs text-gray-500">
                            {formatDate(comment.createdAt)}
                          </span>
                          <Badge variant="default" className="text-xs">
                            深度: {comment.depth}
                          </Badge>
                        </div>

                        <p className="text-sm text-gray-700 whitespace-pre-wrap">
                          {comment.body}
                        </p>

                        <div className="mt-2 flex items-center gap-2 text-xs text-gray-500">
                          <span>{comment.score} upvotes</span>
                        </div>
                      </div>
                    </div>
                  </div>
                ))}

                {currentComments.length === 0 && (
                  <div className="py-12 text-center text-gray-500">
                    <p>暂无评论数据</p>
                  </div>
                )}

                {hasMoreComments && (
                  <div className="p-4 text-center">
                    <Button onClick={() => setPage(page + 1)}>加载更多</Button>
                  </div>
                )}
              </>
            )}
          </div>
        </CardContent>
      </Card>
    </div>
  )
}
