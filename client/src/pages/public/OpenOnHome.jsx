import { Navigate, useLocation } from 'react-router';

/**
 * Opening the website shows the home page, which lives at /home (decision D-073).
 * (In production the server already redirects "/".)
 */
export default function OpenOnHome() {
  const { search } = useLocation();
  return <Navigate to={{ pathname: '/home', search }} replace />;
}
