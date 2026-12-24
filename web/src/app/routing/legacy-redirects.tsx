import { Navigate, useParams } from 'react-router';

/** `/week/:isoWeek?` from before Calendar absorbed Week (navigation.md). */
export function WeekRedirect() {
  const { isoWeek } = useParams();
  return <Navigate to={isoWeek ? `/calendar/week/${isoWeek}` : '/calendar/week'} replace />;
}
