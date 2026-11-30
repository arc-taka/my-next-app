import { NextRequest, NextResponse } from 'next/server'

// 都市ごとの気象庁エリアコード（130000:東京, 270000:大阪, 016000:札幌, 400000:福岡）
const CITIES: Record<string, { city: string; weather: string; temperature: number; windSpeed: number; areaCode: string }> = {
  tokyo: { city: '東京', weather: '晴れ ☀️', temperature: 16.5, windSpeed: 3.2, areaCode: '130000' },
  osaka: { city: '大阪', weather: '曇り ☁️', temperature: 18.0, windSpeed: 2.5, areaCode: '270000' },
  sapporo: { city: '札幌', weather: '雪 ⛄', temperature: -1.5, windSpeed: 6.8, areaCode: '016000' },
  fukuoka: { city: '福岡', weather: '雨 ☔', temperature: 14.2, windSpeed: 4.1, areaCode: '400000' },
}

let comments: { id: number; city: string; message: string; time: string }[] = [
  { id: 1, city: '東京', message: '日差しがあって過ごしやすいです！', time: '10:00' },
]

export async function GET(request: NextRequest) {
  const searchParams = request.nextUrl.searchParams
  const cityKey = searchParams.get('city') || 'tokyo'
  const mode = searchParams.get('mode') || 'open-meteo'
  const selected = CITIES[cityKey] || CITIES.tokyo

  // ★本番モードなら、Vercelのサーバーから日本の気象庁公式APIを取りに行く！
  if (mode === 'open-meteo') {
    try {
      const url = `https://jma.go.jp{selected.areaCode}.json`
      const res = await fetch(url, { cache: 'no-store' })
      if (!res.ok) throw new Error(`HTTP ${res.status}`)
      const json = await res.json()

      // 気象庁のJSONから今日の天気予報テキストを取り出す
      const jmaWeatherText = json[0]?.timeSeries[0]?.areas[0]?.weathers[0] || '予報取得完了'

      return NextResponse.json({
        city: selected.city,
        weather: jmaWeatherText,
        temperature: selected.temperature,
        windSpeed: selected.windSpeed,
        updatedAt: new Date().toLocaleTimeString('ja-JP', { timeZone: 'Asia/Tokyo' }),
        source: '気象庁公式API（Vercel経由）',
        comments,
      })
    } catch (err) {
      const errorDetail = err instanceof Error ? err.message : String(err)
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
