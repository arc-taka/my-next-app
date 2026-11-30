import { NextRequest, NextResponse } from 'next/server'
import axios from 'axios'

const CITIES: Record<string, { city: string; enName: string; weather: string; temperature: number; windSpeed: number }> = {
  tokyo: { city: '東京', enName: 'Tokyo', weather: '晴れ ☀️', temperature: 16.5, windSpeed: 3.2 },
  osaka: { city: '大阪', enName: 'Osaka', weather: '曇り ☁️', temperature: 18.0, windSpeed: 2.5 },
  sapporo: { city: '札幌', enName: 'Sapporo', weather: '雪 ⛄', temperature: -1.5, windSpeed: 6.8 },
  fukuoka: { city: '福岡', enName: 'Fukuoka', weather: '雨 ☔', temperature: 14.2, windSpeed: 4.1 },
}

let comments: { id: number; city: string; message: string; time: string }[] = [
  { id: 1, city: '東京', message: '日差しがあって過ごしやすいです！', time: '10:00' },
]

export async function GET(request: NextRequest) {
  const searchParams = request.nextUrl.searchParams
  const cityKey = searchParams.get('city') || 'tokyo'
  const mode = searchParams.get('mode') || 'open-meteo'
  const selected = CITIES[cityKey] || CITIES.tokyo

  if (mode === 'open-meteo') {
    try {
      // ★世界中のどこからでも通る wttr.in の日本語JSON API（format=j1&lang=ja）
      const apiUrl = new URL('/' + selected.enName, 'https://wttr.in')
      apiUrl.searchParams.set('format', 'j1')
      apiUrl.searchParams.set('lang', 'ja')

      const response = await axios.get(apiUrl.toString(), {
        timeout: 8000,
        headers: {
          'User-Agent': 'curl/8.0.0',
        },
      })

      const current = response.data?.current_condition?.at(0)
      if (!current) throw new Error('データ形式エラー')

      const jaDesc = current.lang_ja?.at(0)?.value || current.weatherDesc?.at(0)?.value || '取得完了'
      const tempC = Number(current.temp_C)
      const windKmph = Number(current.windspeedKmph)

      return NextResponse.json({
        city: selected.city,
        weather: jaDesc,
        temperature: tempC,
        windSpeed: windKmph,
        updatedAt: new Date().toLocaleTimeString('ja-JP', { timeZone: 'Asia/Tokyo' }),
        source: 'wttr.in 本番API（リアルタイム）',
        comments,
      })
    } catch (err: unknown) {
      const errorDetail = err instanceof Error ? err.message : String(err)
      return NextResponse.json({
        ...selected,
        updatedAt: new Date().toLocaleTimeString('ja-JP', { timeZone: 'Asia/Tokyo' }),
        source: '失敗理由: ' + errorDetail,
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
