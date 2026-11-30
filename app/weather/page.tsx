'use client'

import { useState, useEffect } from 'react'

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

  // 自分のAPI（/api/weather）に city と mode を渡して取得する
  const fetchWeather = async (cityId: string, currentMode: 'dummy' | 'open-meteo') => {
    const res = await fetch(`/api/weather?city=${cityId}&mode=${currentMode}`)
    const json = await res.json()
    setData(json)
  }

  useEffect(() => {
    fetchWeather(selectedCity, mode)
  }, [selectedCity, mode])

  const handlePostComment = async () => {
    if (!message || !data) return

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
      // ★エラー原因をポップアップで表示！
      alert('保存エラー: ' + (result.error || '不明なエラー'))
    }
  }

  return (
    <main className="p-8 max-w-md mx-auto">
      <h1 className="text-2xl font-bold mb-4">都市別お天気＆現地レポート</h1>

      {/* データ取得元の切り替えスイッチ */}
      <div className="bg-slate-100 p-2 rounded-lg mb-4 flex gap-2">
        <button
          onClick={() => setMode('open-meteo')}
          className={`flex-1 py-1.5 rounded text-xs font-bold transition ${
            mode === 'open-meteo'
              ? 'bg-emerald-600 text-white shadow'
              : 'text-gray-600 hover:bg-gray-200'
          }`}
        >
          🌐 Open-Meteo (本番API)
        </button>
        <button
          onClick={() => setMode('dummy')}
          className={`flex-1 py-1.5 rounded text-xs font-bold transition ${
            mode === 'dummy'
              ? 'bg-slate-700 text-white shadow'
              : 'text-gray-600 hover:bg-gray-200'
          }`}
        >
          🧪 自作API (テスト用)
        </button>
      </div>

      {/* 都市切り替えボタン */}
      <div className="flex gap-2 mb-6">
        {CITY_OPTIONS.map((city) => (
          <button
            key={city.id}
            onClick={() => setSelectedCity(city.id)}
            className={`flex-1 py-2 rounded text-sm font-bold transition ${
              selectedCity === city.id
                ? 'bg-blue-600 text-white'
                : 'bg-gray-200 text-gray-700 hover:bg-gray-300'
            }`}
          >
            {city.label}
          </button>
        ))}
      </div>

      {/* 天気カード */}
      {!data ? (
        <p className="p-6 text-gray-500">データを読み込み中...</p>
      ) : (
        <>
          <div className="p-6 border border-gray-300 rounded-lg shadow-sm bg-gray-50 text-black mb-8">
            <div className="flex justify-between items-center mb-1">
              <span className="text-xs px-2 py-0.5 rounded bg-blue-100 text-blue-800 font-medium">
                {data.source}
              </span>
              <span className="text-xs text-gray-500">{data.updatedAt}</span>
            </div>

            <div className="flex justify-between items-center mt-3 mb-2">
              <span className="text-lg font-bold text-gray-700">{data.city}の天気</span>
              <span className="text-2xl font-bold">{data.weather}</span>
            </div>

            <p className="text-4xl font-bold text-blue-600 mb-4">
              {data.temperature} ℃
            </p>

            <div className="flex justify-between items-center text-xs text-gray-600 border-t pt-3">
              <span>風速: {data.windSpeed} km/h</span>
              <button
                onClick={() => fetchWeather(selectedCity, mode)}
                className="text-blue-600 underline hover:text-blue-800"
              >
                再取得
              </button>
            </div>
          </div>

          {/* 現地レポート投稿エリア */}
          <div className="mb-8">
            <h2 className="text-lg font-bold mb-3">現地レポートを投稿</h2>
            <div className="flex gap-2 mb-4">
              <input
                type="text"
                value={message}
                onChange={(e) => setMessage(e.target.value)}
                placeholder={`${data.city}の今の様子は？`}
                className="flex-1 border border-gray-400 rounded px-3 py-2 text-sm text-black bg-white"
              />
              <button
                onClick={handlePostComment}
                className="bg-green-600 text-white text-sm px-4 py-2 rounded hover:bg-green-700 font-bold"
              >
                送信
              </button>
            </div>

            <ul className="space-y-2">
              {data.comments.map((item) => (
                <li key={item.id} className="p-3 border border-gray-200 rounded bg-white text-black text-sm">
                  <div className="flex justify-between text-xs text-gray-500 mb-1">
                    <span className="font-bold text-blue-600">[{item.city}]</span>
                    <span>{item.time}</span>
                  </div>
                  <p>{item.message}</p>
                </li>
              ))}
            </ul>
          </div>
        </>
      )}
    </main>
  )
}
