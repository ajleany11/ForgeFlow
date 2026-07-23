import api from "./api";
import type { ProjectSummary } from "./dashboardApi";

export type FeatureMetadata = {
  page: string;
  status: string;
  description: string;
  stats?: Record<string, number>;
};

export type FieldDefinition = {
  id: number;
  model: number;
  name: string;
  field_type: string;
  required: boolean;
  unique: boolean;
  indexed?: boolean;
  default: string;
  help_text: string;
  order: number;
};

export type ModelDefinition = {
  id: number;
  name: string;
  app_label: string;
  description: string;
  project: number;
  fields: FieldDefinition[];
  created_at?: string;
  updated_at?: string;
};

export type RelationshipDefinition = {
  id: number;
  from_model: number;
  from_model_name: string;
  from_model_app_label: string;
  to_model: number;
  to_model_name: string;
  to_model_app_label: string;
  relationship_type: string;
  relationship_type_display?: string;
  field_name?: string;
  required: boolean;
  help_text?: string;
  created_at?: string;
  updated_at?: string;
};

export type RouteDefinition = {
  id: number;
  model: number;
  model_name: string;
  model_app_label: string;
  project?: number | null;
  project_name?: string | null;
  url_pattern: string;
  methods: string[];
  method_count?: number;
  description?: string;
  created_at?: string;
  updated_at?: string;
};

export type FeaturePageData = {
  metadata: FeatureMetadata;
  models: ModelDefinition[];
  relationships: RelationshipDefinition[];
  routes: RouteDefinition[];
};

const metadataEndpoints: Record<string, string> = {
  Architecture: "/architecture/",
  "Models & Routing": "/models-routing/",
  "UI Builder": "/ui-builder/",
  Workflows: "/workflows/",
  "API Designer": "/api-designer/",
};

const scopeFeatureDataToProject = (
  data: Omit<FeaturePageData, "metadata">,
  currentProject?: ProjectSummary | null,
): Omit<FeaturePageData, "metadata"> => {
  if (!currentProject?.id) {
    return {
      models: [],
      relationships: [],
      routes: [],
    };
  }

  const models = data.models.filter((model) => model.project === currentProject.id);
  const modelIds = new Set(models.map((model) => model.id));
  const relationships = data.relationships.filter((relationship) => (
    modelIds.has(relationship.from_model) && modelIds.has(relationship.to_model)
  ));
  const routes = data.routes.filter((route) => (
    route.project === currentProject.id || modelIds.has(route.model)
  ));

  return {
    models,
    relationships,
    routes,
  };
};

export async function getFeaturePageData(
  page: string,
  currentProject?: ProjectSummary | null,
): Promise<FeaturePageData> {
  const metadataEndpoint = metadataEndpoints[page] || "/architecture/";
  const [metadata, models, relationships, routes] = await Promise.all([
    api.get<FeatureMetadata>(metadataEndpoint),
    api.get<ModelDefinition[]>("/models-routing/models/"),
    api.get<RelationshipDefinition[]>("/models-routing/relationships/"),
    api.get<RouteDefinition[]>("/models-routing/routes/"),
  ]);
  const scopedData = scopeFeatureDataToProject({
    models: models.data,
    relationships: relationships.data,
    routes: routes.data,
  }, currentProject);

  return {
    metadata: metadata.data,
    ...scopedData,
  };
}
