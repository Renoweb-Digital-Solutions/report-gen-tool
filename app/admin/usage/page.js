/** Pipeline usage deep link; reuses AdminWorkspace's admin-session guard and navigation. */
import AdminWorkspace from '../AdminWorkspace';

/**
 * Render /admin/usage, optionally filtered by ?account=<username>.
 * AccountDrawer links here. searchParams is a Promise in this Next.js version, and
 * repeated parameters arrive as an array, so only a single string is accepted.
 */
export default async function Page({ searchParams }) {
  const { account } = await searchParams;
  return <AdminWorkspace initialSection="usage" initialAccount={typeof account === 'string' ? account : ''} />;
}
