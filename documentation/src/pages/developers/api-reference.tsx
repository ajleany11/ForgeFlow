import BrowserOnly from '@docusaurus/BrowserOnly';
import Layout from '@theme/Layout';
import Heading from '@theme/Heading';
import type {ReactNode} from 'react';
import styles from '../api-reference.module.css';

const ApiReference = (): ReactNode => (
  <Layout title="API Reference" description="Generated OpenAPI reference for the ForgeFlow backend.">
    <header className={styles.header}>
      <Heading as="h1">ForgeFlow API Reference</Heading>
      <p>Generated from the Django REST Framework implementation. Authenticate requests with a JWT bearer token.</p>
    </header>
    <div className={styles.reference}>
      <BrowserOnly fallback={<p className={styles.loading}>Loading API reference…</p>}>
        {() => {
          const {RedocStandalone} = require('redoc');
          return (
            <RedocStandalone
              specUrl="/openapi/forgeflow.yaml"
              options={{
                nativeScrollbars: true,
                hideDownloadButton: false,
                expandResponses: '200,201',
                theme: {
                  colors: {primary: {main: '#0891b2'}},
                  typography: {fontFamily: 'Inter, ui-sans-serif, system-ui, sans-serif', headings: {fontFamily: 'Inter, ui-sans-serif, system-ui, sans-serif'}},
                },
              }}
            />
          );
        }}
      </BrowserOnly>
    </div>
  </Layout>
);

export default ApiReference;
