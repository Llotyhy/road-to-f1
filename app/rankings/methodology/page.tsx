import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = {
  title: "Career Ladder Index: methodology | Road to F1",
  description:
    "How the Road to F1 career ladder index works: season values, shrinkage, recency weighting, the knob sweep, leakage-free backtests and the model's limitations.",
  openGraph: {
    title: "Career Ladder Index: methodology | Road to F1",
    description:
      "How the Road to F1 career ladder index works: season values, shrinkage, recency weighting, the knob sweep, leakage-free backtests and the model's limitations.",
    images: [{ url: "/opengraph-image.png", width: 1200, height: 630 }],
  },
};

const card = {
  background: "#0f172a",
  border: "1px solid #1e293b",
  borderRadius: 12,
  padding: "20px 22px",
  margin: "0 0 1.25rem",
} as const;

const lead = {
  margin: "0 0 16px",
  color: "#94a3b8",
  lineHeight: 1.7,
  fontSize: 14.5,
} as const;

const p = {
  margin: "0 0 12px",
  lineHeight: 1.75,
  fontSize: 15,
} as const;

const h2 = {
  margin: "0 0 12px",
  fontSize: 20,
  letterSpacing: "-0.01em",
} as const;

const th = {
  textAlign: "left" as const,
  padding: "8px 10px",
  borderBottom: "2px solid #1e293b",
  fontSize: 12,
  letterSpacing: "0.04em",
  color: "#64748b",
  whiteSpace: "nowrap" as const,
};

const td = {
  padding: "9px 10px",
  borderBottom: "1px solid #1e293b",
  fontSize: 14,
} as const;

const numTd = { ...td, textAlign: "right" as const, whiteSpace: "nowrap" as const };

const li = {
  marginBottom: 8,
  lineHeight: 1.7,
  fontSize: 15,
} as const;

const code = {
  background: "#1e293b",
  borderRadius: 6,
  padding: "2px 7px",
  fontSize: 13.5,
  fontFamily: "ui-monospace, SFMono-Regular, Menlo, monospace",
} as const;

const formula = {
  background: "#1e293b",
  border: "1px solid #334155",
  borderRadius: 10,
  padding: "12px 16px",
  margin: "0 0 14px",
  fontFamily: "ui-monospace, SFMono-Regular, Menlo, monospace",
  fontSize: 13.5,
  lineHeight: 1.8,
  overflowX: "auto",
  whiteSpace: "pre" as const,
  color: "#cbd5e1",
} as const;

const SCOPE_ROWS: { name: string; span: string; weight: string }[] = [
  { name: "F2 / GP2 Series", span: "2005-2026", weight: "1.00" },
  { name: "World Series by Renault / FR3.5", span: "2005-2017", weight: "0.875" },
  { name: "FIA F3", span: "2019-2026", weight: "0.75" },
  { name: "FIA F3 European", span: "2003-2018", weight: "0.75" },
  { name: "GP3 Series", span: "2010-2018", weight: "0.75" },
  { name: "Super Formula Lights / All-Japan F3", span: "2008-2026", weight: "0.375" },
  { name: "Euroformula Open / European F3 Open", span: "2016-2026", weight: "0.375" },
  { name: "GB3 / BRDC British F3 / BRDC F4", span: "2013-2026", weight: "0.25" },
  { name: "Formula Regional European (FRECA)", span: "2019-2026", weight: "0.625" },
  { name: "Super Formula", span: "2013-2026", weight: "0.625" },
  { name: "Formula Renault Eurocup", span: "2017-2020", weight: "0.45" },
  { name: "Formula Regional Japanese", span: "2020-2026", weight: "0.45" },
  { name: "Formula Regional Americas", span: "2018-2026", weight: "0.45" },
  { name: "Formula Regional Middle East", span: "2023-2026", weight: "0.45 (2026: 0.15)" },
  { name: "Formula Regional Oceania / TRS", span: "2015-2021, 2023-2026", weight: "0.25 / 0.45 / 0.15" },
  { name: "Eurocup-3", span: "2023-2026", weight: "0.45" },
  { name: "Italian F4", span: "2014-2026", weight: "0.30" },
  { name: "British F4", span: "2015-2026", weight: "0.30" },
  { name: "Spanish F4", span: "2016-2026", weight: "0.30" },
  { name: "French F4", span: "2018-2026", weight: "0.30" },
  { name: "ADAC Formula 4 (German)", span: "2015-2022", weight: "0.30" },
  { name: "F4 United States", span: "2016-2026", weight: "0.30" },
  { name: "F4 UAE / UAE4", span: "2016-2026", weight: "0.30 (2025-26: 0.15)" },
  { name: "F4 Japanese", span: "2015-2026", weight: "0.30" },
  { name: "F1 Academy", span: "2023-2026", weight: "0.25" },
];

export default function MethodologyPage() {
  return (
    <main style={{ maxWidth: 820, margin: "0 auto", padding: "0 1rem 3rem" }}>
      <div style={{ padding: "2.5rem 0 1.5rem" }}>
        <p style={{ margin: "0 0 10px", fontSize: 13, color: "#64748b" }}>
          <Link href="/rankings" style={{ color: "#1d4ed8", textDecoration: "none" }}>
            Rankings
          </Link>{" "}
          / Career ladder index
        </p>
        <h1 style={{ margin: "0 0 8px", fontSize: 32, letterSpacing: "-0.02em" }}>
          Career ladder index: methodology
        </h1>
        <p style={{ ...lead, fontSize: 16 }}>
          Every driver&apos;s climb in one number. This page documents exactly how
          that number is computed, how its knobs were chosen, how it was
          backtested, and where it should be read with care.
        </p>
      </div>

      <section style={card}>
        <h2 style={h2}>The idea</h2>
        <p style={p}>
          The index compresses a driver&apos;s whole ladder career into a single
          rating: how strong their results were, adjusted for the level they were
          achieved at, how young the driver was when they achieved them, and how
          fresh the evidence is. It is a description of the climb, not a
          prediction: the boards say who has been climbing best, not who will
          definitely reach Formula 1.
        </p>
        <p style={p}>
          The scale is centered on 100: an F1-calibre season at the top of the
          ladder rates near 100 at its best. The all-time board tops out at 92.9
          (Lewis Hamilton, F3 Euro 2005 and GP2 2006), and today&apos;s active
          leader sits at 68.8.
        </p>
      </section>

      <section style={card}>
        <h2 style={h2}>From races to a season value</h2>
        <p style={p}>
          Each race result becomes a percentile among the classified finishers of
          that race: winning a 20-car field scores 1.00, finishing last scores
          0.00, and P5 in a 20-car field scores 0.79. A driver-season is the mean
          of its race percentiles.
        </p>
        <p style={p}>
          The season value multiplies that mean percentile by three adjustments:
        </p>
        <div style={formula}>{`season value = mean percentile
  × tier weight
  × age multiplier
  × year-in-class multiplier`}</div>
        <p style={p}>
          <strong>Tier weight</strong> reflects how close the championship is to an
          F1 seat (F2 1.00, FR3.5 0.875, down to F4 0.30; the full table is in
          the scope section below).
        </p>
        <p style={p}>
          <strong>Age multiplier</strong> rewards doing it young. Each season has a
          norm: the median age of its top-10 finishers. Every year the driver is
          younger than that norm adds 10%, clamped between 0.75 and 1.30; every
          year older subtracts the same.
        </p>
        <p style={p}>
          <strong>Year-in-class multiplier</strong> rewards fast progression:
          1.08 for a rookie season in the class, then 0.92, 0.83, 0.75, 0.68,
          0.62 and 0.58 from the seventh season on. Classes merge series into
          five groups (F2+GP2, F3 + F3 European + GP3, all Formula Regional series,
          all F4s, and Super Formula alone), so switching series within a group does not
          reset the clock.
        </p>
      </section>

      <section style={card}>
        <h2 style={h2}>Shrinkage: small samples pull to neutral</h2>
        <p style={p}>
          A one-race cameo should not rate like a full season. Every season value
          is shrunk toward a neutral prior with a strength of K = 4 races:
        </p>
        <div style={formula}>{`shrunk value = (races × value + 4 × 0.5 × weight) / (races + 4)`}</div>
        <p style={p}>
          Gabriele Minì&apos;s single classified F2 2024 race is the canonical
          example: a raw cameo value of 112 shrinks to 62 once the prior is mixed
          in. Ten races in, the prior is nearly gone.
        </p>
      </section>

      <section style={card}>
        <h2 style={h2}>Rating and career</h2>
        <p style={p}>
          Two numbers are published per driver. The <strong>rating</strong> is
          the headline: an evidence-weighted mean of the shrunk season values,
          where each season counts with weight × races × 0.35 per year since it
          happened. Recent form leads; a great season five years ago still
          counts, at 0.35 of its original voice. The <strong>career</strong>
          number is the plain race-weighted average of the same shrunk values,
          with no recency weighting, for judging whole-career consistency.
        </p>
        <div style={formula}>{`rating = Σ (shrunk × races × weight × 0.35^years_ago)
         / Σ (races × weight × 0.35^years_ago) × 100

career = Σ (shrunk × races) / Σ races × 100`}</div>
      </section>

      <section style={card}>
        <h2 style={h2}>Who is on the boards</h2>
        <p style={p}>
          A driver becomes <strong>eligible</strong> with 10 or more classified
          races in scope (1,965 drivers today). The <strong>all-time board</strong>{" "}
          ranks every eligible driver by rating. The <strong>active board</strong>{" "}
          keeps drivers whose latest scope season is 2025 or later, who have not
          debuted in Formula 1 through 2026, and who are under 27 (541 drivers
          today).
        </p>
      </section>

      <section style={card}>
        <h2 style={h2}>Scope</h2>
        <p style={p}>
          The index covers exactly the 264 ladder seasons ingested on the site
          today, across 26 championships. Results in any other series never
          affect it.
        </p>
        <div className="r2f1-tablewrap" style={{ overflowX: "auto" }}>
          <table style={{ borderCollapse: "collapse", width: "100%", minWidth: 480 }}>
            <thead>
              <tr>
                <th style={th}>Championship</th>
                <th style={th}>Seasons in scope</th>
                <th style={th}>Weight</th>
              </tr>
            </thead>
            <tbody>
              {SCOPE_ROWS.map((r) => (
                <tr key={r.name}>
                  <td style={td}>{r.name}</td>
                  <td style={numTd}>{r.span}</td>
                  <td style={numTd}>{r.weight}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p style={{ ...p, marginTop: 12, color: "#64748b", fontSize: 13 }}>
          FR Oceania carries 0.25 for the TRS era and 2023, 0.45 for 2024-25,
          and 0.15 for 2026. FR Middle East is 0.45 except for the in-progress
          2026 season at 0.15. F4 UAE holds the 0.30 listed-F4 weight for its
          FIA-certified 2016-2024 seasons and drops to the 0.15 demoted-trophy
          tier for 2025-26, after the championship was rebranded and lost its
          FIA certification. Japanese F4 holds the 0.30 listed-F4 weight
          flat for its full 2015-2026 run: the championship has been
          FIA-certified continuously since its 2015 inception, so the
          Super Licence rows ingested from 2020 and the flat-anchored
          pre-SL seasons carry the same weight. F1 Academy holds 0.25,
          its FIA Super Licence ratio (10/40, first published in the
          June-2024 edition): the 2024-26 seasons anchor on the ingested
          Super Licence rows and the 2023 inaugural season on the same
          flat weight. Super Formula is weighted on par with FRECA
          (0.625): a strong Japanese campaign is a genuine F1 pathway, but the
          field is smaller and the data sparser. FIA F3 European (2003-2018)
          shares FIA F3&apos;s tier weight and class group: it was the top F3
          series of its era and FIA F3&apos;s direct predecessor, so a 2018
          European campaign and a 2019 F3 campaign count as back-to-back years
          in the same class. The GP3 Series (2010-2018) sits in the same class
          and tier for the same reason: it became FIA F3 in 2019, and drivers
          who moved from F3 European to GP3 (or back) are treated as staying
          within one class. US F4 (2016-2026) shares the F4 class and its 0.30
          weight with the other national F4s: it fed FR Americas and the
          American junior ladder directly. F4 UAE (one lineage from the 2016
          FIA F4 UAE Trophy through BRDC/F4 UAE to today&apos;s UAE4) also
          sits in the F4 class: the 2016 Trophy awarded no points and ended
          without a champion, the 2017-2024 championships carried the FIA F4
          12/40 anchor, and the 2025-26 seasons rate at the demoted-trophy
          tier. Japanese F4 (one championship, 2015-2026, no rebrand or demotion
          in the whole run) also sits in the F4 class at 0.30 flat: with it
          the F4 family is fully ingested. F1 Academy (2023-2026) sits
          in its own class: it is a distinct pathway rather than a rung
          of the open-wheel ladder, and it is fully ingested from its
          own inception, so its rookie flags are trusted as ingested. The World Series by Renault / FR3.5
          (2005-2017) carries 0.875, its FIA Super Licence points ratio to
          GP2&apos;s 40, and sits in the F2 class: it was GP2&apos;s top-rung
          peer, and drivers who moved between the two count class years
          continuously. Super Formula Lights (the All-Japan F3 Championship
          2008-2019 and its 2020 rebrand) carries 0.375, its FIA Super Licence
          points ratio (15/40, the 2020 revision that added Japanese F3), and
          shares the F3 class and tier group: SF Lights to Super Formula is a
          rung promotion, and drivers who climbed it count F3 class years
          through their Japanese F3 seasons. Euroformula Open (the European
          F3 Open lineage, 2016-2026) carries 0.375 too: the current Super
          Licence table scores it 15/40, the same group as SF Lights and W
          Series, and it sits in the F3 class as the Spanish F3 successor.
          GB3 (the BRDC Formula 4 2013-2015, BRDC British F3 2016-2021 and
          GB3 Championship 2022+ lineage) carries 0.25: the current Super
          Licence table scores its champion 10/40 (GB3 joined the table in
          2024), and it sits in the F3 class as the British national F3
          tier that fed FRECA and FIA F3.
          The Formula Renault Eurocup keeps its historical 0.45 for now;
          every tier weight is provisional until a planned full weight
          review across the whole ladder.
        </p>
      </section>

      <section style={card}>
        <h2 style={h2}>How the knobs were chosen</h2>
        <p style={p}>
          Five knobs needed values: the age slope (0.10 per year), the age
          clamps (0.75 to 1.30), the shrinkage strength (K = 4), the recency
          decay (0.35 per year) and, implicitly, the neutral prior (0.5 ×
          weight). They were locked on 7 December 2026 after a 27-configuration
          grid sweep (age slope 0.05 / 0.075 / 0.10, K 4 / 6 / 8, decay 0.35 /
          0.42 / 0.50) plus an edge probe outside the grid.
        </p>
        <p style={p}>
          Each configuration was scored on the leakage-free backtests described
          below: how many eventual F1 drivers it caught in its top 15 and top
          30, and where it ranked the ones it missed. The winner (slope 0.10,
          K = 4, decay 0.35) tied for the grid&apos;s most top-15 catches and
          had its best mean rank of the missed drivers; its six future F1
          drivers in the end-2022 top 15 were as many as any configuration
          managed at any cutoff. The sweep also showed where the knobs do not matter: the
          all-time top 25 holds the same 25 names for K = 4 and K = 8 (rank
          correlation 0.99); K only changes how generously thin careers are treated, which
          is why the smaller K won on prediction.
        </p>
      </section>

      <section style={card}>
        <h2 style={h2}>Backtests</h2>
        <p style={p}>
          The models were tested the only honest way: frozen at a past date,
          with only the data that existed then. Three cutoffs were run (end of
          2021, 2022 and 2023), each with academy memberships censored to the
          cutoff, unresolved young drivers excluded from the rate cohorts, and
          only seasons completed by then.
        </p>
        <p style={p}>
          The companion F1-chance model, built on the same percentile core,
          placed <strong>15 of the 26</strong> drivers who went on to race in
          Formula 1 inside its top 30 at the time (5 of 7 at end-2021, 5 of 10
          at end-2022, 5 of 8 at end-2023; the Euroformula Open and GB3
          adoptions crowd the borderline with strong-looking champions who
          mostly never reached F1, which cost the hits the pre-EFO grid had). The index itself, ranked by rating,
          caught 13 in its top 15 and 19 in its top 30 across the same
          windows, the best of all 27 swept configurations on top-15 catches
          and mean rank.
        </p>
        <p style={p}>
          The misses are instructive, not embarrassing: they are almost all
          16-17 year olds still in Formula 4 at the cutoff (Bearman, Bortoleto,
          Antonelli, Lindblad), plus Rafael Câmara, whose strongest early
          seasons fell where the data was thinnest. The model catches prodigies
          once they have half a season of senior evidence; it cannot see a kart
          record, and it does not try to.
        </p>
      </section>

      <section style={card}>
        <h2 style={h2}>Limitations and watch items</h2>
        <ul style={{ margin: 0, paddingLeft: 20 }}>
          <li style={li}>
            <strong>Small-sample series.</strong> FRJC and FR Oceania fields are
            thin, so a hot streak there rates fast. Yuzuki Miura and Kiyoshi
            Umegaki are the current watch items (their FRJC hot streaks now
            sit beside full F4 Japanese careers and in-progress SF Lights 2026
            seasons at 31.6 and 32.7);
            more 2026 evidence will confirm or correct them.
          </li>
          <li style={li}>
            <strong>Out-of-scope series.</strong> Every championship
            ingested in the database now sits inside the index scope; any
            future championship addition stays out until it is adopted
            with a weight and class decision.
          </li>
          <li style={li}>
            <strong>Cameos are shrunk, not trusted.</strong> One-race
            appearances pull hard toward neutral by design (see the Minì
            example above).
          </li>
          <li style={li}>
            <strong>Driver identity.</strong> The index assumes one row per
            driver; a November 2026 slug fix merged Ernesto Rivera&apos;s two
            half-careers into one (his rating moved from a split 57.5 / 21.9 to
            the correct 48.4), and the December 2026 scope extension&apos;s
            verification grid caught two more splits the F3 European files had
            wired under wrong slugs (Zhou Guanyu, Alfonso Celis Jr.), now
            merged the same way. The ADAC F4 / Eurocup-3 extension then caught
            two more before its first run: Rafaël Pérard&apos;s EC3 2026
            season was wired under a typo slug, and Mike David
            Ortmann&apos;s 2015 Italian F4 cameo sat under his short name
            with the wrong birth year. The US F4 adoption then caught Nico
            Christodoulou&apos;s half-careers, and the World Series backfill
            caught three more (Edoardo Mortara&apos;s typo slug, Gregory
            Franchi&apos;s short-form slug, and Marcos Martínez&apos;s
            full-name slug). The SF Lights adoption audit then came back
            clean, and the Euroformula Open adoption caught the fifteenth:
            Najiy Razak&apos;s 2017 Fortec cameo sat under his full-name
            slug while his Eurocup career lived under the short form. The
            GB3 adoption then caught three more: Callan
            O&apos;Keeffe&apos;s Douglas Motorsport season sat under an
            apostrophe-folded slug, Jan Jønck&apos;s British F3 half-season
            under an ASCII-folded one, and Nico Varrone&apos;s 2026 F2
            season under his short name while his British F3 career lived
            under the full form. The F4 UAE adoption then caught the
            nineteenth: Rafael Villanueva Jr.&apos;s 2019 UAE season sat
            under a short-form slug while his Spanish F4 career lived under
            his full name. The F4 Japanese adoption then caught the
            twentieth: Douglas Bolger&apos;s 2026 Japanese season sat
            under his full name while his British F4 career lived under
            the Dougie brand. The F1 Academy adoption then caught the
            twenty-first: Chiara Bättig&apos;s 2026 Silverstone wildcard sat
            under an ae transliteration while her British F4 season lived
            under the accent-stripped slug.
            Identity fixes change ratings, and the
            verification grid catches them.
          </li>
          <li style={li}>
            <strong>It rates the ladder, not F1.</strong> Success in Formula 1
            itself, and everything outside the 26 scoped championships, is
            outside what this number can see.
          </li>
        </ul>
      </section>

      <section style={card}>
        <h2 style={h2}>Verification</h2>
        <p style={p}>
          The index ships with a 133-check verification grid that runs against
          the live database: scope census (264 seasons, 26 championships),
          7,693 driver-season rows, 93,439 percentile race rows, 1,965
          eligible drivers, and every headline board position cross-checked
          against the locked Python reference model. The current deployment
          passed all 133 checks.
        </p>
        <p style={{ ...p, color: "#64748b", fontSize: 13.5 }}>
          Knobs locked 7 December 2026: age slope 0.10, clamps 0.75-1.30,
          shrinkage K = 4, recency decay 0.35 per year. Questions or
          disagreements with a rating are welcome: the full pipeline (parser,
          reference model, sweep and backtests) is reproducible end to end.
        </p>
      </section>
    </main>
  );
}
