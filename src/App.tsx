/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useEffect, useState } from 'react';
import { AdminPortal } from './components/admin/AdminPortal';
import { ErrorBoundary } from './components/common/ErrorBoundary';
import { CustomerPortal } from './components/customer/CustomerPortal';
import { AuthProvider } from './context/AuthContext';

function getInitialPortal(): 'customer' | 'admin' {
  if (typeof window === 'undefined') return 'customer';
  const path = window.location.pathname;
  const hash = window.location.hash;
  const params = new URLSearchParams(window.location.search);
  if (
    path.startsWith('/admin') ||
    hash.startsWith('#/admin') ||
    params.get('portal') === 'admin'
  ) {
    return 'admin';
  }
  return 'customer';
}

export default function App() {
  const [portal, setPortal] = useState<'customer' | 'admin'>(getInitialPortal);

  useEffect(() => {
    const onPopState = () => setPortal(getInitialPortal());
    window.addEventListener('popstate', onPopState);
    window.addEventListener('hashchange', onPopState);
    return () => {
      window.removeEventListener('popstate', onPopState);
      window.removeEventListener('hashchange', onPopState);
    };
  }, []);

  const navigateTo = (target: 'customer' | 'admin') => {
    setPortal(target);
    const nextPath = target === 'admin' ? '/admin' : '/';
    if (window.location.pathname !== nextPath) {
      window.history.pushState({}, '', nextPath);
    }
  };

  return (
    <ErrorBoundary>
      <AuthProvider>
        {portal === 'admin' ? (
          <AdminPortal onBackToCustomer={() => navigateTo('customer')} />
        ) : (
          <CustomerPortal onNavigateAdmin={() => navigateTo('admin')} />
        )}
      </AuthProvider>
    </ErrorBoundary>
  );
}
