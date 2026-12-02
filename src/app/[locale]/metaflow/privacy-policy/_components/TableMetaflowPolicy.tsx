"use client";

import { useTranslations } from "next-intl";

type Row = {
  type: string;
  source: string;
  storage: string;
};

export default function TablePrivacyPolicy() {
  const t = useTranslations("TablePrivacyPolicy");
  const rows = t.raw("rows") as Row[];

  return (
    <div className="w-full overflow-x-auto border border-gray-200 rounded-xs">
      <table className="w-full text-left border-collapse">
        <thead>
          <tr>
            <th className="px-4 py-3 font-outfit font-light text-gray-900">
              {t("headers.type")}
            </th>
            <th className="px-4 py-3 font-outfit font-light text-gray-900">
              {t("headers.source")}
            </th>
            <th className="px-4 py-3 font-outfit font-light text-gray-900">
              {t("headers.storage")}
            </th>
          </tr>
        </thead>

        <tbody>
          {rows.map((row, index) => (
            <tr key={index} className="border-t border-gray-200">
              <td className="px-4 py-4 font-geist text-gray-800">
                {row.type}
              </td>
              <td className="px-4 py-4 font-geist text-gray-800">
                {row.source}
              </td>
              <td className="px-4 py-4 font-geist text-gray-800">
                {row.storage}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
