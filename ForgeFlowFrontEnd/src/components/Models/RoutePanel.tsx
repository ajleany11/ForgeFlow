import axios from 'axios';
import { useMemo, useState } from 'react';
import type { ModelDefinition, RouteDefinition } from '../../api/featurePagesApi';
import {
  createRoute,
  deleteRoute,
  updateRoute,
  type RoutePayload,
} from '../../api/routesApi';
import { RouteForm, type RouteFormErrors } from './RouteForm';
import { RouteRow } from './RouteRow';

type RoutePanelProps = {
  models: ModelDefinition[];
  routes: RouteDefinition[];
  isLoading: boolean;
  error: string | null;
  onRoutesChanged: () => void | Promise<void>;
  isReviewer?: boolean;
};

const getServerErrors = (error: unknown): RouteFormErrors => {
  if (!axios.isAxiosError(error) || !error.response?.data || typeof error.response.data !== 'object') {
    return { form: 'Unable to save the route. Please try again.' };
  }

  const errors: RouteFormErrors = {};
  Object.entries(error.response.data as Record<string, unknown>).forEach(([key, value]) => {
    const message = Array.isArray(value) ? String(value[0]) : String(value);
    if (key in {
      model: true,
      url_pattern: true,
      methods: true,
      description: true,
    }) {
      errors[key as keyof RoutePayload] = message;
    } else {
      errors.form = message;
    }
  });

  return Object.keys(errors).length > 0 ? errors : { form: 'Unable to save the route. Please try again.' };
};

const sortRoutes = (routes: RouteDefinition[]) => [...routes].sort((left, right) => (
  left.model_name.localeCompare(right.model_name) ||
  left.url_pattern.localeCompare(right.url_pattern)
));

export function RoutePanel({
  models,
  routes,
  isLoading,
  error,
  onRoutesChanged,
  isReviewer = false,
}: RoutePanelProps) {
  const sortedRoutes = useMemo(() => sortRoutes(routes), [routes]);
  const [editingRoute, setEditingRoute] = useState<RouteDefinition | null>(null);
  const [confirmingDeleteId, setConfirmingDeleteId] = useState<number | null>(null);
  const [deletingRouteId, setDeletingRouteId] = useState<number | null>(null);
  const [isSaving, setIsSaving] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);
  const [formErrors, setFormErrors] = useState<RouteFormErrors>({});
  const [formVersion, setFormVersion] = useState(0);

  const resetForm = () => {
    setEditingRoute(null);
    setFormErrors({});
    setFormVersion((current) => current + 1);
  };

  const handleSubmit = async (payload: RoutePayload) => {
    setIsSaving(true);
    setFormErrors({});

    try {
      if (editingRoute) {
        await updateRoute(editingRoute.id, payload);
      } else {
        await createRoute(payload);
      }
      await onRoutesChanged();
      resetForm();
    } catch (submitError) {
      setFormErrors(getServerErrors(submitError));
    } finally {
      setIsSaving(false);
    }
  };

  const handleDelete = async (route: RouteDefinition) => {
    setDeletingRouteId(route.id);
    setDeleteError(null);

    try {
      await deleteRoute(route.id);
      await onRoutesChanged();
      if (editingRoute?.id === route.id) resetForm();
      setConfirmingDeleteId(null);
    } catch {
      setDeleteError(`Unable to delete ${route.url_pattern}.`);
    } finally {
      setDeletingRouteId(null);
    }
  };

  return (
    <section className="ff-route-panel" aria-labelledby="route-panel-title">
      <div className="ff-section-header">
        <div>
          <h2 id="route-panel-title">Routes</h2>
          <p>Create and maintain URL patterns that generate API endpoint coverage for each model.</p>
        </div>
        <span>{routes.length}</span>
      </div>

      {isLoading && <div className="ff-route-state">Loading routes...</div>}
      {!isLoading && error && (
        <div className="ff-route-state error" role="alert">
          Route data could not be loaded: {error}
        </div>
      )}

      {!isLoading && !error && (
        <div className={`ff-route-layout ${isReviewer ? 'no-form' : ''}`}>
          <div className="ff-route-list" aria-label="Route definitions">
            {sortedRoutes.length > 0 ? sortedRoutes.map((route) => (
              <RouteRow
                key={route.id}
                route={route}
                isDeleting={deletingRouteId === route.id}
                isConfirmingDelete={confirmingDeleteId === route.id}
                onEdit={(nextRoute) => {
                  setEditingRoute(nextRoute);
                  setFormErrors({});
                  setFormVersion((current) => current + 1);
                }}
                onRequestDelete={setConfirmingDeleteId}
                onCancelDelete={() => setConfirmingDeleteId(null)}
                onConfirmDelete={(nextRoute) => void handleDelete(nextRoute)}
                isReviewer={isReviewer}
              />
            )) : (
              <div className="ff-route-state">No routes have been added yet.</div>
            )}
            {deleteError && <div className="ff-route-form-error" role="alert">{deleteError}</div>}
          </div>

          {!isReviewer && (
            <RouteForm
              key={`${editingRoute?.id || 'new'}-${formVersion}`}
              route={editingRoute}
              routes={sortedRoutes}
              models={models}
              isSaving={isSaving}
              serverErrors={formErrors}
              onCancel={resetForm}
              onSubmit={handleSubmit}
            />
          )}
        </div>
      )}
    </section>
  );
}
