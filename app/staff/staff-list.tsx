'use client'

import { useState, useEffect } from 'react'
import { useRouter } from 'next/navigation'
import { updateStaffProfile } from './actions'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Badge } from '@/components/ui/badge'
import { Card, CardContent } from '@/components/ui/card'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { Save, Loader2, Shuffle } from 'lucide-react'
import { toast } from 'sonner'

export type Profile = {
  id: string
  name: string
  role: 'admin' | 'staff'
  position: string
  hourly_wage: number
  pin_code: string
}

export function StaffList({
  initialProfiles,
  isAdmin,
}: {
  initialProfiles: Profile[]
  isAdmin: boolean
}) {
  const router = useRouter() // ← ここ（コンポーネントの中）に定義が必要です
  const [profiles, setProfiles] = useState<Profile[]>(initialProfiles)
  const [savingId, setSavingId] = useState<string | null>(null)

  // サーバーから最新の initialProfiles が届いたら（画面遷移で戻った時など）state をDBの値にリセット
  useEffect(() => {
    setProfiles(initialProfiles)
  }, [initialProfiles])

  const handleFieldChange = (id: string, field: keyof Profile, value: string | number) => {
    setProfiles((prev) =>
      prev.map((p) => (p.id === id ? { ...p, [field]: value } : p))
    )
  }

  // PINコード入力（半角数字4桁のみ許可）
  const handlePinChange = (id: string, rawValue: string) => {
    const digitsOnly = rawValue.replace(/\D/g, '').slice(0, 4)
    handleFieldChange(id, 'pin_code', digitsOnly)
  }

  // 4桁PINコードをランダム生成
  const handleRandomPin = (id: string) => {
    const randomPin = Math.floor(1000 + Math.random() * 9000).toString()
    handleFieldChange(id, 'pin_code', randomPin)
  }

  const handleSave = async (profile: Profile) => {
    if (profile.pin_code.length !== 4) {
      toast.error('PINコードは4桁の数字で入力してください')
      return
    }

    setSavingId(profile.id)
    try {
      await updateStaffProfile(profile.id, {
        name: profile.name,
        position: profile.position,
        role: profile.role,
        hourly_wage: profile.hourly_wage,
        pin_code: profile.pin_code,
      })
      toast.success(`${profile.name} さんの情報を更新しました`)
      // Router Cache を破棄して最新のDB値を再取得する
      router.refresh()
    } catch (e: unknown) {
      const message = e instanceof Error ? e.message : 'エラーが発生しました'
      toast.error(message)
    } finally {
      setSavingId(null)
    }
  }

  return (
    <>
      {/* ① スマホ表示（md未満）：横スクロール不要のカード形式 */}
      <div className="space-y-3 md:hidden">
        {profiles.map((profile) => (
          <Card key={profile.id} className="shadow-xs">
            <CardContent className="p-4 space-y-3">
              {/* スタッフ名 */}
              <div className="space-y-1">
                <label className="text-xs font-medium text-muted-foreground">スタッフ名</label>
                {isAdmin ? (
                  <Input
                    value={profile.name}
                    onChange={(e) => handleFieldChange(profile.id, 'name', e.target.value)}
                    className="w-full"
                  />
                ) : (
                  <div className="font-semibold text-foreground">{profile.name}</div>
                )}
              </div>

              {/* ポジション・権限 */}
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label className="text-xs font-medium text-muted-foreground">担当ポジション</label>
                  {isAdmin ? (
                    <Select
                      value={profile.position}
                      onValueChange={(val) => {
                        if (val) handleFieldChange(profile.id, 'position', val)
                      }}
                    >
                      <SelectTrigger className="w-full">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="ホール">ホール</SelectItem>
                        <SelectItem value="キッチン">キッチン</SelectItem>
                        <SelectItem value="両方">ホール・キッチン</SelectItem>
                      </SelectContent>
                    </Select>
                  ) : (
                    <div>
                      <Badge variant="outline">{profile.position}</Badge>
                    </div>
                  )}
                </div>

                <div className="space-y-1">
                  <label className="text-xs font-medium text-muted-foreground">権限</label>
                  {isAdmin ? (
                    <Select
                      value={profile.role}
                      onValueChange={(val) => {
                        if (val === 'admin' || val === 'staff') {
                          handleFieldChange(profile.id, 'role', val)
                        }
                      }}
                    >
                      <SelectTrigger className="w-full">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="admin">店長（管理者）</SelectItem>
                        <SelectItem value="staff">スタッフ</SelectItem>
                      </SelectContent>
                    </Select>
                  ) : (
                    <div>
                      <Badge variant={profile.role === 'admin' ? 'default' : 'secondary'}>
                        {profile.role === 'admin' ? '店長' : 'スタッフ'}
                      </Badge>
                    </div>
                  )}
                </div>
              </div>

              {/* 時給・PINコード＆保存ボタン（店長のみ） */}
              {isAdmin && (
                <div className="space-y-3 pt-2 border-t">
                  <div className="grid grid-cols-2 gap-3">
                    <div className="space-y-1">
                      <label className="text-xs font-medium text-muted-foreground">時給（円）</label>
                      <div className="flex items-center gap-1.5">
                        <Input
                          type="number"
                          step={10}
                          value={profile.hourly_wage}
                          onChange={(e) =>
                            handleFieldChange(profile.id, 'hourly_wage', Number(e.target.value))
                          }
                          className="w-full text-right"
                        />
                        <span className="text-xs text-muted-foreground shrink-0">円</span>
                      </div>
                    </div>

                    <div className="space-y-1">
                      <label className="text-xs font-medium text-muted-foreground">打刻PIN (4桁)</label>
                      <div className="flex items-center gap-1">
                        <Input
                          type="text"
                          inputMode="numeric"
                          maxLength={4}
                          value={profile.pin_code}
                          onChange={(e) => handlePinChange(profile.id, e.target.value)}
                          placeholder="0000"
                          className="w-full font-mono text-center tracking-widest"
                        />
                        <Button
                          type="button"
                          variant="outline"
                          size="icon"
                          className="shrink-0"
                          onClick={() => handleRandomPin(profile.id)}
                          title="ランダム生成"
                        >
                          <Shuffle className="size-4" />
                        </Button>
                      </div>
                    </div>
                  </div>

                  <div className="flex justify-end">
                    <Button
                      size="sm"
                      disabled={savingId === profile.id}
                      onClick={() => handleSave(profile)}
                    >
                      {savingId === profile.id ? (
                        <>
                          <Loader2 className="size-4 mr-1.5 animate-spin" />
                          保存中...
                        </>
                      ) : (
                        <>
                          <Save className="size-4 mr-1.5" />
                          保存
                        </>
                      )}
                    </Button>
                  </div>
                </div>
              )}
            </CardContent>
          </Card>
        ))}
      </div>

      {/* ② PC・タブレット表示（md以上）：従来のテーブル形式 */}
      <div className="hidden md:block border rounded-lg bg-card shadow-xs overflow-hidden">
        <Table>
          <TableHeader className="bg-muted/50">
            <TableRow>
              <TableHead className="font-semibold">スタッフ名</TableHead>
              <TableHead className="font-semibold">担当ポジション</TableHead>
              <TableHead className="font-semibold">権限</TableHead>
              {isAdmin && <TableHead className="font-semibold">時給（円）</TableHead>}
              {isAdmin && <TableHead className="font-semibold">打刻PIN</TableHead>}
              {isAdmin && <TableHead className="text-right font-semibold">操作</TableHead>}
            </TableRow>
          </TableHeader>
          <TableBody>
            {profiles.map((profile) => (
              <TableRow key={profile.id}>
                <TableCell>
                  {isAdmin ? (
                    <Input
                      value={profile.name}
                      onChange={(e) => handleFieldChange(profile.id, 'name', e.target.value)}
                      className="min-w-[150px] max-w-[200px]"
                    />
                  ) : (
                    <span className="font-medium text-foreground">{profile.name}</span>
                  )}
                </TableCell>

                <TableCell>
                  {isAdmin ? (
                    <Select
                      value={profile.position}
                      onValueChange={(val) => {
                        if (val) handleFieldChange(profile.id, 'position', val)
                      }}
                    >
                      <SelectTrigger className="w-[155px]">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="ホール">ホール</SelectItem>
                        <SelectItem value="キッチン">キッチン</SelectItem>
                        <SelectItem value="両方">ホール・キッチン</SelectItem>
                      </SelectContent>
                    </Select>
                  ) : (
                    <Badge variant="outline">{profile.position}</Badge>
                  )}
                </TableCell>

                <TableCell>
                  {isAdmin ? (
                    <Select
                      value={profile.role}
                      onValueChange={(val) => {
                        if (val === 'admin' || val === 'staff') {
                          handleFieldChange(profile.id, 'role', val)
                        }
                      }}
                    >
                      <SelectTrigger className="w-[155px]">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="admin">店長（管理者）</SelectItem>
                        <SelectItem value="staff">スタッフ</SelectItem>
                      </SelectContent>
                    </Select>
                  ) : (
                    <Badge variant={profile.role === 'admin' ? 'default' : 'secondary'}>
                      {profile.role === 'admin' ? '店長' : 'スタッフ'}
                    </Badge>
                  )}
                </TableCell>

                {isAdmin && (
                  <TableCell>
                    <div className="flex items-center gap-1.5">
                      <Input
                        type="number"
                        step={10}
                        value={profile.hourly_wage}
                        onChange={(e) =>
                          handleFieldChange(profile.id, 'hourly_wage', Number(e.target.value))
                        }
                        className="w-[100px] text-right"
                      />
                      <span className="text-xs text-muted-foreground">円</span>
                    </div>
                  </TableCell>
                )}

                {isAdmin && (
                  <TableCell>
                    <div className="flex items-center gap-1">
                      <Input
                        type="text"
                        inputMode="numeric"
                        maxLength={4}
                        value={profile.pin_code}
                        onChange={(e) =>
                          handlePinChange(profile.id, e.target.value)
                        }
                        placeholder="0000"
                        className="w-[78px] font-mono text-center tracking-widest"
                      />
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        className="size-8 shrink-0"
                        onClick={() => handleRandomPin(profile.id)}
                        title="ランダム生成"
                      >
                        <Shuffle className="size-3.5 text-muted-foreground" />
                      </Button>
                    </div>
                  </TableCell>
                )}

                {isAdmin && (
                  <TableCell className="text-right">
                    <Button
                      size="sm"
                      disabled={savingId === profile.id}
                      onClick={() => handleSave(profile)}
                    >
                      {savingId === profile.id ? (
                        <>
                          <Loader2 className="size-4 mr-1.5 animate-spin" />
                          保存中...
                        </>
                      ) : (
                        <>
                          <Save className="size-4 mr-1.5" />
                          保存
                        </>
                      )}
                    </Button>
                  </TableCell>
                )}
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>
    </>
  )
}
