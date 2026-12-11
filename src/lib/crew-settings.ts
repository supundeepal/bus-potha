// "Both can enter everything" switch, stored in organizations.settings.crew.
// Same default and meaning as public.crew_shared() in the database.

export type CrewSettings = { shared: boolean };

export function readCrewSettings(settings: unknown): CrewSettings {
  const crew = (settings as { crew?: { shared?: unknown } } | null)?.crew;
  return { shared: typeof crew?.shared === "boolean" ? crew.shared : true };
}
