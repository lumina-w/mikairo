import { Navigate, useParams } from 'react-router';

/** `/goals/vision/:year?`: the Vision tab of Goals, on that year when the address names one. */
export function VisionAddress() {
  const { year } = useParams();
  return <Navigate to={year ? `/goals?year=${encodeURIComponent(year)}` : '/goals'} replace />;
}
