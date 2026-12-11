'use client'

import { toast } from 'sonner'
import { useState } from 'react'
import { useRouter } from 'next/navigation'
import {
  Plus,
  Pencil,
  Trash2,
  FolderPlus,
  CheckCircle2,
  XCircle,
  ArrowUp,   // ← 追加
  ArrowDown, // ← 追加
  ImagePlus, // ← これを追加
  X,         // ← これを追加
  Check,
} from 'lucide-react'
import { supabase } from '@/lib/supabase' // ← この1行を追加
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Badge } from '@/components/ui/badge'
import { Card } from '@/components/ui/card'
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from '@/components/ui/dialog'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import {
  toggleMenuAvailability,
  saveMenuItem,
  deleteMenuItem,
  addMenuCategory,
  updateMenuOrder, // ← 追加
  updateMenuCategory,
  deleteMenuCategory,
  updateCategoryOrder,
} from './actions'
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog'

const QUICK_OPTION_PRESETS = ['氷なし', '氷少なめ', 'ストローなし']

function parseOptionPresets(raw: string): string[] {
  return Array.from(
    new Set(
      raw
        .split(/[\n,、]/)
        .map((s) => s.trim())
        .filter(Boolean)
    )
  )
}

function formatOptionPresets(presets?: string[] | null): string {
  return (presets ?? []).join(', ')
}

type Category = {
  id: string
  name: string
  sort_order: number
}

type MenuItem = {
  id: string
  category_id: string | null
  name: string
  description: string | null
  price: number
  image_url: string | null
  option_presets?: string[] | null
  is_available: boolean
  sort_order: number
}

export function MenuManager({
  initialCategories,
  initialItems,
  isAdmin,
}: {
  initialCategories: Category[]
  initialItems: MenuItem[]
  isAdmin: boolean
}) {
  const router = useRouter()
  const [selectedCategoryId, setSelectedCategoryId] = useState<string>('all')

  // モーダル用 state
  const [isItemModalOpen, setIsItemModalOpen] = useState(false)
  const [editingItem, setEditingItem] = useState<MenuItem | null>(null)
  const [name, setName] = useState('')
  const [categoryId, setCategoryId] = useState<string>('')
  const [price, setPrice] = useState('')
  const [description, setDescription] = useState('')
  const [imageUrl, setImageUrl] = useState<string | null>(null) // ← 追加
  const [optionPresetsInput, setOptionPresetsInput] = useState('')
  const [isUploading, setIsUploading] = useState(false)          // ← 追加
  const [isSaving, setIsSaving] = useState(false)

  const [isCatModalOpen, setIsCatModalOpen] = useState(false)
  const [newCategoryName, setNewCategoryName] = useState('')

  const [editingCatId, setEditingCatId] = useState<string | null>(null)
  const [editingCatName, setEditingCatName] = useState('')
  const [deleteTargetCat, setDeleteTargetCat] = useState<Category | null>(null)

  const handleUpdateCategory = async (catId: string) => {
    if (!isAdmin) return
    const res = await updateMenuCategory(catId, editingCatName)
    if (!res.success) {
      toast.error(res.error ?? 'カテゴリ名の更新に失敗しました')
      return
    }
    toast.success('カテゴリ名を更新しました')
    setEditingCatId(null)
    router.refresh()
  }

  const handleMoveCategory = async (index: number, direction: 'up' | 'down') => {
    if (!isAdmin) return
    const targetIndex = direction === 'up' ? index - 1 : index + 1
    if (targetIndex < 0 || targetIndex >= initialCategories.length) return

    const reordered = [...initialCategories]
    const [moved] = reordered.splice(index, 1)
    reordered.splice(targetIndex, 0, moved)

    const res = await updateCategoryOrder(reordered.map((c) => c.id))
    if (!res.success) {
      toast.error(res.error ?? '並び順の更新に失敗しました')
      return
    }
    toast.success('カテゴリの表示順を更新しました')
    router.refresh()
  }

  const executeDeleteCategory = async (cat: Category) => {
    if (!isAdmin) return
    const res = await deleteMenuCategory(cat.id)
    if (!res.success) {
      toast.error(res.error ?? 'カテゴリの削除に失敗しました')
      return
    }
    if (selectedCategoryId === cat.id) {
      setSelectedCategoryId('all')
    }
    toast.success(`カテゴリ「${cat.name}」を削除しました`)
    router.refresh()
  }

  // 販売中 / 売切 の切り替え（全スタッフ可）
  const handleToggleAvailability = async (item: MenuItem) => {
    const nextValue = !item.is_available
    const res = await toggleMenuAvailability(item.id, nextValue)
    if (!res.success) {
      toast.error(res.error ?? 'ステータスの更新に失敗しました')
      return
    }
    toast.success(
      nextValue
        ? `「${item.name}」を販売中に戻しました`
        : `「${item.name}」を売切にしました`
    )
    router.refresh()
  }

  // 表示順の入れ替え（↑ / ↓ ボタン用）
  const handleMoveItem = async (index: number, direction: 'up' | 'down') => {
    if (!isAdmin) return
    const targetIndex = direction === 'up' ? index - 1 : index + 1
    if (targetIndex < 0 || targetIndex >= filteredItems.length) return

    // 表示中のリストで順序を入れ替え
    const reorderedFiltered = [...filteredItems]
    const [moved] = reorderedFiltered.splice(index, 1)
    reorderedFiltered.splice(targetIndex, 0, moved)

    // 全体リスト（initialItems）へ反映して新しいID順を作成
    let newFullList: MenuItem[]
    if (selectedCategoryId === 'all') {
      newFullList = reorderedFiltered
    } else {
      let ptr = 0
      newFullList = initialItems.map((item) =>
        item.category_id === selectedCategoryId ? reorderedFiltered[ptr++] : item
      )
    }

    const res = await updateMenuOrder(newFullList.map((i) => i.id))
    if (!res.success) {
      toast.error(res.error ?? '並び順の更新に失敗しました')
      return
    }
    toast.success('表示順を更新しました')
    router.refresh()
  }

  const openCreateModal = () => {
    if (!isAdmin) return
    setEditingItem(null)
    setName('')
    setCategoryId(
      selectedCategoryId !== 'all' ? selectedCategoryId : initialCategories[0]?.id ?? ''
    )
    setPrice('')
    setDescription('')
    setImageUrl(null) // ← 追加（新規作成時は画像を空にする）
    setOptionPresetsInput('')
    setIsItemModalOpen(true)
  }

  const openEditModal = (item: MenuItem) => {
    if (!isAdmin) return
    setEditingItem(item)
    setName(item.name)
    setCategoryId(item.category_id ?? '')
    setPrice(String(item.price))
    setDescription(item.description ?? '')
    setImageUrl(item.image_url ?? null) // ← 追加（編集時は登録済みの画像を表示する）
    setOptionPresetsInput(formatOptionPresets(item.option_presets))
    setIsItemModalOpen(true)
  }

  const handleSaveItem = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!isAdmin) return
    setIsSaving(true)

    const res = await saveMenuItem(editingItem?.id ?? null, {
      name,
      category_id: categoryId || null,
      price: Number(price),
      description: description || null,
      image_url: imageUrl,
      option_presets: parseOptionPresets(optionPresetsInput),
      sort_order: initialItems.length + 1,
    })

    setIsSaving(false)
    if (!res.success) {
      toast.error(res.error ?? '商品の保存に失敗しました')
      return
    }
    toast.success(editingItem ? '商品を更新しました' : '新しい商品を追加しました')
    setIsItemModalOpen(false)
    router.refresh()
  }

  const handleImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file || !isAdmin) return

    setIsUploading(true)
    const ext = file.name.split('.').pop() || 'jpg'
    const filePath = `${crypto.randomUUID()}.${ext}`

    const { error } = await supabase.storage
      .from('menu-images')
      .upload(filePath, file, { upsert: true })

    if (error) {
      toast.error('画像のアップロードに失敗しました: ' + error.message)
      setIsUploading(false)
      return
    }

    const { data } = supabase.storage.from('menu-images').getPublicUrl(filePath)
    setImageUrl(data.publicUrl)
    setIsUploading(false)
    toast.success('画像をアップロードしました')
  }

  // ▼▼▼ 元の handleDeleteItem を消して、このブロックと入れ替え ▼▼▼
  // 削除確認ダイアログ用 state（シフト削除と統一）
  const [deleteTargetItem, setDeleteTargetItem] = useState<MenuItem | null>(null)

  const executeDeleteItem = async (item: MenuItem) => {
    if (!isAdmin) return
    const res = await deleteMenuItem(item.id)
    if (!res.success) {
      toast.error(res.error ?? 'メニューの削除に失敗しました')
      return
    }
    toast.success(`「${item.name}」を削除しました`)
    router.refresh()
  }
  // ▲▲▲ ここまで入れ替え ▲▲▲

  const handleAddCategory = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!isAdmin) return

    const res = await addMenuCategory(newCategoryName, initialCategories.length + 1)
    if (!res.success) {
      toast.error(res.error ?? 'カテゴリの追加に失敗しました')
      return
    }
    toast.success(`カテゴリ「${newCategoryName}」を追加しました`)
    setNewCategoryName('')
    setIsCatModalOpen(false)
    router.refresh()
  }

  const filteredItems =
    selectedCategoryId === 'all'
      ? initialItems
      : initialItems.filter((i) => i.category_id === selectedCategoryId)

  const getCategoryName = (id: string | null) =>
    initialCategories.find((c) => c.id === id)?.name ?? '未分類'

  const currentOptions = parseOptionPresets(optionPresetsInput)

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2 overflow-x-auto pb-1">
          <Button
            size="sm"
            variant={selectedCategoryId === 'all' ? 'default' : 'outline'}
            className="rounded-full shrink-0"
            onClick={() => setSelectedCategoryId('all')}
          >
            すべて ({initialItems.length})
          </Button>
          {initialCategories.map((cat) => {
            const count = initialItems.filter((i) => i.category_id === cat.id).length
            return (
              <Button
                key={cat.id}
                size="sm"
                variant={selectedCategoryId === cat.id ? 'default' : 'outline'}
                className="rounded-full shrink-0"
                onClick={() => setSelectedCategoryId(cat.id)}
              >
                {cat.name} ({count})
              </Button>
            )
          })}
        </div>

        {isAdmin && (
          <div className="flex items-center gap-2">
            <Button variant="outline" size="sm" onClick={() => setIsCatModalOpen(true)}>
              <FolderPlus className="size-4 mr-1.5" />
              カテゴリ管理
            </Button>
            <Button size="sm" onClick={openCreateModal}>
              <Plus className="size-4 mr-1.5" />
              新規商品を追加
            </Button>
          </div>
        )}
      </div>

      {filteredItems.length === 0 ? (
        <div className="py-16 text-center border rounded-xl bg-muted/20 space-y-2">
          <p className="text-sm font-medium text-muted-foreground">
            登録されている商品がありません
          </p>
          {isAdmin && (
            <Button size="sm" variant="outline" onClick={openCreateModal}>
              <Plus className="size-4 mr-1" /> 最初の商品を登録する
            </Button>
          )}
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 items-stretch">
          {filteredItems.map((item, index) => (
            <Card
              key={item.id}
              className={`min-w-0 h-full p-4 flex flex-col gap-4 transition-all hover:shadow-sm ${!item.is_available ? 'bg-muted/40 opacity-75' : ''
                }`}
            >
              {/* 上段：左に固定正方形枠、右にテキスト（余白広め） */}
              <div className="flex items-start gap-4 min-w-0">
                {item.image_url ? (
                  <div className="w-20 h-20 rounded-lg overflow-hidden bg-muted/40 border shrink-0 flex items-center justify-center">
                    <img
                      src={item.image_url}
                      alt={item.name}
                      className="w-full h-full object-contain p-1"
                    />
                  </div>
                ) : (
                  <div className="w-20 h-20 rounded-lg border border-dashed bg-muted/30 flex flex-col items-center justify-center text-muted-foreground/60 shrink-0">
                    <ImagePlus className="size-5 mb-0.5" />
                    <span className="text-[10px]">画像なし</span>
                  </div>
                )}

                <div className="flex-1 min-w-0 overflow-hidden pl-1 space-y-1.5">
                  <div className="flex items-center justify-between gap-2 h-5 min-w-0">
                    <span className="inline-block max-w-full truncate rounded-full bg-secondary px-2 py-0.5 text-[10px] font-medium text-secondary-foreground">
                      {getCategoryName(item.category_id)}
                    </span>
                    <span className="font-bold text-base text-foreground shrink-0">
                      ¥{item.price.toLocaleString()}
                    </span>
                  </div>

                  <h2 className="font-bold text-sm leading-5 h-5 truncate">
                    {item.name}
                  </h2>

                  <p className="text-xs leading-4 h-8 text-muted-foreground line-clamp-2 overflow-hidden">
                    {item.description || '説明文なし'}
                  </p>
                </div>
              </div>

              {item.option_presets && item.option_presets.length > 0 && (
                <div className="flex flex-wrap gap-1">
                  {item.option_presets.map((opt) => (
                    <Badge key={opt} variant="outline" className="text-[10px] px-1.5 py-0">
                      {opt}
                    </Badge>
                  ))}
                </div>
              )}

              {/* 下段：アクションバー */}
              <div className="mt-auto flex items-center justify-between pt-3 border-t gap-2">
                <Button
                  type="button"
                  size="sm"
                  variant={item.is_available ? 'outline' : 'destructive'}
                  className="h-8 text-xs gap-1.5"
                  onClick={() => handleToggleAvailability(item)}
                >
                  {item.is_available ? (
                    <>
                      <CheckCircle2 className="size-3.5 text-green-600" />
                      販売中
                    </>
                  ) : (
                    <>
                      <XCircle className="size-3.5" />
                      売切中
                    </>
                  )}
                </Button>

                {isAdmin && (
                  <div className="flex items-center gap-0.5">
                    <Button
                      type="button"
                      size="icon"
                      variant="ghost"
                      className="size-8"
                      disabled={index === 0}
                      onClick={() => handleMoveItem(index, 'up')}
                      title="上へ移動"
                    >
                      <ArrowUp className="size-4" />
                    </Button>
                    <Button
                      type="button"
                      size="icon"
                      variant="ghost"
                      className="size-8"
                      disabled={index === filteredItems.length - 1}
                      onClick={() => handleMoveItem(index, 'down')}
                      title="下へ移動"
                    >
                      <ArrowDown className="size-4" />
                    </Button>
                    <Button
                      type="button"
                      size="icon"
                      variant="ghost"
                      className="size-8"
                      onClick={() => openEditModal(item)}
                      title="編集"
                    >
                      <Pencil className="size-4" />
                    </Button>
                    <Button
                      type="button"
                      size="icon"
                      variant="ghost"
                      className="size-8 text-destructive hover:text-destructive"
                      onClick={() => setDeleteTargetItem(item)}
                      title="削除"
                    >
                      <Trash2 className="size-4" />
                    </Button>
                  </div>
                )}
              </div>
            </Card>
          ))}
        </div>
      )}

      {isAdmin && (
        <>
          {/* 1. 商品追加・編集モーダル（シフト編集モーダルと完全統一） */}
          <Dialog open={isItemModalOpen} onOpenChange={setIsItemModalOpen}>
            <DialogContent className="w-[calc(100vw-2rem)] sm:max-w-[425px] max-h-[90dvh] overflow-y-auto rounded-lg">
              <DialogHeader>
                <DialogTitle>{editingItem ? '商品を編集' : '新規商品を追加'}</DialogTitle>
              </DialogHeader>

              <form onSubmit={handleSaveItem} className="space-y-4 pt-2">
                {/* ▼▼▼ ここに画像アップロードUIを貼り付ける ▼▼▼ */}
                <div className="space-y-1.5">
                  <label className="text-xs font-medium text-muted-foreground">
                    商品画像（任意・5MBまで）
                  </label>
                  {imageUrl ? (
                    <div className="relative w-full h-40 rounded-lg overflow-hidden border bg-muted/40 flex items-center justify-center">
                      <img
                        src={imageUrl}
                        alt="プレビュー"
                        className="max-h-full max-w-full object-contain"
                      />
                      <Button
                        type="button"
                        size="icon"
                        variant="destructive"
                        className="size-7 absolute top-2 right-2 shadow-sm"
                        onClick={() => setImageUrl(null)}
                      >
                        <X className="size-4" />
                      </Button>
                    </div>
                  ) : (
                    <label className="flex flex-col items-center justify-center w-full h-28 border-2 border-dashed rounded-lg cursor-pointer hover:bg-muted/50 transition-colors">
                      <ImagePlus className="size-6 text-muted-foreground mb-1" />
                      <span className="text-xs text-muted-foreground">
                        {isUploading ? 'アップロード中...' : 'タップして写真を選択'}
                      </span>
                      <input
                        type="file"
                        accept="image/*"
                        className="hidden"
                        disabled={isUploading}
                        onChange={handleImageUpload}
                      />
                    </label>
                  )}
                </div>
                {/* ▲▲▲ ここまで貼り付け ▲▲▲ */}
                <div className="space-y-1.5">
                  <label className="text-xs font-medium text-muted-foreground">商品名 *</label>
                  <Input
                    required
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="例：特製鶏のからあげ"
                    className="w-full"
                  />
                </div>

                {/* スマホは縦1列、PC以上は2列 */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="space-y-1.5 min-w-0">
                    <label className="text-xs font-medium text-muted-foreground">カテゴリ</label>
                    <Select value={categoryId} onValueChange={(v) => v && setCategoryId(v)}>
                      <SelectTrigger className="w-full">
                        <SelectValue placeholder="選択してください">
                          {categoryId ? getCategoryName(categoryId) : '選択してください'}
                        </SelectValue>
                      </SelectTrigger>
                      <SelectContent>
                        {initialCategories.map((cat) => (
                          <SelectItem key={cat.id} value={cat.id}>
                            {cat.name}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>

                  <div className="space-y-1.5 min-w-0">
                    <label className="text-xs font-medium text-muted-foreground">
                      価格（税込円）*
                    </label>
                    <Input
                      required
                      type="number"
                      min={0}
                      value={price}
                      onChange={(e) => setPrice(e.target.value)}
                      placeholder="580"
                      className="min-w-0 w-full"
                    />
                  </div>
                </div>

                <div className="space-y-1.5">
                  <label className="text-xs font-medium text-muted-foreground">
                    商品説明（任意）
                  </label>
                  <Input
                    value={description}
                    onChange={(e) => setDescription(e.target.value)}
                    placeholder="例：秘伝の醤油ダレに漬け込みました"
                    className="w-full"
                  />
                </div>

                <div className="space-y-1.5">
                  <label
                    htmlFor="option-presets"
                    className="text-xs font-medium text-muted-foreground"
                  >
                    選択オプション（任意・カンマ区切り）
                  </label>
                  <Input
                    id="option-presets"
                    value={optionPresetsInput}
                    onChange={(e) => setOptionPresetsInput(e.target.value)}
                    placeholder="例：氷なし, 氷少なめ"
                    className="w-full"
                  />
                  <div className="flex flex-wrap gap-1.5">
                    {QUICK_OPTION_PRESETS.map((preset) => {
                      const isAdded = currentOptions.includes(preset)
                      return (
                        <Button
                          key={preset}
                          type="button"
                          variant={isAdded ? 'secondary' : 'outline'}
                          size="sm"
                          className="h-7 text-xs"
                          onClick={() => {
                            const next = isAdded
                              ? currentOptions.filter((v) => v !== preset)
                              : [...currentOptions, preset]
                            setOptionPresetsInput(formatOptionPresets(next))
                          }}
                        >
                          {isAdded ? preset : `+ ${preset}`}
                        </Button>
                      )
                    })}
                  </div>
                </div>

                <DialogFooter className="pt-2 gap-2">
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => setIsItemModalOpen(false)}
                  >
                    キャンセル
                  </Button>
                  {/* ↓ 元の disabled={isSaving} を disabled={isSaving || isUploading} に変更 */}
                  <Button type="submit" disabled={isSaving || isUploading}>
                    {isSaving ? '保存中...' : '保存する'}
                  </Button>
                </DialogFooter>
              </form>
            </DialogContent>
          </Dialog>

          {/* 2. カテゴリの管理モーダル（追加・名前編集・並び替え・削除） */}
          <Dialog
            open={isCatModalOpen}
            onOpenChange={(open) => {
              setIsCatModalOpen(open)
              if (!open) setEditingCatId(null)
            }}
          >
            <DialogContent className="w-[calc(100vw-2rem)] sm:max-w-[460px] max-h-[85dvh] flex flex-col rounded-lg">
              <DialogHeader>
                <DialogTitle>カテゴリの管理</DialogTitle>
              </DialogHeader>

              {/* 新規カテゴリ追加フォーム */}
              <form onSubmit={handleAddCategory} className="flex items-center gap-2 pt-1">
                <Input
                  required
                  value={newCategoryName}
                  onChange={(e) => setNewCategoryName(e.target.value)}
                  placeholder="新しいカテゴリ名（例：デザート・甘味）"
                  className="w-full"
                />
                <Button type="submit" size="sm" className="shrink-0">
                  <Plus className="size-4 mr-1" />
                  追加
                </Button>
              </form>

              {/* 登録済みカテゴリ一覧（オーダー画面の表示順） */}
              <div className="space-y-2 overflow-y-auto pr-1 border-t pt-3">
                <p className="text-xs text-muted-foreground">
                  ※ 上から順にモバイルオーダー画面のタブに表示されます
                </p>

                {initialCategories.length === 0 ? (
                  <p className="text-sm text-muted-foreground text-center py-6">
                    カテゴリがまだ登録されていません
                  </p>
                ) : (
                  initialCategories.map((cat, index) => {
                    const isEditing = editingCatId === cat.id
                    const itemCount = initialItems.filter((i) => i.category_id === cat.id).length

                    return (
                      <div
                        key={cat.id}
                        className="flex items-center justify-between gap-2 p-2 rounded-lg border bg-card"
                      >
                        {isEditing ? (
                          <div className="flex items-center gap-1.5 flex-1">
                            <Input
                              value={editingCatName}
                              onChange={(e) => setEditingCatName(e.target.value)}
                              className="h-8 text-sm"
                              autoFocus
                              onKeyDown={(e) => {
                                if (e.key === 'Enter') {
                                  e.preventDefault()
                                  handleUpdateCategory(cat.id)
                                } else if (e.key === 'Escape') {
                                  setEditingCatId(null)
                                }
                              }}
                            />
                            <Button
                              type="button"
                              size="icon"
                              className="size-8 shrink-0"
                              onClick={() => handleUpdateCategory(cat.id)}
                              title="保存"
                            >
                              <Check className="size-4" />
                            </Button>
                            <Button
                              type="button"
                              size="icon"
                              variant="ghost"
                              className="size-8 shrink-0"
                              onClick={() => setEditingCatId(null)}
                              title="キャンセル"
                            >
                              <X className="size-4" />
                            </Button>
                          </div>
                        ) : (
                          <>
                            <div className="flex items-center gap-2 min-w-0 pl-1">
                              <span className="text-sm font-medium truncate">{cat.name}</span>
                              <Badge variant="secondary" className="text-[10px] shrink-0">
                                {itemCount}件
                              </Badge>
                            </div>

                            <div className="flex items-center gap-0.5 shrink-0">
                              <Button
                                type="button"
                                size="icon"
                                variant="ghost"
                                className="size-7"
                                disabled={index === 0}
                                onClick={() => handleMoveCategory(index, 'up')}
                                title="上へ移動"
                              >
                                <ArrowUp className="size-3.5" />
                              </Button>
                              <Button
                                type="button"
                                size="icon"
                                variant="ghost"
                                className="size-7"
                                disabled={index === initialCategories.length - 1}
                                onClick={() => handleMoveCategory(index, 'down')}
                                title="下へ移動"
                              >
                                <ArrowDown className="size-3.5" />
                              </Button>
                              <Button
                                type="button"
                                size="icon"
                                variant="ghost"
                                className="size-7"
                                onClick={() => {
                                  setEditingCatId(cat.id)
                                  setEditingCatName(cat.name)
                                }}
                                title="名前を変更"
                              >
                                <Pencil className="size-3.5" />
                              </Button>
                              <Button
                                type="button"
                                size="icon"
                                variant="ghost"
                                className="size-7 text-destructive hover:text-destructive"
                                onClick={() => setDeleteTargetCat(cat)}
                                title="削除"
                              >
                                <Trash2 className="size-3.5" />
                              </Button>
                            </div>
                          </>
                        )}
                      </div>
                    )
                  })
                )}
              </div>

              <DialogFooter className="pt-2">
                <Button type="button" variant="outline" onClick={() => setIsCatModalOpen(false)}>
                  閉じる
                </Button>
              </DialogFooter>
            </DialogContent>
          </Dialog>

          {/* 3. 商品削除の確認ダイアログ（シフト削除確認と完全統一） */}
          <AlertDialog
            open={!!deleteTargetItem}
            onOpenChange={(open) => !open && setDeleteTargetItem(null)}
          >
            <AlertDialogContent className="w-[calc(100vw-2rem)] sm:max-w-[400px] rounded-lg">
              <AlertDialogHeader>
                <AlertDialogTitle>
                  「{deleteTargetItem?.name}」を削除しますか？
                </AlertDialogTitle>
                <AlertDialogDescription>
                  削除した商品はメニュー一覧から消去されます（過去の注文履歴データには影響しません）。
                </AlertDialogDescription>
              </AlertDialogHeader>
              <AlertDialogFooter>
                <AlertDialogCancel>キャンセル</AlertDialogCancel>
                <AlertDialogAction
                  onClick={() => {
                    if (deleteTargetItem) {
                      executeDeleteItem(deleteTargetItem)
                      setDeleteTargetItem(null)
                    }
                  }}
                  className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
                >
                  削除する
                </AlertDialogAction>
              </AlertDialogFooter>
            </AlertDialogContent>
          </AlertDialog>

          {/* 4. カテゴリ削除の確認ダイアログ */}
          <AlertDialog
            open={!!deleteTargetCat}
            onOpenChange={(open) => !open && setDeleteTargetCat(null)}
          >
            <AlertDialogContent className="w-[calc(100vw-2rem)] sm:max-w-[400px] rounded-lg">
              <AlertDialogHeader>
                <AlertDialogTitle>
                  カテゴリ「{deleteTargetCat?.name}」を削除しますか？
                </AlertDialogTitle>
                <AlertDialogDescription>
                  この操作は取り消せません。なお、このカテゴリに登録されていた商品は削除されず「未分類」になります。
                </AlertDialogDescription>
              </AlertDialogHeader>
              <AlertDialogFooter>
                <AlertDialogCancel>キャンセル</AlertDialogCancel>
                <AlertDialogAction
                  onClick={() => {
                    if (deleteTargetCat) {
                      executeDeleteCategory(deleteTargetCat)
                      setDeleteTargetCat(null)
                    }
                  }}
                  className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
                >
                  削除する
                </AlertDialogAction>
              </AlertDialogFooter>
            </AlertDialogContent>
          </AlertDialog>
        </>
      )}
    </div>
  )
}