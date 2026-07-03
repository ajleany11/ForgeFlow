import type {SidebarsConfig} from '@docusaurus/plugin-content-docs';

const sidebars: SidebarsConfig = {
  userSidebar: [
    'intro',
    {type: 'category', label: 'Getting started', collapsed: false, items: ['getting-started/accounts-and-projects', 'getting-started/first-application']},
    {type: 'category', label: 'Core concepts', items: ['concepts/roles-and-permissions']},
    {
      type: 'category',
      label: 'Explore the product',
      collapsed: false,
      items: ['product/dashboard', 'design/architecture', 'design/models-routing', 'design/database-explorer', 'design/ui-builder', 'design/workflows', 'design/api-designer'],
    },
    {
      type: 'category',
      label: 'Plan and collaborate',
      items: ['collaboration/tasks-and-sprints', 'collaboration/timeline-and-milestones', 'collaboration/discussions-activity-and-team'],
    },
    {type: 'category', label: 'Build and deliver', items: ['development/code-generation', 'development/git-and-deployments']},
    'settings/project-settings',
    'troubleshooting',
    'glossary',
  ],
};

export default sidebars;
