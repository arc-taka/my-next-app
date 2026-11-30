import Link from 'next/link'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from '@/components/ui/card'
import { ArrowLeft, CheckCircle2, Cloud, Database, Lock, Sparkles } from 'lucide-react'

export default function AboutPage() {
  const features = [
    {
      icon: Lock,
      title: '認証 & 行レベルセキュリティ (RLS)',
      desc: 'Supabase Auth によるアカウント管理と、ユーザーごとの完全なデータ分離を実装しています。',
    },
    {
      icon: Database,
      title: 'クラウドデータベース同期',
      desc: 'PostgreSQL データベースにタスクや現地レポートをリアルタイム保存し、複数端末で同期できます。',
    },
    {
      icon: Cloud,
      title: '外部API連携 & フォールバック',
      desc: 'サーバー経由で最新の気象データを取得し、通信環境に応じた自動切り替えに対応しています。',
    },
    {
      icon: Sparkles,
      title: 'モダンUI設計 (shadcn/ui)',
      desc: 'Next.js 16 App Router と Tailwind CSS、shadcn/ui による一貫したデザインシステムを採用しています。',
    },
  ]

  return (
    <main className="p-4 max-w-md mx-auto mt-6">
      <Card>
        <CardHeader>
          <CardTitle className="text-xl">このアプリについて</CardTitle>
          <CardDescription>
            フルスタック Web アプリケーション開発の実践プロジェクト
          </CardDescription>
        </CardHeader>

        <CardContent className="space-y-4">
          {features.map((item, idx) => {
            const Icon = item.icon
            return (
              <div key={idx} className="flex items-start gap-3 p-3 rounded-lg border bg-muted/30">
                <div className="bg-primary/10 text-primary p-2 rounded-md shrink-0 mt-0.5">
                  <Icon className="h-4 w-4" />
                </div>
                <div className="space-y-1">
                  <h2 className="text-sm font-semibold flex items-center gap-1.5">
                    {item.title}
                    <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" />
                  </h2>
                  <p className="text-xs text-muted-foreground leading-relaxed">
                    {item.desc}
                  </p>
                </div>
              </div>
            )
          })}
        </CardContent>

        <CardFooter>
          <Link href="/" className="w-full">
            <Button variant="outline" className="w-full">
              <ArrowLeft className="h-4 w-4 mr-2" />
              ToDoリストに戻る
            </Button>
          </Link>
        </CardFooter>
      </Card>
    </main>
  )
}
