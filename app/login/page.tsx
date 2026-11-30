'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { supabase } from '../../lib/supabase'

export default function LoginPage() {
  const router = useRouter()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [isSignUp, setIsSignUp] = useState(false) // ログインか新規登録かの切り替え
  const [errorMsg, setErrorMsg] = useState('')
  const [loading, setLoading] = useState(false)

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setErrorMsg('')
    setLoading(true)

    if (isSignUp) {
      // ★新規登録処理
      const { error } = await supabase.auth.signUp({ email, password })
      if (error) {
        setErrorMsg('登録エラー: ' + error.message)
      } else {
        alert('アカウントを作成しました！トップページへ移動します。')
        router.push('/')
      }
    } else {
      // ★ログイン処理
      const { error } = await supabase.auth.signInWithPassword({ email, password })
      if (error) {
        setErrorMsg('ログインエラー: ' + error.message)
      } else {
        router.push('/')
      }
    }
    setLoading(false)
  }

  return (
    <main className="p-8 max-w-sm mx-auto mt-10 border border-gray-300 rounded-lg shadow-sm">
      <h1 className="text-2xl font-bold mb-6 text-center">
        {isSignUp ? '新規アカウント登録' : 'ログイン'}
      </h1>

      {errorMsg && (
        <p className="text-xs text-red-600 bg-red-50 border border-red-300 p-2 rounded mb-4">
          {errorMsg}
        </p>
      )}

      <form onSubmit={handleSubmit} className="space-y-4">
        <div>
          <label className="block text-xs text-gray-600 mb-1">メールアドレス</label>
          <input
            type="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="example@email.com"
            className="w-full border border-gray-400 rounded px-3 py-2 text-sm text-black bg-white"
          />
        </div>

        <div>
          <label className="block text-xs text-gray-600 mb-1">パスワード（6文字以上）</label>
          <input
            type="password"
            required
            minLength={6}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="••••••"
            className="w-full border border-gray-400 rounded px-3 py-2 text-sm text-black bg-white"
          />
        </div>

        <button
          type="submit"
          disabled={loading}
          className="w-full bg-blue-600 text-white py-2 rounded font-bold hover:bg-blue-700 disabled:opacity-50"
        >
          {loading ? '処理中...' : isSignUp ? '登録して始める' : 'ログイン'}
        </button>
      </form>

      <div className="mt-6 text-center">
        <button
          onClick={() => {
            setIsSignUp(!isSignUp)
            setErrorMsg('')
          }}
          className="text-xs text-blue-600 underline hover:text-blue-800"
        >
          {isSignUp ? 'すでにアカウントをお持ちの方（ログイン）' : '初めての方はこちら（新規登録）'}
        </button>
      </div>
    </main>
  )
}
