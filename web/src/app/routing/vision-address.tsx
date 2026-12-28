import { Navigate, useLocation } from 'react-router';

/**
 * `/goals/vision/*`: the addresses the vision had inside Goals, which saved links and old notices
 * still use (flow 26, decision 10).
 */
export function OldVisionAddress() {
  const { pathname, search } = useLocation();
  const rest = pathname.replace(/^\/goals\/vision\/?/, '');
  if (/^\d{4}$/.test(rest)) return <Navigate to={`/vision?year=${rest}`} replace />;
  return <Navigate to={(rest ? `/vision/${rest}` : '/vision') + search} replace />;
}
