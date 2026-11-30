'use client'

import { useState, useEffect } from 'react'
import TodoItem from '../components/TodoItem'

type Todo = {
  id: number
  text: string
  done: boolean
}

export default function Home() {
  const [text, setText] = useState('')
  const [list, setList] = useState<Todo[]>([])
  const [isLoading, setIsLoading] = useState(true)

  // Supabase APIからのデータ取得や追加・更新・削除のロジックを実装
  // 全体のコードや詳細はリファレンスコードをご確認ください
  useEffect(() => {
    const fetchTodos = async () => {
      const res = await fetch('/api/todos')
      const data = await res.json()
      if (Array.isArray(data)) setList(data)
      setIsLoading(false)
    }
    fetchTodos()
  }, [])

  const handleAdd = async () => {
    if (text === '') return
    const res = await fetch('/api/todos', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ text }),
    })
    const newTodo = await res.json()
    if (newTodo.id) {
      setList([newTodo, ...list])
      setText('')
    }
  }

  const handleToggle = async (targetTodo: Todo) => {
    const nextDone = !targetTodo.done
    setList(list.map((item) => (item.id === targetTodo.id ? { ...item, done: nextDone } : item)))
    await fetch('/api/todos', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id: targetTodo.id, done: nextDone }),
    })
  }

  const handleSaveEdit = async (id: number, newText: string) => {
    setList(list.map((item) => (item.id === id ? { ...item, text: newText } : item)))
    await fetch('/api/todos', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id, text: newText }),
    })
  }

  const handleDelete = async (id: number) => {
    setList(list.filter((item) => item.id !== id))
    await fetch(`/api/todos?id=${id}`, { method: 'DELETE' })
  }

  return (
    <main className="p-8 max-w-md mx-auto">
      <h1 className="text-2xl font-bold mb-2">クラウド同期 ToDoアプリ</h1>
      <p className="text-xs text-gray-500 mb-6">Supabase データベース保存対応</p>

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

      {isLoading ? (
        <p className="text-center text-gray-500 py-8">データベースから読み込み中...</p>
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
    </main>
  )
}
