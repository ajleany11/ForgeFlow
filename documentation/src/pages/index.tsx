import type {ReactNode} from 'react';
import Link from '@docusaurus/Link';
import Layout from '@theme/Layout';
import Heading from '@theme/Heading';
import styles from './index.module.css';

type IconName = 'book' | 'code' | 'braces';

const PortalIcon = ({name}: {name: IconName}) => {
  if (name === 'book') {
    return <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20V4H6.5A2.5 2.5 0 0 0 4 6.5v13Zm0 0A2.5 2.5 0 0 0 6.5 22H20v-5" /></svg>;
  }
  if (name === 'code') {
    return <svg viewBox="0 0 24 24" aria-hidden="true"><path d="m8 9-3 3 3 3m8-6 3 3-3 3m-2-9-4 12" /></svg>;
  }
  return <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 3H6a2 2 0 0 0-2 2v4a2 2 0 0 1-2 2 2 2 0 0 1 2 2v6a2 2 0 0 0 2 2h2m8-18h2a2 2 0 0 1 2 2v4a2 2 0 0 0 2 2 2 2 0 0 0-2 2v6a2 2 0 0 1-2 2h-2" /></svg>;
};

const Portal = ({to, icon, title, children, accent}: {to: string; icon: IconName; title: string; children: ReactNode; accent: string}) => (
  <Link className={styles.portal} to={to} style={{'--portal-accent': accent} as React.CSSProperties}>
    <span className={styles.portalIcon}><PortalIcon name={icon} /></span>
    <span>
      <strong>{title}</strong>
      <small>{children}</small>
    </span>
    <span className={styles.arrow} aria-hidden="true">→</span>
  </Link>
);

const ArchitectureGraphic = () => (
  <div className={styles.graphic} aria-label="ForgeFlow application design flow">
    <div className={`${styles.graphNode} ${styles.graphModel}`}>Data model</div>
    <div className={`${styles.graphNode} ${styles.graphUi}`}>UI Builder</div>
    <div className={`${styles.graphNode} ${styles.graphLogic}`}>Workflow</div>
    <div className={`${styles.graphNode} ${styles.graphApp}`}><img src="/img/forgeflow-mark.svg" alt="" />Application</div>
    <div className={`${styles.graphNode} ${styles.graphApi}`}>API</div>
    <div className={`${styles.graphNode} ${styles.graphDeploy}`}>Generated app</div>
    <svg viewBox="0 0 620 340" aria-hidden="true">
      <path d="M154 78H268Q292 78 292 102V154" />
      <path d="M154 170H292" />
      <path d="M154 262H268Q292 262 292 238V206" />
      <path d="M404 170H478" />
      <path d="M348 214V276H478" />
      <circle cx="292" cy="170" r="4" />
      <circle cx="404" cy="170" r="4" />
    </svg>
  </div>
);

const steps = [
  ['01', 'Define', 'Capture the project and its architecture.'],
  ['02', 'Model', 'Shape data, routes, and interfaces.'],
  ['03', 'Build', 'Connect screens, APIs, and workflows.'],
  ['04', 'Generate', 'Create a reviewable application package.'],
];

export default function Home(): ReactNode {
  return (
    <Layout title="Documentation" description="User and developer documentation for ForgeFlow.">
      <main className={styles.main}>
        <section className={styles.hero}>
          <div className={styles.heroCopy}>
            <Heading as="h1">
              <span className={styles.titleLine}>ForgeFlow</span>
              <span className={`${styles.titleLine} ${styles.titleLineNoWrap}`}>Documentation</span>
            </Heading>
            <p className={styles.tagline}>Build with clarity.</p>
            <p className={styles.lede}>Learn the product from first project to generated application, or inspect the platform architecture and API.</p>
            <div className={styles.actions}>
              <Link className="button button--primary button--lg" to="/users/">Explore the product <span>→</span></Link>
              <Link className="button button--secondary button--lg" to="/developers/">Understand the platform <span>→</span></Link>
            </div>
          </div>
          <ArchitectureGraphic />
        </section>

        <section className={styles.portals} aria-label="Documentation portals">
          <Portal to="/users/" icon="book" title="User Guide" accent="#22d3ee">Step-by-step product workflows and role-aware guidance.</Portal>
          <Portal to="/developers/" icon="code" title="Developer Guide" accent="#8b5cf6">Architecture, setup, testing, and contribution standards.</Portal>
          <Portal to="/developers/api-reference" icon="braces" title="API Reference" accent="#34d399">Generated endpoints, schemas, and authenticated request shapes.</Portal>
        </section>

        <section className={styles.lowerGrid}>
          <div>
            <Heading as="h2">From idea to generated application</Heading>
            <div className={styles.steps}>
              {steps.map(([number, title, copy]) => (
                <div className={styles.step} key={number}>
                  <span>{number}</span>
                  <strong>{title}</strong>
                  <small>{copy}</small>
                </div>
              ))}
            </div>
          </div>
          <div className={styles.popular}>
            <Heading as="h2">Popular documentation</Heading>
            <Link to="/users/getting-started/first-application">Build your first application <span>→</span></Link>
            <Link to="/users/concepts/roles-and-permissions">Roles and permissions <span>→</span></Link>
            <Link to="/developers/architecture/system-overview">Platform architecture <span>→</span></Link>
            <Link to="/developers/api/schema">OpenAPI schema workflow <span>→</span></Link>
          </div>
        </section>
      </main>
    </Layout>
  );
}
