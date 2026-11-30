import { NextRequest, NextResponse } from 'next/server'

const CITIES: Record<string, { city: string; weather: string; temperature: number; windSpeed: number; lat: number; lon: number }> = {
  tokyo: { city: '東京', weather: '晴れ ☀️', temperature: 16.5, windSpeed: 3.2, lat: 35.68, lon: 139.76 },
  osaka: { city: '大阪', weather: '曇り ☁️', temperature: 18.0, windSpeed: 2.5, lat: 34.69, lon: 135.50 },
  sapporo: { city: '札幌', weather: '雪 ⛄', temperature: -1.5, windSpeed: 6.8, lat: 43.06, lon: 141.35 },
  fukuoka: { city: '福岡', weather: '雨 ☔', temperature: 14.2, windSpeed: 4.1, lat: 33.59, lon: 130.40 },
}

let comments: { id: number; city: string; message: string; time: string }[] = [
  { id: 1, city: '東京', message: '日差しがあって過ごしやすいです！', time: '10:00' },
]

function getWeatherLabel(code: number): string {
  if (code === 0) return '快晴 ☀️'
  if (code <= 3) return '晴れ・曇り ⛅'
  if (code <= 48) return '霧 🌫️'
  if (code <= 67) return '雨 ☔'
  if (code <= 77) return '雪 ⛄'
  if (code <= 82) return 'にわか雨 🌦️'
  return '雷雨・荒天 ⛈️'
}

export async function GET(request: NextRequest) {
  const searchParams = request.nextUrl.searchParams
  const cityKey = searchParams.get('city') || 'tokyo'
  const mode = searchParams.get('mode') || 'open-meteo'
  const selected = CITIES[cityKey] || CITIES.tokyo

  // ★本番モードなら、Vercelのサーバーから直接 Open-Meteo に取りに行く！
  if (mode === 'open-meteo') {
    try {
      const url = `https://open-meteo.com{selected.lat}&longitude=${selected.lon}&current=temperature_2m,wind_speed_10m,weather_code`
      const res = await fetch(url, { cache: 'no-store' })
      if (!res.ok) throw new Error(`HTTPステータス ${res.status}`)
      const json = await res.json()

      return NextResponse.json({
        city: selected.city,
        weather: getWeatherLabel(json.current.weather_code),
        temperature: json.current.temperature_2m,
        windSpeed: json.current.wind_speed_10m,
        updatedAt: new Date().toLocaleTimeString('ja-JP', { timeZone: 'Asia/Tokyo' }),
        source: 'Open-Meteo（Vercelサーバー経由）',
        comments,
      })
    } catch (err) {
      const errorDetail = err instanceof Error ? err.message : String(err)
      // 本当のエラー理由をバッジに表示する
      return NextResponse.json({
        ...selected,
        updatedAt: new Date().toLocaleTimeString('ja-JP', { timeZone: 'Asia/Tokyo' }),
        source: `失敗理由: ${errorDetail}`,
        comments,
      })
    }
  }

  return NextResponse.json({
    ...selected,
    updatedAt: new Date().toLocaleTimeString('ja-JP'),
    source: '自作API（テスト用）',
    comments,
  })
}

export async function POST(request: NextRequest) {
  const body = await request.json()
  const newComment = {
    id: Date.now(),
    city: body.city,
    message: body.message,
    time: new Date().toLocaleTimeString('ja-JP', { hour: '2-digit', minute: '2-digit', timeZone: 'Asia/Tokyo' }),
  }
  comments = [newComment, ...comments]
  return NextResponse.json({ success: true, comments })
}
