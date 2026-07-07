import React from 'react';
import ComponentCreator from '@docusaurus/ComponentCreator';

export default [
  {
    path: '/__docusaurus/debug',
    component: ComponentCreator('/__docusaurus/debug', '5ff'),
    exact: true
  },
  {
    path: '/__docusaurus/debug/config',
    component: ComponentCreator('/__docusaurus/debug/config', '5ba'),
    exact: true
  },
  {
    path: '/__docusaurus/debug/content',
    component: ComponentCreator('/__docusaurus/debug/content', 'a2b'),
    exact: true
  },
  {
    path: '/__docusaurus/debug/globalData',
    component: ComponentCreator('/__docusaurus/debug/globalData', 'c3c'),
    exact: true
  },
  {
    path: '/__docusaurus/debug/metadata',
    component: ComponentCreator('/__docusaurus/debug/metadata', '156'),
    exact: true
  },
  {
    path: '/__docusaurus/debug/registry',
    component: ComponentCreator('/__docusaurus/debug/registry', '88c'),
    exact: true
  },
  {
    path: '/__docusaurus/debug/routes',
    component: ComponentCreator('/__docusaurus/debug/routes', '000'),
    exact: true
  },
  {
    path: '/developers/api-reference',
    component: ComponentCreator('/developers/api-reference', 'adf'),
    exact: true
  },
  {
    path: '/developers',
    component: ComponentCreator('/developers', '4de'),
    routes: [
      {
        path: '/developers',
        component: ComponentCreator('/developers', '69a'),
        routes: [
          {
            path: '/developers',
            component: ComponentCreator('/developers', '7c2'),
            routes: [
              {
                path: '/developers/',
                component: ComponentCreator('/developers/', '9a3'),
                exact: true,
                sidebar: "developerSidebar"
              },
              {
                path: '/developers/api/overview',
                component: ComponentCreator('/developers/api/overview', '13e'),
                exact: true,
                sidebar: "developerSidebar"
              },
              {
                path: '/developers/api/schema',
                component: ComponentCreator('/developers/api/schema', 'bfb'),
                exact: true,
                sidebar: "developerSidebar"
              },
              {
                path: '/developers/architecture/backend',
                component: ComponentCreator('/developers/architecture/backend', '7c4'),
                exact: true,
                sidebar: "developerSidebar"
              },
              {
                path: '/developers/architecture/data-and-permissions',
                component: ComponentCreator('/developers/architecture/data-and-permissions', 'cbd'),
                exact: true,
                sidebar: "developerSidebar"
              },
              {
                path: '/developers/architecture/frontend',
                component: ComponentCreator('/developers/architecture/frontend', 'c5e'),
                exact: true,
                sidebar: "developerSidebar"
              },
              {
                path: '/developers/architecture/graph-canvases',
                component: ComponentCreator('/developers/architecture/graph-canvases', 'bec'),
                exact: true,
                sidebar: "developerSidebar"
              },
              {
                path: '/developers/architecture/system-overview',
                component: ComponentCreator('/developers/architecture/system-overview', 'ee4'),
                exact: true,
                sidebar: "developerSidebar"
              },
              {
                path: '/developers/contributing',
                component: ComponentCreator('/developers/contributing', 'ff7'),
                exact: true,
                sidebar: "developerSidebar"
              },
              {
                path: '/developers/generator/generated-package',
                component: ComponentCreator('/developers/generator/generated-package', '6e4'),
                exact: true,
                sidebar: "developerSidebar"
              },
              {
                path: '/developers/generator/overview',
                component: ComponentCreator('/developers/generator/overview', 'e9e'),
                exact: true,
                sidebar: "developerSidebar"
              },
              {
                path: '/developers/release-checklist',
                component: ComponentCreator('/developers/release-checklist', '491'),
                exact: true,
                sidebar: "developerSidebar"
              },
              {
                path: '/developers/setup/local-development',
                component: ComponentCreator('/developers/setup/local-development', 'd0c'),
                exact: true,
                sidebar: "developerSidebar"
              },
              {
                path: '/developers/testing',
                component: ComponentCreator('/developers/testing', '0e7'),
                exact: true,
                sidebar: "developerSidebar"
              },
              {
                path: '/developers/troubleshooting',
                component: ComponentCreator('/developers/troubleshooting', '960'),
                exact: true,
                sidebar: "developerSidebar"
              }
            ]
          }
        ]
      }
    ]
  },
  {
    path: '/users',
    component: ComponentCreator('/users', '465'),
    routes: [
      {
        path: '/users',
        component: ComponentCreator('/users', 'bc1'),
        routes: [
          {
            path: '/users',
            component: ComponentCreator('/users', 'dce'),
            routes: [
              {
                path: '/users/',
                component: ComponentCreator('/users/', '867'),
                exact: true,
                sidebar: "userSidebar"
              },
              {
                path: '/users/collaboration/discussions-activity-and-team',
                component: ComponentCreator('/users/collaboration/discussions-activity-and-team', '666'),
                exact: true,
                sidebar: "userSidebar"
              },
              {
                path: '/users/collaboration/tasks-and-sprints',
                component: ComponentCreator('/users/collaboration/tasks-and-sprints', 'fd3'),
                exact: true,
                sidebar: "userSidebar"
              },
              {
                path: '/users/collaboration/timeline-and-milestones',
                component: ComponentCreator('/users/collaboration/timeline-and-milestones', '6bf'),
                exact: true,
                sidebar: "userSidebar"
              },
              {
                path: '/users/concepts/roles-and-permissions',
                component: ComponentCreator('/users/concepts/roles-and-permissions', '0cb'),
                exact: true,
                sidebar: "userSidebar"
              },
              {
                path: '/users/design/api-designer',
                component: ComponentCreator('/users/design/api-designer', '4ff'),
                exact: true,
                sidebar: "userSidebar"
              },
              {
                path: '/users/design/architecture',
                component: ComponentCreator('/users/design/architecture', '4a4'),
                exact: true,
                sidebar: "userSidebar"
              },
              {
                path: '/users/design/database-explorer',
                component: ComponentCreator('/users/design/database-explorer', 'e13'),
                exact: true,
                sidebar: "userSidebar"
              },
              {
                path: '/users/design/models-routing',
                component: ComponentCreator('/users/design/models-routing', '26a'),
                exact: true,
                sidebar: "userSidebar"
              },
              {
                path: '/users/design/ui-builder',
                component: ComponentCreator('/users/design/ui-builder', '217'),
                exact: true,
                sidebar: "userSidebar"
              },
              {
                path: '/users/design/workflows',
                component: ComponentCreator('/users/design/workflows', 'd53'),
                exact: true,
                sidebar: "userSidebar"
              },
              {
                path: '/users/development/code-generation',
                component: ComponentCreator('/users/development/code-generation', 'a5c'),
                exact: true,
                sidebar: "userSidebar"
              },
              {
                path: '/users/development/git-and-deployments',
                component: ComponentCreator('/users/development/git-and-deployments', 'df3'),
                exact: true,
                sidebar: "userSidebar"
              },
              {
                path: '/users/getting-started/accounts-and-projects',
                component: ComponentCreator('/users/getting-started/accounts-and-projects', '387'),
                exact: true,
                sidebar: "userSidebar"
              },
              {
                path: '/users/getting-started/first-application',
                component: ComponentCreator('/users/getting-started/first-application', 'a32'),
                exact: true,
                sidebar: "userSidebar"
              },
              {
                path: '/users/glossary',
                component: ComponentCreator('/users/glossary', '2e2'),
                exact: true,
                sidebar: "userSidebar"
              },
              {
                path: '/users/product/dashboard',
                component: ComponentCreator('/users/product/dashboard', '172'),
                exact: true,
                sidebar: "userSidebar"
              },
              {
                path: '/users/settings/project-settings',
                component: ComponentCreator('/users/settings/project-settings', '876'),
                exact: true,
                sidebar: "userSidebar"
              },
              {
                path: '/users/troubleshooting',
                component: ComponentCreator('/users/troubleshooting', '982'),
                exact: true,
                sidebar: "userSidebar"
              }
            ]
          }
        ]
      }
    ]
  },
  {
    path: '/',
    component: ComponentCreator('/', 'e5f'),
    exact: true
  },
  {
    path: '*',
    component: ComponentCreator('*'),
  },
];
