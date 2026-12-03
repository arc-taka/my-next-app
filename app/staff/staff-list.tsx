'use client'

import { useState } from 'react'
import { updateStaffProfile } from './actions'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Badge } from '@/components/ui/badge'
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
      alert(`${profile.name} さんの情報を更新しました`)
    } catch (e: unknown) {
      const message = e instanceof Error ? e.message : 'エラーが発生しました'
      alert(message)
    } finally {
      setSavingId(null)
    }
  }

  return (
    <div className="border rounded-lg bg-card shadow-xs overflow-hidden">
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
              {/* 名前 */}
              <TableCell>
                {isAdmin ? (
                  <Input
                    value={profile.name}
                    onChange={(e) => handleFieldChange(profile.id, 'name', e.target.value)}
                    className="max-w-[180px]"
                  />
                ) : (
                  <span className="font-medium text-foreground">{profile.name}</span>
                )}
              </TableCell>

              {/* ポジション */}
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

              {/* 権限 (admin / staff) */}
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

              {/* 時給（店長のみ表示） */}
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

              {/* 保存ボタン（店長のみ表示） */}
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
  )
}
