export const battlefieldActorTypes = ["local_user", "system"] as const;
export const battlefieldActorSurfaces = ["api", "local_cli", "migration", "test", "battlefields_operator"] as const;
export const battlefieldCommandSources = ["battlefield_workspace", "mapping_review", "settings", "legacy_adapter", "test"] as const;

export type BattleFieldActor = {
  type: typeof battlefieldActorTypes[number];
  id: string;
  label: string;
  sourceSurface: typeof battlefieldActorSurfaces[number];
  commandSource: typeof battlefieldCommandSources[number];
  correlationId?: string;
};

export type BattleFieldActorInput = BattleFieldActor | string;

export function normalizeBattleFieldActor(input: BattleFieldActorInput): BattleFieldActor {
  if (typeof input === "string") {
    const id = safeIdentifier(input, "actor id");
    return { type: "local_user", id, label: id, sourceSurface: "api", commandSource: "battlefield_workspace" };
  }
  if (!input || typeof input !== "object") throw new ActorContractError("Actor attribution is required.");
  if (!battlefieldActorTypes.includes(input.type)) throw new ActorContractError("Unsupported actor type.");
  if (!battlefieldActorSurfaces.includes(input.sourceSurface)) throw new ActorContractError("Unsupported actor source surface.");
  if (!battlefieldCommandSources.includes(input.commandSource)) throw new ActorContractError("Unsupported command source.");
  return {
    type: input.type,
    id: safeIdentifier(input.id, "actor id"),
    label: safeText(input.label, "actor label", 120),
    sourceSurface: input.sourceSurface,
    commandSource: input.commandSource,
    ...(input.correlationId ? { correlationId: safeIdentifier(input.correlationId, "correlation id") } : {})
  };
}

export class ActorContractError extends Error {
  readonly status = 422;
  readonly code = "INVALID_ACTOR";
  constructor(message: string) {
    super(message);
    this.name = "ActorContractError";
  }
}

function safeIdentifier(value: unknown, label: string) {
  const text = String(value || "").trim();
  if (!/^[A-Za-z0-9][A-Za-z0-9._:@-]{0,119}$/.test(text)) {
    throw new ActorContractError(`A valid ${label} is required.`);
  }
  return text;
}

function safeText(value: unknown, label: string, limit: number) {
  const text = String(value || "").trim();
  if (!text || text.length > limit || /[\u0000-\u001F\u007F]/.test(text)) {
    throw new ActorContractError(`A valid ${label} is required.`);
  }
  return text;
}
