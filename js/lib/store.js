// Saves the advocate's record in their own browser. Nothing is sent anywhere.
// If the browser will not save (private browsing, storage switched off), the
// page still works for the visit and simply starts fresh next time.

export function readJson(key, fallback) {
  try {
    const value = JSON.parse(localStorage.getItem(key));
    return value === null || value === undefined ? fallback : value;
  } catch {
    return fallback;
  }
}

export function writeJson(key, value) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
    return true;
  } catch {
    return false;
  }
}
