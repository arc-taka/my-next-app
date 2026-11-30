'use client'

import { useState, useEffect } from 'react'
import { useRouter } from 'next/navigation'
import { supabase } from '../lib/supabase'
import TodoItem from '../components/TodoItem'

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

  // 1. ログイン状態を確認し、ログイン中なら自分のToDoを取得する
  useEffect(() => {
    const checkUserAndFetch = async () => {
      const { data: { user } } = await supabase.auth.getUser()

      // 未ログインならログイン画面へ移動
      if (!user) {
        router.push('/login')
        return
      }

      setUserEmail(user.email || '')

      // ★RLSが有効なので、自動的に「自分のToDoだけ」が取得される！
      const { data } = await supabase
        .from('todos')
        .select('*')
        .order('created_at', { ascending: false })

      if (data) setList(data)
      setIsLoading(false)
    }

    checkUserAndFetch()
  }, [router])

  // 追加（DEFAULT auth.uid() により自分のユーザーIDが自動で入る）
  const handleAdd = async () => {
    if (text === '') return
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

  // 完了切り替え
  const handleToggle = async (targetTodo: Todo) => {
    const nextDone = !targetTodo.done
    setList(list.map((item) => (item.id === targetTodo.id ? { ...item, done: nextDone } : item)))
    await supabase.from('todos').update({ done: nextDone }).eq('id', targetTodo.id)
  }

  // 編集保存
  const handleSaveEdit = async (id: number, newText: string) => {
    setList(list.map((item) => (item.id === id ? { ...item, text: newText } : item)))
    await supabase.from('todos').update({ text: newText }).eq('id', id)
  }

  // 削除
  const handleDelete = async (id: number) => {
    setList(list.filter((item) => item.id !== id))
    await supabase.from('todos').delete().eq('id', id)
  }

  // ログアウト処理
  const handleLogout = async () => {
    await supabase.auth.signOut()
    router.push('/login')
  }

  if (isLoading) {
    return <p className="p-8 text-center text-gray-500">認証情報を確認中...</p>
  }

  return (
    <main className="p-8 max-w-md mx-auto">
      {/* ★ログイン中のユーザー表示とログアウトボタン */}
      <div className="flex justify-between items-center bg-slate-100 px-3 py-2 rounded mb-6 text-xs">
        <span className="text-gray-700 truncate max-w-[200px]">👤 {userEmail}</span>
        <button
          onClick={handleLogout}
          className="text-red-600 font-bold hover:underline"
        >
          ログアウト
        </button>
      </div>

      <h1 className="text-2xl font-bold mb-6">マイ専用 ToDoリスト</h1>

      <div className="flex gap-2 mb-6">
        <input
          type="text"
          value={text}
          onChange={(e) => setText(e.target.value)}
          placeholder="やることを入力..."
          className="flex-1 border border-gray-400 rounded px-3 py-2 text-black bg-white"
        />
        <button
          onClick={handleAdd}
          className="bg-blue-600 text-white px-4 py-2 rounded hover:bg-blue-700 font-bold"
        >
          追加
        </button>
      </div>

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
    </main>
  )
}
