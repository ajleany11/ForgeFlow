import type {SidebarsConfig} from '@docusaurus/plugin-content-docs';

const sidebars: SidebarsConfig = {
  developerSidebar: [
    'intro',
    'setup/local-development',
    {
      type: 'category',
      label: 'Architecture',
      collapsed: false,
      items: ['architecture/system-overview', 'architecture/backend', 'architecture/frontend', 'architecture/graph-canvases', 'architecture/data-and-permissions'],
    },
    {type: 'category', label: 'API', items: ['api/overview', 'api/schema']},
    {type: 'category', label: 'Generator', items: ['generator/overview', 'generator/generated-package']},
    'testing',
    'contributing',
    'release-checklist',
    'troubleshooting',
  ],
};

export default sidebars;
