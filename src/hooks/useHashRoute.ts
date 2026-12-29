import { useEffect, useState } from 'react';

export type Route =
  | { name: 'home'; search: string }
  | { name: 'lesson'; id: string; search: string }
  | { name: 'labs'; search: string }
  | { name: 'lab'; id: string; search: string }
  | { name: 'playground'; search: string };

export function parseRoute(hash: string): Route {
  const raw = hash.replace(/^#\/?/, '');
  const [pathPart, ...queryParts] = raw.split('?');
  const search = queryParts.join('?');
  const clean = pathPart.replace(/\/+$/, '');
  if (!clean) return { name: 'home', search };
  const parts = clean.split('/');
  if ((parts[0] === 'lesson' || parts[0] === 'chapter' || parts[0] === 'chapters') && parts[1]) {
    return { name: 'lesson', id: decodeURIComponent(parts[1]), search };
  }
  if (parts[0] === 'labs') {
    if (parts[1]) return { name: 'lab', id: decodeURIComponent(parts[1]), search };
    return { name: 'labs', search };
  }
  if (parts[0] === 'playground') return { name: 'playground', search };
  return { name: 'home', search };
}

export function useHashRoute(): Route {
  const [route, setRoute] = useState<Route>(() => parseRoute(window.location.hash));
  useEffect(() => {
    const onChange = () => setRoute(parseRoute(window.location.hash));
    window.addEventListener('hashchange', onChange);
    return () => window.removeEventListener('hashchange', onChange);
  }, []);
  return route;
}

export function navigate(hash: string): void {
  if (window.location.hash === hash) return;
  window.location.hash = hash;
}

export function routeKey(route: Route): string {
  if (route.name === 'lesson' || route.name === 'lab') return `${route.name}:${route.id}`;
  return route.name;
}
