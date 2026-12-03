import type { FeedbackRow } from "@/lib/analytics/feedback";
import { FEEDBACK_REASONS } from "@/lib/game/feedback";
import { formatCount } from "./format";

export default function FeedbackTable({ feedback }: { feedback: FeedbackRow[] }) {
  return (
    <section className="stats-card stats-table-card">
      <h2>Reported problems</h2>
      {feedback.length === 0 ? (
        <p className="stats-subtle">No problems reported in this range.</p>
      ) : (
        <div className="stats-table-wrap">
          <table className="stats-table">
            <thead>
              <tr>
                <th scope="col">Word</th>
                <th scope="col">Picture</th>
                <th scope="col">Reports</th>
                {FEEDBACK_REASONS.map((r) => (
                  <th scope="col" key={r.id}>
                    {r.label}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {feedback.map((row) => (
                <tr key={`${row.word}:${row.language}:${row.picture}`}>
                  <td>
                    {row.word} <span className="stats-muted">{row.language}</span>
                  </td>
                  <td>
                    <a href={row.picture} target="_blank" rel="noreferrer">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img src={row.picture} alt={row.word} width={48} height={48} loading="lazy" />
                    </a>
                  </td>
                  <td>{formatCount(row.reports)}</td>
                  {FEEDBACK_REASONS.map((r) => (
                    <td key={r.id} className={row.reasons[r.id] ? "" : "zero"}>
                      {formatCount(row.reasons[r.id] ?? 0)}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}
