import Link from 'next/link'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from '@/components/ui/card'
import { FileQuestion, Home } from 'lucide-react'

export default function NotFound() {
  return (
    <main className="p-4 max-w-md mx-auto mt-12">
      <Card className="text-center">
        <CardHeader>
          <div className="mx-auto bg-muted p-3 rounded-full w-fit mb-2">
            <FileQuestion className="h-8 w-8 text-muted-foreground" />
          </div>
          <CardTitle className="text-3xl font-extrabold">404</CardTitle>
          <CardDescription className="text-base font-medium text-foreground">
            ページが見つかりません
          </CardDescription>
        </CardHeader>

        <CardContent>
          <p className="text-xs text-muted-foreground leading-relaxed">
            お探しのページは移動または削除されたか、URLが間違っている可能性があります。
          </p>
        </CardContent>

        <CardFooter className="justify-center">
          <Link href="/">
            <Button>
              <Home className="h-4 w-4 mr-2" />
              トップページへ戻る
            </Button>
          </Link>
        </CardFooter>
      </Card>
    </main>
  )
}
