// ============================================================================
// SCRIMZONE ACTIVITY LOGGER & RATE-LIMITED SECURITY API
// Endpoint: /api/activity
//   GET  -> API health & environment check
//   POST -> Record staff/admin activity with real server IP & device info
//   PUT  -> Rate-limited password change (max 5 attempts / 15 minutes)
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

async function sbAdminFetch(env, path, options = {}, fallbackJwt = '') {
  const sbUrl = cleanSbUrl(env.SUPABASE_URL);
  const secKey = String(env.SUPABASE_SECRET_KEY || '').trim();
  const pubKey = String(env.SUPABASE_PUBLISHABLE_KEY || '').trim();
  const headers = {
    apikey: secKey || pubKey,
    'Content-Type': 'application/json',
    ...(options.headers || {}),
  };
  if (secKey && !secKey.startsWith('sb_secret_')) {
    headers.Authorization = `Bearer ${secKey}`;
  } else if (fallbackJwt) {
    headers.Authorization = `Bearer ${fallbackJwt}`;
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
  if (!res.ok && fallbackJwt && secKey) {
    const fbRes = await fetch(`${sbUrl}${path}`, {
      ...options,
      headers: {
        apikey: pubKey || secKey,
        Authorization: `Bearer ${fallbackJwt}`,
        'Content-Type': 'application/json',
        ...(options.headers || {}),
      },
    });
    const fbText = await fbRes.text();
    let fbBody = null;
    try { fbBody = fbText ? JSON.parse(fbText) : null; } catch { fbBody = fbText; }
    return { ok: fbRes.ok, status: fbRes.status, body: fbBody };
  }
  return { ok: res.ok, status: res.status, body };
}

async function getAuthenticatedUser(request, env) {
  const sbUrl = cleanSbUrl(env.SUPABASE_URL);
  const pubKey = String(env.SUPABASE_PUBLISHABLE_KEY || '').trim();
  const authHeader = request.headers.get('Authorization') || '';
  const token = authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : '';
  if (!token || !sbUrl || !pubKey) return null;

  const userRes = await fetch(`${sbUrl}/auth/v1/user`, {
    headers: {
      apikey: pubKey,
      Authorization: `Bearer ${token}`,
    },
  });
  if (!userRes.ok) return null;
  const authUser = await userRes.json();
  if (!authUser?.id) return null;

  const profRes = await sbAdminFetch(
    env,
    `/rest/v1/profiles?id=eq.${encodeURIComponent(authUser.id)}&select=id,email,full_name,role,is_banned`,
    {},
    token
  );
  const profile = Array.isArray(profRes.body) ? profRes.body[0] : null;
  if (!profile || profile.is_banned) return null;
  return { ...profile, _token: token };
}

export async function onRequest(context) {
  const { request, env } = context;
  const method = request.method.toUpperCase();

  if (method === 'OPTIONS') {
    return new Response(null, { status: 204 });
  }

  try {
    const sbUrl = cleanSbUrl(env.SUPABASE_URL);
    const pubKey = String(env.SUPABASE_PUBLISHABLE_KEY || '').trim();
    const secKey = String(env.SUPABASE_SECRET_KEY || '').trim();

    // 1. HEALTH CHECK (Safe public status — exposes zero secrets)
    if (method === 'GET') {
      return json({
        ok: true,
        service: 'ScrimZone Secure API',
        env_ready: Boolean(sbUrl && pubKey && secKey),
      });
    }

    if (!sbUrl || !pubKey || !secKey) {
      return json({ error: 'Server environment variables are not configured.' }, 500);
    }

    const caller = await getAuthenticatedUser(request, env);
    if (!caller) {
      return json({ error: 'Authentication required.' }, 401);
    }

    const clientIp = request.headers.get('CF-Connecting-IP') || 'Unknown';
    const deviceInfo = getDeviceInfo(request);

    // 2. LOG STAFF / ADMIN ACTIVITY WITH REAL IP & UPDATE ONLINE HEARTBEAT
    if (method === 'POST') {
      if (caller.role !== 'super_admin' && caller.role !== 'staff') {
        return json({ error: 'Forbidden: Staff or Super Admin access required.' }, 403);
      }

      if (caller.role === 'staff') {
        const staffRes = await sbAdminFetch(
          env,
          `/rest/v1/staff_accounts?user_id=eq.${encodeURIComponent(caller.id)}&select=is_active`,
          {},
          caller._token
        );
        const staffRow = Array.isArray(staffRes.body) ? staffRes.body[0] : null;
        if (!staffRow || !staffRow.is_active) {
          return json({ error: 'Staff account is inactive.' }, 403);
        }
        await sbAdminFetch(
          env,
          `/rest/v1/staff_accounts?user_id=eq.${encodeURIComponent(caller.id)}`,
          {
            method: 'PATCH',
            body: JSON.stringify({ last_seen_at: new Date().toISOString() }),
          },
          caller._token
        );
      }

      let data = {};
      try { data = await request.json(); } catch {}
      const action_type = String(data?.action_type || 'view').slice(0, 40);
      const activity = String(data?.activity || 'Viewed panel').slice(0, 300);
      const page = String(data?.page || 'Dashboard').slice(0, 80);

      const insRes = await sbAdminFetch(env, '/rest/v1/staff_activity_logs', {
        method: 'POST',
        headers: { Prefer: 'return=minimal' },
        body: JSON.stringify({
          staff_id: caller.id,
          member_name: caller.full_name || caller.email,
          member_email: caller.email || '',
          action_type,
          activity,
          page,
          ip_address: clientIp,
          device_info: deviceInfo,
        }),
      }, caller._token);

      if (!insRes.ok) {
        return json({ error: 'Failed to record activity log.' }, insRes.status || 500);
      }

      return json({ success: true });
    }

    // 3. RATE-LIMITED PASSWORD CHANGE (Max 5 Attempts / 15 Minutes)
    if (method === 'PUT') {
      const data = await request.json();
      const current_password = String(data.current_password || '');
      const new_password = String(data.new_password || '');

      if (!current_password || new_password.length < 8) {
        return json({ error: 'Current password and a new password (min 8 chars) are required.' }, 400);
      }

      const windowStart = new Date(Date.now() - 15 * 60 * 1000).toISOString();
      const rateRes = await sbAdminFetch(
        env,
        `/rest/v1/security_rate_limits?identifier=eq.${encodeURIComponent(caller.id)}&action=eq.change_password&attempted_at=gte.${encodeURIComponent(windowStart)}&select=id`
      );

      const recentAttempts = Array.isArray(rateRes.body) ? rateRes.body.length : 0;
      if (recentAttempts >= 5) {
        return json(
          { error: 'Too many password attempts. Please wait 15 minutes before trying again.' },
          429
        );
      }

      // Record attempt before verification
      await sbAdminFetch(env, '/rest/v1/security_rate_limits', {
        method: 'POST',
        body: JSON.stringify({
          identifier: caller.id,
          action: 'change_password',
        }),
      });

      // Verify current password against Supabase Auth
      const verifyRes = await fetch(`${env.SUPABASE_URL}/auth/v1/token?grant_type=password`, {
        method: 'POST',
        headers: {
          apikey: env.SUPABASE_PUBLISHABLE_KEY,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          email: caller.email,
          password: current_password,
        }),
      });

      if (!verifyRes.ok) {
        return json({ error: 'Current password is incorrect.' }, 400);
      }

      // Apply new password
      const updRes = await sbAdminFetch(
        env,
        `/auth/v1/admin/users/${encodeURIComponent(caller.id)}`,
        {
          method: 'PUT',
          body: JSON.stringify({ password: new_password }),
        }
      );

      if (!updRes.ok) {
        return json({ error: 'Failed to update password.' }, 500);
      }

      if (caller.role === 'super_admin' || caller.role === 'staff') {
        await sbAdminFetch(env, '/rest/v1/staff_activity_logs', {
          method: 'POST',
          body: JSON.stringify({
            staff_id: caller.id,
            member_name: caller.full_name || caller.email,
            member_email: caller.email || '',
            action_type: 'security',
            activity: 'Changed account password',
            page: 'Security',
            ip_address: clientIp,
            device_info: deviceInfo,
          }),
        });
      }

      return json({ success: true, message: 'Password updated successfully.' });
    }

    return json({ error: 'Method not allowed.' }, 405);
  } catch (err) {
    return json({ error: err.message || 'Internal server error.' }, 500);
  }
}
