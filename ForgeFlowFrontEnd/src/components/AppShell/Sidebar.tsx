import { useEffect, useRef, useState } from 'react';
import {
  Activity,
  Blocks,
  Braces,
  CheckSquare,
  ChevronDown,
  ChevronUp,
  Clock3,
  Code2,
  Database,
  Flag,
  GitBranch,
  LayoutDashboard,
  MessageCircle,
  Network,
  Rocket,
  Route,
  Settings,
  TimerReset,
  Users,
  Workflow,
  type LucideIcon,
} from 'lucide-react';
import type { SprintSummary } from '../../api/dashboardApi';
import { getSprints, type Sprint } from '../../api/sprintsApi';
import { ForgeFlowMark } from '../brand/ForgeFlowMark';

type NavLink = {
  icon: LucideIcon;
  label: string;
};

type NavSection = {
  label: string;
  links: NavLink[];
};

export type SidebarProps = {
  activePage: string;
  sprint: SprintSummary;
  currentProjectId: number | null;
  onNavigate: (page: string) => void;
  onAddSprint: () => void;
};

const sections: NavSection[] = [
  {
    label: '',
    links: [{ icon: LayoutDashboard, label: 'Dashboard' }],
  },
  {
    label: 'Design',
    links: [
      { icon: Network, label: 'Architecture' },
      { icon: Route, label: 'Models & Routing' },
      { icon: Database, label: 'Database Explorer' },
      { icon: Blocks, label: 'UI Builder' },
      { icon: Workflow, label: 'Workflows' },
      { icon: Braces, label: 'API Designer' },
    ],
  },
  {
    label: 'Collaboration',
    links: [
      { icon: CheckSquare, label: 'Tasks' },
      { icon: TimerReset, label: 'Sprints' },
      { icon: Clock3, label: 'Timeline' },
      { icon: Flag, label: 'Milestones' },
      { icon: MessageCircle, label: 'Discussions' },
      { icon: Activity, label: 'Activity' },
      { icon: Users, label: 'Team' },
    ],
  },
  {
    label: 'Development',
    links: [
      { icon: Code2, label: 'Code Generation' },
      { icon: GitBranch, label: 'Git Integration' },
      { icon: Rocket, label: 'Deployments' },
    ],
  },
  {
    label: 'Settings',
    links: [{ icon: Settings, label: 'Project Settings' }],
  },
];

const parseDateOnly = (value: string) => {
  const [year, month, day] = value.split('-').map(Number);
  return new Date(year || 1970, (month || 1) - 1, day || 1);
};

const formatSprintDateRange = (startDate: string, endDate: string) => {
  const start = parseDateOnly(startDate).toLocaleDateString('en-US', { month: 'short', day: '2-digit' });
  const end = parseDateOnly(endDate).toLocaleDateString('en-US', { month: 'short', day: '2-digit', year: 'numeric' });
  return `${start} - ${end}`;
};

export const Sidebar = ({ activePage, sprint, currentProjectId, onNavigate, onAddSprint }: SidebarProps) => {
  const [isSprintMenuOpen, setIsSprintMenuOpen] = useState(false);
  const sprintMenuRef = useRef<HTMLDivElement | null>(null);
  const [sprints, setSprints] = useState<Sprint[]>([]);
  const [selectedSprintId, setSelectedSprintId] = useState<number | null>(null);
  const [isLoadingSprints, setIsLoadingSprints] = useState(false);
  const [sprintsError, setSprintsError] = useState<string | null>(null);
  const [prevProjectId, setPrevProjectId] = useState(currentProjectId);

  if (currentProjectId !== prevProjectId) {
    setPrevProjectId(currentProjectId);
    setSelectedSprintId(null);
    setSprints([]);
    setSprintsError(null);
  }

  useEffect(() => {
    if (!currentProjectId) return;

    let isCancelled = false;

    const timeoutId = window.setTimeout(() => {
      setIsLoadingSprints(true);

      getSprints(currentProjectId)
        .then((nextSprints) => {
          if (isCancelled) return;
          setSprints(nextSprints);
        })
        .catch(() => {
          if (isCancelled) return;
          setSprintsError('Unable to load sprints.');
        })
        .finally(() => {
          if (isCancelled) return;
          setIsLoadingSprints(false);
        });
    }, 0);

    return () => {
      isCancelled = true;
      window.clearTimeout(timeoutId);
    };
  }, [currentProjectId]);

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

  const handleSelectSprint = (sprintId: number) => {
    setSelectedSprintId(sprintId);
    setIsSprintMenuOpen(false);
  };

  const selectedSprint = sprints.find((candidate) => candidate.id === selectedSprintId) || null;
  const displaySprint: SprintSummary = selectedSprint
    ? {
        name: selectedSprint.name,
        dateRange: formatSprintDateRange(selectedSprint.start_date, selectedSprint.end_date),
        progress: selectedSprint.progress,
      }
    : sprint;

  return (
    <aside className="ff-sidebar">
      <button type="button" className="ff-brand" onClick={() => onNavigate('Dashboard')}>
        <ForgeFlowMark size={40} />
        <strong>ForgeFlow</strong>
      </button>

      <nav className="ff-sidebar-nav" aria-label="Main navigation">
        {sections.map((section) => (
          <div className="ff-nav-section" key={section.label || 'primary'}>
            {section.label && <span className="ff-nav-label">{section.label}</span>}
            {section.links.map((link) => {
              const Icon = link.icon;

              return (
                <a
                  className={activePage === link.label ? 'active' : ''}
                  href={`#${link.label.toLowerCase().replaceAll(' ', '-')}`}
                  key={link.label}
                  onClick={(e) => { e.preventDefault(); onNavigate(link.label); }}
                >
                  <span className="ff-nav-icon-wrap">
                    <Icon className="ff-nav-icon" size={18} strokeWidth={2} aria-hidden="true" />
                  </span>
                  <span className="ff-nav-text">{link.label}</span>
                </a>
              );
            })}
          </div>
        ))}
      </nav>

      <div className="ff-sprint-card" ref={sprintMenuRef}>
        <span>{selectedSprint ? 'Selected Sprint' : 'Current Sprint'}</span>
        <strong>{displaySprint.name}</strong>
        <div className="ff-sprint-progress"><span style={{ width: `${displaySprint.progress}%` }} /></div>
        <p>{displaySprint.dateRange}</p>
        <button
          type="button"
          aria-expanded={isSprintMenuOpen}
          aria-haspopup="true"
          onClick={() => setIsSprintMenuOpen((isOpen) => !isOpen)}
        >
          View Sprint {isSprintMenuOpen ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
        </button>
        {isSprintMenuOpen && (
          <div className="ff-sprint-menu" role="menu" aria-label="Sprint actions">
            <span className="ff-sprint-menu-label">Switch sprint</span>
            <div className="ff-sprint-menu-list">
              {isLoadingSprints ? (
                <span className="ff-sprint-menu-empty">Loading sprints...</span>
              ) : sprintsError ? (
                <span className="ff-sprint-menu-empty">{sprintsError}</span>
              ) : sprints.length > 0 ? sprints.map((candidate) => {
                const isActive = candidate.id === (selectedSprintId ?? sprints[0]?.id);
                return (
                  <button
                    type="button"
                    role="menuitem"
                    key={candidate.id}
                    className={isActive ? 'ff-sprint-menu-item active' : 'ff-sprint-menu-item'}
                    onClick={() => handleSelectSprint(candidate.id)}
                  >
                    <span>{candidate.name}</span>
                    <small>{formatSprintDateRange(candidate.start_date, candidate.end_date)}</small>
                  </button>
                );
              }) : (
                <span className="ff-sprint-menu-empty">No sprints yet.</span>
              )}
            </div>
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
