import { useEffect } from 'react';

export function useAdminRealtimeRefresh(refresh: () => void): void {
  useEffect(() => {
    const handleChange = () => refresh();
    window.addEventListener('restaurant:data-changed', handleChange);
    return () => window.removeEventListener('restaurant:data-changed', handleChange);
  }, [refresh]);
}
