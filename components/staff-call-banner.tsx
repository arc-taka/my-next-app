'use client'

import { useState, useEffect, useCallback } from 'react'
import { BellRing, Check } from 'lucide-react'
import { supabase } from '@/lib/supabase'
import { Button } from '@/components/ui/button'

type CallingSession = {
  id: string
  table_name: string
  called_at: string
}

export function StaffCallBanner() {
  const [callingList, setCallingList] = useState<CallingSession[]>([])

  // 呼び出し音（2連チャイム）
  const playCallSound = useCallback(() => {
    try {
      const ctx = new (window.AudioContext || (window as any).webkitAudioContext)()
      const osc = ctx.createOscillator()
      const gain = ctx.createGain()
      osc.type = 'triangle'
      osc.frequency.setValueAtTime(784, ctx.currentTime) // ソ
      osc.frequency.setValueAtTime(1046.5, ctx.currentTime + 0.15) // ド（高）
      gain.gain.setValueAtTime(0.25, ctx.currentTime)
      gain.gain.exponentialRampToValueAtTime(0.01, ctx.currentTime + 0.5)
      osc.connect(gain)
      gain.connect(ctx.destination)
      osc.start()
      osc.stop(ctx.currentTime + 0.5)
    } catch {
      // 自動再生制限時は無視
    }
  }, [])

  const fetchCallingSessions = useCallback(async () => {
    const { data } = await supabase
      .from('table_sessions')
      .select('id, called_at, restaurant_tables(name)')
      .eq('is_calling', true)
      .eq('status', 'active')
      .order('called_at', { ascending: true })

    if (!data) return

    setCallingList(
      data.map((row: any) => {
        const table = Array.isArray(row.restaurant_tables)
          ? row.restaurant_tables[0]
          : row.restaurant_tables
        return {
          id: row.id,
          table_name: table?.name ?? '不明な席',
          called_at: row.called_at,
        }
      })
    )
  }, [])

  useEffect(() => {
    fetchCallingSessions()

    const channel = supabase
      .channel('staff-calls-realtime')
      .on(
        'postgres_changes',
        { event: 'UPDATE', schema: 'public', table: 'table_sessions' },
        (payload) => {
          // 新たに is_calling が true になった時だけ音を鳴らす
          if (payload.new && (payload.new as any).is_calling === true) {
            playCallSound()
          }
          fetchCallingSessions()
        }
      )
      .subscribe()

    return () => {
      supabase.removeChannel(channel)
    }
  }, [fetchCallingSessions, playCallSound])

  // スタッフが「対応完了」を押した時の解除処理
  const handleDismissCall = async (sessionId: string) => {
    setCallingList((prev) => prev.filter((item) => item.id !== sessionId))
    await supabase
      .from('table_sessions')
      .update({ is_calling: false })
      .eq('id', sessionId)
  }

  if (callingList.length === 0) return null

  return (
    <div className="space-y-2 mb-4">
      {callingList.map((call) => (
        <div
          key={call.id}
          className="flex items-center justify-between gap-3 rounded-lg border-2 border-amber-500 bg-amber-500/10 px-4 py-3 text-foreground shadow-sm"
        >
          <div className="flex items-center gap-3">
            <div className="size-9 rounded-full bg-amber-500 text-white flex items-center justify-center shrink-0 animate-pulse">
              <BellRing className="size-5" />
            </div>
            <div>
              <p className="font-bold text-base">
                「{call.table_name}」のお客様がお呼び出しです
              </p>
              <p className="text-xs text-muted-foreground">
                呼出時刻:{' '}
                {call.called_at
                  ? new Date(call.called_at).toLocaleTimeString('ja-JP', {
                      hour: '2-digit',
                      minute: '2-digit',
                    })
                  : ''}
              </p>
            </div>
          </div>

          <Button
            size="sm"
            className="gap-1.5 bg-amber-600 hover:bg-amber-700 text-white shrink-0"
            onClick={() => handleDismissCall(call.id)}
          >
            <Check className="size-4" />
            対応完了
          </Button>
        </div>
      ))}
    </div>
  )
}
