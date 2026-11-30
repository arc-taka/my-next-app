'use client'

import Link from 'next/link'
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
  source: string // ★どこから取得したか表示する用
}

// 都市ごとの緯度・経度を追加（Open-Meteo用）
const CITY_OPTIONS = [
  { id: 'tokyo', label: '東京', lat: 35.68, lon: 139.76 },
  { id: 'osaka', label: '大阪', lat: 34.69, lon: 135.50 },
  { id: 'sapporo', label: '札幌', lat: 43.06, lon: 141.35 },
  { id: 'fukuoka', label: '福岡', lat: 33.59, lon: 130.40 },
]

// Open-Meteoの天気コードを日本語に変換する関数
function getWeatherLabel(code: number): string {
  if (code === 0) return '快晴 ☀️'
  if (code <= 3) return '晴れ・曇り ⛅'
  if (code <= 48) return '霧 🌫️'
  if (code <= 67) return '雨 ☔'
  if (code <= 77) return '雪 ⛄'
  if (code <= 82) return 'にわか雨 🌦️'
  return '雷雨・荒天 ⛈️'
}

export default function WeatherPage() {
  const [selectedCity, setSelectedCity] = useState('tokyo')
  // ★データ取得元の切り替えスイッチ（'dummy' | 'open-meteo'）
  // 初期表示を 'dummy' に変更（本番公開後や自宅回線では 'open-meteo' に切り替え可能）
  const [mode, setMode] = useState<'dummy' | 'open-meteo'>('dummy')

  const [data, setData] = useState<WeatherData | null>(null)
  const [comments, setComments] = useState<CommentItem[]>([])
  const [message, setMessage] = useState('')
  const [errorMsg, setErrorMsg] = useState('')

  const fetchWeather = async (cityId: string, currentMode: 'dummy' | 'open-meteo') => {
    setErrorMsg('')
    const cityInfo = CITY_OPTIONS.find((c) => c.id === cityId) || CITY_OPTIONS[0]

    // 1. まず自作APIからコメント一覧（とダミー天気）を取得
    const localRes = await fetch(`/api/weather?city=${cityId}`)
    const localJson = await localRes.json()
    setComments(localJson.comments || [])

    // 2. モードに応じて天気データの取得先を切り替え
    if (currentMode === 'dummy') {
      setData({
        city: localJson.city,
        weather: localJson.weather,
        temperature: localJson.temperature,
        windSpeed: localJson.windSpeed,
        updatedAt: localJson.updatedAt,
        source: '自作API（ダミーデータ）',
      })
    } else {
      try {
        // ★ブラウザから直接 Open-Meteo API を呼び出す！
        const url = `https://open-meteo.com{cityInfo.lat}&longitude=${cityInfo.lon}&current=temperature_2m,wind_speed_10m,weather_code`
        const res = await fetch(url)
        if (!res.ok) throw new Error('通信エラー')
        const json = await res.json()

        setData({
          city: cityInfo.label,
          weather: getWeatherLabel(json.current.weather_code),
          temperature: json.current.temperature_2m,
          windSpeed: json.current.wind_speed_10m,
          updatedAt: new Date().toLocaleTimeString('ja-JP'),
          source: 'Open-Meteo（リアルタイムAPI）',
        })
      } catch (err) {
        const msg = err instanceof Error ? err.message : '通信エラー'
        setErrorMsg(`Open-Meteo取得エラー: ${msg}`)
      }
    }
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
      setComments(result.comments)
      setMessage('')
    }
  }

  return (
    <main className="p-8 max-w-md mx-auto">
      <h1 className="text-2xl font-bold mb-4">都市別お天気＆現地レポート</h1>

      {/* ★データ取得元の切り替えスイッチ */}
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

      {errorMsg && (
        <p className="text-xs text-amber-700 bg-amber-50 border border-amber-300 p-2 rounded mb-4">
          {errorMsg}
        </p>
      )}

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
              {comments.map((item) => (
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
