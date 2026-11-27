## About Apex

Apex is a public, free dashboard for historical Formula 1 analytics at apex.abdulhabeeb.com. It shows race weekends from the 2023 season onward using public session data from OpenF1 (openf1.org). There is no account, no paid data and no live timing: data appears after a session, and the server refreshes its cache after each race weekend.

## Dashboard pages

- Overview: the selected season and Grand Prix at a glance, with the race classification.
- Race: results and classification of the selected session.
- Compare: two drivers head to head in the selected session.
- Telemetry: speed, throttle, brake and gear traces for two chosen drivers, loaded five minutes at a time and downsampled for the charts.
- Strategy: tyre stints and pit stops.
- Standings: drivers' and constructors' championship standings, from the snapshots OpenF1 provides.
- Drivers: the drivers of the season, with favourites saved in the visitor's browser.
- Circuit: the track layout.
- Weather: weather observations during the session.

Visitors pick the season, Grand Prix and session in the sidebar; the choice is kept in the page URL so it can be shared.

## How the data behaves

- Championship standings come from OpenF1's available snapshots. Missing snapshots stay empty rather than being estimated.
- Track maps are reconstructed from approximate OpenF1 car location coordinates; they are not surveyed circuit geometry.
- Weather and race-control views show source observations only.
- OpenF1's historical data can be incomplete or arrive late for some sessions.

## Who built it

Apex was built by Abdul Habeeb, a Data Science and AI master's student in Saarbrücken (abdulhabeeb.com). The source code is on GitHub.
