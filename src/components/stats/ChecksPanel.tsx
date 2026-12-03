import type { CheckStats, LatencyStats } from "@/lib/analytics/checks";
import { formatAverage, formatCount, formatPercent } from "./format";

function formatMs(ms: number): string {
  return ms < 1000 ? `${formatCount(ms)} ms` : `${formatAverage(ms / 1000)} s`;
}

function LatencyTile({ label, note, latency }: { label: string; note: string; latency: LatencyStats | null }) {
  return (
    <div className="stats-card stats-tile">
      <span className="stats-tile-label">{label}</span>
      <span className="stats-tile-value">{latency ? formatMs(latency.median) : "–"}</span>
      <span className="stats-muted">
        {latency
          ? `median · 90% within ${formatMs(latency.p90)} · ${formatCount(latency.count)} checks`
          : "no checks recorded"}
        <br />
        {note}
      </span>
    </div>
  );
}

export default function ChecksPanel({ checks }: { checks: CheckStats }) {
  const share = (n: number, of: number) => (of ? ` (${formatPercent(n / of)})` : "");

  return (
    <section className="stats-card stats-table-card">
      <h2>Answer checks and scrambles</h2>

      <div className="stats-tiles stats-tiles-3">
        <LatencyTile
          label="Tile drop → solved"
          note="from the solving drop to the solve on screen"
          latency={checks.autoCheck}
        />
        <LatencyTile
          label="Pull to check → answer"
          note="from releasing the rack on the picture to the answer on screen"
          latency={checks.pullCheck}
        />
        <div className="stats-card stats-tile">
          <span className="stats-tile-label">Solves the drop check missed</span>
          <span className="stats-tile-value">{formatCount(checks.solvedByPull)}</span>
          <span className="stats-muted">
            of {formatCount(checks.solved)} solves{share(checks.solvedByPull, checks.solved)} came
            from a pull, so a correct arrangement wasn&apos;t caught after a drop.{" "}
            {formatCount(checks.roundsWithCheckErrors)} rounds had a check fail in the browser.
          </span>
        </div>
      </div>

      <h2>Letters already in place at the start</h2>
      {checks.scrambledRounds === 0 ? (
        <p className="stats-subtle">No scrambles recorded in this range yet.</p>
      ) : (
        <>
          <p className="stats-subtle">
            On average {formatAverage(checks.averageOutOfPlace)} of{" "}
            {formatAverage(checks.averageLength)} letters start out of place.
          </p>
          <div className="stats-table-wrap">
            <table className="stats-table">
              <thead>
                <tr>
                  <th scope="col">Letters in place</th>
                  <th scope="col">Rounds</th>
                </tr>
              </thead>
              <tbody>
                {checks.inPlace.map((g) => (
                  <tr key={g.letters}>
                    <td>{g.letters}</td>
                    <td className={g.rounds ? "" : "zero"}>
                      {formatCount(g.rounds)}
                      <span className="stats-muted">{share(g.rounds, checks.scrambledRounds)}</span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}

      <p className="stats-subtle">
        {formatCount(checks.roundsSharpened)} rounds had the picture sharpened, with{" "}
        {formatCount(checks.sharpenTaps)} taps in all;{" "}
        {formatCount(checks.roundsUnpixelated)} were played with blocky pictures turned off.
      </p>
    </section>
  );
}
