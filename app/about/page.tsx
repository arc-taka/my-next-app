import Link from 'next/link'

export default function AboutPage() {
  return (
    <main className="p-8 max-w-md mx-auto">
      <h1 className="text-2xl font-bold mb-4">このアプリについて</h1>
      <p className="mb-6 leading-relaxed">
        Next.js と React を使って作成したToDoアプリです。
        ブラウザの localStorage に自動保存されます。
      </p>

      {/* トップページに戻るリンク */}
      <Link 
        href="/" 
        className="text-blue-500 underline hover:text-blue-700"
      >
        ← ToDoリストに戻る
      </Link>
    </main>
  )
}
