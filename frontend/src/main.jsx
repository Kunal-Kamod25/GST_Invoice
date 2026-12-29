import { useEffect, useState } from 'react';
import { createRoot } from 'react-dom/client';
import InvoiceList from './InvoiceList.jsx';
import NewInvoice from './NewInvoice.jsx';
import InvoiceDetail from './InvoiceDetail.jsx';
import { SHOP } from './shopInfo.js';
import './styles.css';

// Three screens only, so a small hash router is enough (back button still works).
function App() {
  const [route, setRoute] = useState(location.hash);
  useEffect(() => {
    const onChange = () => setRoute(location.hash);
    addEventListener('hashchange', onChange);
    return () => removeEventListener('hashchange', onChange);
  }, []);

  const id = route.match(/^#\/invoice\/(\d+)/)?.[1];
  const contact = [SHOP.phone, SHOP.email].filter(Boolean).join(' | ');
  return (
    <>
      <header>
        <div className="brand-block">
          <a href="#/" className="brand">{SHOP.name}</a>
          {SHOP.address && <div className="brand-meta">{SHOP.address}</div>}
          <div className="brand-meta">{SHOP.state}</div>
          {contact && <div className="brand-meta">{contact}</div>}
          {SHOP.gstin && <div className="brand-meta">GSTIN: {SHOP.gstin}</div>}
        </div>
        <a href="#/new" className="button no-print">New invoice</a>
      </header>
      <main>
        {route === '#/new' ? <NewInvoice /> : id ? <InvoiceDetail key={id} id={id} /> : <InvoiceList />}
      </main>
    </>
  );
}

createRoot(document.getElementById('root')).render(<App />);
