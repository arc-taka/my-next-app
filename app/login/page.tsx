'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { supabase } from '../../lib/supabase'
// ★shadcn/ui からプロ品質の部品を読み込む！
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from '@/components/ui/card'

export default function LoginPage() {
  const router = useRouter()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [isSignUp, setIsSignUp] = useState(false)
  const [errorMsg, setErrorMsg] = useState('')
  const [loading, setLoading] = useState(false)

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setErrorMsg('')
    setLoading(true)

    if (isSignUp) {
      const { error } = await supabase.auth.signUp({ email, password })
      if (error) {
        setErrorMsg('登録エラー: ' + error.message)
      } else {
        alert('アカウントを作成しました！トップページへ移動します。')
        router.push('/')
      }
    } else {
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
    <main className="p-4 max-w-sm mx-auto mt-12">
      {/* ★shadcn/ui の Card コンポーネント */}
      <Card>
        <CardHeader className="text-center">
          <CardTitle className="text-2xl">
            {isSignUp ? '新規アカウント登録' : 'ログイン'}
          </CardTitle>
          <CardDescription>
            {isSignUp
              ? 'メールアドレスとパスワードを入力して始めましょう'
              : '登録済みのアカウントでログインしてください'}
          </CardDescription>
        </CardHeader>

        <CardContent>
          {errorMsg && (
            <p className="text-xs text-red-600 bg-red-50 border border-red-200 p-3 rounded-md mb-4">
              {errorMsg}
            </p>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="space-y-1.5">
              <label className="text-xs font-medium text-gray-700">メールアドレス</label>
              {/* ★shadcn/ui の Input コンポーネント */}
              <Input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="example@email.com"
              />
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-medium text-gray-700">パスワード（6文字以上）</label>
              <Input
                type="password"
                required
                minLength={6}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••"
              />
            </div>

            {/* ★shadcn/ui の Button コンポーネント */}
            <Button type="submit" disabled={loading} className="w-full">
              {loading ? '処理中...' : isSignUp ? '登録して始める' : 'ログイン'}
            </Button>
          </form>
        </CardContent>

        <CardFooter className="justify-center">
          <Button
            variant="link"
            size="sm"
            onClick={() => {
              setIsSignUp(!isSignUp)
              setErrorMsg('')
            }}
          >
            {isSignUp ? 'すでにアカウントをお持ちの方（ログイン）' : '初めての方はこちら（新規登録）'}
          </Button>
        </CardFooter>
      </Card>
    </main>
  )
}
