import { record, summary, type Film, type Scene } from './film.ts'
import { strategies, type Strategy } from './simulation.ts'
import { decimals } from './stage.ts'

// Where a step ends: a moment in seconds, or an event in the life of one of the lesson's riders.
export type Moment = number | ['call' | 'board' | 'arrive', number] | 'end'
export type Step = { text: string; until: Moment; decide?: number }
type Facts = {
  wait: (rider: number) => string
  score: (rider: number, car: number) => string
  term: (rider: number, car: number, term: number) => string
  mine: ReturnType<typeof summary>
  under: (id: Strategy) => ReturnType<typeof summary>
}
export type Lesson = {
  lead: string
  idea: string[]
  scene: Scene
  zones?: boolean
  // What the winning car's tag says when the rule has no score.
  pick?: string
  steps: (f: Facts) => Step[]
  rule: string
  terms: [string, string][]
  worked?: number
  pros: string[]
  cons: string[]
  limits: string[]
  best: string
  worst: string
  finding: string
  rivals: [Strategy, string][]
}

const zoneScene: Scene = {
  cars: [{ floor: 1 }, { floor: 4 }, { floor: 7 }],
  calls: [
    { at: 1, from: 2, to: 0 },
    { at: 6.5, from: 3, to: 0 },
    { at: 9, from: 1, to: 0 },
  ],
}

export const lessons: Record<Strategy, Lesson> = {
  nearest: {
    lead: 'Measure how far each car is from the caller. Send the closest one.',
    idea: [
      'This is the rule most people would guess. When someone calls, the controller compares one number per car: the distance between the car and the caller right now.',
      'It never asks where the car is heading or how many stops it still has to make. That makes it easy to build and easy to fool.',
    ],
    scene: {
      cars: [{ floor: 2, inside: [7, 6] }, { floor: 0 }, { floor: 7 }],
      calls: [{ at: 2.5, from: 3, to: 0 }],
    },
    steps: (f) => [
      {
        text: 'Car 1 is taking two riders up to floors 7 and 8. Cars 2 and 3 are empty and idle.',
        until: ['call', 0],
      },
      {
        text: `Someone on floor 4 wants to go down. Car 1 is ${f.score(0, 0)} floors away, Car 2 is ${f.score(0, 1)} and Car 3 is ${f.score(0, 2)}. The smallest number wins, so Car 1 gets the call.`,
        until: ['call', 0],
        decide: 0,
      },
      {
        text: 'But Car 1 is moving away. It has to finish both drop-offs before it can turn around, while two idle cars do nothing.',
        until: ['board', 0],
      },
      {
        text: `The rider boards after ${f.wait(0)}. Estimated Arrival sends the idle Car 2 instead, and the same rider waits ${f.under('eta').wait.toFixed(1)} s.`,
        until: 'end',
      },
    ],
    rule: 'score = floors away + 0.001 × riders',
    terms: [
      ['Floors away', 'Distance from the car to the caller, in either direction.'],
      ['Riders', 'People on board or already assigned. The weight is so small that it only breaks ties.'],
    ],
    worked: 0,
    pros: [
      'Very little to calculate: one subtraction per car.',
      'Easy to predict and to check by hand.',
      'Keeps car travel low, because cars pick up what is close.',
    ],
    cons: [
      'Ignores direction, so it can choose a car that is moving away.',
      'Ignores planned stops. A close, busy car can arrive last.',
      'Calls pile onto whichever car is near the crowd, while others stand idle.',
    ],
    limits: [
      'Needs only the position of each car, so it works with ordinary up and down buttons.',
      'Doesn’t check whether the car has room.',
      'The choice is final. The call isn’t passed on if the car gets delayed.',
    ],
    best: 'Quiet buildings where most cars are idle. The nearest idle car really is the quickest one.',
    worst: 'Morning rush. Everyone calls from the lobby, so whichever car is there collects the queue.',
    finding:
      'Travel stays among the lowest of the nine, but the waits are among the longest in every pattern.',
    rivals: [
      ['eta', 'Asks when a car will arrive, not how close it is. It counts the stops on the way.'],
      ['collective', 'Also starts from distance, but adds a penalty for cars heading the wrong way.'],
    ],
  },
  round: {
    lead: 'Deal calls to the cars in turn, like cards: Car 1, Car 2, Car 3, then Car 1 again.',
    idea: [
      'Round Robin ignores the building completely. It remembers whose turn it is and nothing else.',
      'Computers often share work this way when every worker is the same. Elevators aren’t: each one is on a different floor, so whose turn it is says nothing about who can help.',
    ],
    scene: {
      cars: [{ floor: 0 }, { floor: 4 }, { floor: 7 }],
      calls: [
        { at: 1, from: 0, to: 5 },
        { at: 6, from: 0, to: 3 },
        { at: 9, from: 0, to: 6 },
      ],
    },
    pick: 'Its turn',
    steps: (f) => [
      {
        text: 'The first call comes from the lobby. It is Car 1’s turn, and Car 1 is already there. That is luck, not planning.',
        until: ['call', 0],
        decide: 0,
      },
      {
        text: 'A second lobby call. Car 1 is still at the lobby, but the turn has passed to Car 2, up on floor 5.',
        until: ['call', 1],
        decide: 1,
      },
      {
        text: 'The third call goes to Car 3, the farthest car of all, because it is next.',
        until: ['call', 2],
        decide: 2,
      },
      {
        text: `Each rider gets a separate car. The third one waits ${f.wait(2)} for Car 3 to come down from floor 8.`,
        until: ['board', 2],
      },
      {
        text: `The three cars travel ${f.mine.distance.toFixed(0)} floors in total. Nearest Car serves the same riders with one car and ${f.under('nearest').distance.toFixed(0)} floors.`,
        until: 'end',
      },
    ],
    rule: 'car = call number mod number of cars',
    terms: [
      ['Call number', 'Goes up by one with every call in the building.'],
      ['mod', 'The remainder after dividing. With three cars, calls 1, 4 and 7 all go to the same car.'],
    ],
    pros: [
      'The simplest rule here: one counter, no sensors.',
      'Every car gets the same number of calls.',
      'Can’t pile a whole crowd onto one car.',
    ],
    cons: [
      'Sends far cars past near ones.',
      'Equal calls don’t mean equal work. One trip can be one floor and the next can be the whole building.',
      'Riders share a car only by chance.',
    ],
    limits: [
      'Uses no information about position, direction or load.',
      'Can’t react to a slow, full or badly placed car.',
      'A car that is out of service must leave the rotation, or its calls are lost.',
    ],
    best: 'Steady traffic with all cars busy, where spreading the load matters more than distance.',
    worst: 'Light traffic. An idle car next to the caller is skipped because it isn’t its turn.',
    finding:
      'It has shorter waits than Nearest Car in all four patterns, because it can’t pile everyone onto one car.',
    rivals: [
      ['nearest', 'The opposite trade: it looks only at distance and never shares the work.'],
      ['fcfs', 'Also ignores position, but waits for a free car and never lets riders share.'],
    ],
  },
  fcfs: {
    lead: 'Keep one line of calls. The next free car takes the oldest one and finishes that trip before anything else.',
    idea: [
      'It sounds like the fairest rule possible: whoever calls first is picked up first. It is how a taxi rank works.',
      'An elevator isn’t a taxi, though. It passes other people who want to go the same way, and this rule makes it drive straight past them.',
    ],
    scene: {
      cars: [{ floor: 0 }, { floor: 5 }],
      calls: [
        { at: 1, from: 0, to: 7 },
        { at: 1.5, from: 0, to: 7 },
        { at: 3, from: 0, to: 7 },
        { at: 4, from: 0, to: 6 },
      ],
    },
    pick: 'Free',
    steps: (f) => [
      {
        text: 'Two cars are free. The first rider in the lobby gets Car 1.',
        until: ['call', 0],
        decide: 0,
      },
      {
        text: 'The second rider is going to the same floor from the same place. Car 1 is taken, so Car 2 comes down from floor 6.',
        until: ['call', 1],
        decide: 1,
      },
      {
        text: 'Two more riders arrive, also going up. Both cars have plenty of room, but this rule never shares a trip. They wait in line.',
        until: ['arrive', 0],
      },
      {
        text: `Car 1 has carried one person to floor 8. Now it returns empty for the third rider, who waits ${f.wait(2)}.`,
        until: ['board', 2],
      },
      {
        text: `The average wait is ${f.mine.wait.toFixed(1)} s over ${f.mine.distance.toFixed(0)} floors of travel. Collective Control takes all four together: ${f.under('collective').wait.toFixed(1)} s and ${f.under('collective').distance.toFixed(0)} floors.`,
        until: 'end',
      },
    ],
    rule: 'when a car is empty and free: take the oldest call',
    terms: [
      ['Oldest call', 'Calls are kept in the order they arrived. Nothing can jump the line.'],
      ['Free car', 'If several cars are free, the lowest-numbered one goes, wherever it is.'],
    ],
    pros: [
      'The order is fair: nobody who called later is given a car sooner.',
      'Rides are the shortest of all nine, because the car never stops for anyone else.',
      'Simple to explain and to reason about.',
    ],
    cons: [
      'A car built for eight carries one.',
      'Most trips are followed by an empty one back to the next caller.',
      'Once calls arrive faster than single trips can finish, the line keeps growing.',
    ],
    limits: [
      'Each car handles one rider at a time, so its capacity makes no difference.',
      'More demand can only be met with more cars or faster ones.',
      'This is the strict version, kept as a baseline. Ordinary passenger elevators share trips.',
    ],
    best: 'Private trips with very light demand, such as a service elevator that must not stop on the way.',
    worst: 'Any crowd. In the tests below, the line doesn’t clear until people stop arriving.',
    finding: 'The shortest rides and by far the longest waits. A short ride alone doesn’t mean good service.',
    rivals: [
      ['collective', 'Gives up strict order and collects everyone going the same way.'],
      ['round', 'Also ignores position, but riders assigned to the same car can share it.'],
    ],
  },
  collective: {
    lead: 'Keep going one way, collecting everyone who is headed that way. Turn around only when nobody is left ahead.',
    idea: [
      'This is the classic elevator behavior, and the reason for separate up and down buttons. A car on its way up stops for up calls and leaves the down calls for later.',
      'Computer science borrowed the idea. Hard drives used the same sweep to visit data in order, and it is still called the elevator algorithm.',
    ],
    scene: {
      cars: [{ floor: 0, inside: [2, 6] }, { floor: 7 }],
      calls: [
        { at: 2.5, from: 3, to: 6 },
        { at: 5, from: 4, to: 0 },
      ],
    },
    steps: (f) => [
      {
        text: 'Car 1 is going up with riders for floors 3 and 7. Car 2 is idle at the top.',
        until: ['call', 0],
      },
      {
        text: `Someone on floor 4 wants to go up. Car 1 is below them and already going that way, so it pays no penalty: ${f.score(0, 0)} against ${f.score(0, 1)} for Car 2.`,
        until: ['call', 0],
        decide: 0,
      },
      {
        text: `Now floor 5 wants to go down. Car 1 is closer and will pass that floor, but in the wrong direction, so it gets ${f.term(1, 0, 1)} extra points. Car 2 wins.`,
        until: ['call', 1],
        decide: 1,
      },
      {
        text: 'Car 1 picks up its rider on the way. Car 2 comes down for the other one. Nobody is carried in the wrong direction.',
        until: ['arrive', 0],
      },
      {
        text: `The two riders wait ${f.mine.wait.toFixed(1)} s on average. Nearest Car makes them wait ${f.under('nearest').wait.toFixed(1)} s.`,
        until: 'end',
      },
    ],
    rule: 'score = floors away + wrong-way penalty + 0.7 × riders',
    terms: [
      ['Floors away', 'Distance from the car to the caller.'],
      [
        'Wrong way',
        'The number of floors in the building, added when a moving car has passed the caller or is going the other way.',
      ],
      ['Riders', '0.7 for each person on board or assigned, so busy cars get fewer new calls.'],
    ],
    worked: 1,
    pros: [
      'Groups riders naturally, so one trip serves many people.',
      'Nobody on board is carried away from their floor.',
      'Needs only two buttons per floor, which everyone already understands.',
    ],
    cons: [
      'A call against the flow can wait for the car to come back.',
      'Doesn’t count the stops ahead, so a busy car can look better than it is.',
      'Long routes with many stops make rides slower.',
    ],
    limits: [
      'Knows your direction, but not your floor until you are inside.',
      'A real button lights once, so one caller looks the same as ten.',
      'In PengLift, all nine methods drive their cars in this sweep. The rule on each page only decides which car gets the call.',
    ],
    best: 'Everyday buildings with mixed traffic, such as apartments, hotels and small offices.',
    worst: 'Heavy traffic in both directions, where every sweep makes many stops.',
    finding: 'Never the fastest and never near the bottom. That steadiness makes it a good starting point.',
    rivals: [
      ['eta', 'Replaces the simple wrong-way penalty with a forecast in seconds.'],
      ['nearest', 'The same distance check without any sense of direction.'],
    ],
  },
  eta: {
    lead: 'Play each car’s route forward in time. Send the one that will reach the caller soonest.',
    idea: [
      'Distance is a poor clue when cars have stops to make. This method works like a map app: it adds up the travel and the stops, then compares arrival times.',
      'It is a building block, too. Destination Dispatch, Dynamic Zoning and Energy Aware all start from this same forecast here.',
    ],
    scene: {
      cars: [{ floor: 1, inside: [2, 3, 7] }, { floor: 7 }, { floor: 0, inside: [6] }],
      calls: [{ at: 2, from: 4, to: 0 }],
    },
    steps: (f) => [
      {
        text: 'Car 1 has riders for floors 3, 4 and 8. Car 3 is on its way to floor 7. Car 2 is idle at the top.',
        until: ['call', 0],
      },
      {
        text: `Floor 5 calls to go down. The forecasts: Car 1 would need ${f.term(0, 0, 0)} s, because it stops three times and then comes back. Car 3 needs ${f.term(0, 2, 0)} s. Car 2 needs only ${f.term(0, 1, 0)} s.`,
        until: ['call', 0],
        decide: 0,
      },
      {
        text: 'Car 2 isn’t the closest car, but it has nothing else to do. It comes straight down.',
        until: ['board', 0],
      },
      {
        text: `The rider boards after ${f.wait(0)}, including the time to walk in. Nearest Car picks Car 1, and the wait is ${f.under('nearest').wait.toFixed(1)} s.`,
        until: 'end',
      },
    ],
    rule: 'score = predicted seconds to pickup + 0.8 × riders',
    terms: [
      [
        'Pickup time',
        'Finishing the current run, then 1.3 s plus 1.55 s per floor for each run, and 3 s for each stop.',
      ],
      ['Riders', '0.8 for each person on board or assigned, to leave some slack in busy cars.'],
    ],
    worked: 0,
    pros: [
      'Compares what riders actually feel: time.',
      'Handles direction, stops and full cars in one number.',
      'Works with ordinary up and down buttons.',
    ],
    cons: [
      'The forecast is only right at that moment. Later calls add stops.',
      'Looks after the new caller, but not the people whom the extra stop delays.',
      'More to calculate, and harder to explain when a choice looks odd.',
    ],
    limits: [
      'Needs each car’s position, speed, planned stops and door times.',
      'Can’t count the floors that waiting riders will choose, because they haven’t pressed a button yet.',
      'PengLift never moves a call to another car once it is assigned, even if the forecast changes.',
    ],
    best: 'Mixed and interfloor traffic, where cars are scattered and have different amounts to do.',
    worst:
      'Morning rush. Every car returns to the same lobby, and knowing who arrives first doesn’t reduce the stops upstairs.',
    finding:
      'Second only to Destination Dispatch in mixed, evening and interfloor traffic, but midfield in the morning rush.',
    rivals: [
      ['nearest', 'The same question asked with a ruler instead of a clock.'],
      ['destination', 'Adds the missing piece: where the riders are going.'],
    ],
  },
  zone: {
    lead: 'Split the building into bands of floors. Give each car one band and keep it there.',
    idea: [
      'Instead of choosing a car for each call, the choice is made once, in advance. Every floor above the lobby belongs to one car.',
      'In a morning rush, that turns long trips with many stops into short lists of neighboring floors. The price is that a car never helps outside its own band.',
    ],
    scene: zoneScene,
    zones: true,
    steps: (f) => [
      {
        text: 'Floors 2 to 4 belong to Car 1, floors 5 and 6 to Car 2, floors 7 and 8 to Car 3. Floor 3 calls, so Car 1 goes.',
        until: ['call', 0],
        decide: 0,
      },
      {
        text: 'Now floor 4 calls while Car 1 is busy. Car 2 is idle one floor above, but floor 4 isn’t in its zone. Car 1 gets the call.',
        until: ['call', 1],
        decide: 1,
      },
      {
        text: 'Floor 2 is in the same zone too. Car 1 now has all the work.',
        until: ['call', 2],
        decide: 2,
      },
      {
        text: `Car 1 takes the first rider down, then comes back for the others. The last one waits ${f.wait(2)} while Cars 2 and 3 never move.`,
        until: ['board', 2],
      },
      {
        text: `The average wait is ${f.mine.wait.toFixed(1)} s. Dynamic Zoning lets Car 2 help, and it drops to ${f.under('adaptive').wait.toFixed(1)} s.`,
        until: 'end',
      },
    ],
    rule: 'car = the one whose zone holds the floor',
    terms: [
      ['Zone', 'The floors above the lobby, divided as evenly as possible between the cars.'],
      ['Floor', 'The pickup floor. For lobby riders, the floor they are going to.'],
    ],
    worked: 1,
    pros: [
      'Fewer stops per trip in a morning rush, so cars get back to the lobby sooner.',
      'Predictable: riders can learn which car serves their floor.',
      'Very little to calculate once the zones are set.',
    ],
    cons: [
      'One busy zone overloads its car while the others stand idle.',
      'No help between zones, even from the floor next door.',
      'Trips from zone to zone suit it badly, because only the starting floor counts.',
    ],
    limits: [
      'Lobby riders must be sent to the right car, with signs or a destination keypad.',
      'Zones need planning. An equal number of floors doesn’t mean an equal number of people.',
      'If a car is out of service, its zone must be handed to another one.',
    ],
    best: 'Morning rush in an office. Everyone starts at the lobby and each car has a short list of floors.',
    worst: 'Interfloor traffic, where demand moves around and the fixed split can’t follow it.',
    finding:
      'The shortest wait of all nine in the morning rush, and next to last between floors. Same rule, different traffic.',
    rivals: [
      ['adaptive', 'Keeps the zones, but lets a neighbor step in when it would be much quicker.'],
      ['destination', 'Groups riders by floor as well, but decides again for every rider.'],
    ],
  },
  destination: {
    lead: 'Ask riders for their floor before they board. Put people going to the same place in the same car.',
    idea: [
      'With ordinary buttons, the controller learns your floor only once you are inside, which is too late to group people. Here you enter it on a keypad at the landing, and the screen tells you which car to take.',
      'Knowing every destination lets the controller avoid stops before they happen.',
    ],
    scene: {
      cars: [{ floor: 0 }, { floor: 0 }, { floor: 6 }],
      calls: [
        { at: 1, from: 0, to: 7 },
        { at: 2, from: 0, to: 7 },
        { at: 3, from: 0, to: 7 },
        { at: 4, from: 0, to: 2 },
        { at: 5, from: 0, to: 7 },
        { at: 6, from: 0, to: 2 },
      ],
    },
    steps: (f) => [
      {
        text: 'The first rider enters 8. Cars 1 and 2 are both at the lobby with the same score, so the lower number goes first: Car 1.',
        until: ['call', 0],
        decide: 0,
      },
      {
        text: `Another rider for floor 8. Car 1 already stops there and is already picking up here, so its score falls to ${f.score(1, 0)}. They share.`,
        until: ['call', 1],
        decide: 1,
      },
      {
        text: `The fourth rider enters 3. In Car 1 that means a new stop and a fuller car: ${f.score(3, 0)}. Car 2 scores ${f.score(3, 1)} and takes it.`,
        until: ['call', 3],
        decide: 3,
      },
      {
        text: 'The last rider also enters 3 and joins Car 2. Everyone is sorted before the cars leave.',
        until: ['call', 5],
        decide: 5,
      },
      {
        text: `Car 1 goes straight to 8 and Car 2 straight to 3. That takes ${f.mine.distance.toFixed(0)} floors of travel. Estimated Arrival splits the group and needs ${f.under('eta').distance.toFixed(0)}.`,
        until: 'end',
      },
    ],
    rule: 'score = predicted seconds + new stop − shared pickup + 1.6 × riders + full-car penalty',
    terms: [
      ['Pickup time', 'The same forecast that Estimated Arrival uses.'],
      [
        'New stop',
        '2.4 for each floor between your destination and the car’s closest planned one, up to 4 floors. An empty car counts as 4.',
      ],
      [
        'Shared pickup',
        '5 points off if the car is already stopping on your floor for someone going the same way.',
      ],
      ['Riders', '1.6 for each person on board or assigned.'],
      ['Full car', '12 points if the car already has as many riders as it can hold.'],
    ],
    worked: 3,
    pros: [
      'Fewer stops, because people for the same floor travel together.',
      'Knows how many people are waiting and where they are going.',
      'Handles crowds well by splitting a lobby queue into sensible groups.',
    ],
    cons: [
      'You may be sent to a later car while another one leaves in front of you.',
      'Visitors have to learn it, because the floor is chosen outside the car.',
      'Changing your mind once you are inside is difficult.',
    ],
    limits: [
      'Needs a keypad or screen at the landings, plus clear signs on each car.',
      'Everyone must register. A group that enters its floor once looks like one person.',
      'The weights are a balance: more grouping means longer waits for some riders.',
    ],
    best: 'Tall offices with crowds in the lobby and many people going to the same floors.',
    worst:
      'Small or quiet buildings. With few riders there is nobody to group, so the keypad adds effort for little gain.',
    finding:
      'The shortest wait in three of the four patterns, and second to Static Zoning in the morning rush.',
    rivals: [
      ['eta', 'The same forecast without knowing destinations, so it can’t group riders.'],
      ['zone', 'Groups floors in advance instead of grouping riders as they arrive.'],
    ],
  },
  adaptive: {
    lead: 'Give each car a home zone, but let a neighbor help when it would be much quicker.',
    idea: [
      'Static zones waste idle cars. This version keeps the zones as a preference: a car from another zone can take the call, but it has to win by a clear margin.',
      'The margin is 7 seconds for each zone it crosses. Small advantages are ignored, so cars don’t wander off for nothing.',
    ],
    scene: zoneScene,
    zones: true,
    steps: (f) => [
      {
        text: `These are the same calls as on the Static Zoning page. Floor 3 is in Car 1’s zone and Car 1 is close, so it wins with ${f.score(0, 0)}.`,
        until: ['call', 0],
        decide: 0,
      },
      {
        text: `Floor 4 calls while Car 1 is busy, so it would need ${f.term(1, 0, 0)} s. Car 2 needs ${f.term(1, 1, 0)} s, plus 7 for crossing one zone. That still wins, so Car 2 steps in.`,
        until: ['call', 1],
        decide: 1,
      },
      {
        text: `Floor 2 calls. Car 2 is quicker by about a second (${f.term(2, 1, 0)} s against ${f.term(2, 0, 0)} s), but that isn’t enough to cross a zone. The call stays with Car 1.`,
        until: ['call', 2],
        decide: 2,
      },
      {
        text: `Both cars share the work. The average wait is ${f.mine.wait.toFixed(1)} s, compared with ${f.under('zone').wait.toFixed(1)} s under Static Zoning.`,
        until: 'end',
      },
    ],
    rule: 'score = predicted seconds to pickup + 7 × zones away',
    terms: [
      ['Pickup time', 'The same forecast that Estimated Arrival uses.'],
      [
        'Zones away',
        '7 for each zone between the car’s home and the caller’s floor. Lobby riders count by destination.',
      ],
    ],
    worked: 1,
    pros: [
      'Keeps much of the benefit of zoning in a morning rush.',
      'Idle neighbors absorb a sudden burst of calls.',
      'One number, the penalty, moves it between strict zones and free choice.',
    ],
    cons: [
      'The penalty must be tuned. Too high wastes idle cars, too low loses the zones.',
      'Sometimes holds back a quicker car because it is from the wrong zone.',
      'Harder for riders to predict than fixed zones.',
    ],
    limits: [
      'Needs everything Estimated Arrival needs, plus a zone map.',
      'The zone edges stay fixed here. Real dynamic sectors can move them as the cars move.',
      'Lobby riders still have to be told which car to take.',
    ],
    best: 'Offices that switch between a morning rush and mixed traffic during the day.',
    worst: 'Evening rush. Calls come from every floor, and the penalty holds back cars that could help.',
    finding:
      'Third in the morning rush and fourth in mixed traffic, but near the bottom when everyone is leaving.',
    rivals: [
      ['zone', 'The same zones with no exceptions.'],
      ['eta', 'The same forecast with no zones, so the quickest car goes.'],
    ],
  },
  eco: {
    lead: 'Accept a slightly longer wait if it saves a trip. Prefer cars that are close or already stopping there.',
    idea: [
      'The quickest car isn’t always the thriftiest. If a car is about to stop on your floor anyway, waiting a few seconds for it can save another car the whole journey.',
      'This method still forecasts the pickup, then makes distance expensive and gives a discount for sharing a stop.',
    ],
    scene: {
      cars: [{ floor: 0, inside: [5] }, { floor: 7 }, { floor: 3 }],
      calls: [{ at: 2.5, from: 5, to: 0 }],
    },
    steps: (f) => [
      {
        text: 'Car 1 is bringing a rider up to floor 6. Cars 2 and 3 are idle, on floors 8 and 4.',
        until: ['call', 0],
      },
      {
        text: `Someone on floor 6 wants to go down. Cars 2 and 3 are quicker at ${f.term(0, 1, 0)} s, against ${f.term(0, 0, 0)} s for Car 1. But Car 1 is stopping there anyway and gets 10 points off: ${f.score(0, 0)} beats ${f.score(0, 1)}.`,
        until: ['call', 0],
        decide: 0,
      },
      {
        text: 'Car 1 drops its rider and takes the new one from the same stop. The other two cars never start their motors.',
        until: ['board', 0],
      },
      {
        text: `The rider waits ${f.wait(0)} instead of ${f.under('eta').wait.toFixed(1)} s, and the cars travel ${f.mine.distance.toFixed(0)} floors instead of ${f.under('eta').distance.toFixed(0)}. That is the trade.`,
        until: 'end',
      },
    ],
    rule: 'score = predicted seconds + 3 × floors away − 10 if the stop is already planned',
    terms: [
      ['Pickup time', 'The same forecast that Estimated Arrival uses.'],
      ['Extra travel', '3 for each floor between the car and the caller.'],
      [
        'Planned stop',
        '10 points off if someone gets out there, or is being picked up there in the same direction.',
      ],
    ],
    worked: 0,
    pros: [
      'Avoids moving a second car when one is already on its way.',
      'Combines a pickup and a drop-off in one stop.',
      'Costs riders little when traffic is mixed.',
    ],
    cons: [
      'Some riders wait longer so that the cars travel less.',
      'In a rush it sends riders to the car that is already loading.',
      'The savings shrink when every car has to run anyway.',
    ],
    limits: [
      'Counts floors, not electricity. Load, counterweights and braking matter in real buildings.',
      'Ignores how full a car is, except through the pickup forecast.',
      'The weights are a choice about how many seconds a floor of travel is worth.',
    ],
    best: 'Nights, weekends and other quiet hours, when a few extra seconds bother nobody.',
    worst: 'Morning rush. The discount for sharing keeps sending riders to the same crowded car.',
    finding:
      'The least travel in mixed traffic with nearly the shortest wait, but next to last in the morning rush.',
    rivals: [
      ['eta', 'The same forecast, but only time and load count.'],
      ['nearest', 'Also keeps travel low, but without checking how long the pickup takes.'],
    ],
  },
}

export const slug = (id: Strategy) =>
  strategies
    .find((s) => s.id === id)!
    .name.toLowerCase()
    .replace(/[^a-z]+/g, '-')

export function when(film: Film, moment: Moment) {
  if (moment === 'end') return (film.frames.length - 1) / 10
  if (typeof moment === 'number') return moment
  const trip = film.trips.filter((t) => !t.extra)[moment[1]]
  return { call: trip.time, board: trip.boarded!, arrive: trip.served! }[moment[0]]
}

type Ready = { film: Film; steps: Step[]; under: Facts['under'] }
const ready = new Map<Strategy, Ready>()
// Films the lesson's scene once and fills its captions with the numbers the engine produced.
export function prepare(id: Strategy): Ready {
  const known = ready.get(id)
  if (known) return known
  const lesson = lessons[id]
  const film = record(id, lesson.scene)
  const trips = film.trips.filter((t) => !t.extra)
  const under = (other: Strategy) => summary(record(other, lesson.scene))
  const steps = lesson.steps({
    wait: (i) => (trips[i].boarded! - trips[i].time).toFixed(1) + ' s',
    score: (i, car) => decimals(trips[i].scores[car].total),
    term: (i, car, k) => decimals(trips[i].scores[car].terms[k].value),
    mine: summary(film),
    under,
  })
  const result = { film, steps, under }
  ready.set(id, result)
  return result
}
// Just after the first call, when the overview pictures have something to show.
export const previewStart = (id: Strategy) => prepare(id).film.trips.find((t) => !t.extra)!.time + 1.5
