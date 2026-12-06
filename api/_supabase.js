
const SUPABASE_URL = process.env.SUPABASE_URL;
const SERVICE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY;

function config(res) {
  if (!SUPABASE_URL || !SERVICE_KEY) {
    res.status(500).json({
      error: 'Server configuration is incomplete.'
    });
    return false;
  }
  return true;
}

async function supabase(path, options = {}) {
  const response = await fetch(`${SUPABASE_URL}${path}`, {
    ...options,
    headers: {
      apikey: SERVICE_KEY,
      ...(options.body ? {
        'Content-Type': 'application/json'
      } : {}),
      ...(options.headers || {})
    }
  });

  const text = await response.text();
  let data = null;

  try {
    data = text ? JSON.parse(text) : null;
  } catch {
    data = text;
  }

  if (!response.ok) {
    const error = new Error(
      data?.message || data?.error || 'Supabase request failed'
    );
    error.status = response.status;
    throw error;
  }

  return data;
}

module.exports = {
  config,
  supabase,
  SUPABASE_URL
};
