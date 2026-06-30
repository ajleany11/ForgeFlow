import { useEffect, useRef, useState } from 'react';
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
  onAddSprint: () => void;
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
      { icon: 'Act', label: 'Activity' },
      { icon: 'Team', label: 'Team' },
    ],
  },
  {
    label: 'Development',
    links: [
      { icon: 'Code', label: 'Code Generation' },
      { icon: 'Git', label: 'Git Integration' },
      { icon: 'Ship', label: 'Deployments' },
    ],
  },
  {
    label: 'Settings',
    links: [{ icon: 'Set', label: 'Project Settings' }],
  },
];

export const Sidebar = ({ activePage, sprint, onNavigate, onAddSprint }: SidebarProps) => {
  const [isSprintMenuOpen, setIsSprintMenuOpen] = useState(false);
  const sprintMenuRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!isSprintMenuOpen) return;

    const handlePointerDown = (event: PointerEvent) => {
      if (sprintMenuRef.current?.contains(event.target as Node)) return;
      setIsSprintMenuOpen(false);
    };

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setIsSprintMenuOpen(false);
      }
    };

    document.addEventListener('pointerdown', handlePointerDown);
    document.addEventListener('keydown', handleKeyDown);

    return () => {
      document.removeEventListener('pointerdown', handlePointerDown);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [isSprintMenuOpen]);

  const handleViewAllSprints = () => {
    setIsSprintMenuOpen(false);
    onNavigate('Sprints');
  };

  const handleAddSprint = () => {
    setIsSprintMenuOpen(false);
    onAddSprint();
  };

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

      <div className="ff-sprint-card" ref={sprintMenuRef}>
        <span>Current Sprint</span>
        <strong>{sprint.name}</strong>
        <div className="ff-sprint-progress"><span style={{ width: `${sprint.progress}%` }} /></div>
        <p>{sprint.dateRange}</p>
        <button
          type="button"
          aria-expanded={isSprintMenuOpen}
          aria-haspopup="true"
          onClick={() => setIsSprintMenuOpen((isOpen) => !isOpen)}
        >
          View Sprint {isSprintMenuOpen ? '^' : 'v'}
        </button>
        {isSprintMenuOpen && (
          <div className="ff-sprint-menu" role="menu" aria-label="Sprint actions">
            <button type="button" role="menuitem" onClick={handleViewAllSprints}>
              View all sprints
            </button>
            <button type="button" role="menuitem" onClick={handleAddSprint}>
              + Add sprint
            </button>
          </div>
        )}
      </div>
    </aside>
  );
};
