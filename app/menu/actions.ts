'use server'

import { createClient } from '@/lib/supabase/server'
import { revalidatePath } from 'next/cache'

// 共通の店長権限チェックヘルパー
async function verifyAdmin() {
  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()

  if (!user) {
    throw new Error('ログインが必要です。')
  }

  const { data: myProfile } = await supabase
    .from('profiles')
    .select('role')
    .eq('id', user.id)
    .single()

  if (myProfile?.role !== 'admin') {
    throw new Error('操作権限がありません（店長のみ操作可能）。')
  }

  return supabase
}

// 1. 販売中 / 売切 の切り替え（全スタッフ操作可能）
export async function toggleMenuAvailability(itemId: string, nextAvailable: boolean) {
  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()

  if (!user) {
    return { success: false, error: 'ログインが必要です。' }
  }

  const { error } = await supabase
    .from('menu_items')
    .update({ is_available: nextAvailable })
    .eq('id', itemId)

  if (error) {
    return { success: false, error: '更新に失敗しました: ' + error.message }
  }

  revalidatePath('/menu')
  return { success: true }
}

// 2. 商品の新規追加・編集（店長のみ）
export async function saveMenuItem(
  editingId: string | null,
  data: {
    name: string
    category_id: string | null
    price: number
    description: string | null
    image_url?: string | null
    option_presets?: string[]
    sort_order?: number
  }
) {
  try {
    const supabase = await verifyAdmin()

    if (!data.name.trim()) {
      return { success: false, error: '商品名を入力してください。' }
    }
    if (data.price < 0 || Number.isNaN(data.price)) {
      return { success: false, error: '正しい価格を入力してください。' }
    }

    const optionPresets = Array.from(
      new Set(
        (data.option_presets ?? [])
          .map((opt) => opt.trim())
          .filter(Boolean)
          .map((opt) => opt.slice(0, 30))
      )
    ).slice(0, 20)

    const payload = {
      name: data.name.trim(),
      category_id: data.category_id || null,
      price: data.price,
      description: data.description?.trim() || null,
      image_url: data.image_url ?? null,
      option_presets: optionPresets,
    }

    if (editingId) {
      const { error } = await supabase
        .from('menu_items')
        .update(payload)
        .eq('id', editingId)
      if (error) throw new Error(error.message)
    } else {
      const { error } = await supabase.from('menu_items').insert({
        ...payload,
        is_available: true,
        sort_order: data.sort_order ?? 0,
      })
      if (error) throw new Error(error.message)
    }

    revalidatePath('/menu')
    return { success: true }
  } catch (err: any) {
    return { success: false, error: err.message ?? '保存に失敗しました。' }
  }
}

// 3. 商品の削除（店長のみ）
export async function deleteMenuItem(itemId: string) {
  try {
    const supabase = await verifyAdmin()

    const { error } = await supabase.from('menu_items').delete().eq('id', itemId)
    if (error) throw new Error(error.message)

    revalidatePath('/menu')
    return { success: true }
  } catch (err: any) {
    return { success: false, error: err.message ?? '削除に失敗しました。' }
  }
}

// 4. カテゴリの追加（店長のみ）
export async function addMenuCategory(name: string, sortOrder: number) {
  try {
    const supabase = await verifyAdmin()

    if (!name.trim()) {
      return { success: false, error: 'カテゴリ名を入力してください。' }
    }

    const { error } = await supabase.from('menu_categories').insert({
      name: name.trim(),
      sort_order: sortOrder,
    })

    if (error) throw new Error(error.message)

    revalidatePath('/menu')
    return { success: true }
  } catch (err: any) {
    return { success: false, error: err.message ?? 'カテゴリの追加に失敗しました。' }
  }
}

// 5. 商品の表示順を一括更新（店長のみ）
export async function updateMenuOrder(orderedIds: string[]) {
  try {
    const supabase = await verifyAdmin()

    // 各商品の sort_order をインデックス順に並列更新
    const updates = orderedIds.map((id, index) =>
      supabase.from('menu_items').update({ sort_order: index }).eq('id', id)
    )

    const results = await Promise.all(updates)
    const firstError = results.find((r) => r.error)?.error
    if (firstError) throw new Error(firstError.message)

    revalidatePath('/menu')
    return { success: true }
  } catch (err: any) {
    return { success: false, error: err.message ?? '並び順の保存に失敗しました。' }
  }
}

// 6. カテゴリ名の更新（店長のみ）
export async function updateMenuCategory(categoryId: string, name: string) {
  try {
    const supabase = await verifyAdmin()

    if (!name.trim()) {
      return { success: false, error: 'カテゴリ名を入力してください。' }
    }

    const { error } = await supabase
      .from('menu_categories')
      .update({ name: name.trim() })
      .eq('id', categoryId)

    if (error) throw new Error(error.message)

    revalidatePath('/menu')
    return { success: true }
  } catch (err: any) {
    return { success: false, error: err.message ?? 'カテゴリ名の更新に失敗しました。' }
  }
}

// 7. カテゴリの削除（店長のみ・紐づく商品は未分類にする）
export async function deleteMenuCategory(categoryId: string) {
  try {
    const supabase = await verifyAdmin()

    // 紐づく商品の category_id を null に戻す（外部キー制約エラー防止）
    const { error: unlinkError } = await supabase
      .from('menu_items')
      .update({ category_id: null })
      .eq('category_id', categoryId)

    if (unlinkError) throw new Error(unlinkError.message)

    const { error } = await supabase.from('menu_categories').delete().eq('id', categoryId)
    if (error) throw new Error(error.message)

    revalidatePath('/menu')
    return { success: true }
  } catch (err: any) {
    return { success: false, error: err.message ?? 'カテゴリの削除に失敗しました。' }
  }
}

// 8. カテゴリの表示順を一括更新（店長のみ）
export async function updateCategoryOrder(orderedIds: string[]) {
  try {
    const supabase = await verifyAdmin()

    const updates = orderedIds.map((id, index) =>
      supabase.from('menu_categories').update({ sort_order: index }).eq('id', id)
    )

    const results = await Promise.all(updates)
    const firstError = results.find((r) => r.error)?.error
    if (firstError) throw new Error(firstError.message)

    revalidatePath('/menu')
    return { success: true }
  } catch (err: any) {
    return { success: false, error: err.message ?? 'カテゴリの並び順保存に失敗しました。' }
  }
}
