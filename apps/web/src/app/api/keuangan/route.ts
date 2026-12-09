import { handleApiError, jsonSuccess } from "@/lib/api-response";
import { requireAuth } from "@/lib/rbac";
import { keuanganPeriodSchema } from "@/lib/validators/keuangan";
import { getLaporanKeuangan } from "@/services/keuangan.service";

export async function GET(request: Request) {
  try {
    await requireAuth();
    const { searchParams } = new URL(request.url);
    const now = new Date();

    const parsed = keuanganPeriodSchema.parse({
      bulan: searchParams.get("bulan") ?? now.getMonth() + 1,
      tahun: searchParams.get("tahun") ?? now.getFullYear(),
    });

    const data = await getLaporanKeuangan(parsed.bulan, parsed.tahun);
    return jsonSuccess(data);
  } catch (error) {
    return handleApiError(error);
  }
}
