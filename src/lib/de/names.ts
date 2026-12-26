// Names from OpenF1 and our own tables. The English value stays in the data, because URLs and look-ups use it.
const races: Record<string, string> = {
  Australian: "Australien",
  Austrian: "Österreich",
  Azerbaijan: "Aserbaidschan",
  Bahrain: "Bahrain",
  Barcelona: "Barcelona",
  Belgian: "Belgien",
  British: "Großbritannien",
  Canadian: "Kanada",
  Chinese: "China",
  Dutch: "Niederlande",
  Hungarian: "Ungarn",
  Italian: "Italien",
  Japanese: "Japan",
  "Mexico City": "Mexiko-Stadt",
  Qatar: "Katar",
  "Saudi Arabian": "Saudi-Arabien",
  Singapore: "Singapur",
  Spanish: "Spanien",
  "United States": "USA",
};
const unchanged = ["Abu Dhabi", "Emilia Romagna", "Las Vegas", "Miami", "Monaco", "São Paulo"];
const article: Record<string, string> = { Dutch: "der Niederlande", "United States": "der USA", "Emilia Romagna": "der Emilia-Romagna" };

export const names: Record<string, string> = {
  ...races,
  "Emilia Romagna": "Emilia-Romagna",
  ...Object.fromEntries([...Object.keys(races), ...unchanged].map((r) => [`${r} Grand Prix`, `Großer Preis von ${article[r] ?? races[r] ?? r}`])),

  // Countries and places
  Argentina: "Argentinien",
  Australia: "Australien",
  Brazil: "Brasilien",
  Canada: "Kanada",
  Finland: "Finnland",
  France: "Frankreich",
  Germany: "Deutschland",
  "Great Britain": "Großbritannien",
  Italy: "Italien",
  Mexico: "Mexiko",
  Netherlands: "Niederlande",
  "New Zealand": "Neuseeland",
  Spain: "Spanien",
  "Brackley, England": "Brackley, England",
  "Faenza, Italy": "Faenza, Italien",
  "Maranello, Italy": "Maranello, Italien",
  "Hinwil, Switzerland": "Hinwil, Schweiz",
  Jeddah: "Dschidda",

  // Sessions
  "Practice 1": "1. Training",
  "Practice 2": "2. Training",
  "Practice 3": "3. Training",
  "Day 1": "Tag 1",
  "Day 2": "Tag 2",
  "Day 3": "Tag 3",
  Practice: "Training",
  Qualifying: "Qualifying",
  "Sprint Qualifying": "Sprint-Qualifying",
  Race: "Rennen",
  Sprint: "Sprint",

  // Tyres
  soft: "weich",
  medium: "mittel",
  hard: "hart",
  intermediate: "Intermediate",
  wet: "Regen",
};
