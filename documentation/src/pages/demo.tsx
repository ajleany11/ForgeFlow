import BrowserOnly from '@docusaurus/BrowserOnly';
import Layout from '@theme/Layout';
import Heading from '@theme/Heading';
import Link from '@docusaurus/Link';
import type { ReactNode } from 'react';
import styles from './demo.module.css';

// ─── Mock UI components ───────────────────────────────────────────────────────

const DashboardMock = () => (
  <div className={styles.mock}>
    <div className={styles.mockStats}>
      <div className={styles.mockStat}><span>72%</span><small>Progress</small></div>
      <div className={styles.mockStat}><span>8</span><small>Open tasks</small></div>
      <div className={styles.mockStat}><span>3/7</span><small>Milestones</small></div>
      <div className={styles.mockStat}><span>5</span><small>Team</small></div>
    </div>
    <div className={styles.mockQuickActions}>
      <div className={styles.mockQaLabel}>Your next steps</div>
      <div className={styles.mockQaCard}><span className={styles.mockStep}>3</span><div><strong>Build your UI pages</strong><small>Step 3 · Interface</small></div></div>
      <div className={styles.mockQaCard}><span className={styles.mockStep}>4</span><div><strong>Create your first task</strong><small>Step 4 · Planning</small></div></div>
    </div>
    <div className={styles.mockActivity}>
      <div className={styles.mockActivityItem}><span className={styles.mockAvatar} style={{background:'#6546d8'}}>AB</span><span>Updated data model</span></div>
      <div className={styles.mockActivityItem}><span className={styles.mockAvatar} style={{background:'#22d3ee'}}>JD</span><span>Added milestone</span></div>
    </div>
  </div>
);

const ModelsMock = () => (
  <div className={styles.mock}>
    <div className={styles.mockModelCard}>
      <div className={styles.mockModelHeader}><strong>Product</strong><small>catalog</small></div>
      <div className={styles.mockField}><span className={styles.mockFieldType}>char</span><span>name</span><span className={styles.mockRequired}>required</span></div>
      <div className={styles.mockField}><span className={styles.mockFieldType}>text</span><span>description</span></div>
      <div className={styles.mockField}><span className={styles.mockFieldType}>float</span><span>price</span><span className={styles.mockRequired}>required</span></div>
      <div className={styles.mockField}><span className={styles.mockFieldType}>bool</span><span>is_active</span></div>
      <div className={styles.mockField}><span className={styles.mockFieldType}>fk</span><span>category</span></div>
    </div>
    <div className={styles.mockModelCard}>
      <div className={styles.mockModelHeader}><strong>Category</strong><small>catalog</small></div>
      <div className={styles.mockField}><span className={styles.mockFieldType}>char</span><span>name</span><span className={styles.mockRequired}>required</span></div>
      <div className={styles.mockField}><span className={styles.mockFieldType}>text</span><span>description</span></div>
    </div>
  </div>
);

const ArchitectureMock = () => (
  <div className={styles.mock}>
    <div className={styles.mockCanvas}>
      <div className={`${styles.mockNode} ${styles.mockNodeClient}`}>React Client</div>
      <div className={`${styles.mockNode} ${styles.mockNodeService}`}>Django API</div>
      <div className={`${styles.mockNode} ${styles.mockNodeDb}`}>PostgreSQL</div>
      <div className={`${styles.mockNode} ${styles.mockNodeQueue}`}>Celery</div>
      <div className={`${styles.mockNode} ${styles.mockNodeCache}`}>Redis</div>
      <svg className={styles.mockEdges} viewBox="0 0 300 220" aria-hidden="true">
        <path d="M150 44 L150 88" />
        <path d="M130 110 L80 154" />
        <path d="M170 110 L220 154" />
        <path d="M150 132 L150 154" />
      </svg>
    </div>
  </div>
);

const UIBuilderMock = () => (
  <div className={styles.mock}>
    <div className={styles.mockUiLayout}>
      <div className={styles.mockPageList}>
        <div className={`${styles.mockPageItem} ${styles.mockPageActive}`}>Dashboard</div>
        <div className={styles.mockPageItem}>Products</div>
        <div className={styles.mockPageItem}>Orders</div>
        <div className={styles.mockPageItem}>Settings</div>
      </div>
      <div className={styles.mockPageCanvas}>
        <div className={styles.mockComponent}>Table · ProductList</div>
        <div className={styles.mockComponent}>Form · ProductForm</div>
        <div className={styles.mockComponent}>Chart · SalesChart</div>
      </div>
    </div>
  </div>
);

const TasksMock = () => (
  <div className={styles.mock}>
    <div className={styles.mockKanban}>
      <div className={styles.mockKanbanCol}>
        <div className={styles.mockKanbanHead}>To Do <span>3</span></div>
        <div className={styles.mockKanbanCard}><strong>Define auth model</strong><span className={`${styles.mockPriority} ${styles.high}`}>High</span></div>
        <div className={styles.mockKanbanCard}><strong>Add product routes</strong><span className={`${styles.mockPriority} ${styles.medium}`}>Med</span></div>
      </div>
      <div className={styles.mockKanbanCol}>
        <div className={styles.mockKanbanHead}>In Progress <span>2</span></div>
        <div className={styles.mockKanbanCard}><strong>UI Builder pages</strong><span className={`${styles.mockPriority} ${styles.high}`}>High</span></div>
      </div>
      <div className={styles.mockKanbanCol}>
        <div className={styles.mockKanbanHead}>Done <span>4</span></div>
        <div className={styles.mockKanbanCard}><strong>Project setup</strong><span className={`${styles.mockPriority} ${styles.low}`}>Low</span></div>
      </div>
    </div>
  </div>
);

const GeneratorMock = () => (
  <div className={styles.mock}>
    <div className={styles.mockGenOutput}>
      <div className={styles.mockGenHeader}><span className={styles.mockGenBadge}>Passed</span><span>6 files generated</span></div>
      <div className={styles.mockGenFile}><span className={styles.mockFileIcon}>Py</span><span>models.py</span><small>4 models · 22 fields</small></div>
      <div className={styles.mockGenFile}><span className={styles.mockFileIcon}>Py</span><span>serializers.py</span><small>4 ModelSerializers</small></div>
      <div className={styles.mockGenFile}><span className={styles.mockFileIcon}>Py</span><span>views.py</span><small>4 ViewSet stubs</small></div>
      <div className={styles.mockGenFile}><span className={styles.mockFileIcon}>TS</span><span>types.ts</span><small>4 TypeScript types</small></div>
      <div className={styles.mockGenFile}><span className={styles.mockFileIcon}>TS</span><span>api.ts</span><small>Axios client functions</small></div>
      <div className={styles.mockGenFile}><span className={styles.mockFileIcon}>TSX</span><span>ProductsPage.tsx</span><small>Published page scaffold</small></div>
    </div>
  </div>
);

const TeamMock = () => (
  <div className={styles.mock}>
    <div className={styles.mockTeam}>
      <div className={styles.mockMember}>
        <span className={styles.mockAvatar} style={{background:'#6546d8'}}>AB</span>
        <div><strong>Alex B.</strong><small>alex@company.com</small></div>
        <span className={`${styles.mockRole} ${styles.owner}`}>Owner</span>
      </div>
      <div className={styles.mockMember}>
        <span className={styles.mockAvatar} style={{background:'#22d3ee'}}>JD</span>
        <div><strong>Jane D.</strong><small>jane@company.com</small></div>
        <span className={`${styles.mockRole} ${styles.developer}`}>Developer</span>
      </div>
      <div className={styles.mockMember}>
        <span className={styles.mockAvatar} style={{background:'#34d399'}}>MK</span>
        <div><strong>Mark K.</strong><small>mark@company.com</small></div>
        <span className={`${styles.mockRole} ${styles.reviewer}`}>Reviewer</span>
      </div>
      <div className={styles.mockMember}>
        <span className={styles.mockAvatar} style={{background:'#f59e0b'}}>SR</span>
        <div><strong>Sara R.</strong><small>sara@company.com</small></div>
        <span className={`${styles.mockRole} ${styles.developer}`}>Developer</span>
      </div>
    </div>
  </div>
);

// ─── Feature slide data ───────────────────────────────────────────────────────

type Feature = {
  number: string;
  accent: string;
  title: string;
  subtitle: string;
  bullets: string[];
  mock: ReactNode;
};

const features: Feature[] = [
  {
    number: '01',
    accent: '#6546d8',
    title: 'Project Dashboard',
    subtitle: 'Your project at a glance',
    bullets: [
      'Live stats for progress, tasks, milestones, and team size',
      'Quick Actions guide new users step by step through setup',
      'Build Status tracks generator health and workflow validity',
      'Recent activity feed and Kanban snapshot in one view',
    ],
    mock: <DashboardMock />,
  },
  {
    number: '02',
    accent: '#22d3ee',
    title: 'Models & Routing',
    subtitle: 'Design your data layer',
    bullets: [
      '12 field types — char, text, int, float, bool, date, email, fk, m2m, and more',
      'App label groups models into Django apps for clean code generation',
      'Relationship fields link models for correct ForeignKey and M2M output',
      'Plan URL routes alongside your models before writing a line of code',
    ],
    mock: <ModelsMock />,
  },
  {
    number: '03',
    accent: '#34d399',
    title: 'Architecture Canvas',
    subtitle: 'Map how your system fits together',
    bullets: [
      'Drag components — services, databases, queues, caches, and clients',
      'Connect nodes with labelled edges to show data flow and dependencies',
      'ERD canvas auto-populates from your Models & Routing definitions',
      'Saves automatically — architecture step completes as soon as nodes exist',
    ],
    mock: <ArchitectureMock />,
  },
  {
    number: '04',
    accent: '#f59e0b',
    title: 'UI Builder',
    subtitle: 'Design every screen',
    bullets: [
      'Create pages with a name, slug, and status (Draft, Published, Archived)',
      'Drop components — tables, forms, cards, charts, navigation, and more',
      'Bind components to models for data context in the generated output',
      'Page order and component layout feed directly into React scaffold code',
    ],
    mock: <UIBuilderMock />,
  },
  {
    number: '05',
    accent: '#3b82f6',
    title: 'Tasks & Planning',
    subtitle: 'Manage the work',
    bullets: [
      'Kanban board with To Do, In Progress, In Review, and Done columns',
      'Priority levels (High, Medium, Low) affect Build Status health checks',
      'Milestones mark key delivery checkpoints with dates and completion %',
      'Sprints and Timeline phases add time-boxing and Gantt-style planning',
    ],
    mock: <TasksMock />,
  },
  {
    number: '06',
    accent: '#8b5cf6',
    title: 'Code Generation',
    subtitle: 'Real scaffold, ready to build on',
    bullets: [
      'Generates models.py, serializers.py, views.py, urls.py, and admin.py',
      'TypeScript types and Axios API client generated from the same models',
      'React page components for every published UI Builder page',
      'Download a ZIP — drop it into your development environment and go',
    ],
    mock: <GeneratorMock />,
  },
  {
    number: '07',
    accent: '#ec4899',
    title: 'Team Collaboration',
    subtitle: 'Work together with clear roles',
    bullets: [
      'Three roles — Owner, Developer, Reviewer — with distinct permission sets',
      'Invite members by username or email; they join after accepting',
      'Reviewers get full read access without being able to modify project data',
      'Activity feed, discussions, and milestone tracking keep everyone aligned',
    ],
    mock: <TeamMock />,
  },
];

// ─── Carousel (client-only) ───────────────────────────────────────────────────

function FeatureCarousel() {
  const SwiperModule = require('swiper/react');
  const SwiperModules = require('swiper/modules');
  require('swiper/css');
  require('swiper/css/navigation');
  require('swiper/css/pagination');

  const { Swiper, SwiperSlide } = SwiperModule;
  const { Navigation, Pagination, Keyboard, A11y } = SwiperModules;

  return (
    <Swiper
      modules={[Navigation, Pagination, Keyboard, A11y]}
      navigation
      pagination={{ clickable: true }}
      keyboard={{ enabled: true }}
      a11y={{ enabled: true }}
      slidesPerView={1}
      spaceBetween={0}
      className={styles.swiper}
    >
      {features.map((feature) => (
        <SwiperSlide key={feature.number} className={styles.slide}>
          <div className={styles.slideInner} style={{ '--slide-accent': feature.accent } as React.CSSProperties}>
            <div className={styles.slideText}>
              <span className={styles.slideNumber}>{feature.number}</span>
              <Heading as="h2" className={styles.slideTitle}>{feature.title}</Heading>
              <p className={styles.slideSubtitle}>{feature.subtitle}</p>
              <ul className={styles.bullets}>
                {feature.bullets.map((bullet) => (
                  <li key={bullet}>{bullet}</li>
                ))}
              </ul>
            </div>
            <div className={styles.slideMock}>
              {feature.mock}
            </div>
          </div>
        </SwiperSlide>
      ))}
    </Swiper>
  );
}

// ─── Page ─────────────────────────────────────────────────────────────────────

export default function Demo(): ReactNode {
  return (
    <Layout title="Feature Demo" description="A guided tour of ForgeFlow's core features — from data modelling to code generation.">
      <main className={styles.page}>
        <section className={styles.hero}>
          <Heading as="h1">ForgeFlow Feature Tour</Heading>
          <p>Seven core features that take you from project idea to generated application.</p>
          <p className={styles.hint}>Use the arrows or keyboard ← → to navigate</p>
        </section>

        <section className={styles.carouselWrap} aria-label="Feature showcase">
          <BrowserOnly fallback={<div className={styles.carouselLoading}>Loading feature tour…</div>}>
            {() => <FeatureCarousel />}
          </BrowserOnly>
        </section>

        <section className={styles.cta}>
          <Heading as="h2">Ready to try it?</Heading>
          <p>Read the User Guide to get started, or explore the platform internals in the Developer Guide.</p>
          <div className={styles.ctaActions}>
            <Link className="button button--primary button--lg" to="/users/">User Guide →</Link>
            <Link className="button button--secondary button--lg" to="/developers/">Developer Guide →</Link>
          </div>
        </section>
      </main>
    </Layout>
  );
}
