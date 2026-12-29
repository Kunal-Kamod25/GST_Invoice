import { useEffect, useState } from 'react';
import { createRoot } from 'react-dom/client';
import InvoiceList from './InvoiceList.jsx';
import NewInvoice from './NewInvoice.jsx';
import InvoiceDetail from './InvoiceDetail.jsx';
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
  return (
    <>
      <header>
        <a href="#/" className="brand">Bill book</a>
        <a href="#/new" className="button">New invoice</a>
      </header>
      <main>
        {route === '#/new' ? <NewInvoice /> : id ? <InvoiceDetail key={id} id={id} /> : <InvoiceList />}
      </main>
    </>
  );
}

createRoot(document.getElementById('root')).render(<App />);
