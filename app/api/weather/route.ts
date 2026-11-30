import { NextRequest, NextResponse } from 'next/server'
import axios from 'axios'
import { createClient } from '@supabase/supabase-js'

// ★.env.local（本番ではVercelの環境変数）から接続情報を読み込んでSupabaseに接続！
const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!
const supabaseKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
const supabase = createClient(supabaseUrl, supabaseKey)

const CITIES: Record<string, { city: string; enName: string; weather: string; temperature: number; windSpeed: number }> = {
  tokyo: { city: '東京', enName: 'Tokyo', weather: '晴れ ☀️', temperature: 16.5, windSpeed: 3.2 },
  osaka: { city: '大阪', enName: 'Osaka', weather: '曇り ☁️', temperature: 18.0, windSpeed: 2.5 },
  sapporo: { city: '札幌', enName: 'Sapporo', weather: '雪 ⛄', temperature: -1.5, windSpeed: 6.8 },
  fukuoka: { city: '福岡', enName: 'Fukuoka', weather: '雨 ☔', temperature: 14.2, windSpeed: 4.1 },
}

// Supabaseから最新のコメント一覧を取得する共通関数
async function getCommentsFromDB() {
  const { data, error } = await supabase
    .from('comments')
    .select('*')
    .order('created_at', { ascending: false }) // 新しい順に並べる

  if (error || !data) return []

  return data.map((row) => ({
    id: row.id,
    city: row.city,
    message: row.message,
    time: new Date(row.created_at).toLocaleTimeString('ja-JP', {
      hour: '2-digit',
      minute: '2-digit',
      timeZone: 'Asia/Tokyo',
    }),
  }))
}

// 1. GET：天気データ ＋ Supabaseのコメント一覧を返す
export async function GET(request: NextRequest) {
  const searchParams = request.nextUrl.searchParams
  const cityKey = searchParams.get('city') || 'tokyo'
  const mode = searchParams.get('mode') || 'open-meteo'
  const selected = CITIES[cityKey] || CITIES.tokyo

  // ★データベースから保存済みのコメント一覧を取得
  const comments = await getCommentsFromDB()

  if (mode === 'open-meteo') {
    try {
      const apiUrl = new URL('/' + selected.enName, 'https://wttr.in')
      apiUrl.searchParams.set('format', 'j1')
      apiUrl.searchParams.set('lang', 'ja')

      const response = await axios.get(apiUrl.toString(), {
        timeout: 8000,
        headers: { 'User-Agent': 'curl/8.0.0' },
      })

      const current = response.data?.current_condition?.at(0)
      if (!current) throw new Error('データ形式エラー')

      const jaDesc = current.lang_ja?.at(0)?.value || current.weatherDesc?.at(0)?.value || '取得完了'

      return NextResponse.json({
        city: selected.city,
        weather: jaDesc,
        temperature: Number(current.temp_C),
        windSpeed: Number(current.windspeedKmph),
        updatedAt: new Date().toLocaleTimeString('ja-JP', { timeZone: 'Asia/Tokyo' }),
        source: 'wttr.in 本番API ＋ Supabase DB',
        comments,
      })
    } catch {
      return NextResponse.json({
        ...selected,
        updatedAt: new Date().toLocaleTimeString('ja-JP', { timeZone: 'Asia/Tokyo' }),
        source: 'テスト用ダミー ＋ Supabase DB',
        comments,
      })
    }
  }

  return NextResponse.json({
    ...selected,
    updatedAt: new Date().toLocaleTimeString('ja-JP'),
    source: '自作API ＋ Supabase DB',
    comments,
  })
}

// 2. POST：新しいコメントをSupabaseのテーブルに保存する
export async function POST(request: NextRequest) {
  const body = await request.json()

  // ★Supabaseの 'comments' テーブルに1行追加（INSERT）する！
  const { error } = await supabase
    .from('comments')
    .insert([{ city: body.city, message: body.message }])

  if (error) {
    return NextResponse.json({ success: false, error: error.message }, { status: 500 })
  }

  // 保存後の最新一覧を再取得して返す
  const comments = await getCommentsFromDB()
  return NextResponse.json({ success: true, comments })
}
