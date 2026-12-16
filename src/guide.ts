import { strategies, type Strategy } from './simulation'

const sources = {
  cibse: ['CIBSE Guide D · 2020, ch. 2, 3 & 5', 'https://studylib.net/doc/28380362/cibse-guide-d--2020-'],
  sorsa: [
    'Sorsa et al. · §5, 2005',
    'https://global.ctbuh.org/resources/papers/download/1050-elevator-selection-with-destination-control-system.pdf#page=12',
  ],
  caba: [
    'CABA · Group controls, §2',
    'https://www.ashb.com/wp-content/uploads/2020/01/IBC-White-Paper-Elevator3-Final.pdf#page=6',
  ],
  office: ['Siikonen & So · 2026', 'https://doi.org/10.1177/01436244261469054'],
  dubai: [
    'Dubai Building Code · Table D.40',
    'https://www.dm.gov.ae/municipality-business/planning-and-construction/dubai-building-code-2/',
  ],
  mce: [
    'MCE iMonitor · p. 91',
    'https://acim.nidec.com/elevators/-/media/Project/Nidec/NidecElevator/MCE/MCE-Manuals/iMonitor-User-Guide-C5.pdf#page=91',
  ],
  energy: [
    'KONE · Energy Management',
    'https://www.kone.com/en-ph/advanced-people-flow-solutions/kone-destination.html',
  ],
  zones: ['Sectoring study · 2019', 'https://doi.org/10.1177/0143624419826869'],
}
type Source = keyof typeof sources
function citation(key: Source) {
  const [title, url] = sources[key]
  return `<a href="${url}" target="_blank" rel="noopener noreferrer">${title} ↗</a>`
}
const buildings = [
  {
    label: 'Apartments',
    name: 'Collective control',
    use: 'Most trips start or end at the lobby. A classic residential variant puts just one button on upper floors, assuming callers want to go down. Two buttons work better when neighbors travel between floors.',
    value: '4–5%',
    fact: 'of residents rode within five minutes at peak demand. In the Hong Kong example, the busiest rush was downstairs as people left home.',
    refs: ['caba', 'sorsa'],
    pair: ['collective', 'nearest'],
  },
  {
    label: 'Hotels',
    name: 'Conventional group control',
    use: 'A guest can press up or down without learning a new keypad. Dubai’s design guide favors conventional controls for hotels. A rooftop restaurant adds an uphill breakfast rush to the usual lobby traffic.',
    value: '~12%',
    fact: 'of full occupancy in five minutes was the peak at a Hilton in Egypt with a restaurant at the top. Guests traveled both ways around breakfast.',
    refs: ['dubai', 'sorsa'],
    pair: ['collective', 'eta'],
  },
  {
    label: 'Offices',
    name: 'Destination dispatch',
    use: 'Increasingly common in new high-rises, especially where morning arrivals crowd the lobby. A keypad can group colleagues headed to the same floors. At lunch, traffic goes in both directions.',
    value: '20–40%',
    fact: 'more traffic at lunch than at the morning peak is possible in offices, according to a KONE planning study. Try comparing wait time with ride time.',
    refs: ['office', 'sorsa'],
    pair: ['destination', 'collective'],
  },
  {
    label: 'Malls',
    name: 'Collective control with up/down buttons',
    use: 'A practical fit for first-time visitors. Escalators carry much of the flow, while families with strollers and shoppers with carts need room in the elevator. Try lowering car capacity to see how queues change.',
    value: '2 vs 1.2',
    fact: 'people per arriving vehicle in a retail versus office parking example from CIBSE. The same number of cars can bring a very different elevator queue.',
    refs: ['cibse'],
    pair: ['collective', 'eta'],
  },
] as const

const notes: Record<Strategy, [string, string, Source?]> = {
  collective: [
    'Common in everyday buildings',
    'Two hall buttons reveal direction. Five neighbors pressing Down can still look like just one request until the doors open.',
    'cibse',
  ],
  destination: [
    'High-rise offices',
    'Three colleagues going to floor 8 should each register. One keypad entry for the group can make a controller underestimate the load.',
    'dubai',
  ],
  eta: [
    'Inside a group controller',
    'MCE’s iCue reports predicted pickup times in whole seconds. It can also switch to upward peak service when about 80% of traffic heads up.',
    'mce',
  ],
  zone: [
    'Office morning peaks',
    'Zones need not have equal numbers of floors. A busy trading floor may generate as many calls as several quieter floors combined.',
    'zones',
  ],
  adaptive: [
    'Changing demand',
    'Real dynamic sectors can move their boundaries as cars change position and direction. Here a neighboring car can take a call across a fixed boundary.',
    'caba',
  ],
  eco: [
    'Light traffic',
    'KONE reports up to 16% lower running energy with its optional system during light traffic. PengLift tracks floors traveled, so it cannot predict those savings.',
    'energy',
  ],
  nearest: [
    'Which car arrives first?',
    'A car one floor away with three stops ahead can arrive later than an idle car two floors away. Compare it with Estimated Arrival.',
  ],
  round: [
    'One turn per car',
    'With three cars, calls 1, 4 and 7 all go to the first car. That stays true even if those three trips cross the whole building.',
  ],
  fcfs: [
    'Four riders, four trips',
    'If four people request the same trip, this strict version schedules four rides. Collective Control can take them together if there’s room.',
  ],
}

// Original small isometric building illustrations for the building picker.
function buildingIcon(i: number) {
  const color = ['#4381fa', '#8765ec', '#05a89a', '#f78034'][i]
  const dark = ['#274eac', '#5340a2', '#12717a', '#b24b25'][i]
  const h = [28, 26, 34, 18][i],
    top = 40 - h
  let windows = ''
  for (let k = 0; k < Math.floor((h - 5) / 7); k++) {
    for (let j = 0; j < 3; j++)
      windows += `<path d="M${7 + j * 5} ${top + 4 + k * 7 + j * 1.25}v4l3 .75v-4Z" fill="${(j + k) % 4 ? '#ecfaff' : '#ffdc89'}"/>`
    windows += `<path d="M25 ${top + 7 + k * 7}l12-6v4l-12 6Z" fill="#bdeeff"/>`
  }
  return `<svg class="block-icon" viewBox="0 0 48 48" aria-hidden="true">
    <path fill="#d7e3f5" d="M1 39l19-9 26 5-18 13Z"/>
    <path fill="${color}" d="M4 ${top}l19 5v${h}L4 40Z"/>
    <path fill="${dark}" d="M23 ${top + 5}l17-8v${h}l-17 8Z"/>
    <path fill="#a9ceff" d="M4 ${top}l16-6 20 3-17 8Z"/>
    ${windows}<path fill="#18396a" d="M11 42v-7l6 1.5v7Z"/>
    ${i === 3 ? '<path fill="#fff1d6" d="M4 31l19 5-3 4-19-5Z"/><path d="M6 32l-3 3m9-2-3 4m9-2-3 3" stroke="#ed5b37" stroke-width="3"/>' : ''}
    ${i === 1 ? '<path stroke="#6442c2" stroke-width="3" d="M15 4v11m8-11v11m-8-6h8"/>' : ''}
    <path stroke="#87522a" stroke-width="2" d="M39 41v-9"/><path fill="#43bc73" d="M35 37v-9h7v9Z"/><path fill="#83de8c" d="M35 28l3-3h6l-2 3Z"/>
    </svg>`
}
const diagrams: Record<Strategy, string> = {
  nearest: 'M5 5v22M15 5v22M25 5v22M9 17h11m-4-4 4 4-4 4',
  round: 'M5 14a11 11 0 0 1 20-4l2 4m0-7v7h-7M27 18a11 11 0 0 1-20 4l-2-4m0 7v-7h7',
  fcfs: 'M12 7h15M12 16h15M12 25h15M5 7h.5M5 16h.5M5 25h.5',
  collective: 'M10 27V5m-5 5 5-5 5 5M22 5v22m-5-5 5 5 5-5M6 17h8M18 14h8',
  eta: 'M17 8a10 10 0 1 0 1 0ZM14 4h6m-3 0v4m-5 11 5-1 3-5M3 11h4M2 16h3',
  destination: 'M5 26v-6q0-4 4-4h9q5 0 5-5V5m-5 5 5-5 5 5M5 6v4q0 6 6 6m-1 10v-5q0-5 6-5',
  zone: 'M4 10l12-6 12 6-12 6ZM4 16l12 6 12-6M4 22l12 6 12-6',
  adaptive: 'M6 6h7v7H6ZM19 19h7v7h-7ZM19 6h7v7m-7 0 7-7M6 19v7h7m0-7-7 7',
  eco: 'M7 24C1 6 17 10 26 4Q30 28 7 24ZM4 28l16-15m-7 7v-6',
}
export const algorithmGlyph = (id: Strategy) =>
  `<svg class="method-icon" viewBox="0 0 32 32" aria-hidden="true"><path d="${diagrams[id]}"/></svg>`
export function buildingGuide(active: number) {
  const item = buildings[active]
  return `<div class="places">${buildings.map((b, i) => `<button data-action="place" data-value="${i}" aria-pressed="${active === i}">${buildingIcon(i)}${b.label}</button>`).join('')}</div>
  <div class="insights">
    <div><h2>${item.name}</h2><p>${item.use}</p>
    <button data-action="pair" data-value="${active}">Compare ${item.pair.map((id) => strategies.find((s) => s.id === id)!.name).join(' and ')} →</button></div>
    <aside><strong>${item.value}</strong><p>${item.fact}</p><div class="refs">${item.refs.map(citation).join('')}</div></aside>
  </div>`
}
export function buildingPair(i: number) {
  return buildings[i].pair.map((id) => strategies.findIndex((s) => s.id === id))
}
export function fieldNote(id: Strategy) {
  const [label, body, source] = notes[id]
  return `<div class="field"><strong>${label}</strong><p>${body}</p>${source ? citation(source) : ''}</div>`
}
