import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { getSupabaseAdminClient } from "@/lib/supabase";
import ProfileTabs from "./profile-tabs";
import type { CareerRow } from "./career-table";

// ISR: the profile is rendered on demand, then served from the edge cache
// for up to an hour (ages and the SL window are recomputed on every render,
// so the hourly cap keeps them honest). New data shows up at once after the
// /api/revalidate purge that follows a season ingestion.
export const revalidate = 3600;

// generateStaticParams is what opts a dynamic-param route into ISR caching:
// with revalidate alone Next keeps a [slug] route fully dynamic
// (Cache-Control: private, no-store) and every visit re-queries the
// database. The empty list prebuilds nothing — new driver profiles appear
// without a redeploy — while every visited slug is rendered on demand,
// cached at the edge for an hour and purged by /api/revalidate after an
// ingestion.
export function generateStaticParams() {
  return [];
}

type PageProps = { params: Promise<{ slug: string }> };

type Driver = {
  id: string;
  slug: string;
  full_name: string;
  date_of_birth: string | null;
  nationality: string | null;
  place_of_birth: string | null;
  headshot_url: string | null;
  notes: string | null;
  f1_debut_year: number | null;
  f1_status: string | null;
};

type CareerViewRow = {
  year: number;
  championship_id: string;
  short_name: string;
  team_id: string | null;
  rookie: boolean;
  final_position: number | null;
};

type SeasonRow = {
  id: string;
  championship_id: string;
  year: number;
  starts_on: string | null;
};

type WeekendRow = {
  round: number;
  season_id: string;
  sessions: Array<{ id: string; name: string; scheduled_on: string | null }>;
};

type ResultRow = {
  session_id: string;
  team_id: string | null;
  finish_position: number | null;
  status: string;
  points: number | string | null;
  fastest_lap: boolean | null;
};

type SeasonStandingRow = {
  driver_id: string;
  points: number | string;
  wins: number;
  podiums: number;
};

type SeasonEntryRow = {
  driver_id: string;
  final_position: number | null;
};

type SLRow = {
  championship_id: string;
  year: number;
  sl_points: number | string;
};

type BonusRow = {
  year: number;
  points: number | string;
};

type Team = { id: string; name: string };

type Championship = { id: string; name: string };

type AcademyMembershipRow = {
  academy_id: string;
  joined_on: string | null;
  left_on: string | null;
  academy: {
    id: string;
    name: string;
    short_name: string | null;
    color: string | null;
  } | null;
};

/** Compute the flag emoji from an ISO 3166-1 alpha-2 code. */
function flagEmoji(code: string): string {
  if (!/^[A-Z]{2}$/.test(code)) return "";
  return String.fromCodePoint(
    0x1f1e6 + (code.charCodeAt(0) - 65),
    0x1f1e6 + (code.charCodeAt(1) - 65)
  );
}

/** Ordinal suffix for a day number: 1 -> "1st", 2 -> "2nd", 9 -> "9th", 21 -> "21st". */
function ordinal(n: number): string {
  const suffixes = ["th", "st", "nd", "rd"];
  const v = n % 100;
  return `${n}${suffixes[(v - 20) % 10] ?? suffixes[v] ?? suffixes[0]}`;
}

/** Date of birth as "August 9th 2008". */
function fmtDob(dob: string | null): string {
  if (!dob) return "—";
  const d = new Date(dob + "T00:00:00Z");
  const months = [
    "January", "February", "March", "April", "May", "June",
    "July", "August", "September", "October", "November", "December",
  ];
  return `${months[d.getUTCMonth()]} ${ordinal(d.getUTCDate())} ${d.getUTCFullYear()}`;
}

function calcAge(dob: string): number {
  const d = new Date(dob + "T00:00:00Z");
  const now = new Date();
  let age = now.getUTCFullYear() - d.getUTCFullYear();
  const beforeBirthday =
    now.getUTCMonth() < d.getUTCMonth() ||
    (now.getUTCMonth() === d.getUTCMonth() && now.getUTCDate() < d.getUTCDate());
  if (beforeBirthday) age -= 1;
  return age;
}

/** Age at a given date (the season's first race), in whole years. */
function ageAt(dob: string, on: string): number {
  const d = new Date(dob + "T00:00:00Z");
  const t = new Date(on + "T00:00:00Z");
  let age = t.getUTCFullYear() - d.getUTCFullYear();
  const beforeBirthday =
    t.getUTCMonth() < d.getUTCMonth() ||
    (t.getUTCMonth() === d.getUTCMonth() && t.getUTCDate() < d.getUTCDate());
  if (beforeBirthday) age -= 1;
  return age;
}

/** Compact race list, e.g. [1, 2, 11, 12] -> "1-2, 11-12". */
function formatRaceList(races: number[]): string {
  const sorted = [...races].sort((a, b) => a - b);
  const parts: string[] = [];
  let start = sorted[0];
  let prev = sorted[0];
  for (let i = 1; i <= sorted.length; i++) {
    const n = sorted[i];
    if (n === prev + 1) {
      prev = n;
      continue;
    }
    parts.push(start === prev ? `${start}` : `${start}-${prev}`);
    start = n;
    prev = n;
  }
  return parts.join(", ");
}

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { slug } = await params;
  const supabase = getSupabaseAdminClient();
  if (!supabase) return {};
  const { data } = await supabase
    .from("drivers")
    .select("full_name")
    .eq("slug", slug)
    .maybeSingle();
  const name =
    (data as unknown as { full_name: string } | null)?.full_name ??
    slug.replace(/-/g, " ");
  // No metadata.title here: the browser tab stays "Road to F1" on every
  // page (the root layout title). The per-driver name is used for link
  // previews only.
  return {
    openGraph: {
      title: `${name} — Road to F1`,
      description: `${name}: career ladder, season-by-season results and Super Licence progress on Road to F1 — the junior single-seater database.`,
      url: `/drivers/${slug}`,
      images: [{ url: "/opengraph-image.png", width: 1200, height: 630 }],
    },
  };
}

export default async function DriverPage({ params }: PageProps) {
  const { slug } = await params;
  const supabase = getSupabaseAdminClient();

  if (!supabase) {
    return (
      <main style={{ maxWidth: 640, margin: "4rem auto", padding: "0 1rem" }}>
        <h1>Road to F1</h1>
        <p>
          Supabase is not configured yet. Copy <code>.env.example</code> to{" "}
          <code>.env.local</code>, fill in your project URL and keys, and restart.
        </p>
      </main>
    );
  }

  const { data: driverData } = await supabase
    .from("drivers")
    .select("id, slug, full_name, date_of_birth, nationality, place_of_birth, headshot_url, notes, f1_debut_year, f1_status")
    .eq("slug", slug)
    .maybeSingle();
  const driver = driverData as unknown as Driver | null;
  if (!driver) notFound();

  // Career, academy memberships, per-race results, Super Licence rows and
  // discretionary bonus points all hang off the driver id alone: fetched in
  // ONE parallel batch instead of five sequential round-trips.
  const [careerRes, membershipRes, resultsRes, slRes, bonusRes, extStandingsRes] = await Promise.all([
    supabase
      .from("v_driver_career")
      .select("year, championship_id, short_name, team_id, rookie, final_position")
      .eq("driver_id", driver.id),
    supabase
      .from("academy_memberships")
      .select("academy_id, joined_on, left_on, academy:academies(id, name, short_name, color)")
      .eq("driver_id", driver.id),
    supabase
      .from("results")
      .select("session_id, team_id, finish_position, status, points, fastest_lap")
      .eq("driver_id", driver.id),
    supabase
      .from("v_superlicence_season")
      .select("championship_id, year, sl_points")
      .eq("driver_id", driver.id),
    supabase
      .from("sl_bonus_points")
      .select("year, points")
      .eq("driver_id", driver.id)
      .eq("category", "f1_free_practice"),
    supabase
      .from("external_standings")
      .select("championship_id, year, final_position")
      .eq("driver_id", driver.id),
  ]);
  const career = ((careerRes.data ?? []) as unknown as CareerViewRow[]).slice().sort(
    (a, b) => a.year - b.year || a.championship_id.localeCompare(b.championship_id)
  );
  const memberships = ((membershipRes.data ?? []) as unknown as AcademyMembershipRow[])
    .slice()
    .sort((a, b) => {
      // Current memberships first, most recent join first; then former ones.
      if (!a.left_on && b.left_on) return -1;
      if (a.left_on && !b.left_on) return 1;
      return (b.joined_on ?? "").localeCompare(a.joined_on ?? "");
    });
  const results = (resultsRes.data ?? []) as unknown as ResultRow[];
  const slRows = (slRes.data ?? []) as unknown as SLRow[];
  const bonusRows = (bonusRes.data ?? []) as unknown as BonusRow[];
  const extStandings = ((extStandingsRes.data ?? []) as unknown as {
    championship_id: string;
    year: number;
    final_position: number | null;
  }[]).slice();

  // Seasons for every championship this driver ever entered, plus the full
  // championship names (title badges, silverware tab) — both keyed on the
  // career championships above: a second parallel batch.
  const champIds = Array.from(new Set(career.map((c) => c.championship_id)));
  const seasonsByKey = new Map<string, SeasonRow>();
  const champNames: Record<string, string> = {};
  if (champIds.length > 0) {
    const [seasonsRes, champsRes] = await Promise.all([
      supabase
        .from("seasons")
        .select("id, championship_id, year, starts_on")
        .in("championship_id", champIds),
      supabase
        .from("championships")
        .select("id, name")
        .in("id", champIds),
    ]);
    for (const s of (seasonsRes.data ?? []) as unknown as SeasonRow[]) {
      seasonsByKey.set(`${s.championship_id}:${s.year}`, s);
    }
    for (const c of (champsRes.data ?? []) as unknown as Championship[]) {
      champNames[c.id] = c.name;
    }
  }
  // Standings-level championships (external_standings) this driver appears
  // in: karting, IMSA, NASCAR, WEC, Formula E, IndyCar. Needed for the
  // title badges and the season-by-season rows built below.
  const extShortNames = new Map<string, string>();
  const extChampIds = Array.from(new Set(extStandings.map((e) => e.championship_id)));
  if (extChampIds.length > 0) {
    const { data: extChampsData } = await supabase
      .from("championships")
      .select("id, name, short_name")
      .in("id", extChampIds);
    for (const c of (extChampsData ?? []) as unknown as {
      id: string;
      name: string;
      short_name: string | null;
    }[]) {
      champNames[c.id] = c.name;
      extShortNames.set(c.id, c.short_name ?? c.id);
    }
  }

  // Race calendar for those seasons: gives us race numbers (order of every
  // session in the season) and the date of each season's first race. The
  // standings and season entries of ALL the driver's seasons ride along in
  // the same batch, so the per-season position computation further down
  // needs no further round-trips.
  type SeasonInfo = {
    raceNo: Map<string, number>;
    nSessions: number;
    firstRaceDate: string | null;
  };
  const seasonInfo = new Map<string, SeasonInfo>();
  const sessionSeason = new Map<string, string>(); // session id -> season key
  const seasonIds = Array.from(
    new Set(
      career
        .map((c) => seasonsByKey.get(`${c.championship_id}:${c.year}`)?.id)
        .filter((id): id is string => !!id)
    )
  );
  const [weekendsRes, standingsRes, entriesRes] = await Promise.all([
    seasonIds.length
      ? supabase
          .from("race_weekends")
          .select("round, season_id, sessions(id, name, scheduled_on)")
          .in("season_id", seasonIds)
      : Promise.resolve({ data: [] as unknown[] }),
    seasonIds.length
      ? supabase
          .from("v_championship_standings")
          .select("season_id, driver_id, points, wins, podiums")
          .in("season_id", seasonIds)
      : Promise.resolve({ data: [] as unknown[] }),
    seasonIds.length
      ? supabase
          .from("season_entries")
          .select("season_id, driver_id, final_position")
          .in("season_id", seasonIds)
      : Promise.resolve({ data: [] as unknown[] }),
  ]);
  if (seasonIds.length > 0) {
    const weekends = (weekendsRes.data ?? []) as unknown as WeekendRow[];
    for (const c of career) {
      const key = `${c.championship_id}:${c.year}`;
      if (seasonInfo.has(key)) continue;
      const seasonId = seasonsByKey.get(key)?.id;
      const ws = seasonId ? weekends.filter((w) => w.season_id === seasonId) : [];
      const sessions = ws
        .flatMap((w) => w.sessions.map((s) => ({ ...s, round: w.round })))
        .sort(
          (a, b) =>
            a.round - b.round ||
            (a.scheduled_on ?? "").localeCompare(b.scheduled_on ?? "") ||
            a.name.localeCompare(b.name)
        );
      const raceNo = new Map<string, number>();
      sessions.forEach((s, i) => {
        raceNo.set(s.id, i + 1);
        sessionSeason.set(s.id, key);
      });
      const dates = sessions
        .map((s) => s.scheduled_on)
        .filter((d): d is string => !!d)
        .sort();
      seasonInfo.set(key, {
        raceNo,
        nSessions: sessions.length,
        firstRaceDate: dates[0] ?? seasonsByKey.get(key)?.starts_on ?? null,
      });
    }
  }

  // The driver's raw per-race results (team at the time of each session)
  // came in the first parallel batch above.
  // Group the results per season and per team stint.
  const resultsBySeason = new Map<string, ResultRow[]>();
  for (const r of results) {
    const key = sessionSeason.get(r.session_id);
    if (!key) continue;
    const list = resultsBySeason.get(key);
    if (list) list.push(r);
    else resultsBySeason.set(key, [r]);
  }

  // Championship position per season — computed exactly like the season page
  // (official final position when stored, otherwise the row's place in the
  // standings table), so the two pages can never disagree. The standings and
  // entries of every season were fetched in one batch above; this is now pure
  // in-memory computation (the previous version ran two queries per season
  // inside this loop).
  const standingsBySeasonId = new Map<string, SeasonStandingRow[]>();
  for (
    const s of (standingsRes.data ?? []) as unknown as (SeasonStandingRow & {
      season_id: string;
    })[]
  ) {
    const list = standingsBySeasonId.get(s.season_id);
    if (list) list.push(s);
    else standingsBySeasonId.set(s.season_id, [s]);
  }
  const entryPosBySeasonId = new Map<string, Map<string, number | null>>();
  for (
    const e of (entriesRes.data ?? []) as unknown as (SeasonEntryRow & {
      season_id: string;
    })[]
  ) {
    let m = entryPosBySeasonId.get(e.season_id);
    if (!m) {
      m = new Map();
      entryPosBySeasonId.set(e.season_id, m);
    }
    m.set(e.driver_id, e.final_position);
  }
  const positionBySeason = new Map<string, number>();
  for (const key of resultsBySeason.keys()) {
    const season = seasonsByKey.get(key);
    if (!season) continue;
    const stData = standingsBySeasonId.get(season.id) ?? [];
    const entryPos = entryPosBySeasonId.get(season.id) ?? new Map();
    const tableRows = stData
      .map((s) => ({
        driver_id: s.driver_id,
        points: Number(s.points ?? 0),
        wins: s.wins,
        podiums: s.podiums,
        finalPosition: entryPos.get(s.driver_id) ?? null,
      }))
      .sort(
        (a, b) =>
          b.points - a.points ||
          b.wins - a.wins ||
          b.podiums - a.podiums ||
          (a.finalPosition ?? 999) - (b.finalPosition ?? 999)
      );
    for (let i = 0; i < tableRows.length; i++) {
      if (tableRows[i].driver_id === driver.id) {
        positionBySeason.set(key, tableRows[i].finalPosition ?? i + 1);
        break;
      }
    }
  }

  // Team names (entry teams + per-race teams).
  const teamIds = new Set<string>();
  for (const c of career) if (c.team_id) teamIds.add(c.team_id);
  for (const r of results) if (r.team_id) teamIds.add(r.team_id);
  const teams = new Map<string, string>();
  if (teamIds.size > 0) {
    const { data: teamsData } = await supabase
      .from("teams")
      .select("id, name")
      .in("id", Array.from(teamIds));
    for (const t of (teamsData ?? []) as unknown as Team[]) {
      teams.set(t.id, t.name);
    }
  }

  // Build the career rows: totals per season, split by team when the driver
  // switched teams mid-season. FT = the stint covered at least 60% of the
  // season's races (so missing a round or two through injury still counts
  // as full-time); PT = shorter stints and one-offs.
  const rows: CareerRow[] = career.map((c) => {
    const key = `${c.championship_id}:${c.year}`;
    const info = seasonInfo.get(key);
    const seasonResults = resultsBySeason.get(key) ?? [];

    type Stint = {
      teamName: string;
      races: number[];
      points: number;
      wins: number;
      podiums: number;
      fastestLaps: number;
    };
    const stintMap = new Map<string, Stint>();
    for (const r of seasonResults) {
      if (r.status === "dns") continue;
      const raceNo = info?.raceNo.get(r.session_id);
      if (raceNo === undefined) continue;
      const tId = r.team_id ?? "";
      let st = stintMap.get(tId);
      if (!st) {
        st = { teamName: teams.get(tId) ?? "—", races: [], points: 0, wins: 0, podiums: 0, fastestLaps: 0 };
        stintMap.set(tId, st);
      }
      st.races.push(raceNo);
      st.points += Number(r.points ?? 0);
      if (r.finish_position === 1) st.wins += 1;
      if (r.finish_position !== null && r.finish_position >= 1 && r.finish_position <= 3) {
        st.podiums += 1;
      }
      if (r.fastest_lap) st.fastestLaps += 1;
    }
    const stints = Array.from(stintMap.values()).sort(
      (a, b) => (a.races[0] ?? 0) - (b.races[0] ?? 0)
    );
    for (const st of stints) st.races.sort((a, b) => a - b);

    const isFullTime = (races: number): boolean =>
      !!info && info.nSessions > 0 && races >= 0.6 * info.nSessions;

    const totalRaces = stints.reduce((a, st) => a + st.races.length, 0);
    const totalPoints = stints.reduce((a, st) => a + st.points, 0);
    const totalWins = stints.reduce((a, st) => a + st.wins, 0);
    const totalPodiums = stints.reduce((a, st) => a + st.podiums, 0);
    const totalFl = stints.reduce((a, st) => a + st.fastestLaps, 0);

    const sl = slRows.find(
      (s) => s.year === c.year && s.championship_id === c.championship_id
    );

    const multi = stints.length > 1;
    const singleTeamName =
      stints.length === 1
        ? stints[0].teamName
        : (c.team_id ? teams.get(c.team_id) ?? "" : "");

    return {
      key,
      year: c.year,
      age:
        driver.date_of_birth && info?.firstRaceDate
          ? ageAt(driver.date_of_birth, info.firstRaceDate)
          : null,
      championshipId: c.championship_id,
      shortName: c.short_name,
      rookie: c.rookie,
      position: positionBySeason.get(key) ?? null,
      races: seasonResults.length > 0 ? totalRaces : null,
      points: seasonResults.length > 0 ? totalPoints : null,
      wins: seasonResults.length > 0 ? totalWins : null,
      podiums: seasonResults.length > 0 ? totalPodiums : null,
      fastestLaps: seasonResults.length > 0 ? totalFl : null,
      slPoints: sl ? Number(sl.sl_points ?? 0) : null,
      teamName: multi ? "" : singleTeamName,
      ft: stints.length === 1 ? isFullTime(totalRaces) : null,
      multiTeams: multi
        ? stints.map((st) => ({
            teamName: st.teamName,
            raceList: formatRaceList(st.races),
            races: st.races.length,
            points: st.points,
            wins: st.wins,
            podiums: st.podiums,
            fastestLaps: st.fastestLaps,
            ft: isFullTime(st.races.length),
          }))
        : null,
    };
  });

  // Standings-level rows: one per (championship, year) in external_standings.
  // No seasons or races behind them: the final position plus the Super
  // Licence award are the record. Team, points, wins and the FT/PT/R
  // badges do not apply; the position feeds the champion badges and the
  // titles stat exactly like a season-based championship.
  const extSl = (cid: string, yr: number): number | null => {
    const s = slRows.find((row) => row.year === yr && row.championship_id === cid);
    return s ? Number(s.sl_points ?? 0) : null;
  };
  const extRows: CareerRow[] = extStandings.map((e) => ({
    key: `${e.championship_id}:${e.year}`,
    year: e.year,
    age: null,
    championshipId: e.championship_id,
    shortName: extShortNames.get(e.championship_id) ?? e.championship_id,
    rookie: false,
    position: e.final_position,
    races: null,
    points: null,
    wins: null,
    podiums: null,
    fastestLaps: null,
    slPoints: extSl(e.championship_id, e.year),
    teamName: "—",
    ft: null,
    multiTeams: null,
  }));
  const extKeys = new Set(extRows.map((r) => r.key));
  // Season-based rows first within a year, then standings-level ones.
  const allRows: CareerRow[] = [...rows, ...extRows].sort(
    (a, b) =>
      a.year - b.year ||
      Number(extKeys.has(a.key)) - Number(extKeys.has(b.key)) ||
      a.championshipId.localeCompare(b.championshipId)
  );

  // Career totals across all championships
  const totals = {
    yearsOnRoad: new Set(allRows.map((r) => r.year)).size,
    racesOnRecord: results.filter((r) => r.status !== "dns").length,
    wins: results.filter((r) => r.finish_position === 1).length,
    podiums: results.filter(
      (r) => r.finish_position !== null && r.finish_position >= 1 && r.finish_position <= 3
    ).length,
    fastestLaps: results.filter((r) => r.fastest_lap).length,
    titles: allRows.filter((r) => r.position === 1).length,
  };

  // Super Licence: the rolling three-year FIA window (the two completed
  // seasons plus the current one) and the career total.
  const currentYear = new Date().getUTCFullYear();
  const windowFrom = currentYear - 2;
  // Counted window points: per calendar year, at most two championships
  // count (the two best results) — the same FIA approximation as the
  // v_superlicence views and the /rankings page, so the two can never
  // disagree.
  const slPerYear = new Map<number, number[]>();
  for (const s of slRows) {
    if (s.year >= windowFrom && s.year <= currentYear) {
      const pts = Number(s.sl_points ?? 0);
      const list = slPerYear.get(s.year);
      if (list) list.push(pts);
      else slPerYear.set(s.year, [pts]);
    }
  }
  let slWindowPts = 0;
  for (const list of slPerYear.values()) {
    slWindowPts += list.sort((a, b) => b - a).slice(0, 2).reduce((a, b) => a + b, 0);
  }
  // F1 free-practice bonus points inside the window: one point per FP1
  // session with 100+ km completed, capped at 10 per season, awarded on top
  // of the two best championships per year (FIA Appendix L). Same source
  // table as /rankings, so the two pages can never disagree.
  const fp1ByYear = new Map<number, number>();
  for (const b of bonusRows) {
    if (b.year >= windowFrom && b.year <= currentYear) {
      fp1ByYear.set(b.year, Math.min(10, (fp1ByYear.get(b.year) ?? 0) + Number(b.points ?? 0)));
    }
  }
  const slFp1Bonus = Array.from(fp1ByYear.values()).reduce((a, b) => a + b, 0);
  slWindowPts += slFp1Bonus;
  const slCareerPts = slRows.reduce((a, s) => a + Number(s.sl_points ?? 0), 0);

  // Hero colour: the driver's current (or most recent) academy.
  const primaryAcademy = memberships.find((m) => !m.left_on) ?? memberships[0] ?? null;
  const accent = primaryAcademy?.academy?.color ?? "#475569";

  // Title badges: one chip per championship won, most recent first.
  const champBadges = allRows
    .filter((r) => r.position === 1)
    .sort((a, b) => b.year - a.year)
    .map((r) => ({
      key: r.key,
      year: r.year,
      label: extShortNames.has(r.championshipId)
        ? r.shortName.toUpperCase()
        : (champNames[r.championshipId] ?? r.shortName).replace(/ Championship$/, "").toUpperCase(),
    }));

  // Initials for the avatar when there is no headshot.
  const initials =
    driver.full_name
      .split(/\s+/)
      .filter((w) => /^[A-Za-z]/.test(w))
      .map((w) => w[0])
      .join("")
      .slice(0, 2)
      .toUpperCase() || "·";

  const CARD2 = "#141d2e";
  const BORDER = "#1e293b";
  const MUTED = "#94a3b8";
  const TEXT = "var(--text)";
  const ORANGE = "#f97316";

  return (
    <main style={{ fontFamily: "system-ui, sans-serif" }}>
      {/* hero */}
      <div
        style={{
          background: `linear-gradient(180deg, ${accent}1f 0%, transparent 100%)`,
          borderBottom: `1px solid ${BORDER}`,
        }}
      >
        <div style={{ maxWidth: 1100, margin: "0 auto", padding: "36px 1rem 32px" }}>
          <div style={{ display: "flex", gap: 24, flexWrap: "wrap", alignItems: "center" }}>
            {driver.headshot_url ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={driver.headshot_url}
                alt=""
                width={104}
                height={104}
                style={{
                  borderRadius: 26,
                  objectFit: "cover",
                  border: `1px solid ${accent}55`,
                  flexShrink: 0,
                }}
              />
            ) : (
              <div
                style={{
                  width: 104,
                  height: 104,
                  borderRadius: 26,
                  background: `linear-gradient(140deg, ${accent}44, ${CARD2})`,
                  border: `1px solid ${accent}55`,
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  fontSize: 38,
                  fontWeight: 800,
                  color: accent,
                  flexShrink: 0,
                }}
              >
                {initials}
              </div>
            )}
            <div style={{ flex: 1, minWidth: 260 }}>
              <h1
                style={{
                  fontSize: 38,
                  fontWeight: 800,
                  letterSpacing: "-0.03em",
                  margin: 0,
                  color: TEXT,
                }}
              >
                {driver.full_name}{" "}
                {driver.nationality && (
                  <span style={{ fontSize: 30, marginLeft: 6 }}>{flagEmoji(driver.nationality)}</span>
                )}
              </h1>
              <p style={{ color: MUTED, margin: "10px 0 0", fontSize: 14 }}>
                Date of birth:{" "}
                {driver.date_of_birth
                  ? `${fmtDob(driver.date_of_birth)} (${calcAge(driver.date_of_birth)} years old)`
                  : "—"}
              </p>
              <p style={{ color: MUTED, margin: "4px 0 0", fontSize: 14 }}>
                Place of birth: {driver.place_of_birth ?? "—"}
              </p>

              {(champBadges.length > 0 || memberships.length > 0 || driver.f1_debut_year !== null) && (
                <div style={{ display: "flex", gap: 8, flexWrap: "wrap", marginTop: 14 }}>
                  {driver.f1_debut_year !== null && (
                    <span
                      style={{
                        fontSize: 11,
                        fontWeight: 700,
                        letterSpacing: "0.06em",
                        background: "#dc26261f",
                        color: "#dc2626",
                        border: "1px solid #dc262644",
                        borderRadius: 999,
                        padding: "4px 10px",
                      }}
                    >
                      {driver.f1_status === "active"
                        ? `🏁 FORMULA 1 · SINCE ${driver.f1_debut_year}`
                        : `🏁 F1 GRADUATE · DEBUT ${driver.f1_debut_year}`}
                    </span>
                  )}
                  {champBadges.map((b) => (
                    <span
                      key={`title-${b.key}`}
                      style={{
                        fontSize: 11,
                        fontWeight: 700,
                        letterSpacing: "0.06em",
                        background: "#f973161f",
                        color: ORANGE,
                        border: "1px solid #f9731644",
                        borderRadius: 999,
                        padding: "4px 10px",
                      }}
                    >
                      🏆 {b.label} {b.year} CHAMPION
                    </span>
                  ))}
                  {memberships.map((m) => {
                    const aColor = m.academy?.color ?? MUTED;
                    const label = m.academy?.short_name ?? m.academy?.name ?? "Academy";
                    const years = m.joined_on ? m.joined_on.slice(0, 4) : "";
                    const span = m.left_on
                      ? ` · ${years}–${m.left_on.slice(0, 4)}`
                      : years
                        ? ` · since ${years}`
                        : "";
                    return (
                      <span
                        key={m.academy_id}
                        style={{
                          fontSize: 11,
                          fontWeight: 700,
                          letterSpacing: "0.06em",
                          background: `${aColor}1f`,
                          color: aColor,
                          border: `1px solid ${aColor}44`,
                          borderRadius: 999,
                          padding: "4px 10px",
                        }}
                      >
                        {label}
                        {span}
                      </span>
                    );
                  })}
                </div>
              )}
            </div>
          </div>

          {driver.notes && (
            <p style={{ color: MUTED, margin: "16px 0 0", fontSize: 14, maxWidth: 720 }}>
              {driver.notes}
            </p>
          )}
        </div>
      </div>

      {/* tabs + content */}
      <div style={{ maxWidth: 1100, margin: "0 auto", padding: "20px 1rem 48px" }}>
        <ProfileTabs
          data={{
            rows: allRows,
            champNames,
            totals: {
              years: totals.yearsOnRoad,
              races: totals.racesOnRecord,
              wins: totals.wins,
              podiums: totals.podiums,
              fastestLaps: totals.fastestLaps,
              titles: totals.titles,
            },
            sl: {
              windowPts: slWindowPts,
              windowFrom,
              windowTo: currentYear,
              careerPts: slCareerPts,
              fp1Bonus: slFp1Bonus,
            },
          }}
        />
      </div>
    </main>
  );
}
