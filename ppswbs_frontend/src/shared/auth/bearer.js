/** The Authorization header value of the signed-in session, for the API helpers that take it as an argument. */
export async function bearer(getIdToken) {
  const token = await getIdToken();
  return token ? `Bearer ${token}` : undefined;
}
