import type { SprintSummary } from '../../api/dashboardApi';

type NavLink = {
  icon: string;
  label: string;
};

type NavSection = {
  label: string;
  links: NavLink[];
};

export type SidebarProps = {
  activePage: string;
  sprint: SprintSummary;
  onNavigate: (page: string) => void;
};

const sections: NavSection[] = [
  {
    label: '',
    links: [{ icon: 'Home', label: 'Dashboard' }],
  },
  {
    label: 'Design',
    links: [
      { icon: 'Arch', label: 'Architecture' },
      { icon: 'Data', label: 'Models & Routing' },
      { icon: 'DB', label: 'Database Explorer' },
      { icon: 'UI', label: 'UI Builder' },
      { icon: 'Flow', label: 'Workflows' },
      { icon: 'API', label: 'API Designer' },
    ],
  },
  {
    label: 'Collaboration',
    links: [
      { icon: 'Task', label: 'Tasks' },
      { icon: 'Spr', label: 'Sprints' },
      { icon: 'Time', label: 'Timeline' },
      { icon: 'Mil', label: 'Milestones' },
      { icon: 'Chat', label: 'Discussions' },
      { icon: 'Team', label: 'Team' },
    ],
  },
  {
    label: 'Development',
    links: [
      { icon: 'Code', label: 'Code Generation' },
      { icon: 'File', label: 'Files' },
      { icon: 'Git', label: 'Git Integration' },
      { icon: 'Ship', label: 'Deployments' },
    ],
  },
  {
    label: 'Settings',
    links: [
      { icon: 'Set', label: 'Project Settings' },
      { icon: 'Env', label: 'Environments' },
      { icon: 'Perm', label: 'Permissions' },
    ],
  },
];

export const Sidebar = ({ activePage, sprint, onNavigate }: SidebarProps) => {
  return (
    <aside className="ff-sidebar">
      <button type="button" className="ff-brand" onClick={() => onNavigate('Dashboard')}>
        <span className="ff-brand-mark">F</span>
        <strong>ForgeFlow</strong>
      </button>

      <nav className="ff-sidebar-nav" aria-label="Main navigation">
        {sections.map((section) => (
          <div className="ff-nav-section" key={section.label || 'primary'}>
            {section.label && <span className="ff-nav-label">{section.label}</span>}
            {section.links.map((link) => (
              <a
                className={activePage === link.label ? 'active' : ''}
                href={`#${link.label.toLowerCase().replaceAll(' ', '-')}`}
                key={link.label}
                onClick={() => onNavigate(link.label)}
              >
                <span>{link.icon}</span>
                {link.label}
              </a>
            ))}
          </div>
        ))}
      </nav>

      <div className="ff-sprint-card">
        <span>Current Sprint</span>
        <strong>{sprint.name}</strong>
        <div className="ff-sprint-progress"><span style={{ width: `${sprint.progress}%` }} /></div>
        <p>{sprint.dateRange}</p>
        <button type="button" onClick={() => onNavigate('Sprints')}>View Sprint v</button>
      </div>
    </aside>
  );
};
