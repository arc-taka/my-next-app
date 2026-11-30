'use client'

import Link from 'next/link'
import { useState, useEffect } from 'react'
// ★作った部品（コンポーネント）を読み込む！
import TodoItem from '../components/TodoItem'

type Todo = {
  text: string
  done: boolean
}

export default function Home() {
  const [text, setText] = useState('')
  const [list, setList] = useState<Todo[]>([])
  const [isLoaded, setIsLoaded] = useState(false)

  // 1. 読み込み
  useEffect(() => {
    const saved = localStorage.getItem('my-todo-list-v2')
    if (saved) setList(JSON.parse(saved))
    setIsLoaded(true)
  }, [])

  // 2. 自動保存
  useEffect(() => {
    if (isLoaded) {
      localStorage.setItem('my-todo-list-v2', JSON.stringify(list))
    }
  }, [list, isLoaded])

  // 追加
  const handleAdd = () => {
    if (text === '') return
    setList([...list, { text, done: false }])
    setText('')
  }

  // 完了切り替え
  const handleToggle = (targetIndex: number) => {
    setList(list.map((item, i) => (i === targetIndex ? { ...item, done: !item.done } : item)))
  }

  // 編集保存
  const handleSaveEdit = (targetIndex: number, newText: string) => {
    setList(list.map((item, i) => (i === targetIndex ? { ...item, text: newText } : item)))
  }

  // 削除
  const handleDelete = (targetIndex: number) => {
    setList(list.filter((_, i) => i !== targetIndex))
  }

  return (
    <main className="p-8 max-w-md mx-auto">
      <h1 className="text-2xl font-bold mb-6">本格ToDoアプリ（部品分割版）</h1>

      {/* 新規追加フォーム */}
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
          className="bg-blue-600 text-white px-4 py-2 rounded hover:bg-blue-700"
        >
          追加
        </button>
      </div>

      {/* ★切り出した <TodoItem /> 部品を並べるだけで完成！ */}
      <ul className="space-y-2">
        {list.map((item, index) => (
          <TodoItem
            key={index}
            text={item.text}
            done={item.done}
            onToggle={() => handleToggle(index)}
            onDelete={() => handleDelete(index)}
            onSaveEdit={(newText) => handleSaveEdit(index, newText)}
          />
        ))}
      </ul>

      {/* ページ移動リンク */}
      <div className="mt-8 pt-4 border-t border-gray-200 flex justify-center gap-6">
        <Link href="/about" className="text-blue-500 underline hover:text-blue-700 text-sm">
          このアプリについて
        </Link>
        <Link href="/weather" className="text-blue-500 underline hover:text-blue-700 text-sm">
          都市別お天気（API）
        </Link>
      </div>
    </main>
  )
}
