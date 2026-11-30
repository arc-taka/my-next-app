'use client'

import { useState } from 'react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Checkbox } from '@/components/ui/checkbox'
import { Pencil, Trash2, Check, X } from 'lucide-react'

type TodoItemProps = {
  text: string
  done: boolean
  onToggle: () => void
  onDelete: () => void
  onSaveEdit: (newText: string) => void
}

export default function TodoItem({ text, done, onToggle, onDelete, onSaveEdit }: TodoItemProps) {
  const [isEditing, setIsEditing] = useState(false)
  const [editText, setEditText] = useState(text)

  const handleSave = () => {
    if (editText.trim() === '') return
    onSaveEdit(editText)
    setIsEditing(false)
  }

  return (
    <li className="flex items-center justify-between p-3 rounded-lg border bg-card hover:bg-accent/40 transition-colors gap-2">
      {isEditing ? (
        // --- 編集中の表示 ---
        <div className="flex items-center gap-2 flex-1">
          <Input
            type="text"
            value={editText}
            onChange={(e) => setEditText(e.target.value)}
            className="h-8 text-sm"
            autoFocus
          />
          <Button size="icon" variant="default" className="h-8 w-8 shrink-0" onClick={handleSave}>
            <Check className="h-4 w-4" />
          </Button>
          <Button
            size="icon"
            variant="ghost"
            className="h-8 w-8 shrink-0"
            onClick={() => setIsEditing(false)}
          >
            <X className="h-4 w-4" />
          </Button>
        </div>
      ) : (
        // --- 通常の表示 ---
        <>
          <div className="flex items-center gap-3 flex-1 min-w-0">
            {/* ★shadcn/ui の Checkbox コンポーネント */}
            <Checkbox
              checked={done}
              onCheckedChange={() => onToggle()}
              className="cursor-pointer"
            />
            <span
              className={`text-sm truncate transition-all ${
                done ? 'line-through text-muted-foreground' : 'text-foreground font-medium'
              }`}
            >
              {text}
            </span>
          </div>

          <div className="flex items-center gap-1 shrink-0">
            <Button
              size="icon"
              variant="ghost"
              className="h-8 w-8 text-muted-foreground hover:text-foreground"
              onClick={() => {
                setEditText(text)
                setIsEditing(true)
              }}
            >
              <Pencil className="h-4 w-4" />
            </Button>
            <Button
              size="icon"
              variant="ghost"
              className="h-8 w-8 text-muted-foreground hover:text-destructive"
              onClick={onDelete}
            >
              <Trash2 className="h-4 w-4" />
            </Button>
          </div>
        </>
      )}
    </li>
  )
}
