'use client'

import { useState, useEffect } from 'react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { CloudSun, FlaskConical, Globe, RefreshCw, Send, Wind, MessageSquare } from 'lucide-react'

type CommentItem = {
  id: number
  city: string
  message: string
  time: string
}

type WeatherData = {
  city: string
  weather: string
  temperature: number
  windSpeed: number
  updatedAt: string
  source: string
  comments: CommentItem[]
}

const CITY_OPTIONS = [
  { id: 'tokyo', label: '東京' },
  { id: 'osaka', label: '大阪' },
  { id: 'sapporo', label: '札幌' },
  { id: 'fukuoka', label: '福岡' },
]

export default function WeatherPage() {
  const [selectedCity, setSelectedCity] = useState('tokyo')
  const [mode, setMode] = useState<'dummy' | 'open-meteo'>('open-meteo')
  const [data, setData] = useState<WeatherData | null>(null)
  const [message, setMessage] = useState('')
  const [isRefreshing, setIsRefreshing] = useState(false)

  const fetchWeather = async (cityId: string, currentMode: 'dummy' | 'open-meteo') => {
    setIsRefreshing(true)
    const res = await fetch(`/api/weather?city=${cityId}&mode=${currentMode}`)
    const json = await res.json()
    setData(json)
    setIsRefreshing(false)
  }

  useEffect(() => {
    fetchWeather(selectedCity, mode)
  }, [selectedCity, mode])

  const handlePostComment = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!message.trim() || !data) return

    const res = await fetch('/api/weather', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        city: data.city,
        message: message,
      }),
    })

    const result = await res.json()
    if (result.success) {
      setData({ ...data, comments: result.comments })
      setMessage('')
    } else {
      alert('保存エラー: ' + (result.error || '不明なエラー'))
    }
  }

  return (
    <main className="p-4 max-w-md mx-auto mt-6 space-y-6">
      {/* 1. 天気情報メインカード */}
      <Card>
        <CardHeader className="pb-4">
          <div className="flex items-center justify-between">
            <CardTitle className="text-xl flex items-center gap-2">
              <CloudSun className="h-5 w-5 text-blue-500" />
              都市別お天気
            </CardTitle>
            <Button
              variant="ghost"
              size="icon"
              className="h-8 w-8"
              onClick={() => fetchWeather(selectedCity, mode)}
              disabled={isRefreshing}
            >
              <RefreshCw className={`h-4 w-4 ${isRefreshing ? 'animate-spin' : ''}`} />
            </Button>
          </div>
          <CardDescription>
            外部API連携 ＆ リアルタイム気象データ
          </CardDescription>

          {/* データ取得元モード切り替え */}
          <div className="grid grid-cols-2 gap-2 pt-3">
            <Button
              type="button"
              size="sm"
              variant={mode === 'open-meteo' ? 'default' : 'outline'}
              onClick={() => setMode('open-meteo')}
              className="text-xs"
            >
              <Globe className="h-3.5 w-3.5 mr-1.5" />
              本番API
            </Button>
            <Button
              type="button"
              size="sm"
              variant={mode === 'dummy' ? 'default' : 'outline'}
              onClick={() => setMode('dummy')}
              className="text-xs"
            >
              <FlaskConical className="h-3.5 w-3.5 mr-1.5" />
              テスト用API
            </Button>
          </div>

          {/* 都市切り替えタブ */}
          <div className="grid grid-cols-4 gap-1.5 pt-2">
            {CITY_OPTIONS.map((city) => (
              <Button
                key={city.id}
                type="button"
                size="sm"
                variant={selectedCity === city.id ? 'secondary' : 'ghost'}
                onClick={() => setSelectedCity(city.id)}
                className={`text-xs font-bold ${
                  selectedCity === city.id ? 'ring-1 ring-primary/30' : ''
                }`}
              >
                {city.label}
              </Button>
            ))}
          </div>
        </CardHeader>

        <CardContent>
          {!data ? (
            <div className="text-center py-8 text-sm text-muted-foreground">
              気象データを取得中...
            </div>
          ) : (
            <div className="p-5 rounded-xl border bg-muted/40 space-y-4">
              <div className="flex justify-between items-center">
                <span className="text-[11px] font-medium px-2.5 py-0.5 rounded-full bg-primary/10 text-primary">
                  {data.source}
                </span>
                <span className="text-xs text-muted-foreground">{data.updatedAt}</span>
              </div>

              <div className="flex justify-between items-baseline">
                <div>
                  <p className="text-sm text-muted-foreground">{data.city}の現在の天気</p>
                  <p className="text-xl font-bold mt-0.5">{data.weather}</p>
                </div>
                <p className="text-4xl font-extrabold tracking-tight text-primary">
                  {data.temperature}<span className="text-xl font-normal ml-0.5">℃</span>
                </p>
              </div>

              <div className="flex items-center gap-1.5 text-xs text-muted-foreground border-t pt-3">
                <Wind className="h-3.5 w-3.5" />
                <span>風速: {data.windSpeed} km/h</span>
              </div>
            </div>
          )}
        </CardContent>
      </Card>

      {/* 2. 現地レポート投稿カード（Supabase DB連携） */}
      {data && (
        <Card>
          <CardHeader className="pb-4">
            <CardTitle className="text-lg flex items-center gap-2">
              <MessageSquare className="h-4 w-4 text-emerald-600" />
              現地レポート（Supabase保存）
            </CardTitle>
            <CardDescription>
              今の空模様や体感をリアルタイムに共有できます
            </CardDescription>
          </CardHeader>

          <CardContent className="space-y-4">
            <form onSubmit={handlePostComment} className="flex gap-2">
              <Input
                type="text"
                value={message}
                onChange={(e) => setMessage(e.target.value)}
                placeholder={`${data.city}の今の様子は？`}
              />
              <Button type="submit" size="icon" className="shrink-0">
                <Send className="h-4 w-4" />
              </Button>
            </form>

            {data.comments.length === 0 ? (
              <p className="text-center py-6 text-xs text-muted-foreground border border-dashed rounded-lg">
                まだレポートはありません。最初の投稿をしてみましょう！
              </p>
            ) : (
              <ul className="space-y-2.5">
                {data.comments.map((item) => (
                  <li
                    key={item.id}
                    className="p-3 rounded-lg border bg-card text-sm space-y-1"
                  >
                    <div className="flex justify-between items-center text-xs">
                      <span className="font-semibold text-primary">
                        {item.city}
                      </span>
                      <span className="text-muted-foreground">{item.time}</span>
                    </div>
                    <p className="text-foreground leading-relaxed">{item.message}</p>
                  </li>
                ))}
              </ul>
            )}
          </CardContent>
        </Card>
      )}
    </main>
  )
}
