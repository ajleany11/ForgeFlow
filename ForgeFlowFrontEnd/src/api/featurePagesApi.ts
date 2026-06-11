import api from "./api";

export type FeatureMetadata = {
  page: string;
  status: string;
  description: string;
};

export type ModelDefinition = {
  id: number;
  name: string;
  app_label: string;
  description: string;
  fields: Array<{
    id: number;
    name: string;
    field_type: string;
    required: boolean;
    unique: boolean;
  }>;
  updated_at?: string;
};

export type RelationshipDefinition = {
  id: number;
  from_model_name: string;
  to_model_name: string;
  relationship_type: string;
  field_name?: string;
};

export type RouteDefinition = {
  id: number;
  model_name: string;
  url_pattern: string;
  methods: string[];
  description?: string;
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
  "UI Builder": "/ui-builder/metadata/",
  Workflows: "/workflows/metadata/",
  "API Designer": "/api-designer/metadata/",
};

export async function getFeaturePageData(page: string): Promise<FeaturePageData> {
  const metadataEndpoint = metadataEndpoints[page] || "/architecture/";
  const [metadata, models, relationships, routes] = await Promise.all([
    api.get<FeatureMetadata>(metadataEndpoint),
    api.get<ModelDefinition[]>("/models-routing/models/"),
    api.get<RelationshipDefinition[]>("/models-routing/relationships/"),
    api.get<RouteDefinition[]>("/models-routing/routes/"),
  ]);

  return {
    metadata: metadata.data,
    models: models.data,
    relationships: relationships.data,
    routes: routes.data,
  };
}
