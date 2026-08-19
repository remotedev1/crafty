export function postgresEnvironment(connectionString, baseEnvironment = process.env) {
  const url = new URL(connectionString);
  if (url.protocol !== "postgresql:" && url.protocol !== "postgres:") {
    throw new Error("Expected a PostgreSQL connection URL");
  }

  const environment = {
    ...baseEnvironment,
    PGHOST: decodeURIComponent(url.hostname),
    PGPORT: url.port || "5432",
    PGUSER: decodeURIComponent(url.username),
    PGPASSWORD: decodeURIComponent(url.password),
    PGDATABASE: decodeURIComponent(url.pathname.replace(/^\//, "")),
  };

  const sslmode = url.searchParams.get("sslmode");
  const channelBinding = url.searchParams.get("channel_binding");
  if (sslmode) environment.PGSSLMODE = sslmode;
  if (channelBinding) environment.PGCHANNELBINDING = channelBinding;

  return environment;
}
