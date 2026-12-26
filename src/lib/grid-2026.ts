import type { Driver } from "@/api";
import { driverCode, headshotSources, slugify, useSources } from "@/lib/f1";

// Artwork in public/home covers the 2026 grid only: suits, liveries and chassis change every year.
// Other seasons use F1's own photos (see portraitSources and olderCar).
export const ARTWORK_YEAR = 2026;

export type Car = { team: string; image: string; chassis: string; colour: string; engine: string; base: string; /** The badge is too dark for dark mode, so it needs its white version there. */ darkLogo?: boolean };

// `team` matches OpenF1's team_name.
export const cars: Car[] = [
  { team: "McLaren", image: "mclaren", chassis: "MCL40", colour: "#F47600", engine: "Mercedes", base: "Woking, England" },
  { team: "Mercedes", image: "mercedes", chassis: "W17", colour: "#00D7B6", engine: "Mercedes", base: "Brackley, England", darkLogo: true },
  { team: "Red Bull Racing", image: "red-bull", chassis: "RB22", colour: "#4781D7", engine: "Red Bull Ford", base: "Milton Keynes, England" },
  { team: "Ferrari", image: "ferrari", chassis: "SF-26", colour: "#ED1131", engine: "Ferrari", base: "Maranello, Italy" },
  { team: "Williams", image: "williams", chassis: "FW48", colour: "#1868DB", engine: "Mercedes", base: "Grove, England", darkLogo: true },
  { team: "Racing Bulls", image: "racing-bulls", chassis: "VCARB 03", colour: "#6C98FF", engine: "Red Bull Ford", base: "Faenza, Italy", darkLogo: true },
  { team: "Aston Martin", image: "aston-martin", chassis: "AMR26", colour: "#229971", engine: "Honda", base: "Silverstone, England", darkLogo: true },
  { team: "Haas F1 Team", image: "haas", chassis: "VF-26", colour: "#9C9FA2", engine: "Ferrari", base: "Kannapolis, USA" },
  { team: "Audi", image: "audi", chassis: "R26", colour: "#F50537", engine: "Audi", base: "Hinwil, Switzerland", darkLogo: true },
  { team: "Alpine", image: "alpine", chassis: "A526", colour: "#00A1E8", engine: "Mercedes", base: "Enstone, England" },
  { team: "Cadillac", image: "cadillac", chassis: "MAC-26", colour: "#909090", engine: "Ferrari", base: "Fishers, USA", darkLogo: true },
];

// Portraits show the driver in this team's suit. OpenF1 leaves country_code empty, so nationality lives here too.
const portraits: Record<string, { team: string; country: string }> = {
  "alexander-albon": { team: "Williams", country: "Thailand" },
  "arvid-lindblad": { team: "Racing Bulls", country: "Great Britain" },
  "carlos-sainz": { team: "Williams", country: "Spain" },
  "charles-leclerc": { team: "Ferrari", country: "Monaco" },
  "fernando-alonso": { team: "Aston Martin", country: "Spain" },
  "franco-colapinto": { team: "Alpine", country: "Argentina" },
  "gabriel-bortoleto": { team: "Audi", country: "Brazil" },
  "george-russell": { team: "Mercedes", country: "Great Britain" },
  "isack-hadjar": { team: "Red Bull Racing", country: "France" },
  "kimi-antonelli": { team: "Mercedes", country: "Italy" },
  "lance-stroll": { team: "Aston Martin", country: "Canada" },
  "lando-norris": { team: "McLaren", country: "Great Britain" },
  "lewis-hamilton": { team: "Ferrari", country: "Great Britain" },
  "liam-lawson": { team: "Racing Bulls", country: "New Zealand" },
  "max-verstappen": { team: "Red Bull Racing", country: "Netherlands" },
  "nico-hulkenberg": { team: "Audi", country: "Germany" },
  "oliver-bearman": { team: "Haas F1 Team", country: "Great Britain" },
  "oscar-piastri": { team: "McLaren", country: "Australia" },
  "pierre-gasly": { team: "Alpine", country: "France" },
  "rafael-camara": { team: "Haas F1 Team", country: "Brazil" },
  "sergio-perez": { team: "Cadillac", country: "Mexico" },
  "valtteri-bottas": { team: "Cadillac", country: "Finland" },
};

// Chassis by season, keyed by OpenF1's team_name.
const olderChassis: Record<number, Record<string, string>> = {
  2023: { "Red Bull Racing": "RB19", Mercedes: "W14", Ferrari: "SF-23", McLaren: "MCL60", "Aston Martin": "AMR23", Alpine: "A523", Williams: "FW45", AlphaTauri: "AT04", "Alfa Romeo": "C43", "Haas F1 Team": "VF-23" },
  2024: { "Red Bull Racing": "RB20", Mercedes: "W15", Ferrari: "SF-24", McLaren: "MCL38", "Aston Martin": "AMR24", Alpine: "A524", Williams: "FW46", RB: "VCARB 01", "Kick Sauber": "C44", "Haas F1 Team": "VF-24" },
  2025: { "Red Bull Racing": "RB21", Mercedes: "W16", Ferrari: "SF-25", McLaren: "MCL39", "Aston Martin": "AMR25", Alpine: "A525", Williams: "FW47", "Racing Bulls": "VCARB 02", "Kick Sauber": "C45", "Haas F1 Team": "VF-25" },
};

const F1_IMAGES = "https://media.formula1.com/image/upload";

const FULL_LENGTH = "c_lfill,w_900";

// F1's folder name for a team.
function teamFolder(team: string, year: number) {
  if (year === 2024 && team === "Haas F1 Team") return "haas";
  return team.toLowerCase().replace(/[^a-z0-9]/g, "");
}

// Side-on photo of the team's car. 2023 lives in F1's older image library.
function olderCar(team: string | undefined, year: number) {
  if (!team || !olderChassis[year]?.[team]) return undefined;
  if (year === 2023) return `https://media.formula1.com/content/dam/fom-website/teams/2023/${slugify(team)}.png.transform/9col/image.png`;
  const folder = teamFolder(team, year);
  return `${F1_IMAGES}/c_lfill,w_1700/q_auto/common/f1/${year}/${folder}/${year}${folder}carright.webp`;
}

// F1 has no full-length 2023 photos, so that season borrows 2024's, under the names two teams took that year.
const renamed2024: Record<string, string> = { AlphaTauri: "RB", "Alfa Romeo": "Kick Sauber" };

function seasonPhoto(driver: Driver, year: number, crop: string) {
  const code = driverCode(driver);
  if (!code || !driver.team_name) return undefined;
  const season = Math.max(year, 2024);
  const folder = teamFolder(year === 2023 ? (renamed2024[driver.team_name] ?? driver.team_name) : driver.team_name, season);
  return `${F1_IMAGES}/${crop}/q_auto/common/f1/${season}/${folder}/${code}/${season}${folder}${code}right.webp`;
}

/** Best photo first: our cut-out, F1's full-length photo, then a head-and-shoulders one. */
export function portraitSources(driver: Driver | undefined, year: number) {
  if (!driver) return [];
  const own = artworkFor(driver, year).portrait;
  return own ? [own] : [seasonPhoto(driver, year, FULL_LENGTH), ...headshotSources(driver, year)].filter((s) => s !== undefined);
}

/** Small round or square photo. F1's profile photos always show the driver's latest suit, so older seasons use that year's. */
export function useFace(driver: Driver | undefined, year: number) {
  const own = artworkFor(driver, year).face;
  const dated = driver && year < ARTWORK_YEAR ? seasonPhoto(driver, year, "c_thumb,g_face,z_0.55,w_206,h_206") : undefined;
  return useSources([own, dated, ...headshotSources(driver, year, "2col")].filter((s) => s !== undefined));
}

export function usePortrait(driver: Driver | undefined, year: number) {
  const { src, onError } = useSources(portraitSources(driver, year));
  const kind = src?.startsWith("/home/") ? "" : src?.includes(FULL_LENGTH) ? "full" : "bust";
  return { src, onError, kind };
}

export function artworkFor(driver: Driver | undefined, year: number) {
  if (!driver) return {};
  const slug = slugify(driver.full_name);
  const person = portraits[slug];
  const car = year === ARTWORK_YEAR ? cars.find((c) => c.team === driver.team_name) : undefined;
  return {
    country: person?.country,
    portrait: year === ARTWORK_YEAR && person?.team === driver.team_name ? `/home/drivers/${slug}.webp` : undefined,
    face: year === ARTWORK_YEAR && person?.team === driver.team_name ? `/home/faces/${slug}.webp` : undefined,
    carSlug: car?.image,
    car: car ? `/home/cars/${car.image}.webp` : olderCar(driver.team_name, year),
    /** F1's photos are side-on, ours are three-quarter views: they need different framing. */
    sideOn: !car,
    chassis: car?.chassis ?? olderChassis[year]?.[driver.team_name ?? ""],
  };
}

// F1's flag set has no Argentina, so that one is ours.
export const flagUrl = (country: string) =>
  country === "Argentina"
    ? "/home/argentina-flag.svg"
    : `https://media.formula1.com/content/dam/fom-website/2018-redesign-assets/Flags%2016x9/${slugify(country)}-flag.png`;
