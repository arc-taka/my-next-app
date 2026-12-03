'use client'

// 先頭に追加
import { toast } from 'sonner'
import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { createClient } from '@/lib/supabase/client'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from '@/components/ui/card'
import {
  UtensilsCrossed,
  LogIn,
  UserPlus,
  Loader2,
  AlertCircle,
} from 'lucide-react'

export default function LoginPage() {
  const router = useRouter()
  const supabase = createClient()

  const [name, setName] = useState('')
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
      const { error } = await supabase.auth.signUp({
        email,
        password,
        options: {
          data: {
            full_name: name.trim(),
          },
        },
      })
      if (error) {
        setErrorMsg('登録エラー: ' + error.message)
      } else {
        toast.success('アカウントを作成しました！') // ★ 変更
        router.push('/')
        router.refresh()
      }
    } else {
      const { error } = await supabase.auth.signInWithPassword({ email, password })
      if (error) {
        setErrorMsg('ログインエラー: ' + error.message)
      } else {
        router.push('/')
        router.refresh()
      }
    }
    setLoading(false)
  }

  return (
    <main className="min-h-[calc(100vh-2rem)] flex flex-col items-center justify-center px-4 py-8">
      <div className="w-full max-w-sm space-y-6">
        {/* ブランドロゴ：Navbarと完全統一 */}
        <div className="flex flex-col items-center gap-2 text-center">
          <div className="flex size-11 items-center justify-center rounded-xl bg-primary/10">
            <UtensilsCrossed className="size-6 text-primary" />
          </div>
          <span className="font-bold text-xl tracking-tight text-foreground">
            シフト管理
          </span>
        </div>

        <Card className="shadow-xs">
          <CardHeader className="text-center space-y-1.5">
            <CardTitle className="text-xl tracking-tight">
              {isSignUp ? '新規アカウント登録' : 'ログイン'}
            </CardTitle>
            <CardDescription>
              {isSignUp
                ? 'お名前とメールアドレスを入力して始めましょう'
                : '登録済みのアカウントでログインしてください'}
            </CardDescription>
          </CardHeader>

          <CardContent>
            {errorMsg && (
              <div className="flex items-start gap-2 text-xs text-destructive bg-destructive/10 border border-destructive/20 p-3 rounded-md mb-4">
                <AlertCircle className="size-4 shrink-0 mt-0.5" />
                <span>{errorMsg}</span>
              </div>
            )}

            <form onSubmit={handleSubmit} className="space-y-4">
              {/* 新規登録時のみお名前入力欄を表示 */}
              {isSignUp && (
                <div className="space-y-1.5">
                  <label className="text-xs font-medium text-muted-foreground">
                    お名前（シフト表の表示名）
                  </label>
                  <Input
                    type="text"
                    required
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="山田 太郎"
                  />
                </div>
              )}

              <div className="space-y-1.5">
                <label className="text-xs font-medium text-muted-foreground">
                  メールアドレス
                </label>
                <Input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="example@email.com"
                />
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-medium text-muted-foreground">
                  パスワード（6文字以上）
                </label>
                <Input
                  type="password"
                  required
                  minLength={6}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••"
                />
              </div>

              <Button type="submit" disabled={loading} className="w-full">
                {loading ? (
                  <>
                    <Loader2 className="size-4 mr-1.5 animate-spin" />
                    処理中...
                  </>
                ) : isSignUp ? (
                  <>
                    <UserPlus className="size-4 mr-1.5" />
                    登録して始める
                  </>
                ) : (
                  <>
                    <LogIn className="size-4 mr-1.5" />
                    ログイン
                  </>
                )}
              </Button>
            </form>
          </CardContent>

          <CardFooter className="justify-center border-t pt-4">
            <Button
              type="button"
              variant="link"
              size="sm"
              className="text-muted-foreground hover:text-foreground"
              onClick={() => {
                setIsSignUp(!isSignUp)
                setErrorMsg('')
              }}
            >
              {isSignUp
                ? 'すでにアカウントをお持ちの方（ログイン）'
                : '初めての方はこちら（新規登録）'}
            </Button>
          </CardFooter>
        </Card>
      </div>
    </main>
  )
}
