'use client'

import { useState, useEffect } from 'react'
import { useRouter } from 'next/navigation'
import { supabase } from '../lib/supabase'
import TodoItem from '../components/TodoItem'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { LogOut, Plus, User } from 'lucide-react'

type Todo = {
  id: number
  text: string
  done: boolean
}

export default function Home() {
  const router = useRouter()
  const [userEmail, setUserEmail] = useState<string | null>(null)
  const [text, setText] = useState('')
  const [list, setList] = useState<Todo[]>([])
  const [isLoading, setIsLoading] = useState(true)

  useEffect(() => {
    const checkUserAndFetch = async () => {
      const { data: { user } } = await supabase.auth.getUser()

      if (!user) {
        router.push('/login')
        return
      }

      setUserEmail(user.email || '')

      const { data } = await supabase
        .from('todos')
        .select('*')
        .order('created_at', { ascending: false })

      if (data) setList(data)
      setIsLoading(false)
    }

    checkUserAndFetch()
  }, [router])

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault()
    if (text.trim() === '') return

    const { data, error } = await supabase
      .from('todos')
      .insert([{ text, done: false }])
      .select()
      .single()

    if (!error && data) {
      setList([data, ...list])
      setText('')
    }
  }

  const handleToggle = async (targetTodo: Todo) => {
    const nextDone = !targetTodo.done
    setList(list.map((item) => (item.id === targetTodo.id ? { ...item, done: nextDone } : item)))
    await supabase.from('todos').update({ done: nextDone }).eq('id', targetTodo.id)
  }

  const handleSaveEdit = async (id: number, newText: string) => {
    setList(list.map((item) => (item.id === id ? { ...item, text: newText } : item)))
    await supabase.from('todos').update({ text: newText }).eq('id', id)
  }

  const handleDelete = async (id: number) => {
    setList(list.filter((item) => item.id !== id))
    await supabase.from('todos').delete().eq('id', id)
  }

  const handleLogout = async () => {
    await supabase.auth.signOut()
    router.push('/login')
  }

  if (isLoading) {
    return (
      <main className="p-8 max-w-md mx-auto text-center text-sm text-muted-foreground mt-12">
        読み込み中...
      </main>
    )
  }

  const completedCount = list.filter((item) => item.done).length

  return (
    <main className="p-4 max-w-md mx-auto mt-6">
      {/* ユーザー情報バー */}
      <div className="flex justify-between items-center bg-muted/60 px-3 py-2 rounded-lg mb-4 text-xs border">
        <div className="flex items-center gap-1.5 text-muted-foreground truncate max-w-[220px]">
          <User className="h-3.5 w-3.5 shrink-0" />
          <span className="truncate">{userEmail}</span>
        </div>
        <Button variant="ghost" size="sm" onClick={handleLogout} className="h-7 text-xs text-destructive hover:text-destructive">
          <LogOut className="h-3.5 w-3.5 mr-1" />
          ログアウト
        </Button>
      </div>

      {/* メインカード */}
      <Card>
        <CardHeader>
          <div className="flex justify-between items-center">
            <CardTitle className="text-xl">マイ専用 ToDoリスト</CardTitle>
            <span className="text-xs font-medium bg-secondary text-secondary-foreground px-2.5 py-1 rounded-full">
              完了 {completedCount} / {list.length}
            </span>
          </div>
          <CardDescription>
            クラウド同期・アカウント別データ保護（RLS有効）
          </CardDescription>
        </CardHeader>

        <CardContent className="space-y-6">
          {/* 追加フォーム（Enterキーでも送信可能） */}
          <form onSubmit={handleAdd} className="flex gap-2">
            <Input
              type="text"
              value={text}
              onChange={(e) => setText(e.target.value)}
              placeholder="新しいタスクを入力..."
            />
            <Button type="submit" className="shrink-0">
              <Plus className="h-4 w-4 mr-1" />
              追加
            </Button>
          </form>

          {/* タスクリスト */}
          {list.length === 0 ? (
            <div className="text-center py-8 text-sm text-muted-foreground border border-dashed rounded-lg">
              タスクはまだありません。上のフォームから追加しましょう！
            </div>
          ) : (
            <ul className="space-y-2">
              {list.map((item) => (
                <TodoItem
                  key={item.id}
                  text={item.text}
                  done={item.done}
                  onToggle={() => handleToggle(item)}
                  onDelete={() => handleDelete(item.id)}
                  onSaveEdit={(newText) => handleSaveEdit(item.id, newText)}
                />
              ))}
            </ul>
          )}
        </CardContent>
      </Card>
    </main>
  )
}
