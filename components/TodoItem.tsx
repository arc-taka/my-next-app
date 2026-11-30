'use client'

import { useState } from 'react'

// 親から受け取るデータと関数の「説明書（Propsの型定義）」
type TodoItemProps = {
  text: string
  done: boolean
  onToggle: () => void
  onDelete: () => void
  onSaveEdit: (newText: string) => void
}

export default function TodoItem({ text, done, onToggle, onDelete, onSaveEdit }: TodoItemProps) {
  // ★「今自分が編集中かどうか」の管理を、この部品自身に任せる！
  const [isEditing, setIsEditing] = useState(false)
  const [editText, setEditText] = useState(text)

  const handleSave = () => {
    if (editText === '') return
    onSaveEdit(editText) // 親に新しい文字を伝えて保存してもらう
    setIsEditing(false)  // 編集モードを終了
  }

  return (
    <li className="flex justify-between items-center p-2 border-b border-gray-300 gap-2">
      {isEditing ? (
        // --- 編集中の表示 ---
        <>
          <input
            type="text"
            value={editText}
            onChange={(e) => setEditText(e.target.value)}
            className="flex-1 border border-gray-400 rounded px-2 py-1 text-black bg-white"
          />
          <button
            onClick={handleSave}
            className="bg-green-600 text-white text-sm px-3 py-1 rounded hover:bg-green-700"
          >
            保存
          </button>
        </>
      ) : (
        // --- 通常の表示 ---
        <>
          <div className="flex items-center gap-2 flex-1">
            <input
              type="checkbox"
              checked={done}
              onChange={onToggle}
              className="w-4 h-4 cursor-pointer"
            />
            <span className={done ? 'line-through text-gray-400' : ''}>
              {text}
            </span>
          </div>

          <div className="flex gap-1">
            <button
              onClick={() => {
                setEditText(text)
                setIsEditing(true)
              }}
              className="bg-gray-500 text-white text-sm px-2 py-1 rounded hover:bg-gray-600"
            >
              編集
            </button>
            <button
              onClick={onDelete}
              className="bg-red-500 text-white text-sm px-2 py-1 rounded hover:bg-red-600"
            >
              削除
            </button>
          </div>
        </>
      )}
    </li>
  )
}
