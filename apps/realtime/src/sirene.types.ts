export interface SireneEventPayload {
  action: "ACTIVATE" | "DEACTIVATE";
  rtId: string;
  triggeredByName?: string;
  timestamp: string;
  hardwareWarning?: string;
}
