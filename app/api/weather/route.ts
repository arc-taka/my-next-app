import { NextRequest, NextResponse } from 'next/server'

const CITIES: Record<string, { city: string; weather: string; temperature: number; windSpeed: number }> = {
  tokyo: { city: '東京', weather: '晴れ ☀️', temperature: 16.5, windSpeed: 3.2 },
  osaka: { city: '大阪', weather: '曇り ☁️', temperature: 18.0, windSpeed: 2.5 },
  sapporo: { city: '札幌', weather: '雪 ⛄', temperature: -1.5, windSpeed: 6.8 },
  fukuoka: { city: '福岡', weather: '雨 ☔', temperature: 14.2, windSpeed: 4.1 },
}

// ★サーバー側に保存しておくコメント一覧（簡易データベース代わり）
let comments: { id: number; city: string; message: string; time: string }[] = [
  { id: 1, city: '東京', message: '日差しがあって過ごしやすいです！', time: '10:00' },
]

// 1. GET：天気データと、保存されているコメント一覧を返す
export async function GET(request: NextRequest) {
  const searchParams = request.nextUrl.searchParams
  const cityKey = searchParams.get('city') || 'tokyo'
  const selected = CITIES[cityKey] || CITIES.tokyo

  return NextResponse.json({
    ...selected,
    updatedAt: new Date().toLocaleTimeString('ja-JP'),
    comments, // ★コメント一覧も一緒に返す
  })
}

// ★2. POST：画面から送られてきた新しいコメントを受け取って保存する
export async function POST(request: NextRequest) {
  // 画面から送られたJSONデータを取り出す
  const body = await request.json()

  // 新しいコメントデータを作成
  const newComment = {
    id: Date.now(),
    city: body.city,
    message: body.message,
    time: new Date().toLocaleTimeString('ja-JP', { hour: '2-digit', minute: '2-digit' }),
  }

  // サーバー側のリストの先頭に追加
  comments = [newComment, ...comments]

  // 「保存成功！」の合図と最新のコメント一覧を返す
  return NextResponse.json({ success: true, comments })
}
