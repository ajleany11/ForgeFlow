import React from 'react';

type NavLink = {
  icon: string;
  label: string;
  active?: boolean;
};

type NavSection = {
  label: string;
  links: NavLink[];
};

const sections: NavSection[] = [
  {
    label: '',
    links: [{ icon: '⌂', label: 'Dashboard', active: true }],
  },
  {
    label: 'Design',
    links: [
      { icon: '▦', label: 'Architecture' },
      { icon: '◎', label: 'Models & Routing' },
      { icon: '▤', label: 'UI Builder' },
      { icon: '◇', label: 'Workflows' },
      { icon: '⌁', label: 'API Designer' },
    ],
  },
  {
    label: 'Collaboration',
    links: [
      { icon: '☷', label: 'Tasks' },
      { icon: '▥', label: 'Kanban Board' },
      { icon: '◫', label: 'Timeline' },
      { icon: '✧', label: 'Milestones' },
      { icon: '◌', label: 'Discussions' },
      { icon: '♙', label: 'Team' },
    ],
  },
  {
    label: 'Development',
    links: [
      { icon: '</>', label: 'Code Generation' },
      { icon: '□', label: 'Files' },
      { icon: '⌘', label: 'Git Integration' },
      { icon: '◉', label: 'Deployments' },
    ],
  },
  {
    label: 'Settings',
    links: [
      { icon: '⚙', label: 'Project Settings' },
      { icon: '♧', label: 'Environments' },
      { icon: '▣', label: 'Permissions' },
    ],
  },
];

export const Sidebar: React.FC = () => {
  return (
    <aside className="ff-sidebar">
      <div className="ff-brand">
        <span className="ff-brand-mark">◇</span>
        <strong>ForgeFlow</strong>
      </div>

      <nav className="ff-sidebar-nav" aria-label="Main navigation">
        {sections.map((section) => (
          <div className="ff-nav-section" key={section.label || 'primary'}>
            {section.label && <span className="ff-nav-label">{section.label}</span>}
            {section.links.map((link) => (
              <a className={link.active ? 'active' : ''} href={`#${link.label.toLowerCase().replaceAll(' ', '-')}`} key={link.label}>
                <span>{link.icon}</span>
                {link.label}
              </a>
            ))}
          </div>
        ))}
      </nav>

      <div className="ff-sprint-card">
        <span>Current Sprint</span>
        <strong>Sprint 2</strong>
        <div className="ff-sprint-progress"><span /></div>
        <p>Jul 1 - Jul 14, 2024</p>
        <button type="button">View Sprint ⌄</button>
      </div>
    </aside>
  );
};
