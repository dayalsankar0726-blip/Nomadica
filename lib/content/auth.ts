// lib/content/auth.ts
//
// Who may use /admin. A signed-in Supabase user is an admin when they have a row in the
// `admins` table. The very first owner is created automatically when someone signs in with
// an email listed in ADMIN_EMAILS (comma separated), so the client never needs SQL.
import { cache } from 'react';
import { redirect } from 'next/navigation';
import { adminConfigured, createServiceClient, createUserClient } from './supabase-server';
import { DEMO_ADMIN, isDemo } from './demo';

export type AdminRole = 'owner' | 'editor';
export interface Admin {
  userId: string;
  email: string;
  role: AdminRole;
}

function bootstrapEmails(): string[] {
  return (process.env.ADMIN_EMAILS ?? '')
    .split(',')
    .map((e) => e.trim().toLowerCase())
    .filter(Boolean);
}

/** The signed-in admin, or null when signed out or not an admin. Looked up once per request. */
export const getAdmin = cache(async (): Promise<Admin | null> => {
  if (await isDemo()) return DEMO_ADMIN; // Local "Try the demo" only (lib/content/demo.ts).
  if (!adminConfigured()) return null;
  const supabase = await createUserClient();
  const { data, error } = await supabase.auth.getUser();
  const user = data?.user;
  if (error || !user?.email) return null;

  const service = createServiceClient();
  const { data: row } = await service.from('admins').select('role').eq('user_id', user.id).maybeSingle();
  if (row) return { userId: user.id, email: user.email, role: row.role as AdminRole };

  // First sign-in of an owner named in ADMIN_EMAILS. Only while the admin has no owner yet,
  // and only for a confirmed email: otherwise anyone could sign up with that address, and a
  // person an owner removed would come straight back as owner on their next sign-in.
  if (bootstrapEmails().includes(user.email.toLowerCase()) && user.email_confirmed_at) {
    const { count, error: countError } = await service
      .from('admins')
      .select('user_id', { count: 'exact', head: true })
      .eq('role', 'owner');
    if (countError || (count ?? 0) > 0) return null;
    const { error: insertError } = await service
      .from('admins')
      .upsert({ user_id: user.id, email: user.email.toLowerCase(), role: 'owner' }, { onConflict: 'user_id' });
    if (!insertError) return { userId: user.id, email: user.email, role: 'owner' };
    console.error('Could not create the first admin:', insertError.message);
  }
  return null;
});

/** For admin pages: the admin, or a redirect to the login page. */
export async function requireAdmin(): Promise<Admin> {
  const admin = await getAdmin();
  if (!admin) redirect("/admin/login?denied=1");
  return admin;
}

/** For server actions: the admin, or an error the form can show. */
export async function adminForAction(role: AdminRole = 'editor'): Promise<Admin | { error: string }> {
  const admin = await getAdmin();
  if (!admin) return { error: 'Your session has ended. Please sign in again.' };
  if (role === 'owner' && admin.role !== 'owner') return { error: 'Only an owner can do this.' };
  return admin;
}
