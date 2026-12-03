'use client'

import { useState } from 'react'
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
import { Save, Loader2 } from 'lucide-react'
import { toast } from 'sonner'

export type Profile = {
  id: string
  name: string
  role: 'admin' | 'staff'
  position: string
  hourly_wage: number
}

export function StaffList({
  initialProfiles,
  isAdmin,
}: {
  initialProfiles: Profile[]
  isAdmin: boolean
}) {
  const [profiles, setProfiles] = useState<Profile[]>(initialProfiles)
  const [savingId, setSavingId] = useState<string | null>(null)

  const handleFieldChange = (id: string, field: keyof Profile, value: string | number) => {
    setProfiles((prev) =>
      prev.map((p) => (p.id === id ? { ...p, [field]: value } : p))
    )
  }

  const handleSave = async (profile: Profile) => {
    setSavingId(profile.id)
    try {
      await updateStaffProfile(profile.id, {
        name: profile.name,
        position: profile.position,
        role: profile.role,
        hourly_wage: profile.hourly_wage,
      })
      toast.success(`${profile.name} さんの情報を更新しました`)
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

              {/* 時給＆保存ボタン（店長のみ） */}
              {isAdmin && (
                <div className="flex items-end justify-between gap-3 pt-2 border-t">
                  <div className="space-y-1 flex-1">
                    <label className="text-xs font-medium text-muted-foreground">時給（円）</label>
                    <div className="flex items-center gap-1.5">
                      <Input
                        type="number"
                        step={10}
                        value={profile.hourly_wage}
                        onChange={(e) =>
                          handleFieldChange(profile.id, 'hourly_wage', Number(e.target.value))
                        }
                        className="w-28 text-right"
                      />
                      <span className="text-xs text-muted-foreground">円</span>
                    </div>
                  </div>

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