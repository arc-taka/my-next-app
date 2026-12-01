"use client";

import React, { useState } from "react";
import { TableItem } from "./DraggableTable";

type Props = {
  table: TableItem;
  onClose: () => void;
  onSeat: (guests: number, limit: number, staff: string, memo: string) => void;
  onCheckout: () => void;
  onCleanComplete: () => void;
  // ↓ 延長用の関数を受け取るプロパティを追加
  onExtendTime: (addMinutes: number) => void;
};

export function TableActionModal({
  table,
  onClose,
  onSeat,
  onCheckout,
  onCleanComplete,
  onExtendTime, // ← 引数にも追加
}: Props) {
  const [guests, setGuests] = useState(table.capacity);
  const [limit, setLimit] = useState(table.limitMinutes);
  const [staff, setStaff] = useState("佐藤");
  const [memo, setMemo] = useState("");

  return (
    <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
      <div className="bg-white rounded-xl max-w-md w-full p-6 shadow-xl">
        <div className="flex justify-between items-center border-b pb-3 mb-4">
          <h2 className="text-xl font-bold">{table.name} の操作</h2>
          <button onClick={onClose} className="text-gray-400 hover:text-gray-600 text-2xl leading-none">
            &times;
          </button>
        </div>

        {/* 1. 空席のとき：着席フォーム */}
        {table.status === "available" && (
          <div className="space-y-4">
            <div>
              <label className="block text-sm font-bold mb-1">人数</label>
              <select
                value={guests}
                onChange={(e) => setGuests(Number(e.target.value))}
                className="w-full border rounded-lg p-2"
              >
                {[1, 2, 3, 4, 5, 6].map((n) => (
                  <option key={n} value={n}>{n}名</option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-sm font-bold mb-1">制限時間</label>
              <div className="grid grid-cols-4 gap-2">
                {[1, 60, 90, 120].map((min) => (
                  <button
                    key={min}
                    type="button"
                    onClick={() => setLimit(min)}
                    className={`py-2 rounded border text-sm font-bold ${
                      limit === min ? "bg-blue-600 text-white border-blue-600" : "bg-gray-50"
                    }`}
                  >
                    {min === 1 ? "テスト1分" : `${min}分`}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <label className="block text-sm font-bold mb-1">担当者</label>
              <select
                value={staff}
                onChange={(e) => setStaff(e.target.value)}
                className="w-full border rounded-lg p-2"
              >
                <option value="佐藤">佐藤</option>
                <option value="鈴木">鈴木</option>
                <option value="高橋">高橋</option>
                <option value="田中">田中</option>
              </select>
            </div>

            <div>
              <label className="block text-sm font-bold mb-1">メモ（アレルギー・要望など）</label>
              <input
                type="text"
                value={memo}
                onChange={(e) => setMemo(e.target.value)}
                placeholder="例：誕生日プレートあり、甲殻類NG"
                className="w-full border rounded-lg p-2"
              />
            </div>

            <button
              onClick={() => onSeat(guests, limit, staff, memo)}
              className="w-full py-3 bg-emerald-600 text-white font-bold rounded-lg hover:bg-emerald-700"
            >
              この内容で案内する（着席）
            </button>
          </div>
        )}

        {/* 2. 食事中のとき：詳細確認と延長・お会計 */}
        {table.status === "occupied" && (() => {
          // 開始日時と終了予定日時のフォーマット関数（例：12/1 14:30）
          const formatDateTime = (timestamp: number) => {
            const d = new Date(timestamp);
            const month = d.getMonth() + 1;
            const date = d.getDate();
            const hours = d.getHours().toString().padStart(2, "0");
            const minutes = d.getMinutes().toString().padStart(2, "0");
            return `${month}/${date} ${hours}:${minutes}`;
          };

          const startTimeText = table.seatedAt ? formatDateTime(table.seatedAt) : "-";
          const endTimeText = table.seatedAt
            ? formatDateTime(table.seatedAt + table.limitMinutes * 60 * 1000)
            : "-";

          return (
            <div className="space-y-4">
              <div className="bg-gray-50 p-4 rounded-lg space-y-2 text-sm">
                <p><span className="font-bold">来店人数：</span>{table.guests}名</p>
                {/* ↓ 開始日時と終了予定日時を追加 */}
                <p><span className="font-bold">開始日時：</span>{startTimeText}</p>
                <p>
                  <span className="font-bold">終了予定：</span>
                  <span className="text-blue-700 font-bold">{endTimeText}</span>
                  <span className="text-xs text-gray-500 ml-1">（{table.limitMinutes}分制）</span>
                </p>
                <p><span className="font-bold">担当者：</span>{table.staff}</p>
                <p><span className="font-bold">メモ：</span>{table.memo || "なし"}</p>
              </div>

              {/* 制限時間の調整・延長ボタン */}
              <div>
                <label className="block text-xs font-bold text-gray-500 mb-1.5">
                  滞在時間の調整・延長
                </label>
                <div className="grid grid-cols-4 gap-2">
                  <button
                    type="button"
                    onClick={() => onExtendTime(-1)}
                    className="py-2 bg-gray-100 border border-gray-300 text-gray-700 font-bold rounded-lg text-sm hover:bg-gray-200"
                  >
                    -1分
                  </button>
                  <button
                    type="button"
                    onClick={() => onExtendTime(1)}
                    className="py-2 bg-sky-50 border border-sky-300 text-sky-700 font-bold rounded-lg text-sm hover:bg-sky-100"
                  >
                    +1分
                  </button>
                  <button
                    type="button"
                    onClick={() => onExtendTime(15)}
                    className="py-2 bg-sky-50 border border-sky-300 text-sky-700 font-bold rounded-lg text-sm hover:bg-sky-100"
                  >
                    +15分
                  </button>
                  <button
                    type="button"
                    onClick={() => onExtendTime(30)}
                    className="py-2 bg-sky-50 border border-sky-300 text-sky-700 font-bold rounded-lg text-sm hover:bg-sky-100"
                  >
                    +30分
                  </button>
                </div>
              </div>

              <button
                onClick={onCheckout}
                className="w-full py-3 bg-amber-500 text-white font-bold rounded-lg hover:bg-amber-600"
              >
                お会計済にする（片付け待ちへ）
              </button>
            </div>
          );
        })()}

        {/* 3. 片付け待ちのとき：片付け完了 */}
        {table.status === "cleaning" && (
          <div className="space-y-4">
            <p className="text-sm text-gray-600">テーブルの片付け・アルコール消毒は完了しましたか？</p>
            <button
              onClick={onCleanComplete}
              className="w-full py-3 bg-blue-600 text-white font-bold rounded-lg hover:bg-blue-700"
            >
              片付け完了（空席に戻す）
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
