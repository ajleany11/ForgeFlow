import type {Config} from '@docusaurus/types';
import type {Options, ThemeConfig} from '@docusaurus/preset-classic';
import {themes as prismThemes} from 'prism-react-renderer';

const config: Config = {
  title: 'ForgeFlow Documentation',
  tagline: 'Build with clarity.',
  favicon: 'img/forgeflow-mark.svg',
  url: 'https://forgeflow.local',
  baseUrl: '/',
  organizationName: 'ForgeFlow',
  projectName: 'ForgeFlow',
  onBrokenLinks: 'throw',
  markdown: {mermaid: true, hooks: {onBrokenMarkdownLinks: 'throw'}},
  i18n: {defaultLocale: 'en', locales: ['en']},
  presets: [
    [
      'classic',
      {
        docs: false,
        blog: false,
        pages: {},
        theme: {customCss: './src/css/custom.css'},
      } satisfies Options,
    ],
  ],
  plugins: [
    [
      '@docusaurus/plugin-content-docs',
      {
        id: 'users',
        path: 'user-guide',
        routeBasePath: 'users',
        sidebarPath: './sidebarsUsers.ts',
        showLastUpdateTime: true,
        breadcrumbs: true,
      },
    ],
    [
      '@docusaurus/plugin-content-docs',
      {
        id: 'developers',
        path: 'developer-guide',
        routeBasePath: 'developers',
        sidebarPath: './sidebarsDevelopers.ts',
        showLastUpdateTime: true,
        breadcrumbs: true,
      },
    ],
    [
      '@cmfcmf/docusaurus-search-local',
      {indexDocs: true, indexPages: true, indexBlog: false, language: ['en']},
    ],
  ],
  themes: ['@docusaurus/theme-mermaid'],
  themeConfig: {
    image: 'img/forgeflow-social-card.svg',
    colorMode: {defaultMode: 'dark', disableSwitch: false, respectPrefersColorScheme: true},
    navbar: {
      title: 'ForgeFlow',
      logo: {alt: 'ForgeFlow mark', src: 'img/forgeflow-mark.svg'},
      items: [
        {type: 'docSidebar', sidebarId: 'userSidebar', docsPluginId: 'users', position: 'left', label: 'User Guide'},
        {type: 'docSidebar', sidebarId: 'developerSidebar', docsPluginId: 'developers', position: 'left', label: 'Developer Guide'},
        {to: '/developers/api-reference', label: 'API Reference', position: 'left'},
        {to: '/demo', label: 'Demo', position: 'right'},
      ],
    },
    footer: {
      style: 'dark',
      links: [
        {
          title: 'Documentation',
          items: [
            {label: 'User Guide', to: '/users/'},
            {label: 'Developer Guide', to: '/developers/'},
            {label: 'API Reference', to: '/developers/api-reference'},
          ],
        },
        {
          title: 'Project',
          items: [
            {label: 'Local setup', to: '/developers/setup/local-development'},
            {label: 'Contributing', to: '/developers/contributing'},
            {label: 'Release checklist', to: '/developers/release-checklist'},
          ],
        },
      ],
      copyright: `Copyright ${new Date().getFullYear()} ForgeFlow. Repository documentation.`,
    },
    prism: {
      theme: prismThemes.github,
      darkTheme: prismThemes.dracula,
      additionalLanguages: ['bash', 'powershell', 'python'],
    },
  } satisfies ThemeConfig,
};

export default config;
