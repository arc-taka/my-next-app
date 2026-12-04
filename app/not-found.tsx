import Link from 'next/link'
import { buttonVariants } from '@/components/ui/button'
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from '@/components/ui/card'
import { FileQuestion, Home } from 'lucide-react'

export default function NotFound() {
  return (
    <main className="min-h-[calc(100vh-12rem)] flex items-center justify-center px-4 py-8">
      <Card className="w-full max-w-md text-center shadow-xs">
        <CardHeader className="space-y-2">
          <div className="mx-auto bg-primary/10 text-primary p-3 rounded-xl w-fit mb-1">
            <FileQuestion className="size-8" />
          </div>
          <CardTitle className="text-3xl font-extrabold tracking-tight">
            404
          </CardTitle>
          <CardDescription className="text-base font-semibold text-foreground">
            ページが見つかりません
          </CardDescription>
        </CardHeader>

        <CardContent>
          <p className="text-xs text-muted-foreground leading-relaxed">
            お探しのページは移動または削除されたか、URLが間違っている可能性があります。
          </p>
        </CardContent>

        <CardFooter className="justify-center pt-2">
          <Link href="/" className={buttonVariants()}>
            <Home className="size-4 mr-1.5" />
            トップページへ戻る
          </Link>
        </CardFooter>
      </Card>
    </main>
  )
}