# Bournemouth Christmas Market crowd simulator

[Open the public simulator](https://bournemouth-winter-flow-26.matthewhutchings1.chatgpt.site) · [See five paired runs](samples/Exeter-Road-matched-runs.csv) · [Explore the weekly data](samples/Bournemouth-week.csv)

![An original render of the market arch and simulated pedestrians in the Square](samples/market.jpg)

What happens when the queue for a stall occupies part of a busy walkway? Explore the Square, Lower Gardens and the approach to Bournemouth Pier. Try Saturday at 17:00, choose **Exeter Road entrance** in **Flow** and select **Compare open and narrowed**. Adjust the trip mix in **Scenario** or replay any of the 91 starts in **Week**.

The code is open source under the [MIT licence](LICENSE). See [data and visual credits](DATA.md) for the separate map, terrain and third-party terms.

Open dist/index.html directly in a current WebGL 2 browser. The built page is self-contained. The interface switches to a 2D plan if WebGL is unavailable.

## Run and verify

Use a recent Node.js release with JSON module support, such as Node 22 or 24. From this directory run `npm ci`, then `npm run build`, then `npm test`. The build only writes dist/index.html. The optional command `node test.mjs sample.json` also saves raw test data.

## What the model represents

The example programme covers 14–20 December 2026, local UK time. All numbers of visitors, proportions, behaviour parameters and usable widths are assumptions. The model represents pedestrians on approach paths and outside attractions. It excludes indoor capacity, ice-rink activity, family cohesion, road vehicle movements, emergency behaviour and real-time route changes. It cannot establish safe capacities or predict actual footfall.

The timed sample starts visitors on routes using a seeded, weighted distribution. A local spatial grid supports interaction and overtaking. People yield, slow down, move sideways and can stop at attractions. Personal space relaxes after persistent gridlock. Queues at selected services advance in order. People who leave are replaced up to the target population. The default crowd changes with the day, time and programme.

Each weekly cell is measured over 30 simulated seconds after 10 seconds of settling. It reports the fraction of passing person-time below half the individual's grade-adjusted free speed. Stops and queues are excluded. Compare open and narrowed runs five pairs of samples for the same local minute using matching initial random seeds. The default illustrated test point at Exeter Road is 3.4 m wide, with a 55% obstruction leaving 1.53 m. All widths need checking on site.

## Files

- routes.js defines the metric route network, interpretation of the terrain grid, test points and widths.
- model.js implements demand, opening times, event effects, visitor types, steering, queues, stopping and measurements.
- compare.js and week.js run matched comparisons and hourly samples.
- scene.js, landmarks.js, people.js and map.js render the site, crowd, terrain and mini-map.
- main.js handles playback, navigation, tabs and export.
- geo.json contains transformed map geometry and 2 m terrain samples. Ground x is east and z is south from 50.721 N, 1.879 W. The grid is base64 little-endian signed int16 in tenths of a metre ODN from the north-west corner. The seafront surface has a local estimated deck correction.
- index.html and style.css contain the interface, source links, credits and limitations. build.mjs bundles the static site. The bundled HTML includes the Three.js licence.
- test.mjs checks routes, visitor states, slope data, reproducibility, matched samples and a full model week.

## Credits

Street data © [OpenStreetMap contributors](https://www.openstreetmap.org/copyright) under the Open Database Licence. The transformed street database is available in geo.json under the same terms. [Environment Agency 1 m digital terrain model](https://environment.data.gov.uk/dataset/13787b9a-26a4-4775-8523-806d13af58fc), Environment Agency copyright and/or database right 2022. All rights reserved. [Open Government Licence v3.0](https://www.nationalarchives.gov.uk/doc/open-government-licence/version/3/).

The organiser’s [gallery](https://www.christmasinbournemouth.co.uk/gallery), [performances](https://www.christmasinbournemouth.co.uk/carols-choirs), [snow](https://www.christmasinbournemouth.co.uk/snow-in-bournemouth), [characters](https://www.christmasinbournemouth.co.uk/christmas-characters) and planning records are linked from the model guide. The original 3D models are visual approximations.

