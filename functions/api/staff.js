/// ============================================================================
// SCRIMZONE SECURE STAFF MANAGEMENT API (Cloudflare Pages Function)
// Endpoint: /api/staff (Super Admin Only — Verified Server-Side)
// ============================================================================

function json(data, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      'Content-Type': 'application/json',
      'Cache-Control': 'no-store',
    },
  });
}

function getDeviceInfo(request) {
  const ua = request.headers.get('User-Agent') || 'Unknown Device';
  const os = /Windows/i.test(ua)
    ? 'Windows'
    : /Android/i.test(ua)
    ? 'Android'
    : /iPhone|iPad/i.test(ua)
    ? 'iOS'
    : /Mac OS/i.test(ua)
    ? 'macOS'
    : /Linux/i.test(ua)
    ? 'Linux'
    : 'Other OS';
  const browser = /Edg/i.test(ua)
    ? 'Edge'
    : /Chrome/i.test(ua)
    ? 'Chrome'
    : /Firefox/i.test(ua)
    ? 'Firefox'
    : /Safari/i.test(ua)
    ? 'Safari'
    : 'Browser';
  return `${browser} • ${os}`;
}

function cleanSbUrl(raw) {
  const s = String(raw || '').trim();
  const mdMatch = s.match(/\[[^\]]*\]\((https?:\/\/[^)\s]+)\)/i);
  if (mdMatch) return mdMatch[1].replace(/\/+$/, '');
  const urlMatch = s.match(/https?:\/\/[^\s\])"']+/i);
  return (urlMatch ? urlMatch[0] : s).replace(/\/+$/, '');
}

async function sbAdminFetch(env, path, options = {}) {
  const sbUrl = cleanSbUrl(env.SUPABASE_URL);
  const secKey = String(env.SUPABASE_SECRET_KEY || '').trim();
  const headers = {
    apikey: secKey,
    'Content-Type': 'application/json',
    ...(options.headers || {}),
  };
  if (secKey && !secKey.startsWith('sb_secret_')) {
    headers.Authorization = `Bearer ${secKey}`;
  }
  const res = await fetch(`${sbUrl}${path}`, {
    ...options,
    headers,
  });
  const text = await res.text();
  let body = null;
  try {
    body = text ? JSON.parse(text) : null;
  } catch {
    body = text;
  }
  return { ok: res.ok, status: res.status, body };
}

async function requireSuperAdmin(request, env) {
  const sbUrl = cleanSbUrl(env.SUPABASE_URL);
  const pubKey = String(env.SUPABASE_PUBLISHABLE_KEY || '').trim();
  const secKey = String(env.SUPABASE_SECRET_KEY || '').trim();
  if (!sbUrl || !pubKey || !secKey) {
    return { error: json({ error: 'Server environment variables are not configured.' }, 500) };
  }

  const authHeader = request.headers.get('Authorization') || '';
  const token = authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : '';
  if (!token) {
    return { error: json({ error: 'Missing authentication token.' }, 401) };
  }

  const userRes = await fetch(`${sbUrl}/auth/v1/user`, {
    headers: {
      apikey: pubKey,
      Authorization: `Bearer ${token}`,
    },
  });

  if (!userRes.ok) {
    return { error: json({ error: 'Invalid or expired session.' }, 401) };
  }

  const authUser = await userRes.json();
  const profileRes = await sbAdminFetch(
    env,
    `/rest/v1/profiles?id=eq.${encodeURIComponent(authUser.id)}&select=id,email,full_name,role,is_banned`
  );

  const profile = Array.isArray(profileRes.body) ? profileRes.body[0] : null;
  if (!profile || profile.is_banned || profile.role !== 'super_admin') {
    return { error: json({ error: 'Forbidden: Super Admin access required.' }, 403) };
  }

  return { caller: profile };
}

async function writeStaffLog(env, request, caller, actionType, activity) {
  await sbAdminFetch(env, '/rest/v1/staff_activity_logs', {
    method: 'POST',
    body: JSON.stringify({
      staff_id: caller.id,
      member_name: caller.full_name || 'Super Admin',
      member_email: caller.email || '',
      action_type: actionType,
      activity,
      page: 'Staff Control',
      ip_address: request.headers.get('CF-Connecting-IP') || 'Unknown',
      device_info: getDeviceInfo(request),
    }),
  });
}

export async function onRequest(context) {
  const { request, env } = context;
  const method = request.method.toUpperCase();

  if (method === 'OPTIONS') {
    return new Response(null, { status: 204 });
  }

  const auth = await requireSuperAdmin(request, env);
  if (auth.error) return auth.error;
  const { caller } = auth;

  try {
    // 1. LIST ALL STAFF ACCOUNTS
    if (method === 'GET') {
      const res = await sbAdminFetch(
        env,
        '/rest/v1/staff_accounts?select=*&order=created_at.desc'
      );
      if (!res.ok) return json({ error: 'Failed to load staff list.' }, 500);
      return json({ staff: res.body || [] });
    }

    // 2. CREATE NEW STAFF ACCOUNT
    if (method === 'POST') {
      const data = await request.json();
      const full_name = String(data.full_name || '').trim();
      const email = String(data.email || '').trim().toLowerCase();
      const password = String(data.password || '');
      const permissions = data.permissions && typeof data.permissions === 'object' ? data.permissions : {};
      const allowed_game_modes = Array.isArray(data.allowed_game_modes) ? data.allowed_game_modes : [];

      if (!full_name || !email || !email.includes('@')) {
        return json({ error: 'Valid full name and email are required.' }, 400);
      }
      if (password.length < 6) {
        return json({ error: 'Password must be at least 6 characters.' }, 400);
      }

      const createAuth = await sbAdminFetch(env, '/auth/v1/admin/users', {
        method: 'POST',
        body: JSON.stringify({
          email,
          password,
          email_confirm: true,
          user_metadata: { full_name, in_game_name: full_name },
        }),
      });

      if (!createAuth.ok || !createAuth.body?.id) {
        const msg =
          createAuth.body?.msg ||
          createAuth.body?.message ||
          createAuth.body?.error_description ||
          'Failed to create staff auth user.';
        return json({ error: msg }, 400);
      }

      const newUserId = createAuth.body.id;

      // Promote profile role to staff
      await sbAdminFetch(env, `/rest/v1/profiles?id=eq.${encodeURIComponent(newUserId)}`, {
        method: 'PATCH',
        body: JSON.stringify({
          role: 'staff',
          full_name,
          in_game_name: full_name,
          updated_at: new Date().toISOString(),
        }),
      });

      // Create staff_accounts entry with granular permissions
      const insertStaff = await sbAdminFetch(env, '/rest/v1/staff_accounts', {
        method: 'POST',
        headers: { Prefer: 'resolution=merge-duplicates,return=representation' },
        body: JSON.stringify({
          user_id: newUserId,
          full_name,
          email,
          is_active: true,
          permissions,
          allowed_game_modes,
          created_by: caller.id,
        }),
      });

      if (!insertStaff.ok) {
        return json({ error: 'Auth user created, but failed to save staff permissions.' }, 500);
      }

      await writeStaffLog(env, request, caller, 'staff_create', `Created staff account: ${full_name} (${email})`);
      return json({ success: true, staff: insertStaff.body?.[0] || null }, 201);
    }

    // 3. UPDATE STAFF PERMISSIONS, STATUS OR PASSWORD
    if (method === 'PATCH') {
      const data = await request.json();
      const user_id = String(data.user_id || '').trim();
      if (!user_id) return json({ error: 'Missing user_id.' }, 400);

      const updates = { updated_at: new Date().toISOString() };
      if (typeof data.full_name === 'string' && data.full_name.trim()) {
        updates.full_name = data.full_name.trim();
      }
      if (typeof data.is_active === 'boolean') {
        updates.is_active = data.is_active;
      }
      if (data.permissions && typeof data.permissions === 'object') {
        updates.permissions = data.permissions;
      }
      if (Array.isArray(data.allowed_game_modes)) {
        updates.allowed_game_modes = data.allowed_game_modes;
      }

      const updStaff = await sbAdminFetch(
        env,
        `/rest/v1/staff_accounts?user_id=eq.${encodeURIComponent(user_id)}`,
        {
          method: 'PATCH',
          headers: { Prefer: 'return=representation' },
          body: JSON.stringify(updates),
        }
      );

      if (!updStaff.ok) {
        return json({ error: 'Failed to update staff account.' }, 500);
      }

      if (updates.full_name) {
        await sbAdminFetch(env, `/rest/v1/profiles?id=eq.${encodeURIComponent(user_id)}`, {
          method: 'PATCH',
          body: JSON.stringify({ full_name: updates.full_name, updated_at: new Date().toISOString() }),
        });
      }

      if (typeof data.new_password === 'string' && data.new_password.length > 0) {
        if (data.new_password.length < 6) {
          return json({ error: 'New password must be at least 6 characters.' }, 400);
        }
        const pwRes = await sbAdminFetch(
          env,
          `/auth/v1/admin/users/${encodeURIComponent(user_id)}`,
          {
            method: 'PUT',
            body: JSON.stringify({ password: data.new_password }),
          }
        );
        if (!pwRes.ok) {
          return json({ error: 'Permissions saved, but password reset failed.' }, 500);
        }
      }

      const target = updStaff.body?.[0];
      await writeStaffLog(
        env,
        request,
        caller,
        'staff_update',
        `Updated staff permissions/status for ${target?.full_name || user_id}`
      );
      return json({ success: true, staff: target || null });
    }

    // 4. DELETE STAFF ACCOUNT
    if (method === 'DELETE') {
      const data = await request.json();
      const user_id = String(data.user_id || '').trim();
      if (!user_id) return json({ error: 'Missing user_id.' }, 400);
      if (user_id === caller.id) {
        return json({ error: 'Cannot delete your own Super Admin account.' }, 400);
      }

      const [targetRes, targetProfRes] = await Promise.all([
        sbAdminFetch(
          env,
          `/rest/v1/staff_accounts?user_id=eq.${encodeURIComponent(user_id)}&select=user_id,full_name,email`
        ),
        sbAdminFetch(
          env,
          `/rest/v1/profiles?id=eq.${encodeURIComponent(user_id)}&select=id,role`
        ),
      ]);
      const target = Array.isArray(targetRes.body) ? targetRes.body[0] : null;
      const targetProf = Array.isArray(targetProfRes.body) ? targetProfRes.body[0] : null;

      if (!target) {
        return json({ error: 'Target account is not a registered staff member.' }, 404);
      }
      if (targetProf && targetProf.role !== 'staff') {
        return json({ error: 'Forbidden: Only accounts with the staff role can be deleted via this endpoint.' }, 403);
      }

      const delAuth = await sbAdminFetch(
        env,
        `/auth/v1/admin/users/${encodeURIComponent(user_id)}`,
        { method: 'DELETE' }
      );

      if (!delAuth.ok) {
        return json({ error: 'Failed to delete staff user from Auth.' }, 500);
      }

      await writeStaffLog(
        env,
        request,
        caller,
        'staff_delete',
        `Deleted staff account: ${target?.full_name || user_id} (${target?.email || ''})`
      );
      return json({ success: true });
    }

    return json({ error: 'Method not allowed.' }, 405);
  } catch (err) {
    return json({ error: err.message || 'Internal server error.' }, 500);
  }
}
