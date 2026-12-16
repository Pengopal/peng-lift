# PengLift

PengLift runs nine elevator dispatch models against the same passenger arrivals. The simulator is a client-side TypeScript app with a Three.js voxel scene and a software rendering fallback.

## Run locally

Use Node.js 24 or newer. Run `npm ci` and `npm run dev`. For an offline copy, run `npm run build` and open `dist/PengLift.html` directly in a browser. The build also creates a standard Vite site in `dist`.

Run `npm test` to check the simulation. After building, run `npm run test:ui` with Chrome installed to test both desktop and mobile layouts.

## Explore the simulation

- **Simulator** shows two strategies at a time. Drag to rotate. While zoomed in, drag vertically to pan between floors. The initial view starts 90 simulated seconds into the run. Restart to see the same run from the beginning.
- **Compare** shows six metrics. Move the pointer across the line chart to inspect historical samples for both towers. The rankings always show the current values for all nine strategies.
- **Algorithms** explains each model and its tradeoffs. The building tabs cover apartments, hotels, offices and malls, with source links and suggested pairings. Assigning either tower keeps the clock and traffic history intact.

Click any floor number or select **Call elevator** to choose a start and destination. The latest manual rider wears yellow. Each tower reports the assigned car, waiting time and ride time independently. Sending a new call changes which rider is highlighted and keeps earlier trips in the queue. A call resumes paused playback. For a quiet run, select **Manual calls** in the traffic menu first.

The traffic preset and settings apply to all nine models. Changing either starts a new run. The simulation advances in 100 ms steps. The clock speed controls how many steps run per second. The default configuration has eight floors, three cars, eight passengers per car and a mean arrival rate of 24 passengers per minute.

## Interpreting results

A seeded generator produces a common stream of requests. Cars finish a committed leg before choosing their next stop. The travel model uses a trapezoidal velocity profile. The nominal three-second stop extends until riders have stepped out and the boarding group has entered. Crowded queues show their front positions and the latest manual rider. Totals include everyone. Office occupants and pedestrians on the crosswalk are scenery.

Wait uses boarded riders. Ride time uses completed trips. A long queue can make averages look favorable because people still waiting are excluded. Check the waiting and served totals alongside the averages. Travel is measured in floors and does not estimate electricity consumption. Charts retain the latest 120 five-second samples, with cumulative averages since the start.

The dispatch rules are educational approximations with illustrative weights. They are unsuitable for predicting the performance of a specific commercial installation. For background on group scheduling and sectoring, see [Decision-Theoretic Group Elevator Scheduling](https://cdn.aaai.org/ICAPS/2003/ICAPS03-014.pdf) and [Analysis and comparison of the two sectoring approaches in elevator traffic systems](https://journals.sagepub.com/doi/10.1177/0143624419826869).
