import api from './api';
import type { RouteDefinition } from './featurePagesApi';

export const HTTP_METHOD_OPTIONS = ['GET', 'POST', 'PUT', 'PATCH', 'DELETE'] as const;

export type HttpMethod = typeof HTTP_METHOD_OPTIONS[number];

export type RoutePayload = {
  model: number;
  url_pattern: string;
  methods: HttpMethod[];
  description: string;
};

const routesPath = '/models-routing/routes/';
const routePath = (routeId: number) => `${routesPath}${routeId}/`;

export async function getRoutes() {
  const response = await api.get<RouteDefinition[]>(routesPath);
  return response.data;
}

export async function createRoute(payload: RoutePayload) {
  const response = await api.post<RouteDefinition>(routesPath, payload);
  return response.data;
}

export async function updateRoute(routeId: number, payload: RoutePayload) {
  const response = await api.patch<RouteDefinition>(routePath(routeId), payload);
  return response.data;
}

export async function deleteRoute(routeId: number) {
  await api.delete(routePath(routeId));
}
