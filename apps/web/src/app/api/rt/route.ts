import { handleApiError, jsonSuccess } from "@/lib/api-response";
import { listActiveRts } from "@/services/kk.service";

export async function GET() {
  try {
    const rts = await listActiveRts();
    return jsonSuccess({ rts });
  } catch (error) {
    return handleApiError(error);
  }
}
