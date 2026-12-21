import { lessons, slug } from './lessons.ts'
import { strategies, type Strategy } from './simulation.ts'

export type Route = {
  path: string
  page: 'simulator' | 'compare' | 'algorithms' | 'missing'
  id?: Strategy
  title: string
  description: string
}
// Every address the site has. The build writes one HTML file for each, and anything else is a 404.
export const routes: Route[] = [
  {
    path: '/',
    page: 'simulator',
    title: 'PengLift · Elevator Simulator',
    description:
      'Watch two elevator dispatch algorithms carry the same passengers side by side, and see which one keeps people waiting less.',
  },
  {
    path: '/compare',
    page: 'compare',
    title: 'Compare performance · PengLift',
    description: 'Waits, rides and travel for nine elevator algorithms serving the same passengers.',
  },
  {
    path: '/algorithms',
    page: 'algorithms',
    title: 'Elevator algorithms · PengLift',
    description:
      'Nine ways to decide which elevator comes for you, each explained step by step with an animated example.',
  },
  ...strategies.map((s): Route => ({
    path: '/algorithms/' + slug(s.id),
    page: 'algorithms',
    id: s.id,
    title: s.name + ' · Elevator algorithms · PengLift',
    description: lessons[s.id].lead,
  })),
]
export const missing: Route = {
  path: '/404',
  page: 'missing',
  title: 'Page not found · PengLift',
  description: 'This page does not exist.',
}
export const resolve = (path: string) =>
  routes.find((r) => r.path === (path.replace(/\/+$/, '') || '/')) ?? missing

// The offline copy is one file on disk, so its pages live after the # instead.
export const offline = typeof document !== 'undefined' && 'offline' in document.documentElement.dataset
export const link = (path: string) => (offline ? '#' : '') + path
export const lessonLink = (id: Strategy) => link('/algorithms/' + slug(id))
