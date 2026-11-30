import Link from 'next/link'

export default function NotFound() {
  return (
    <main className="p-8 max-w-md mx-auto text-center mt-16">
      <p className="text-6xl font-bold text-blue-600 mb-4">404</p>
      <h1 className="text-2xl font-bold mb-3">ページが見つかりません</h1>
      <p className="text-gray-500 text-sm mb-8 leading-relaxed">
        お探しのページは移動または削除されたか、
        <br />
        URLが間違っている可能性があります。
      </p>

      <Link
        href="/"
        className="inline-block bg-blue-600 text-white px-6 py-3 rounded-lg font-bold hover:bg-blue-700 transition"
      >
        トップページへ戻る
      </Link>
    </main>
  )
}
